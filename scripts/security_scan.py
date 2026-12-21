#!/usr/bin/env python3
"""Secret and private-data scan (R-SEC-03, R-PACK-02, P-PL-08; docs/SECURITY.md). Standard library only.

    python scripts/security_scan.py                  # every tracked file
    python scripts/security_scan.py --dist dist      # and every file of a built site
    python scripts/security_scan.py --history        # every line ever added, counts only

Exit 0: clean. Exit 1: findings. A finding names the file, line, and rule, never the value.

Looks for: secrets (the patterns of scripts/secret_scan.py, more token and key shapes, credential and
key files); private data (home-directory paths, email addresses, this machine's user and host names,
anything but hardware fields under a JSON `host` key); and, in fixtures/, column or key names that
suggest microdata or coordinates, and files whose contents cannot be read.

A false positive is excused only in scripts/security_scan_allowlist.json, by file, rule, and the
SHA-256 of the matched text, with a reason. `--hashes` prints those hashes; do not use it in CI logs.
The same file lists public email addresses and published credit lines that contain a name.
"""

from __future__ import annotations

import argparse
import contextlib
import csv
import fnmatch
import getpass
import hashlib
import io
import json
import os
import re
import socket
import subprocess
import sys
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from secret_scan import PATTERNS as UPSTREAM_PATTERNS

ALLOWLIST = Path(__file__).resolve().with_name("security_scan_allowlist.json")


@dataclass(frozen=True)
class Rule:
    name: str
    pattern: re.Pattern[str]
    # A lower-case substring every match contains, to skip large files cheaply; "" for none.
    needle: str = ""
    group: int = 0


def _rule(name: str, pattern: str, needle: str = "", group: int = 0) -> Rule:
    return Rule(name, re.compile(pattern), needle, group)


SECRET_RULES = [
    *(Rule(name, pattern) for name, pattern in UPSTREAM_PATTERNS.items()),
    _rule(
        "Private key block",
        r"-----BEGIN (?:ENCRYPTED |PGP )?PRIVATE KEY(?: BLOCK)?-----",
        "private key",
    ),
    _rule("AWS temporary key", r"\bASIA[0-9A-Z]{16}\b", "asia"),
    _rule("GitHub fine-grained token", r"\bgithub_pat_[A-Za-z0-9_]{22,}", "github_pat_"),
    _rule("GitLab token", r"\bglpat-[A-Za-z0-9_\-]{20,}", "glpat-"),
    _rule("Google OAuth secret", r"\bGOCSPX-[A-Za-z0-9_\-]{20,}", "gocspx-"),
    _rule("Stripe live key", r"\b[rs]k_live_[A-Za-z0-9]{16,}", "k_live_"),
    _rule("AI service key", r"\bsk-(?:ant-|proj-)?[A-Za-z0-9_\-]{32,}", "sk-"),
    _rule("npm token", r"\bnpm_[A-Za-z0-9]{36}\b", "npm_"),
    _rule("npm registry auth", r"_authToken\s*=\s*(?!\$\{)\S{8,}", "_authtoken"),
    _rule("JSON web token", r"\beyJ[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}", "eyj"),
    _rule("Bearer token", r"(?i)\bbearer\s+([A-Za-z0-9._\-+/=]{20,})", "bearer", 1),
    # The FAOSTAT API credentials (docs/SECURITY.md): the names are fine, a literal value after them is not. A
    # reference such as ${{ secrets.X }}, $X, ${X}, <placeholder>, or an empty value is not a value.
    _rule(
        "FAOSTAT API credential",
        r"\bFAOSTAT_(?:USERNAME|PASSWORD)\b['\"]?\s*[:=]\s*['\"]?(?![\s$<'\"{(]|\.\.\.|\*\*\*)([^\s'\"]{3,})",
        "faostat_",
        1,
    ),
    _rule("Password in a URL", r"\b[a-z][a-z0-9+.\-]{1,20}://[^/\s:@'\"<>{}]+:[^/\s:@'\"<>{}$]+@", "://"),
    _rule("Storage account key", r"AccountKey=[A-Za-z0-9+/=]{40,}", "accountkey="),
    # Names such as client_secret or aws_secret_access_key, which the upstream word boundary misses.
    _rule(
        "Quoted credential",
        r"(?i)(?:api[_-]?key|secret|token|passw(?:or)?d|access[_-]?key)[A-Za-z0-9_]{0,30}"
        r"['\"]?\s*[:=]\s*['\"]([A-Za-z0-9_\-/+=.]{16,})['\"]",
        "",
        1,
    ),
]

