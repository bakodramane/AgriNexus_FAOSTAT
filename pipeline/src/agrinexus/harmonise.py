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

Bound rows (M2-04): a series may name two elements of its own item that carry its published bounds
(FIES: 61211/61212 for a percentage, 61321/61322 for a number). Each bound row is attached to the value
row with the same area, period, and dimensions, and never becomes an observation of its own. A bound
row with no value row, a value row missing one of its bound rows, one side empty and the other not, a
bound row whose unit or flag differs from its value row, and bounds out of order are errors. A bound
published as ``<0.5`` has no number: its side is null and the comparator and bound are kept in
``bound_qualifiers`` (contracts 1.5.0); no lower limit is invented.
"""

from __future__ import annotations

import copy
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from itertools import pairwise
from typing import Any

import polars as pl

from agrinexus import themes as themes_register
from agrinexus.parse import (
    ParseError,
    clean_code,
    parse_census_period,
    parse_meteorological_year,
    parse_month_period,
    parse_period,
    parse_value,
    value_fields,
)

Dims = tuple[tuple[str, str], ...]
SeriesKey = tuple[str, str, str, Dims]


def canonical_id(
    source_id: str, domain: str, item: str, element: str, dimensions: Iterable[tuple[str, str]] = ()
) -> str:
    """Series id derived from its codes and fixed dimensions (M2-01): ``faostat.oea.21144.6199.sex-1``."""
    suffix = "".join(f".{name}-{code}" for name, code in sorted(dimensions))
    return f"{source_id}.{domain.lower()}.{item}.{element}{suffix}"


REQUIRED_COLUMNS = ("Area Code", "Element Code", "Unit", "Value", "Flag")

# Non-standard FAOSTAT layouts (D-32, M2-03), told apart by their columns, which the fetch step checks
# against the layout recorded in config/sources.yaml before an archive is used:
# - OEA names its items "indicators" and adds sex and source columns, which are series dimensions;
# - WCAD gives census years ("1996", "1985/86", "2004-2008") in place of years;
# - CP gives a year and a month code (7001 January to 7012 December).
ITEM_COLUMNS = ("Item Code", "Indicator Code", "Months Code")
DIMENSION_COLUMNS = {"sex": "Sex Code", "source": "Source Code"}


def item_column(columns: Iterable[str]) -> str | None:
    cols = set(columns)
    return next((c for c in ITEM_COLUMNS if c in cols), None)


def _period_columns(columns: Iterable[str]) -> tuple[str, ...]:
    cols = set(columns)
    if "Census Year" in cols:
        return ("Census Year", "Census Year Code")
    if "Months Code" in cols:
        return ("Year", "Year Code", "Months Code")
    return ("Year", "Year Code")


def _dims_of(columns: Iterable[str]) -> list[tuple[str, str]]:
    cols = set(columns)
    return sorted((name, col) for name, col in DIMENSION_COLUMNS.items() if col in cols)


def row_period(row: Mapping[str, Any], item_col: str | None = None) -> dict[str, Any]:
    if "Census Year" in row:
        return parse_census_period(row["Census Year"], row["Census Year Code"])
    if "Months Code" in row:
        if (item_col or item_column(row)) == "Months Code":
            return parse_meteorological_year(row["Year"], row["Months Code"], row["Year Code"])
        return parse_month_period(row["Year"], row["Months Code"], row["Year Code"])
    return parse_period(row["Year"], row["Year Code"])


def row_dims(row: Mapping[str, Any]) -> Dims:
    return tuple((name, clean_code(row[col]) or "") for name, col in _dims_of(row.keys()))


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
class Bounds:
    """Where a series' published bounds are, and what they are.

    FAOSTAT: two elements of the series' own item (M2-04). UNICEF SDMX: two attributes of the value row
    (``LOWER_BOUND``, ``UPPER_BOUND``; M2-05).
    """

    lower: str
    upper: str
    type: str  # contract UncertaintyType: confidence_interval or model_bounds
    level: float | None = None  # only when the publisher states it; never assumed

    def side(self, element: str) -> str | None:
        return "lower" if element == self.lower else "upper" if element == self.upper else None


@dataclass(frozen=True)
class SeriesDef:
    """A series definition: the contract record (without licence fields) plus how rows match it."""

    record: dict[str, Any]
    source_unit: str
    last_year: int | None = None  # register period_limit: later rows are not published (M2-03)
    bounds: Bounds | None = None  # M2-04
    # The status an empty publisher status means for this series, when the register states it (M2-05:
    # JME's modelled indicators); None means an empty status is an error.
    status_if_empty: str | None = None

    @property
    def series_id(self) -> str:
        return str(self.record["series_id"])

    @property
    def dims(self) -> Dims:
        """Fixed dimensions (one value each), sorted by name: rows must carry exactly these codes."""
        return tuple(
            sorted((str(d["name"]), str(d["values"][0])) for d in self.record.get("dimensions") or [])
        )

    @property
    def key(self) -> SeriesKey:
        return (
            str(self.record["domain"]),
            str(self.record["item"]["code"]),
            str(self.record["element"]["code"]),
            self.dims,
        )


def series_defs(raw: Mapping[str, Any]) -> dict[SeriesKey, SeriesDef]:
    """Read ``series.yaml``: ``defaults`` merged into each entry. Duplicate ids or keys raise."""
    defaults = raw.get("defaults") or {}
    out: dict[SeriesKey, SeriesDef] = {}
    ids: set[str] = set()
    for entry in raw.get("series") or []:
        merged = {**copy.deepcopy(defaults), **copy.deepcopy(entry)}
        record = {"series_id": merged.pop("series_id", None), **merged}
        source_unit = record.pop("source_unit", None)
        # An empty string is a real published unit (CP 23013, an index, leaves Unit empty); a missing
        # key is a forgotten one.
        if source_unit is None:
            raise ValueError(f"series {record.get('series_id')} has no source_unit")
        for d in record.get("dimensions") or []:
            if len(d.get("values") or []) != 1:
                raise ValueError(
                    f"series {record.get('series_id')}: dimension {d.get('name')} must fix one value"
                )
            if d.get("name") not in DIMENSION_COLUMNS:
                raise ValueError(f"series {record.get('series_id')}: unknown dimension {d.get('name')!r}")
        if "themes" in record:  # theme ids from the register (M2-07): published with their labels
            theme_ids = [str(t["id"]) if isinstance(t, Mapping) else str(t) for t in record["themes"]]
            record["themes"] = themes_register.load().records(theme_ids)
        last_year = record.pop("last_year", None)
        status_if_empty = record.pop("status_if_empty", None)
        raw_bounds = record.pop("bounds", None)
        bounds = None
        if raw_bounds:
            bounds = Bounds(
                str(raw_bounds["lower"]),
                str(raw_bounds["upper"]),
                str(raw_bounds["type"]),
                None if raw_bounds.get("level") is None else float(raw_bounds["level"]),
            )
            element = str((record.get("element") or {}).get("code"))
            if len({bounds.lower, bounds.upper, element}) != 3:
                raise ValueError(
                    f"series {record.get('series_id')}: bound elements must differ from each other "
                    "and from the value element"
                )
        if (bounds.type if bounds else None) != record.get("uncertainty_type"):
            raise ValueError(
                f"series {record.get('series_id')}: uncertainty_type must name the type of its bounds "
                "(none without bounds): a bound never appears without its type"
            )
        sd = SeriesDef(
            record,
            str(source_unit),
            int(last_year) if last_year is not None else None,
            bounds,
            None if status_if_empty is None else str(status_if_empty),
        )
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
    """Stable reference back to the source row: domain, area, item, element, period codes, dimensions.

    ``QCL:233:56:5510:2020``; ``CP:233:23013:6125:2024:7003``; ``WCAD:33:27002:60850:201112``;
    ``OEA:233:21144:6199:2020:sex-1:source-3043``.
    """
    item = item_column(row.keys()) or "Item Code"
    period = [c for c in _period_columns(row.keys()) if c.endswith("Code") and c != item]
    parts = [row["Area Code"], row[item], row["Element Code"], *(row[c] for c in period)]
    dims = [f"{name}-{code}" for name, code in row_dims(row)]
    return ":".join([domain, *(clean_code(p) or "" for p in parts), *dims])


def harmonise(
    df: pl.DataFrame,
    domain: str,
    source_release_id: str,
    series: Mapping[SeriesKey, SeriesDef],
    geographies: Mapping[str, dict[str, Any]],
    issues: Issues,
    into: Harmonised | None = None,
) -> Harmonised:
    """Turn one domain's normalised rows (all strings, from ``faostat.read_data``) into contract records."""
    out = into or Harmonised()
    item_col = item_column(df.columns)
    missing = [c for c in (*REQUIRED_COLUMNS, *_period_columns(df.columns)) if c not in df.columns] + (
        [] if item_col else ["Item Code"]
    )
    if missing:
        issues.error(
            "missing_columns", "The data file lacks required columns.", f"{domain}:{','.join(missing)}"
        )
        return out

    def _code(col: str) -> pl.Expr:
        return pl.col(col).str.strip_chars().str.strip_chars_start("'")

    dims = _dims_of(df.columns)

    def _key(item: str, element: str, kd: Dims) -> str:
        return f"{item}|{element}|{'.'.join(f'{n}-{c}' for n, c in kd)}"

    # Bound element -> the value series it belongs to (M2-04)
    bound_of: dict[tuple[str, str, Dims], SeriesDef] = {}
    for (d, item, _element, kd), sd in series.items():
        if d == domain and sd.bounds:
            for b in (sd.bounds.lower, sd.bounds.upper):
                if (item, b, kd) in bound_of or (d, item, b, kd) in series:
                    raise ValueError(f"{sd.series_id}: bound element {b} is claimed twice")
                bound_of[(item, b, kd)] = sd
    keys = sorted(
        [_key(item, element, kd) for (d, item, element, kd) in series if d == domain]
        + [_key(item, b, kd) for (item, b, kd) in bound_of]
    )
    dim_expr = (
        pl.concat_str([pl.lit(f"{name}-") + _code(col) for name, col in dims], separator=".")
        if dims
        else pl.lit("")
    )
    wanted = df.select(
        pl.concat_str([_code(item_col), _code("Element Code"), dim_expr], separator="|").is_in(keys)
    ).to_series()
    _count_skipped(domain, df.filter(~wanted), issues, item_col)

    # Bound rows first, keyed by the reference of the value row they belong to.
    bound_rows: dict[str, dict[str, dict[str, Any]]] = {}
    value_rows: list[dict[str, Any]] = []
    for row in df.filter(wanted).iter_rows(named=True):
        item, element = clean_code(row[item_col]) or "", clean_code(row["Element Code"]) or ""
        owner = bound_of.get((item, element, row_dims(row)))
        if owner is None:
            value_rows.append(row)
            continue
        side = owner.bounds.side(element) if owner.bounds else None
        target = row_ref(domain, {**row, "Element Code": owner.record["element"]["code"]})
        sides = bound_rows.setdefault(target, {})
        if side in sides:
            issues.error(
                "duplicate_bound", "Two bound rows give the same side of one value.", row_ref(domain, row)
            )
            continue
        sides[str(side)] = row

    seen: set[tuple[str, str, str, str]] = set()
    for row in value_rows:
        ref = row_ref(domain, row)
        sd = series[
            (domain, clean_code(row[item_col]) or "", clean_code(row["Element Code"]) or "", row_dims(row))
        ]
        found_bounds = bound_rows.pop(ref, {}) if sd.bounds else {}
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
            period = row_period(row, item_col)
        except ParseError as exc:
            issues.error("unreadable_period", "Year or Year Code cannot be read.", f"{ref}: {exc}")
            continue
        year_date = "end" if period["calendar"] == "meteorological_year" else "start"
        if sd.last_year is not None and int(period[year_date][:4]) > sd.last_year:
            issues.skip(
                "after_last_published_year",
                "Rows after a series' last published year (projections) are not published.",
                f"{sd.series_id}>{sd.last_year}",
            )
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
        identity = (
            sd.series_id,
            geo["geo_id"],
            period["period_id"],
            ".".join(f"{n}-{c}" for n, c in sd.dims),
        )
        if identity in seen:
            issues.error("duplicate_observation", "Two rows give the same series, area, and period.", ref)
            continue
        seen.add(identity)
        bound_fields: dict[str, Any] = {"lower_bound": None, "upper_bound": None, "uncertainty": None}
        if sd.bounds:
            attached = _attach_bounds(sd.bounds, sd.source_unit, row, values, found_bounds, ref, issues)
            if attached is None:
                continue
            bound_fields = attached
        out.observations.append(
            {
                "series_id": sd.series_id,
                "geo_id": geo["geo_id"],
                "period_id": period["period_id"],
                "dimensions": dict(sd.dims),
                "source_release_id": source_release_id,
                **values,
                **bound_fields,
                "source_row_ref": ref,
                "transformation_id": None,
                # The row's Note cell as published (1.10.0, M3-04), for example TCL's X rows.
                **({"source_note": note} if (note := str(row.get("Note") or "").strip()) else {}),
            }
        )
        out.periods.setdefault(period["period_id"], period)
        out.geographies.setdefault(geo["geo_id"], geo)
        out.series.setdefault(sd.series_id, sd)
    for target, sides in bound_rows.items():
        issues.error(
            "bound_without_value",
            "A bound row has no value row with the same area, period, and dimensions.",
            target,
            len(sides),
        )
    return out


