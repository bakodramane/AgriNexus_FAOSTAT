#!/usr/bin/env python3
"""The data-release workflow's steps, for the workflow and for a local dry run (M6-06, docs/RELEASING.md).

    uv run --project pipeline python scripts/data_release.py --dry-run --work DIR \
        --release-id ID --config config/releases/ID.yaml [--cached --data-dir DIR] [--previous PATH]
    uv run --project pipeline python scripts/data_release.py --dry-run --work DIR --fixtures

Steps, in order: guard, discover, fetch, verify, build, stage (check:dist), package (archive, source lock,
change log). ``--step`` runs one. A step that fails stops the run. **The script never uploads anything**: only
the workflow's separate job can create a draft release. The staging step needs a built ``dist/``
(``npm run build``). Fixtures are synthetic, so their run is expected to stop at the staging step.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

import yaml
from agrinexus import (
    cli,
    data_release,
    faostat,
    inputs,
    registry,
    release,
    release_diff,
)

REPO = Path(__file__).resolve().parents[1]
STEPS = ("guard", "discover", "fetch", "verify", "build", "stage", "package")


def fail(message: str) -> None:
    raise SystemExit(f"data release stopped: {message}")


def agrinexus(*args: str) -> None:
    print("+ agrinexus " + " ".join(args), flush=True)
    if (code := cli.main(list(args))) != 0:
        fail(f"`agrinexus {' '.join(args[:2])}` exited {code}")


def peak_memory_bytes() -> int | None:
    """Peak resident memory of this process, or ``None`` when the system does not say."""
    if sys.platform == "win32":
        import ctypes
        from ctypes import wintypes

        class Counters(ctypes.Structure):
            _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD)] + [
                (name, ctypes.c_size_t)
                for name in (
                    "PeakWorkingSetSize",
                    "WorkingSetSize",
                    "a",
                    "b",
                    "c",
                    "d",
                    "e",
                    "f",
                )
            ]

        counters = Counters(cb=ctypes.sizeof(Counters))
        kernel = ctypes.WinDLL("kernel32")
        kernel.GetCurrentProcess.restype = wintypes.HANDLE
        query = ctypes.WinDLL("psapi").GetProcessMemoryInfo
        query.argtypes = [wintypes.HANDLE, ctypes.POINTER(Counters), wintypes.DWORD]
        if not query(kernel.GetCurrentProcess(), ctypes.byref(counters), counters.cb):
            return None
        return int(counters.PeakWorkingSetSize)
    import resource

    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * (
        1 if sys.platform == "darwin" else 1024
    )


class Run:
    def __init__(self, args: argparse.Namespace) -> None:
        self.args = args
        self.work: Path = args.work.resolve()
        self.releases = self.work / "releases"
        self.stage_dir = self.work / "stage" / "dist"
        self.marker = self.work / "stage" / "checked.json"
        self.out = self.work / "out"
        self.data_dir: Path = args.data_dir or faostat.default_data_dir()
        self.release_id: str = "fixture-0001" if args.fixtures else args.release_id
        self.config: Path | None = (
            None if args.fixtures else (REPO / args.config).resolve()
        )
        self.cfg: dict = {}

    @property
    def release_dir(self) -> Path:
        return self.releases / self.release_id

    def read_config(self) -> None:
        if self.config is not None and not self.cfg:
            self.cfg = yaml.safe_load(self.config.read_text(encoding="utf-8"))

    def guard(self) -> None:
        if self.config is None:
            return  # fixtures: the staging step refuses them
        relative = (
            self.config.relative_to(REPO).as_posix()
            if self.config.is_relative_to(REPO)
            else ""
        )
        if (
            not data_release.CONFIG_PATH.fullmatch(relative)
            or not self.config.is_file()
        ):
            fail("--config must be a file in config/releases/")
        if problems := data_release.config_problems(self.config, self.release_id):
            fail("this config may not be published:\n  - " + "\n  - ".join(problems))

    def discover(self) -> None:
        agrinexus("sources")
        if not (self.args.fixtures or self.args.cached):
            agrinexus(
                "fetch", "faostat", "--catalogue", "--data-dir", str(self.data_dir)
            )

    def fetch(self) -> None:
        if self.args.fixtures or self.args.cached:
            print("fetch: skipped; using the files already there", flush=True)
            return
        self.read_config()
        data = ["--data-dir", str(self.data_dir)]
        domains = [x for d in self.cfg["domains"] for x in ("--domain", str(d))]
        agrinexus("fetch", "faostat", *domains, *data)
        agrinexus("fetch", "faostat", *domains, "--labels", "fr", *data)
        if self.cfg.get("boundaries"):
            agrinexus("fetch", "boundaries", *data)
        for source in self.cfg.get("sdmx_sources") or []:
            agrinexus("fetch", str(source), *data)

    def verify(self) -> None:
        """Each selected domain's files against the series register: layout, codes, units, periods."""
        if self.args.fixtures:
            agrinexus("series")
            return
        self.read_config()
        domains = [str(d) for d in self.cfg["domains"]]
        domains += [
            registry.sdmx(source_id=str(s)).dataflow
            for s in self.cfg.get("sdmx_sources") or []
        ]
        wanted = [x for d in domains for x in ("--domain", d)]
        report = str(self.work / "series-verify.json")
        agrinexus(
            "series",
            "--verify",
            *wanted,
            "--data-dir",
            str(self.data_dir),
            "--out",
            report,
        )

    def build(self) -> None:
        if self.release_dir.exists():
            fail(
                "the work folder already holds this release; use an empty --work folder"
            )
        self.releases.mkdir(parents=True, exist_ok=True)
        commit = cli._git_commit()
        if self.config is None:
            result = inputs.build_fixture_release(
                self.releases, repository_commit=commit
            )
        else:
            result = inputs.build_real_release(
                self.config, self.releases, self.data_dir, repository_commit=commit
            )
        print(inputs.summary(result), flush=True)
        if not result.ok:
            fail("the build reported errors; nothing was written")
        if problems := release.verify_release(self.release_dir):
            fail(f"the written release does not match its manifest: {problems[:5]}")

    def stage(self) -> None:
        """The built app with this release as its data, then the production gate (check:dist)."""
        if not (REPO / "dist" / "index.html").is_file():
            fail("dist/index.html is missing; run `npm run build` first")
        self.marker.unlink(missing_ok=True)
        shutil.rmtree(self.stage_dir, ignore_errors=True)
        shutil.copytree(
            REPO / "dist", self.stage_dir, ignore=shutil.ignore_patterns("data")
        )
        data = self.stage_dir / "data"
        shutil.copytree(self.release_dir, data / self.release_id)
        shutil.copy2(self.releases / "current.json", data / "current.json")
        node = shutil.which("node")
        if node is None:
            fail("node is not installed")
        done = subprocess.run(
            [node, "scripts/check-dist.mjs", str(self.stage_dir)], cwd=REPO, check=False
        )
        if done.returncode != 0:
            fail("check:dist refused the staged release; nothing is packaged")
        checked = {
            "manifest_sha256": data_release.sha256_of(
                self.release_dir / "manifest.json"
            )
        }
        self.marker.write_text(json.dumps(checked), encoding="utf-8")

    def package(self) -> None:
        if self.config is None:
            fail("a synthetic release is never packaged")
        manifest_path = self.release_dir / "manifest.json"
        passed = (
            json.loads(self.marker.read_text(encoding="utf-8"))
            if self.marker.is_file()
            else {}
        )
        if passed.get("manifest_sha256") != data_release.sha256_of(manifest_path):
            fail("this release has not passed the staging step")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        shutil.rmtree(self.out, ignore_errors=True)
        package = data_release.write_package(
            self.stage_dir / "data",
            self.out / f"data-{self.release_id}.tar.zst",
            mtime=manifest["build"]["source_date_epoch"],
        )
        (self.out / f"{package['name']}.sha256").write_text(
            f"{package['sha256']}  {package['name']}\n", encoding="utf-8", newline="\n"
        )
        data_release.write_lock(
            self.out / f"source-lock-{self.release_id}.json",
            release_dir=self.release_dir,
            data_dir=self.data_dir,
            config=self.config,
            package=package,
            git_commit=cli._git_commit(),
        )
        previous, label = self.previous()
        found = release_diff.diff(
            self.release_dir, previous, previous_label=label, package=package
        )
        release_diff.write(found, self.out)
        print(
            json.dumps({"package": package, "compared": found["compared"]}), flush=True
        )

    def previous(self) -> tuple[Path | None, str | None]:
        given: Path | None = self.args.previous
        if given is None:
            return None, None
        if not given.exists():
            fail("--previous does not exist")
        if not given.name.endswith(".tar.zst"):
            return given, self.args.previous_label
        into = self.work / "previous"
        shutil.rmtree(into, ignore_errors=True)
        data_release.unpack_package(given, into)
        found = [p.parent for p in into.glob("*/manifest.json")]
        if len(found) != 1:
            fail(f"{given.name} does not hold exactly one release")
        return found[0], self.args.previous_label or f"package {given.name}"


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(description="The data-release steps; uploads nothing.")
    p.add_argument("--release-id")
    p.add_argument("--config", help="path in the repository, config/releases/<id>.yaml")
    p.add_argument(
        "--work", type=Path, required=True, help="folder for the build and its outputs"
    )
    p.add_argument(
        "--data-dir",
        type=Path,
        help="fetched files (default: AGRINEXUS_DATA_DIR or ./data)",
    )
    p.add_argument(
        "--cached",
        action="store_true",
        help="fetch nothing; use the files in --data-dir",
    )
    p.add_argument(
        "--fixtures",
        action="store_true",
        help="synthetic fixtures (stops at check:dist)",
    )
    p.add_argument(
        "--previous",
        type=Path,
        help="earlier release: directory, manifest.json, or .tar.zst",
    )
    p.add_argument("--previous-label")
    p.add_argument(
        "--step", action="append", choices=STEPS, help="run only this step (repeatable)"
    )
    p.add_argument(
        "--dry-run",
        action="store_true",
        required=True,
        help="required: this script writes to --work and uploads nothing",
    )
    args = p.parse_args(argv)
    if not args.fixtures and not (args.release_id and args.config):
        p.error("--release-id and --config are required without --fixtures")
    run = Run(args)
    run.work.mkdir(parents=True, exist_ok=True)
    record = run.work / "timings.json"
    for step in args.step or STEPS:
        started = time.monotonic()
        print(f"== {step}", flush=True)
        try:
            getattr(run, step)()
        except data_release.Refused as exc:
            fail(str(exc))
        seen = (
            json.loads(record.read_text(encoding="utf-8")) if record.is_file() else {}
        )
        seconds = round(time.monotonic() - started, 1)
        seen[step] = {"seconds": seconds, "peak_memory_bytes": peak_memory_bytes()}
        record.write_text(json.dumps(seen, indent=1), encoding="utf-8")
        print(f"== {step} done in {seconds} s", flush=True)


if __name__ == "__main__":
    main()
