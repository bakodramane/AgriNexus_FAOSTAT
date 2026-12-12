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
    # The column that names what a series measures when the archive has no item list (M4-01): ET has
    # only ``Months Code``, the month, season, or meteorological year a temperature change refers to.
    item_column: str | None = None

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
            item_column=d.get("item_column"),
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


@dataclass(frozen=True)
class SdmxSource:
    """A source read through an SDMX REST API (``adapter: unicef_sdmx``)."""

    source_id: str
    publisher: str
    licence: str
    allowed_hosts: tuple[str, ...]
    api_base: str
    agency: str
    dataflow: str
    version: str
    dimensions: tuple[str, ...]
    key: dict[str, tuple[str, ...]]
    expected_format: str
    request_interval_seconds: float
    max_download_bytes: int
    columns: tuple[str, ...]
    inspected: str
    aggregates: dict[str, str] = field(default_factory=dict)  # source area code -> FAOSTAT area code

    @property
    def flow_ref(self) -> str:
        """``UNICEF,NUTRITION,1.0``: the dataflow as an SDMX data query names it."""
        return f"{self.agency},{self.dataflow},{self.version}"

    @property
    def key_string(self) -> str:
        """The data query key: one position per dimension, in the structure's order (``.`` = all)."""
        return ".".join("+".join(self.key.get(d, ())) for d in self.dimensions)

    @property
    def data_url(self) -> str:
        return f"{self.api_base}/data/{self.flow_ref}/{self.key_string}?format=csv"

    @property
    def structure_url(self) -> str:
        return (
            f"{self.api_base}/dataflow/{self.agency}/{self.dataflow}/{self.version}"
            "?references=all&detail=full&format=sdmx-json"
        )


def sdmx(path: Path | None = None, source_id: str = "unicef_jme") -> SdmxSource:
    raw = load_raw(path)
    src = raw["sources"].get(source_id)
    if src is None or src["adapter"] != "unicef_sdmx":
        raise RegistryError(f"{source_id!r} is not an SDMX source")
    unknown = sorted(set(src["key"]) - set(src["dimensions"]))
    if unknown:
        raise RegistryError(f"{source_id}: key names dimensions the structure does not have: {unknown}")
    return SdmxSource(
        source_id=source_id,
        publisher=src["publisher"],
        licence=src["licence"],
        allowed_hosts=tuple(src["allowed_hosts"]),
        api_base=src["api_base"],
        agency=src["dataflow"]["agency"],
        dataflow=src["dataflow"]["id"],
        version=src["dataflow"]["version"],
        dimensions=tuple(src["dimensions"]),
        key={d: tuple(v) for d, v in src["key"].items()},
        expected_format=src["expected_format"],
        request_interval_seconds=float(src["request_interval_seconds"]),
        max_download_bytes=int(src["max_download_bytes"]),
        columns=tuple(src["columns"]),
        inspected=str(src["inspected"]),
        aggregates=dict(src.get("aggregates") or {}),
    )


def sdmx_sources(path: Path | None = None) -> dict[str, SdmxSource]:
    """Every source with ``adapter: unicef_sdmx``, by source id."""
    raw = load_raw(path)
    return {sid: sdmx(path, sid) for sid, src in raw["sources"].items() if src["adapter"] == "unicef_sdmx"}
