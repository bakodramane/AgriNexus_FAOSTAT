"""FAOSTAT normalised rows → contract records (R-DATA-05, R-DATA-10, P-PL-03).

Ported in outline from AgriWorld ``pipelines/agriworld_pipeline/transformation/harmonise.py`` at ee36c4a
(series lookup by item and element, flag mapping) and Zero Hunger Explorer
``pipelines/transformation/prepare.py`` at 57f67c3 (period parsing, censored values, M49 cleaning).

Nothing is guessed. Every row ends up in exactly one of three places:

- an observation, when its domain, item, element, and unit match a series definition and its area is
  in the geography table;
- the ``skipped`` list of the validation report, when no series is defined for its item and element
  (informational: a release publishes a chosen subset);
- the ``warnings`` (area not in the geography table: dropped) or ``errors`` (anything that would
  publish a wrong number: unit or frequency mismatch, unreadable value or period, duplicate identity,
  geography type the series does not allow). Any error blocks the release.
"""

from __future__ import annotations

import copy
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any

import polars as pl

from agrinexus.parse import ParseError, clean_code, parse_period, value_fields


def canonical_id(source_id: str, domain: str, item: str, element: str) -> str:
    """Series id derived from its codes; :func:`agrinexus.series.canonical_id` adds fixed dimensions."""
    return f"{source_id}.{domain.lower()}.{item}.{element}"


REQUIRED_COLUMNS = ("Area Code", "Item Code", "Element Code", "Year Code", "Year", "Unit", "Value", "Flag")
MAX_EXAMPLES = 10


@dataclass
class _Group:
    message: str
    count: int = 0
    examples: list[str] = field(default_factory=list)


@dataclass
class Issues:
    """Validation findings grouped by code, in first-seen order (contract ``ValidationReport``)."""

    errors: dict[str, _Group] = field(default_factory=dict)
    warnings: dict[str, _Group] = field(default_factory=dict)
    skipped: dict[str, _Group] = field(default_factory=dict)

    def _add(self, bucket: dict[str, _Group], code: str, message: str, example: str, n: int = 1) -> None:
        g = bucket.setdefault(code, _Group(message))
        g.count += n
        if example not in g.examples and len(g.examples) < MAX_EXAMPLES:
            g.examples.append(example)

    def error(self, code: str, message: str, example: str, n: int = 1) -> None:
        self._add(self.errors, code, message, example, n)

    def warning(self, code: str, message: str, example: str, n: int = 1) -> None:
        self._add(self.warnings, code, message, example, n)

    def skip(self, code: str, message: str, example: str, n: int = 1) -> None:
        self._add(self.skipped, code, message, example, n)

    @property
    def ok(self) -> bool:
        return not self.errors

    def report(self, release_id: str, synthetic: bool) -> dict[str, Any]:
        def dump(bucket: dict[str, _Group]) -> list[dict[str, Any]]:
            return [
                {"code": code, "message": g.message, "count": g.count, "examples": g.examples}
                for code, g in bucket.items()
            ]

        return {
            "release_id": release_id,
            "synthetic": synthetic,
            "errors": dump(self.errors),
            "warnings": dump(self.warnings),
            "skipped": dump(self.skipped),
        }


# -- definitions -------------------------------------------------------------------------------------


@dataclass(frozen=True)
class SeriesDef:
    """A series definition: the contract record (without licence fields) plus how rows match it."""

    record: dict[str, Any]
    source_unit: str

    @property
    def series_id(self) -> str:
        return str(self.record["series_id"])

    @property
    def key(self) -> tuple[str, str, str]:
        return (
            str(self.record["domain"]),
            str(self.record["item"]["code"]),
            str(self.record["element"]["code"]),
        )


