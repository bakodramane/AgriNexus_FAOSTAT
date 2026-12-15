#!/usr/bin/env python3
"""Minimal secret scanner for tracked files (no network, no dependencies).

Ported from AgriClimate Explorer scripts/secret_scan.py (MIT) at
91c798385a7ac1ad943e9e23da0d4f5b237becd8. Changes: no path or suffix is skipped, file names are read
NUL-separated so that spaces survive, and undecodable bytes are replaced instead of skipping the file.

Usage: python scripts/secret_scan.py   -> exit 1 if a likely secret is found.
Complements, not replaces, dedicated scanners such as gitleaks or GitHub secret scanning.
scripts/security_scan.py adds more patterns, private data, a built dist/, and git history.
"""

from __future__ import annotations

import re
import subprocess
import sys

PATTERNS = {
    "AWS access key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "GitHub token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
    "Private key": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
    "Slack token": re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b"),
    "Google API key": re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b"),
    "Generic assignment": re.compile(
        r"(?i)\b(?:api[_-]?key|secret|token|password|passwd)\b\s*[:=]\s*['\"]?([A-Za-z0-9_\-/+=]{20,})"),
}


def main() -> int:
    listed = subprocess.run(["git", "ls-files", "-z"], capture_output=True, check=True).stdout  # noqa: S603,S607
    files = [name for name in listed.decode("utf-8").split("\0") if name]
    hits = []
    for f in files:
        try:
            with open(f, encoding="utf-8", errors="replace") as handle:
                text = handle.read()
        except OSError:
            continue
        for name, pat in PATTERNS.items():
            for m in pat.finditer(text):
                line = text.count("\n", 0, m.start()) + 1
                hits.append(f"{f}:{line}: possible {name}")
    for h in hits:
        print(h)
    print(f"secret scan: {len(files)} tracked files, {len(hits)} findings")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