PRIVATE_RULES = [
    # Also the JSON-escaped form with doubled backslashes.
    _rule("Windows home path", r"(?i)\b[a-z]:(?:\\{1,2}|/)users(?:\\{1,2}|/)[A-Za-z0-9._\-]+", "users"),
    _rule("Unix home path", r"(?<![\w.\-~])/(?:home|Users)/[A-Za-z0-9._\-]+", "/"),
    _rule("Git Bash home path", r"(?i)(?<![\w.\-])/[a-z]/users/[A-Za-z0-9._\-]+", "/users/"),
    _rule(
        "Email address",
        r"(?<![A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]{1,64}@[A-Za-z0-9\-]{1,63}(?:\.[A-Za-z0-9\-]{1,63}){0,8}"
        r"\.[A-Za-z]{2,24}\b",
        "@",
    ),
]

# Domains reserved for documentation and tests (RFC 2606, RFC 6761).
RESERVED_DOMAIN = re.compile(r"(?i)(?:^|\.)(?:example\.(?:com|org|net)|example|invalid|test|localhost)$")
CREDENTIAL_FILE = re.compile(
    r"(?i)(?:^|/)(?:\.env(?:\.(?!example$)[^/]*)?|id_(?:rsa|dsa|ecdsa|ed25519)|[^/]*\.(?:pem|key|p12|pfx|keystore))$"
)
# R-PACK-02: microdata, survey design identifiers, contributor shares, and coordinates.
MICRODATA_COLUMN = re.compile(
    r"(?i)^(?:lat|lon|lng|long|latitude|longitude|gps.*|.+_(?:lat|lon|lng|latitude|longitude)|"
    r"(?:household|hh|person|individual|child|national|cluster|ea)_?id|respondent.*|interview(?:er)?_?.*|"
    r"psu|stratum|strata|enumeration_?area.*|(?:survey|sampling)_?weight|birth_?date|date_of_birth|dob|"
    r"phone.*|contributor.*)$"
)
# What scripts/perf.mjs records about the machine: hardware and software, never its name or user.
HOST_FIELDS = {"platform", "os", "cpu", "cores", "memoryGiB", "webglRenderer"}
GENERIC_NAMES = {
    "",
    "root",
    "admin",
    "administrator",
    "user",
    "users",
    "runner",
    "runneradmin",
    "ubuntu",
    "localhost",
}


@dataclass(frozen=True)
class Finding:
    path: str
    line: int
    rule: str
    value: str

    @property
    def digest(self) -> str:
        return hashlib.sha256(self.value.encode("utf-8")).hexdigest()


def local_name_rules() -> list[Rule]:
    """This machine's user and host names, so that they cannot slip into a committed file."""
    names = {os.environ.get(k, "") for k in ("USERNAME", "USER", "COMPUTERNAME", "HOSTNAME")}
    names.add(socket.gethostname())
    with contextlib.suppress(OSError, KeyError):
        names.add(getpass.getuser())
    wanted = sorted(n for n in names if len(n) >= 4 and n.lower() not in GENERIC_NAMES)
    return [
        _rule(LOCAL_NAME, rf"(?i)(?<![A-Za-z0-9]){re.escape(n)}(?![A-Za-z0-9])", n.lower()) for n in wanted
    ]


LOCAL_NAME = "This machine's user or host name"


