"""NOTICE names every file that says it reuses an upstream project (D-07, M6-03)."""

import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PINNED = re.compile(r"ee36c4a|57f67c3|bc39137|91c7983")
TREES = ("src", "pipeline", "scripts", "recipes", "tests", "config")


def test_every_file_citing_an_upstream_commit_is_in_notice() -> None:
    notice = (ROOT / "NOTICE").read_text(encoding="utf-8")
    git = shutil.which("git")
    assert git is not None
    command = [git, "ls-files", "-z", *TREES]
    tracked = subprocess.run(command, cwd=ROOT, check=True, capture_output=True).stdout  # noqa: S603
    missing = []
    for name in tracked.decode("utf-8").split("\0"):
        # config/upstreams.yaml is the list of pins itself, not reused code.
        if not name or name in ("config/upstreams.yaml", "pipeline/tests/test_notice.py"):
            continue
        text = (ROOT / name).read_text(encoding="utf-8", errors="replace")
        if PINNED.search(text) and name not in notice:
            missing.append(name)
    assert missing == []
