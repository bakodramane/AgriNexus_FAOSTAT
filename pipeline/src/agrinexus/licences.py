"""Licence register reader (R-DATA-04, R-REL-05).

Permission status comes from ``docs/LICENCE_REGISTER.md`` and nowhere else: a release may only cite a
licence id whose register row says ``cleared``. Rows cleared "for tests only" (the synthetic fixtures,
L-14) are allowed in synthetic releases and refused in real ones. ``config/licences.yaml`` adds the
licence name and citation template that the register's free-text columns cannot supply reliably.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

import yaml

from agrinexus.registry import CONFIG_DIR, REPO_ROOT

REGISTER = REPO_ROOT / "docs" / "LICENCE_REGISTER.md"
LICENCES_YAML = CONFIG_DIR / "licences.yaml"

_ROW = re.compile(r"^\|\s*(L-\d{2})\s*\|")
_STATUS = re.compile(r"`(cleared|pending|restricted)`")
STATUS_COLUMN = 6  # | ID | Dataset | Publisher | Claimed licence | Attribution | Status | ...


class LicenceError(ValueError):
    """A licence id is unknown, not cleared, or lacks a name or citation."""


@dataclass(frozen=True)
class Licence:
    licence_id: str
    licence: str
    citation: str
    permission_status: str  # cleared | pending | restricted
    tests_only: bool


def read_register(path: Path = REGISTER) -> dict[str, tuple[str, bool]]:
    """``{licence_id: (status, tests_only)}`` from the register's dataset table."""
    out: dict[str, tuple[str, bool]] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not _ROW.match(line):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) <= STATUS_COLUMN - 1:
            raise LicenceError(f"register row has too few columns: {line[:60]}")
        lid, status_cell = cells[0], cells[STATUS_COLUMN - 1]
        m = _STATUS.search(status_cell)
        if not m:
            raise LicenceError(f"{lid}: no status in register cell {status_cell!r}")
        if lid in out:
            raise LicenceError(f"{lid} appears twice in the licence register")
        out[lid] = (m.group(1), "tests only" in status_cell)
    if not out:
        raise LicenceError("no licence rows found in the register")
    return out


def load(register: Path = REGISTER, names: Path = LICENCES_YAML) -> dict[str, Licence]:
    statuses = read_register(register)
    raw = yaml.safe_load(names.read_text(encoding="utf-8"))
    out: dict[str, Licence] = {}
    for lid, entry in (raw.get("licences") or {}).items():
        if lid not in statuses:
            raise LicenceError(f"{lid} is in {names.name} but not in the licence register")
        status, tests_only = statuses[lid]
        out[lid] = Licence(lid, str(entry["licence"]), str(entry["citation"]), status, tests_only)
    return out


def require_publishable(licences: dict[str, Licence], licence_id: str, *, synthetic: bool) -> Licence:
    """The licence for a release source, or :class:`LicenceError` if it may not be published."""
    lic = licences.get(licence_id)
    if lic is None:
        raise LicenceError(f"{licence_id} has no name and citation in config/licences.yaml")
    if lic.permission_status != "cleared":
        raise LicenceError(f"{licence_id} is {lic.permission_status} in the licence register")
    if lic.tests_only and not synthetic:
        raise LicenceError(f"{licence_id} is cleared for tests only; a real release cannot use it")
    if synthetic and not lic.tests_only:
        raise LicenceError(f"a synthetic release must cite a tests-only licence, not {licence_id}")
    return lic