class Allowlist:
    def __init__(self, document: dict) -> None:
        self.emails = {e["address"].lower() for e in document.get("emails", [])}
        self.findings = document.get("findings", [])
        credits = document.get("published_names", [])
        self.published_names = [e["name"] for e in credits]
        for entry in [*document.get("emails", []), *credits, *self.findings]:
            if not entry.get("reason", "").strip():
                raise ValueError("every allowlist entry needs a reason")
        self.used: set[int] = set()

    @classmethod
    def load(cls, path: Path) -> Allowlist:
        return cls(json.loads(path.read_text(encoding="utf-8")) if path.exists() else {})

    def excuses(self, finding: Finding) -> bool:
        if finding.rule == "Email address":
            address = finding.value.lower()
            if address in self.emails or RESERVED_DOMAIN.search(address.rsplit("@", 1)[1]):
                return True
        for i, entry in enumerate(self.findings):
            if (
                entry["rule"] == finding.rule
                and entry["sha256"] == finding.digest
                and fnmatch.fnmatchcase(finding.path, entry["path"])
            ):
                self.used.add(i)
                return True
        return False


def match_text(
    path: str, text: str, rules: Iterable[Rule], published: Iterable[str] = ()
) -> Iterator[Finding]:
    lowered = text.lower()
    credited = text
    for name in published:
        credited = credited.replace(name, "-" * len(name))
    for rule in rules:
        if rule.needle and rule.needle not in lowered:
            continue
        searched = credited if rule.name == LOCAL_NAME else text
        for m in rule.pattern.finditer(searched):
            yield Finding(path, searched.count("\n", 0, m.start()) + 1, rule.name, m[rule.group])


def _keys(node: object) -> Iterator[str]:
    if isinstance(node, dict):
        for key, value in node.items():
            yield str(key)
            yield from _keys(value)
    elif isinstance(node, list):
        for value in node:
            yield from _keys(value)


def structure_findings(path: str, data: bytes, text: str) -> Iterator[Finding]:
    """Checks on a file as a whole: its name, a JSON `host` key, and fixture columns."""
    if CREDENTIAL_FILE.search(path):
        yield Finding(path, 0, "Credential or key file", path)
    fixture = path.startswith("fixtures/")
    if fixture and b"\0" in data:
        yield Finding(path, 0, "Fixture that cannot be read", path)
        return
    suffix = path.rsplit(".", 1)[-1].lower()
    columns: list[str] = []
    if suffix in {"json", "geojson"} and (fixture or '"host"' in text):
        try:
            document = json.loads(text.lstrip("﻿"))
        except ValueError:
            return
        host = document.get("host") if isinstance(document, dict) else None
        if isinstance(host, str) and host:
            yield Finding(path, 0, "Name in a host field", host)
        elif isinstance(host, dict):
            for key in sorted(set(host) - HOST_FIELDS):
                yield Finding(path, 0, "Name in a host field", f"{key}={host[key]}")
        if fixture:
            columns = sorted(set(_keys(document)))
    elif fixture and suffix in {"csv", "tsv"}:
        header = next(
            csv.reader(io.StringIO(text.lstrip("﻿")), delimiter="\t" if suffix == "tsv" else ","), []
        )
        columns = [name.strip() for name in header]
    for name in columns:
        if MICRODATA_COLUMN.match(name.replace(" ", "_")):
            yield Finding(path, 1, "Microdata or coordinate column in a fixture", name)


def scan_file(path: str, data: bytes, rules: list[Rule], published: Iterable[str] = ()) -> Iterator[Finding]:
    text = data.decode("utf-8", errors="replace")
    yield from match_text(path, path, rules)
    yield from match_text(path, text, rules, published)
    yield from structure_findings(path, data, text)


def git(root: Path, *args: str) -> bytes:
    return subprocess.run(["git", *args], cwd=root, capture_output=True, check=True).stdout  # noqa: S603,S607


def tracked_files(root: Path) -> list[tuple[str, Path]]:
    names = git(root, "ls-files", "-z").decode("utf-8").split("\0")
    return [(n, root / n) for n in names if n and (root / n).is_file()]


def built_files(dist: Path) -> list[tuple[str, Path]]:
    return [(f"dist/{p.relative_to(dist).as_posix()}", p) for p in sorted(dist.rglob("*")) if p.is_file()]


