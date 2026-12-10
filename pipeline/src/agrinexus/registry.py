"""Source register (R-DATA-03): ``config/sources.yaml`` validated against ``config/sources.schema.json``."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator, FormatChecker

REPO_ROOT = Path(__file__).resolve().parents[3]
CONFIG_DIR = REPO_ROOT / "config"
DATA_FILE_SUFFIX = "All_Data_(Normalized).csv"


class RegistryError(ValueError):
    """The source register is malformed or refers to something it does not define."""


@dataclass(frozen=True)
class Limits:
    max_download_bytes: int
    max_uncompressed_bytes: int
    max_member_bytes: int
    max_compression_ratio: float
    max_members: int


@dataclass(frozen=True)
class FaostatDomain:
    code: str
    title: str
    licence: str
    file: str
    members: tuple[str, ...] | None
    columns: tuple[str, ...] | None
    inspected: str | None

    @property
    def prefix(self) -> str:
        """Member-name prefix, e.g. ``Production_Crops_Livestock_E_``."""
        return self.file.removesuffix("All_Data_(Normalized).zip")

    @property
    def data_member(self) -> str:
        return self.prefix + DATA_FILE_SUFFIX

    @property
    def expected_members(self) -> tuple[str, ...] | None:
        return None if self.members is None else tuple(self.prefix + m for m in self.members)

    @property
    def reviewed(self) -> bool:
        """True once a real archive has been inspected and its layout recorded."""
        return self.columns is not None


@dataclass(frozen=True)
class FaostatSource:
    source_id: str
    publisher: str
    catalogue_url: str
    allowed_hosts: tuple[str, ...]
    expected_format: str
    request_interval_seconds: float
    limits: Limits
    domains: dict[str, FaostatDomain]
    label_catalogues: dict[str, str] = field(default_factory=dict)

    def domain(self, code: str) -> FaostatDomain:
        try:
            return self.domains[code]
        except KeyError:
            raise RegistryError(f"domain {code!r} is not in config/sources.yaml") from None


def load_raw(path: Path | None = None) -> dict[str, Any]:
    path = path or CONFIG_DIR / "sources.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    schema = json.loads((CONFIG_DIR / "sources.schema.json").read_text(encoding="utf-8"))
    errors = sorted(
        Draft202012Validator(schema, format_checker=FormatChecker()).iter_errors(data),
        key=lambda e: list(e.absolute_path),
    )
    if errors:
        lines = [f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}" for e in errors]
        raise RegistryError("config/sources.yaml is invalid:\n" + "\n".join(lines))
    return data


def faostat(path: Path | None = None, source_id: str = "faostat") -> FaostatSource:
    raw = load_raw(path)
    src = raw["sources"].get(source_id)
    if src is None or src["adapter"] != "faostat_bulk":
        raise RegistryError(f"{source_id!r} is not a FAOSTAT bulk source")
    domains = {
        code: FaostatDomain(
            code=code,
            title=d["title"],
            licence=d["licence"],
            file=d["file"],
            members=tuple(d["members"]) if "members" in d else None,
            columns=tuple(d["columns"]) if "columns" in d else None,
            inspected=d.get("inspected"),
        )
        for code, d in src["domains"].items()
    }
    for d in domains.values():
        if d.members is not None and DATA_FILE_SUFFIX not in d.members:
            raise RegistryError(f"{d.code}: members must include {DATA_FILE_SUFFIX}")
    return FaostatSource(
        source_id=source_id,
        publisher=src["publisher"],
        catalogue_url=src["catalogue_url"],
        allowed_hosts=tuple(src["allowed_hosts"]),
        expected_format=src["expected_format"],
        request_interval_seconds=float(src["request_interval_seconds"]),
        limits=Limits(**src["limits"]),
        domains=domains,
        label_catalogues=dict(src.get("label_catalogues") or {}),
    )