def _attach_bounds(
    bounds: Bounds,
    unit: str,
    row: Mapping[str, Any],
    values: Mapping[str, Any],
    found: Mapping[str, Mapping[str, Any]],
    ref: str,
    issues: Issues,
) -> dict[str, Any] | None:
    """Bound fields of one observation, or None after reporting an error (M2-04)."""
    missing = [s for s in ("lower", "upper") if s not in found]
    if missing:
        issues.error(
            "bound_row_missing",
            "A value row of a series with bounds lacks its lower or upper bound row.",
            f"{ref} ({', '.join(missing)})",
        )
        return None
    flag = (row["Flag"] or "").strip()
    parsed = {}
    for side in ("lower", "upper"):
        b = found[side]
        if (b["Unit"] or "").strip() != unit:
            issues.error("unit_mismatch", "A bound row's unit differs from its series.", f"{ref} ({side})")
            return None
        if (b["Flag"] or "").strip() != flag:
            issues.error(
                "bound_flag_differs",
                "A bound row's flag differs from its value row; bounds carry no flag of their own.",
                f"{ref} ({side}: {b['Flag']!r} vs {flag!r})",
            )
            return None
        try:
            parsed[side] = parse_value(b["Value"])
        except ParseError as exc:
            issues.error("unreadable_bound", "A bound value cannot be read.", f"{ref} ({side}): {exc}")
            return None
    lo, hi = parsed["lower"], parsed["upper"]
    if lo.raw_value is None and hi.raw_value is None:  # no interval published for this value
        return {"lower_bound": None, "upper_bound": None, "uncertainty": None}
    if lo.raw_value is None or hi.raw_value is None:
        issues.error("half_bound", "One bound is published and the other is empty.", ref)
        return None
    if values["raw_value"] is None:
        issues.error("bounds_without_value", "Bounds are published for an empty value.", ref)
        return None
    # Lower <= value <= upper wherever both sides of a comparison have a number (censored sides have none).
    points = [x for x in (lo.numeric_value, values["numeric_value"], hi.numeric_value) if x is not None]
    if any(a > b for a, b in pairwise(points)):
        issues.error(
            "bounds_out_of_order", "The bounds do not enclose the value, or lower exceeds upper.", ref
        )
        return None
    out: dict[str, Any] = {
        "lower_bound": lo.numeric_value,
        "upper_bound": hi.numeric_value,
        "uncertainty": {"type": bounds.type, "level": bounds.level},
    }
    if lo.censored or hi.censored:
        out["bound_qualifiers"] = {
            side: {"comparator": v.comparator, "bound": v.bound} if v.censored else None
            for side, v in (("lower", lo), ("upper", hi))
        }
    return out


def _count_skipped(domain: str, rest: pl.DataFrame, issues: Issues, item_col: str = "Item Code") -> None:
    if rest.height == 0:
        return
    groups = (
        rest.group_by([item_col, "Element Code"], maintain_order=True).len().sort([item_col, "Element Code"])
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