def added_text(root: Path) -> Iterator[tuple[str, str]]:
    """(path, the lines one commit added to it) for every commit of every ref."""
    log = git(
        root,
        "log",
        "--all",
        "--no-color",
        "--no-textconv",
        "--text",
        "-p",
        "-U0",
        "-m",
        "--format=commit %H%n%B",
    )
    path, lines, header = "(commit message)", [], True
    for line in log.decode("utf-8", errors="replace").split("\n"):
        if line.startswith(("commit ", "diff --git ")):
            if lines:
                yield path, "\n".join(lines)
            header = line.startswith("diff --git ")
            path, lines = ("(diff header)" if header else "(commit message)"), []
        elif header and line.startswith("+++ "):
            path = line[6:] if line.startswith("+++ b/") else line[4:]
        elif header and line.startswith("@@"):
            header = False
        elif not header and (path == "(commit message)" or line.startswith("+")):
            lines.append(line[1:] if path != "(commit message)" else line)
    if lines:
        yield path, "\n".join(lines)


def scan_history(root: Path, rules: list[Rule], allow: Allowlist, locations: bool) -> int:
    found: dict[str, list[Finding]] = {}
    commits = git(root, "rev-list", "--all", "--count").decode().strip()
    for path, text in added_text(root):
        for finding in [
            *match_text(path, path, rules),
            *match_text(path, text, rules, allow.published_names),
        ]:
            if not allow.excuses(finding):
                found.setdefault(finding.rule, []).append(finding)
    people = git(root, "log", "--all", "--format=%ae%n%ce").decode("utf-8", errors="replace").split()
    others = {
        a.lower() for a in people if not allow.excuses(Finding("(commit metadata)", 0, "Email address", a))
    }
    print(f"history scan: {commits} commits")
    for rule, hits in sorted(found.items()):
        values, paths = {h.value for h in hits}, sorted({h.path for h in hits})
        print(f"  {rule}: {len(hits)} added lines, {len(values)} distinct values, {len(paths)} files")
        if locations:
            for path in paths:
                print(f"    {path}")
    total = sum(len(v) for v in found.values())
    print(f"history scan: {total} findings in file contents and messages")
    print(
        f"history scan: {len(others)} author or committer addresses outside the allowlist (commit metadata)"
    )
    return 1 if total else 0


def main(argv: list[str] | None = None, root: Path | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--dist", type=Path, help="also scan every file of this built site")
    parser.add_argument("--history", action="store_true", help="scan git history instead; counts only")
    parser.add_argument(
        "--locations", action="store_true", help="with --history, list the files (never values)"
    )
    parser.add_argument(
        "--hashes", action="store_true", help="print the hash of each finding, for the allowlist"
    )
    parser.add_argument("--allowlist", type=Path, default=ALLOWLIST)
    args = parser.parse_args(argv)
    root = root or Path(git(Path.cwd(), "rev-parse", "--show-toplevel").decode().strip())
    allow = Allowlist.load(args.allowlist)
    rules = [*SECRET_RULES, *PRIVATE_RULES, *local_name_rules()]
    if args.history:
        return scan_history(root, rules, allow, args.locations)

    files = tracked_files(root)
    tracked = len(files)
    if args.dist:
        if not (args.dist / "index.html").is_file():
            print(f"security scan: {args.dist}/index.html not found; build first", file=sys.stderr)
            return 2
        files += built_files(args.dist)
    findings: set[Finding] = set()
    for name, path in files:
        data = path.read_bytes()
        findings.update(
            f for f in scan_file(name, data, rules, allow.published_names) if not allow.excuses(f)
        )
    for f in sorted(findings, key=lambda f: (f.path, f.line, f.rule, f.value)):
        print(f"{f.path}:{f.line}: possible {f.rule}" + (f"  sha256={f.digest}" if args.hashes else ""))
    # An entry that excuses nothing is out of date. Built-site entries need --dist to be seen, and the
    # machine-name rule depends on where the scan runs.
    stale = [
        e
        for i, e in enumerate(allow.findings)
        if i not in allow.used
        and (args.dist or not e["path"].startswith("dist/"))
        and e["rule"] != LOCAL_NAME
    ]
    for entry in stale:
        print(f"unused allowlist entry: {entry['path']}: {entry['rule']}")
    built = f", {len(files) - tracked} built files" if args.dist else ""
    print(f"security scan: {tracked} tracked files{built}, {len(findings)} findings")
    return 1 if findings or stale else 0


if __name__ == "__main__":
    sys.exit(main())
