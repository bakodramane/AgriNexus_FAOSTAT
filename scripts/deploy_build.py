#!/usr/bin/env python3
"""The deploy workflow's build job, for the workflow and for a local dry run (M6-09, docs/DEPLOYMENT.md).

    uv run --project pipeline python scripts/deploy_build.py --package data-<id>.tar.zst \
        --sha256 <hex> [--sha256-file data-<id>.tar.zst.sha256] [--builds 2] [--summary FILE] [--result FILE]

What it does, in order: refuse a package whose SHA-256 differs from the approved one (and from the one in
the release's own ``.sha256`` asset); unpack it; refuse anything synthetic or not matching its manifest;
write ``current.json`` for that release id; build the app for GitHub Pages (``AGRINEXUS_BASE``) from a clean
``dist/`` (``--builds 2`` builds twice and compares); copy the release into ``dist/data/``; run the gates
(production allowlist and licences, initial-shell size, site size against the Pages limit and the project
budget, privacy scan, no external runtime); and record a checksum of the whole ``dist/`` tree.

**The script never uploads or deploys anything and makes no network request.** Uploading the Pages artefact
and deploying are separate steps of the workflow. Exit 0 only when every gate passed.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from agrinexus import contracts, data_release, release

REPO = Path(__file__).resolve().parents[1]
BASE = "/AgriNexus_FAOSTAT/"
DIST = REPO / "dist"
HEX = re.compile(r"[0-9a-f]{64}")
# The project budget (R-PERF) and the GitHub Pages limit, in bytes (decimal, the stricter reading).
BUDGET_BYTES = 750 * 1000 * 1000
PAGES_LIMIT_BYTES = 1000 * 1000 * 1000
# Pages: a deployment times out after 10 minutes; recorded for the summary, not enforced here.

# Every directive may name only these sources. 'none' and 'self' are never external; data: and blob: URLs
# never leave the browser; a hash names inline script text of the page itself.
SAFE_SOURCE = re.compile(r"'self'|'none'|data:|blob:|'sha256-[A-Za-z0-9+/=]+'")
# Constructs that fetch, load, or import something, given a literal absolute address.
LOAD_CALL = re.compile(
    r"""\b(?:fetch|import|importScripts|Worker|SharedWorker|WebSocket|EventSource|sendBeacon|XMLHttpRequest)\b[^;]{0,40}?\(\s*[`'"](?:https?:|wss?:)?//""",
    re.IGNORECASE,
)
LOAD_ASSIGN = re.compile(r"""\.(?:src|srcset)\s*=\s*[`'"](?:https?:|wss?:)?//""")
CSS_LOAD = re.compile(
    r"""(?:url\(\s*['"]?|@import\s+['"]?)(?:https?:)?//""", re.IGNORECASE
)
HTML_LOAD = re.compile(
    r"""<(?:script|img|iframe|embed|source|audio|video|object|link)\b[^>]*?\b(?:src|srcset|data|href)\s*=\s*["'](?:https?:)?//[^"']+""",
    re.IGNORECASE,
)
URL = re.compile(r"""(?:https?|wss?)://[^\s"'`)<>\\]+""")


class Refused(Exception):
    """A reason the build stops. Nothing is deployed in any case."""


def sha256_file(path: Path) -> str:
    return data_release.sha256_of(path)


def check_checksums(package: Path, sha256: str, sha256_file_path: Path | None) -> str:
    """The package must match the approved checksum and, when given, the one in the release's asset."""
    if not HEX.fullmatch(sha256):
        raise Refused("the approved checksum is not 64 lower-case hexadecimal digits")
    if not package.is_file():
        raise Refused(f"{package.name} does not exist")
    actual = sha256_file(package)
    if actual != sha256:
        raise Refused(
            f"{package.name} does not match the approved checksum (it is {actual})"
        )
    if sha256_file_path is not None:
        fields = sha256_file_path.read_text(encoding="utf-8").split()
        if (
            len(fields) != 2
            or not HEX.fullmatch(fields[0])
            or fields[1].lstrip("*") != package.name
        ):
            raise Refused(f"{sha256_file_path.name} is not '<sha256>  {package.name}'")
        if fields[0] != actual:
            raise Refused(
                f"{package.name} does not match the checksum in {sha256_file_path.name}"
            )
    return actual


def release_id_of(package: Path) -> str:
    match = re.fullmatch(r"data-(.+)\.tar\.zst", package.name)
    if not match or not data_release.RELEASE_ID.fullmatch(match.group(1)):
        raise Refused(f"{package.name} is not named data-<release id>.tar.zst")
    return match.group(1)


def unpack(package: Path, release_id: str, into: Path) -> Path:
    """Unpack, and return the folder of the one release inside. Writes a fresh ``current.json`` for it."""
    shutil.rmtree(into, ignore_errors=True)
    data_release.unpack_package(package, into)
    names = sorted(p.name for p in into.iterdir())
    if names != sorted(["current.json", release_id]):
        raise Refused(f"the package holds {names}, not current.json and {release_id}")
    folder = into / release_id
    manifest_path = folder / "manifest.json"
    if not manifest_path.is_file():
        raise Refused(f"{release_id}/manifest.json is missing")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("release_id") != release_id:
        raise Refused(
            f"the manifest is for {manifest.get('release_id')}, not {release_id}"
        )
    if manifest.get("synthetic") is not False:
        raise Refused(
            "the package holds a synthetic (fixture) release; it is never deployed"
        )
    if problems := release.verify_release(folder):
        raise Refused(f"the release does not match its manifest: {problems[:5]}")
    entry = folder / "entry.json"
    pointer = {
        "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
        "release_id": release_id,
        "synthetic": False,
        "manifest": f"{release_id}/manifest.json",
        "manifest_sha256": sha256_file(manifest_path),
        "entry": f"{release_id}/entry.json",
        "entry_sha256": sha256_file(entry) if entry.is_file() else None,
    }
    if pointer["entry_sha256"] is None:
        del pointer["entry"], pointer["entry_sha256"]
    contracts.validate("release-pointer", pointer)
    shipped = json.loads((into / "current.json").read_text(encoding="utf-8"))
    if shipped != pointer:
        raise Refused(f"the packaged current.json does not describe {release_id}")
    (into / "current.json").write_bytes(release.dumps(pointer, indent=2))
    return folder


def run(command: list[str], *, env: dict[str, str] | None = None) -> None:
    done = subprocess.run(command, cwd=REPO, env=env, check=False)
    if done.returncode != 0:
        raise Refused(f"`{' '.join(command)}` failed with exit code {done.returncode}")


def tool(name: str) -> str:
    found = shutil.which(name)
    if found is None:
        raise Refused(f"{name} is not installed")
    return found


def build_app(dist: Path) -> None:
    """A clean build for the Pages base path, into ``dist`` (the repository's own dist/)."""
    shutil.rmtree(dist, ignore_errors=True)
    env = {**os.environ, "AGRINEXUS_BASE": BASE}
    run([tool("npm"), "run", "build"], env=env)
    if not (dist / "index.html").is_file():
        raise Refused("the build wrote no dist/index.html")


def tree_files(root: Path) -> list[Path]:
    return sorted(
        (p for p in root.rglob("*") if p.is_file() or p.is_symlink()),
        key=lambda p: p.relative_to(root).as_posix(),
    )


def tree_checksum(root: Path) -> dict[str, object]:
    """SHA-256 of the list ``<file sha256>  <path>`` (what ``sha256sum`` prints, sorted by path)."""
    lines: list[str] = []
    total = 0
    files = tree_files(root)
    for path in files:
        total += path.stat().st_size
        lines.append(f"{sha256_file(path)}  {path.relative_to(root).as_posix()}\n")
    return {
        "sha256": hashlib.sha256("".join(lines).encode("utf-8")).hexdigest(),
        "files": len(files),
        "bytes": total,
    }


def site_shape_problems(dist: Path) -> list[str]:
    """What a Pages artefact cannot hold, or silently drops: links, and hidden files (not uploaded by default)."""
    found = []
    for path in dist.rglob("*"):
        rel = path.relative_to(dist).as_posix()
        if path.is_symlink():
            found.append(f"{rel} is a link (a Pages artefact cannot hold links)")
        elif any(part.startswith(".") for part in rel.split("/")):
            found.append(
                f"{rel} is a hidden file (the Pages artefact action leaves it out)"
            )
    return found


def external_runtime_problems(dist: Path) -> tuple[list[str], dict[str, object]]:
    """The built CSP names only the site itself, and no built file loads anything from another origin.

    Static, so a complement to the browser check of the live-smoke spec, which records every request.
    Plain links for readers (an ``<a href>`` or a URL in text) are not loads and are only counted.
    """
    problems: list[str] = []
    index = (dist / "index.html").read_text(encoding="utf-8")
    metas = re.findall(
        r"""<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*/?>""",
        index,
    )
    if len(metas) != 1:
        problems.append(
            f"index.html has {len(metas)} Content-Security-Policy elements, not 1"
        )
    else:
        directives = {}
        for part in metas[0].split(";"):
            name, *sources = part.split()
            directives[name] = sources
        for name in (
            "default-src",
            "script-src",
            "style-src",
            "connect-src",
            "worker-src",
            "object-src",
        ):
            if name not in directives:
                problems.append(f"the policy has no {name}")
        for name, sources in directives.items():
            problems += [
                f"{name} allows {s}" for s in sources if not SAFE_SOURCE.fullmatch(s)
            ]
            if name != "img-src":
                problems += [
                    f"{name} allows {s}" for s in sources if s in ("data:", "blob:")
                ]
        inline = re.findall(
            r"<script\b(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)</script>",
            index.replace("\r\n", "\n"),
        )
        expected = {
            f"'sha256-{base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()}'"
            for s in inline
        }
        if set(directives.get("script-src", [])) - {"'self'"} != expected:
            problems.append(
                "the script-src hashes are not those of the page's inline scripts"
            )
    links: dict[str, int] = {}
    for path in sorted(dist.rglob("*")):
        if not path.is_file() or path.suffix not in {".js", ".mjs", ".css", ".html"}:
            continue
        rel = path.relative_to(dist).as_posix()
        text = path.read_text(encoding="utf-8", errors="replace")
        for rule, pattern in (
            ("load call", LOAD_CALL),
            ("assignment", LOAD_ASSIGN),
            ("css", CSS_LOAD),
            ("html", HTML_LOAD),
        ):
            hit = pattern.search(text)
            if hit and not (rule == "html" and path.suffix != ".html"):
                problems.append(
                    f"{rel}: {rule} of another origin: {hit.group(0)[:100]!r}"
                )
        for url in URL.findall(text):
            host = url.split("/")[2]
            links[host] = links.get(host, 0) + 1
    return problems, {"urls_in_text_by_host": dict(sorted(links.items()))}


def tail(text: str, n: int = 12) -> str:
    return "\n".join(text.strip().splitlines()[-n:])


def capture(command: list[str]) -> tuple[bool, str]:
    env = {**os.environ, "AGRINEXUS_BASE": BASE}
    done = subprocess.run(
        command,
        cwd=REPO,
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    return done.returncode == 0, done.stdout + done.stderr


def gates(dist: Path, work: Path) -> list[dict[str, object]]:
    results: list[dict[str, object]] = []

    def record(name: str, ok: bool, detail: str) -> None:
        results.append({"gate": name, "passed": ok, "detail": detail})
        print(
            f"gate {'PASS' if ok else 'FAIL'}: {name}: {detail.splitlines()[-1] if detail else ''}",
            flush=True,
        )

    ok, out = capture([tool("node"), "scripts/check-dist.mjs", str(dist)])
    record("production allowlist, licences, and notices (check:dist)", ok, tail(out, 3))
    ok, out = capture([tool("node"), "scripts/size.mjs"])
    record("initial-shell size budget (npm run size)", ok, tail(out, 1))
    shape = site_shape_problems(dist)
    record(
        "the site can be a Pages artefact (no links, no hidden files)",
        not shape,
        "; ".join(shape[:5]) or "none found",
    )
    size = tree_checksum(dist)["bytes"]
    assert isinstance(size, int)
    within = size <= BUDGET_BYTES and size <= PAGES_LIMIT_BYTES
    record(
        "site size against the project budget and the Pages limit",
        within,
        f"{size / 1e6:.2f} MB; budget {BUDGET_BYTES / 1e6:.0f} MB; Pages limit {PAGES_LIMIT_BYTES / 1e6:.0f} MB",
    )
    ok, out = capture([sys.executable, "scripts/security_scan.py", "--dist", str(dist)])
    record("privacy and secrets scan of the built site", ok, tail(out, 2))
    problems, info = external_runtime_problems(dist)
    record(
        "no external runtime (CSP names only the site; no built file loads another origin)",
        not problems,
        "; ".join(problems[:5])
        or f"none found ({sum(info['urls_in_text_by_host'].values())} plain URLs in text, not loads)",  # type: ignore[union-attr]
    )
    (work / "external-urls.json").write_text(
        json.dumps(info, indent=1) + "\n", encoding="utf-8"
    )
    return results


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(
        description="Build and check the Pages site from an approved data package; deploys nothing."
    )
    p.add_argument(
        "--package", type=Path, required=True, help="data-<release id>.tar.zst"
    )
    p.add_argument("--sha256", required=True, help="the checksum the owner approved")
    p.add_argument(
        "--sha256-file",
        type=Path,
        help="the release's own data-<id>.tar.zst.sha256 asset",
    )
    p.add_argument(
        "--builds",
        type=int,
        choices=(1, 2),
        default=1,
        help="2: build twice from a clean dist/ and compare",
    )
    p.add_argument(
        "--work",
        type=Path,
        help="folder for the unpacked release (default: a temporary one)",
    )
    p.add_argument(
        "--summary",
        type=Path,
        help="append a Markdown summary to this file ($GITHUB_STEP_SUMMARY)",
    )
    p.add_argument("--result", type=Path, help="write the results as JSON to this file")
    args = p.parse_args(argv)
    started = time.monotonic()
    dist = DIST
    work = args.work or Path(tempfile.mkdtemp(prefix="deploy-build-"))
    work.mkdir(parents=True, exist_ok=True)
    result: dict[str, object] = {"deployed": False, "uploaded": False}
    try:
        package_sha = check_checksums(args.package, args.sha256, args.sha256_file)
        release_id = release_id_of(args.package)
        result |= {
            "release_id": release_id,
            "package_sha256": package_sha,
            "package_bytes": args.package.stat().st_size,
        }
        print(f"package {args.package.name} matches the approved checksum", flush=True)
        staged = work / "data"
        unpack(args.package, release_id, staged)
        trees = []
        for n in range(args.builds):
            build_app(dist)
            shutil.copytree(staged, dist / "data")
            trees.append(tree_checksum(dist))
            print(f"build {n + 1}: dist/ {trees[-1]}", flush=True)
        result["dist"] = trees[-1]
        result["builds"] = trees
        result["reproducible"] = (
            len({t["sha256"] for t in trees}) == 1 if len(trees) > 1 else None
        )
        if result["reproducible"] is False:
            raise Refused(
                f"two builds from a clean dist/ differ: {[t['sha256'] for t in trees]}"
            )
        result["gates"] = gates(dist, work)
        failed = [g["gate"] for g in result["gates"] if not g["passed"]]  # type: ignore[union-attr]
        if failed:
            raise Refused(f"gates failed: {failed}")
        result["passed"] = True
    except Refused as exc:
        result |= {"passed": False, "refused": str(exc)}
        print(f"REFUSED: {exc}", file=sys.stderr, flush=True)
    result["seconds"] = round(time.monotonic() - started, 1)
    if args.result:
        args.result.write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    if args.summary:
        with args.summary.open("a", encoding="utf-8", newline="\n") as out:
            out.write(summary(result))
    print(json.dumps(result, indent=1))
    sys.exit(0 if result.get("passed") else 1)


def summary(result: dict[str, object]) -> str:
    dist = result.get("dist") or {}
    lines = [
        "## Deploy build" + (" (passed)" if result.get("passed") else " (REFUSED)"),
        "",
        f"- Release: `{result.get('release_id')}`; package SHA-256 `{result.get('package_sha256')}`",
        f"- `dist/` tree SHA-256 `{dist.get('sha256')}` ({dist.get('files')} files, {dist.get('bytes')} bytes)",  # type: ignore[union-attr]
        f"- Two builds identical: {result.get('reproducible')}",
        "- Uploaded or deployed by this step: no",
    ]
    if result.get("refused"):
        lines.append(f"- **Refused:** {result['refused']}")
    for g in result.get("gates", []):  # type: ignore[union-attr]
        lines.append(
            f"- {'pass' if g['passed'] else '**FAIL**'}: {g['gate']}: {str(g['detail']).splitlines()[-1] if g['detail'] else ''}"
        )
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    main()