def series_defs(raw: Mapping[str, Any]) -> dict[tuple[str, str, str], SeriesDef]:
    """Read ``series.yaml``: ``defaults`` merged into each entry. Duplicate ids or keys raise."""
    defaults = raw.get("defaults") or {}
    out: dict[tuple[str, str, str], SeriesDef] = {}
    ids: set[str] = set()
    for entry in raw.get("series") or []:
        merged = {**copy.deepcopy(defaults), **copy.deepcopy(entry)}
        record = {"series_id": merged.pop("series_id", None), **merged}
        source_unit = record.pop("source_unit", None)
        if not source_unit:
            raise ValueError(f"series {record.get('series_id')} has no source_unit")
        sd = SeriesDef(record, str(source_unit))
        if record.get("provenance_class") == "faostat":
            want = canonical_id(str(record.get("source_id")), *sd.key)
            if sd.series_id != want:
                raise ValueError(f"series {sd.series_id} should be {want} (derived from its codes, M2-01)")
        if sd.series_id in ids:
            raise ValueError(f"series {sd.series_id} is defined twice")
        if sd.key in out:
            raise ValueError(f"series {sd.series_id} and {out[sd.key].series_id} match the same rows")
        ids.add(sd.series_id)
        out[sd.key] = sd
    return out


def geography_table(raw: Mapping[str, Any]) -> dict[str, dict[str, Any]]:
    """Read ``geographies.yaml`` into ``{faostat_area_code: Geography}``."""
    out: dict[str, dict[str, Any]] = {}
    seen: set[str] = set()
    for entry in raw.get("geographies") or []:
        area = str(entry["faostat_area"])
        geo_id = str(entry["geo_id"])
        if area in out or geo_id in seen:
            raise ValueError(f"geography {geo_id} (FAOSTAT area {area}) is listed twice")
        aggregate = entry["geo_type"] == "aggregate"
        codes = [{"namespace": "faostat_area", "code": area}]
        if entry.get("m49") and not aggregate:
            codes.append({"namespace": "m49", "code": str(entry["m49"])})
        if entry.get("iso3"):
            codes.append({"namespace": "iso3", "code": str(entry["iso3"])})
        out[area] = {
            "geo_id": geo_id,
            "source_codes": codes,
            "iso3": entry.get("iso3"),
            "m49": str(entry["m49"]) if entry.get("m49") else None,
            "label": entry["label"],
            "geo_type": entry["geo_type"],
            "valid_from": entry.get("valid_from"),
            "valid_to": entry.get("valid_to"),
            "parent_geo_ids": list(entry.get("parent_geo_ids") or []),
            "successor_geo_ids": list(entry.get("successor_geo_ids") or []),
            "boundary": entry.get("boundary"),
            "mapping_status": entry.get("mapping_status")
            or ("not_mappable_aggregate" if aggregate else "no_geometry"),
        }
        seen.add(geo_id)
    return out


# -- harmonisation -----------------------------------------------------------------------------------


@dataclass
class Harmonised:
    observations: list[dict[str, Any]] = field(default_factory=list)
    periods: dict[str, dict[str, Any]] = field(default_factory=dict)
    geographies: dict[str, dict[str, Any]] = field(default_factory=dict)  # by geo_id
    series: dict[str, SeriesDef] = field(default_factory=dict)  # by series_id, only those with rows


def row_ref(domain: str, row: Mapping[str, Any]) -> str:
    """Stable reference back to the source row: domain, area, item, element, and year code."""
    parts = [row["Area Code"], row["Item Code"], row["Element Code"], row["Year Code"]]
    return ":".join([domain, *(clean_code(p) or "" for p in parts)])


