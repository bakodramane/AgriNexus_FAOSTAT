"""French spacing and apostrophes outside the message dictionaries (R-UX-07, P-SH-10).

tests/unit/i18n/messages.test.ts checks the app's French dictionary; this applies the same rule, with the
same exception list, to the French text in config/*.yaml (which reaches releases) and in src/core.
config/series/ and config/releases/ are not covered yet (docs/PROJECT_STATUS.md, M6-02).
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from pathlib import Path

import pytest
import yaml

REPO = Path(__file__).resolve().parents[2]
NNBSP = "\u202f"
EXCEPTIONS = [
    (re.compile(e["pattern"]), e["placeholder"])
    for e in json.loads(
        (REPO / "tests" / "unit" / "i18n" / "french-typography-exceptions.json").read_text(encoding="utf-8")
    )
]
CONFIG = sorted((REPO / "config").glob("*.yaml"))
# A `fr:` property given as a string literal: the shape of every French string in src/core.
TS_FRENCH = re.compile(r"""\bfr:\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`)""")


def issues(text: str) -> list[str]:
    """The rule of `frenchTypographyIssues` in messages.test.ts."""
    for pattern, placeholder in EXCEPTIONS:
        text = pattern.sub(placeholder, text)
    found = [f"before {m[2]!r}" for m in re.finditer(r"(.?)([:;!?])", text) if m[1] != NNBSP]
    found += ["after '«'" for m in re.finditer(r"«(.?)", text) if m[1] != NNBSP]
    found += ["before '»'" for m in re.finditer(r"(.?)»", text) if m[1] != NNBSP]
    if "'" in text:
        found.append("straight apostrophe")
    if re.search(" [\u00a0\u202f]|[\u00a0\u202f] ", text):
        found.append("doubled space")
    return found


def strings(node: object, path: str = "", french: bool = False) -> Iterator[tuple[str, str]]:
    """Every string under a `fr` or `*_fr` key."""
    if isinstance(node, dict):
        for key, value in node.items():
            yield from strings(value, f"{path}.{key}", french or str(key) == "fr" or str(key).endswith("_fr"))
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from strings(value, f"{path}[{i}]", french)
    elif french and isinstance(node, str):
        yield path, node


def literals(source: str) -> Iterator[str]:
    for match in TS_FRENCH.finditer(source):
        raw = next(g for g in match.groups() if g is not None)
        raw = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), raw)
        yield re.sub(r"\\(.)", r"\1", raw)


@pytest.mark.parametrize(
    ("text", "count"),
    [
        ("Note : texte", 1),
        ("Note: texte", 1),
        ("aucune ; donc", 1),
        ("« texte\u202f»", 1),
        ("l'eau", 1),
        ("Note\u202f: «\u202ftexte\u202f»\u202f; https://x.org/a?b=1 à 10:30 m49:854 {{n}}", 0),
    ],
)
def test_the_checker_matches_the_dictionary_rule(text: str, count: int):
    assert len(issues(text)) == count


@pytest.mark.parametrize("path", CONFIG, ids=lambda p: p.name)
def test_french_in_config(path: Path):
    found = list(strings(yaml.safe_load(path.read_text(encoding="utf-8"))))
    assert [(where, issues(text)) for where, text in found if issues(text)] == []


def test_french_in_core():
    found = [
        (path.relative_to(REPO).as_posix(), text)
        for path in sorted((REPO / "src" / "core").rglob("*.ts"))
        for text in literals(path.read_text(encoding="utf-8"))
    ]
    # The reviewed trade notes alone are five: an extractor that finds nothing must not pass.
    assert sum(path.endswith("reviewedLinks.ts") for path, _ in found) >= 5
    assert [(where, text, issues(text)) for where, text in found if issues(text)] == []


def test_config_has_french_to_check():
    assert sum(len(list(strings(yaml.safe_load(p.read_text(encoding="utf-8"))))) for p in CONFIG) > 300
