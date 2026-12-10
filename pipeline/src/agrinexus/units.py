"""Units register ``config/units.yaml`` (M2-02, M2-03; R-DATA-11, R-DATA-12).

Each published Unit string has EN/FR labels, a ``base`` and ``multiplier`` (a stored value times the
multiplier is in the base unit), a ``kind`` (how values may be combined), and a default display
precision. Display conversions are derived from the bases: a value may be shown in another registered unit
with the same base, by the exact, reversible factor ``multiplier(from) / multiplier(to)``. Nothing is ever
stored converted.
"""

from __future__ import annotations

import json
from fractions import Fraction
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator

from agrinexus import registry

UNITS_PATH = registry.CONFIG_DIR / "units.yaml"
SCHEMA_PATH = registry.CONFIG_DIR / "units.schema.json"
ADDITIVE_KINDS = frozenset({"quantity", "count", "area", "currency"})


class UnitsError(ValueError):
    """The units register breaks its schema or its own rules."""


def load(path: Path | None = None) -> dict[str, dict[str, Any]]:
    """Published Unit string -> its register entry. Raises :class:`UnitsError` listing every problem."""
    raw = yaml.safe_load((path or UNITS_PATH).read_text(encoding="utf-8"))
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    problems = [
        f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}"
        for e in Draft202012Validator(schema).iter_errors(raw)
    ]
    table = {str(k): dict(v) for k, v in ((raw or {}).get("units") or {}).items()} if not problems else {}
    kinds: dict[str, set[str]] = {}
    for u in table.values():
        kinds.setdefault(u["base"], set()).add(u["kind"])
    for base, found in sorted(kinds.items()):
        if len(found) > 1:
            problems.append(f"units with base {base!r} have different kinds {sorted(found)}")
    for code, u in table.items():
        if u["base"] in table and table[u["base"]]["multiplier"] != 1:
            problems.append(f"{code}: its base {u['base']!r} is registered with a multiplier other than 1")
    if problems:
        raise UnitsError("config/units.yaml breaks the units rules:\n" + "\n".join(problems))
    return table


def factor(table: dict[str, dict[str, Any]], from_code: str, to_code: str) -> Fraction:
    """Exact factor from a stored value in ``from_code`` to ``to_code``; refuses different bases."""
    a, b = table[from_code], table[to_code]
    if a["base"] != b["base"]:
        raise UnitsError(f"{from_code!r} and {to_code!r} have different bases; they are never converted")
    return Fraction(str(a["multiplier"])) / Fraction(str(b["multiplier"]))


def display_units(table: dict[str, dict[str, Any]], code: str) -> list[dict[str, Any]]:
    """Contract ``display_units`` for a series stored in ``code``: other units of the same base."""
    if code not in table:
        return []
    out = []
    for other, u in sorted(table.items(), key=lambda kv: (Fraction(str(kv[1]["multiplier"])), kv[0])):
        if other == code or u["base"] != table[code]["base"]:
            continue
        f = factor(table, code, other)
        out.append({"code": other, "label": dict(u["label"]), "factor": float(f)})
    return out