def harmonise(
    df: pl.DataFrame,
    domain: str,
    source_release_id: str,
    series: Mapping[tuple[str, str, str], SeriesDef],
    geographies: Mapping[str, dict[str, Any]],
    issues: Issues,
    into: Harmonised | None = None,
) -> Harmonised:
    """Turn one domain's normalised rows (all strings, from ``faostat.read_data``) into contract records."""
    out = into or Harmonised()
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        issues.error(
            "missing_columns", "The data file lacks required columns.", f"{domain}:{','.join(missing)}"
        )
        return out

    keys = sorted(f"{item}|{element}" for (d, item, element) in series if d == domain)
    wanted = df.select(
        pl.concat_str(
            [
                pl.col("Item Code").str.strip_chars().str.strip_chars_start("'"),
                pl.col("Element Code").str.strip_chars().str.strip_chars_start("'"),
            ],
            separator="|",
        ).is_in(keys)
    ).to_series()
    _count_skipped(domain, df.filter(~wanted), issues)

    seen: set[tuple[str, str, str, str]] = set()
    for row in df.filter(wanted).iter_rows(named=True):
        ref = row_ref(domain, row)
        sd = series[(domain, clean_code(row["Item Code"]) or "", clean_code(row["Element Code"]) or "")]
        area = clean_code(row["Area Code"]) or ""
        geo = geographies.get(area)
        if geo is None:
            issues.warning(
                "unmapped_area",
                "FAOSTAT area code not in the geography table; its rows are dropped.",
                f"{domain}:{area}",
            )
            continue
        unit = (row["Unit"] or "").strip()
        if unit != sd.source_unit:
            issues.error(
                "unit_mismatch",
                "Row unit differs from the series definition; the value would be mislabelled.",
                f"{ref} ({unit!r} vs {sd.source_unit!r})",
            )
            continue
        if geo["geo_type"] not in sd.record["allowed_geo_types"]:
            issues.error(
                "geo_type_not_allowed",
                "The series does not allow this type of geography.",
                f"{ref} ({geo['geo_type']})",
            )
            continue
        try:
            period = parse_period(row["Year"], row["Year Code"])
        except ParseError as exc:
            issues.error("unreadable_period", "Year or Year Code cannot be read.", f"{ref}: {exc}")
            continue
        if period["frequency"] != sd.record["period_frequency"]:
            issues.error(
                "frequency_mismatch",
                "Row period frequency differs from the series definition.",
                f"{ref} ({period['frequency']} vs {sd.record['period_frequency']})",
            )
            continue
        try:
            values = value_fields(row["Value"], row["Flag"])
        except ParseError as exc:
            issues.error("unreadable_value", "Value or flag cannot be read.", f"{ref}: {exc}")
            continue
        identity = (sd.series_id, geo["geo_id"], period["period_id"], "")
        if identity in seen:
            issues.error("duplicate_observation", "Two rows give the same series, area, and period.", ref)
            continue
        seen.add(identity)
        out.observations.append(
            {
                "series_id": sd.series_id,
                "geo_id": geo["geo_id"],
                "period_id": period["period_id"],
                "dimensions": {},
                "source_release_id": source_release_id,
                **values,
                "lower_bound": None,
                "upper_bound": None,
                "uncertainty": None,
                "source_row_ref": ref,
                "transformation_id": None,
            }
        )
        out.periods.setdefault(period["period_id"], period)
        out.geographies.setdefault(geo["geo_id"], geo)
        out.series.setdefault(sd.series_id, sd)
    return out


def _count_skipped(domain: str, rest: pl.DataFrame, issues: Issues) -> None:
    if rest.height == 0:
        return
    groups = (
        rest.group_by(["Item Code", "Element Code"], maintain_order=True)
        .len()
        .sort(["Item Code", "Element Code"])
    )
    for item, element, n in groups.iter_rows():
        issues.skip(
            "no_series_definition",
            "Rows whose item and element have no series definition in this release.",
            f"{domain}:{clean_code(item)}:{clean_code(element)}",
            n,
        )


def check_series_records(defs: Iterable[SeriesDef], issues: Issues) -> None:
    """Defined series that matched no row are reported, so a renamed code is noticed."""
    for sd in defs:
        issues.warning(
            "series_without_rows",
            "A defined series matched no rows in its domain.",
            sd.series_id,
        )
