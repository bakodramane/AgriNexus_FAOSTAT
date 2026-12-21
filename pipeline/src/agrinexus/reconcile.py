"""Reconciliation sample (R-GATE, R-DATA-10): published observations against the source file.

A seeded, stratified sample of the observations as they will be published (expanded back from the
shard rows) is compared with the source rows they cite, re-read from the archive by a second, separate
reader: the standard-library :mod:`csv` module over the ZIP member, sharing no parsing code with the
polars path used by the build. Each sampled observation is checked for:

- series item and element, area code (through the geography table), and period (``Year``);
- unit (the series' source unit against the row's ``Unit``);
- the raw value string, exactly as published (empty stays empty: missing is not zero);
- the numeric value (the float of the raw string, or none for an empty or non-numeric cell);
- the flag;
- for a series with bounds (M2-04), the lower and upper bound rows of the same area and period: the
  published bound is the float of the raw string, none for an empty cell, and none with the comparator
  and bound kept for a censored cell (``<0.5``).

JME rows from the UNICEF SDMX data file (M2-05) are re-read by :class:`JmeSource`, also with the
:mod:`csv` module and its own reading of which rows are published (totals, preferred surveys, mapped
areas), period ids, statuses' flags, and bound attributes; it shares no code with :mod:`agrinexus.jme`.

The reader also counts every source row of the released series and mapped areas; the count must equal
the number of published observations, so no row is dropped or duplicated unnoticed. Bound rows are
counted apart: there must be exactly two for each published observation of a series with bounds.

Strata cover statuses, exact zeros, missing values, geography types, decades, and the top and bottom 1%
of values per series, so that rare cases are sampled even when the sample is small. Any mismatch is an
error and the release is not written.
"""

from __future__ import annotations

import csv
import dataclasses
import io
import math
import random
import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from agrinexus.archive import ArchiveLimits, open_member
from agrinexus.contracts import NUMERIC_STATUSES

METHOD = (
    "Seeded stratified sample of published observations, re-read from the source ZIP member with the "
    "Python csv module (independent of the build reader); full count of released source rows."
)
CHECKED_FIELDS = [
    "series",
    "area",
    "period",
    "dimensions",
    "unit",
    "raw_value",
    "numeric_value",
    "flag",
    "note",
    "status",
    "lower_bound",
    "upper_bound",
    "row_count",
    "bound_row_count",
]
PER_STRATUM = 25
_NUMBER = re.compile(r"^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$")
_CENSORED = re.compile(r"^(<=|>=|<|>)\s*(\d+(?:\.\d+)?)$")


@dataclass(frozen=True)
class SourceFile:
    """One source archive and the series and areas taken from it."""

    domain: str
    archive: Path
    member: str
    limits: ArchiveLimits
    # (item, element, fixed dimensions) -> (series_id, source unit)
    series: Mapping[tuple[str, str, tuple[tuple[str, str], ...]], tuple[str, str]]
    areas: Mapping[str, str]  # FAOSTAT area code -> geo_id
    # series_id -> last published year (D-39): later rows are projections, never published
    last_years: Mapping[str, int] = dataclasses.field(default_factory=dict)
    # (item, bound element, fixed dimensions) -> (value element, "lower" or "upper") (M2-04)
    bounds: Mapping[tuple[str, str, tuple[tuple[str, str], ...]], tuple[str, str]] = dataclasses.field(
        default_factory=dict
    )
    item_column: str | None = None  # Source register override for non-standard item columns.


@dataclass(frozen=True)
class JmeSource:
    """The UNICEF SDMX data file of a release and how its rows map (M2-05)."""

    path: Path
    # (INDICATOR, UNIT_MEASURE) -> (series_id, period frequency)
    series: Mapping[tuple[str, str], tuple[str, str]]
    countries: Mapping[str, str]  # ISO 3166 alpha-3 -> geo_id
    aggregates: Mapping[str, str]  # UNICEF aggregate code -> geo_id


_JME_DISAGGREGATIONS = ("AGE", "WEALTH_QUINTILE", "RESIDENCE", "MATERNAL_EDU_LVL", "HEAD_OF_HOUSE")


def _read_jme(src: JmeSource, wanted: Mapping[str, int]) -> tuple[int, dict[str, dict[str, Any]]]:
    """Count the rows that should be published and keep the sampled ones, as expected fields."""
    count = 0
    found: dict[str, dict[str, Any]] = {}
    with src.path.open(encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            target = src.series.get((row["INDICATOR"], row["UNIT_MEASURE"]))
            if target is None or any(row[c] != "_T" for c in _JME_DISAGGREGATIONS):
                continue
            series_id, frequency = target
            if frequency == "survey" and row["DATA_SOURCE_PRIORITY"] == "0":
                continue
            table = src.countries if row["REPORTING_LVL"] == "C" else src.aggregates
            geo = table.get(row["REF_AREA"])
            if geo is None:
                continue
            count += 1
            ref = f"JME:{row['REF_AREA']}:{row['INDICATOR']}:{row['TIME_PERIOD']}"
            if ref not in wanted:
                continue
            raw = row["OBS_VALUE"].strip() or None

            def number(cell: str) -> float | None:
                return float(cell) if _NUMBER.match(cell.strip()) else None

            found[ref] = {
                "series": series_id,
                "area": geo,
                "period": ("survey-" if frequency == "survey" else "") + row["TIME_PERIOD"],
                "dimensions": {},
                "raw_value": raw,
                "numeric_value": number(raw or ""),
                "flag": [row["OBS_STATUS"]] if row["OBS_STATUS"] else [],
                "lower_bound": number(row["LOWER_BOUND"]),
                "upper_bound": number(row["UPPER_BOUND"]),
            }
    return count, found


def _check_jme(o: Mapping[str, Any], expected: Mapping[str, Any]) -> list[str]:
    published = {
        "series": o["series_id"],
        "area": o["geo_id"],
        "period": o["period_id"],
        "dimensions": o["dimensions"],
        "raw_value": o["raw_value"],
        "numeric_value": o["numeric_value"] if o["status"] in NUMERIC_STATUSES else None,
        "flag": o["flags"],
        "lower_bound": o["lower_bound"],
        "upper_bound": o["upper_bound"],
    }
    out = [
        f"{o['source_row_ref']}: {k} published {published[k]!r}, source {v!r}"
        for k, v in expected.items()
        if published[k] != v
    ]
    if (o["uncertainty"] is None) != (expected["lower_bound"] is None):
        out.append(f"{o['source_row_ref']}: uncertainty does not follow the published bounds")
    return out


def _strip(code: str) -> str:
    return code.strip().lstrip("'").strip()


# Read here without the build code (M2-03 layouts): OEA's indicator, sex, and source columns; WCAD's
# census years; CP's month codes.
_DIMENSIONS = (("sex", "Sex Code"), ("source", "Source Code"))


def _row_key(row: Mapping[str, str], item_column: str | None) -> tuple[str, str, tuple[tuple[str, str], ...]]:
    item_column = item_column or ("Indicator Code" if "Indicator Code" in row else "Item Code")
    dims = tuple((name, _strip(row[col])) for name, col in _DIMENSIONS if col in row)
    return _strip(row[item_column]), _strip(row["Element Code"]), dims


def _period_codes(row: Mapping[str, str], item_column: str | None) -> list[str]:
    if "Census Year Code" in row:
        return [_strip(row["Census Year Code"])]
    if "Months Code" in row and item_column != "Months Code":
        return [_strip(row["Year Code"]), _strip(row["Months Code"])]
    return [_strip(row["Year Code"])]


def _period_id(row: Mapping[str, str], item_column: str | None) -> str:
    if item_column == "Months Code":
        return "met-" + row["Year"].strip()
    if "Census Year" in row:
        return "census-" + row["Census Year"].strip().replace("/", "-")
    if "Months Code" in row:
        return f"{row['Year'].strip()}-{int(_strip(row['Months Code'])) - 7000:02d}"
    return row["Year"].strip()


def _name(kind: str, value: str) -> str:
    """A stratum name the validation contract accepts (lower case, letters, digits, underscores)."""
    return f"{kind}_{re.sub(r'[^a-z0-9]+', '_', value.lower()).strip('_') or 'other'}"


def _first_year(period_id: str) -> int:
    """First year in a period id: 2024, 2000-2002, 2024-03, census-1985-86."""
    m = re.search(r"\d{4}", period_id)
    if m is None:
        raise ValueError(f"period id {period_id!r} names no year")
    return int(m.group())


def _period_kind(period_id: str) -> str:
    """Period type from the id alone (no build code): 2024, 2000-2002, 2024-02, census-, or survey-."""
    if re.fullmatch(r"\d{4}", period_id):
        return "annual"
    if re.fullmatch(r"met-\d{4}", period_id):
        return "meteorological_year"
    if re.fullmatch(r"\d{4}-\d{4}", period_id):
        return "multi_year"
    if re.fullmatch(r"\d{4}-\d{2}", period_id):
        return "monthly"
    if period_id.startswith("census-"):
        return "census_round"
    if re.fullmatch(r"survey-\d{4}", period_id):
        return "survey_year"
    if re.fullmatch(r"survey-\d{4}-\d{2}", period_id):
        return "survey_month"
    return "other"


def strata(observations: Sequence[Mapping[str, Any]], geo_types: Mapping[str, str]) -> dict[str, list[int]]:
    """Stratum name -> indices of observations in it. One observation may be in several strata."""
    out: dict[str, list[int]] = {}

    def add(name: str, i: int) -> None:
        out.setdefault(name, []).append(i)

    by_series: dict[str, list[int]] = {}
    for i, o in enumerate(observations):
        add(f"status_{o['status']}", i)
        add(f"geo_{geo_types.get(o['geo_id'], 'unknown')}", i)
        # M2-02: every domain, flag, and period type is sampled, so a multi-domain release cannot pass
        # on its largest domain alone.
        add(_name("domain", str(o["source_row_ref"]).split(":", 1)[0]), i)
        for flag in o["flags"] or [""]:
            add(_name("flag", flag or "none"), i)
        add(f"period_{_period_kind(str(o['period_id']))}", i)
        year = int(re.search(r"\d{4}", str(o["period_id"])).group())  # 2024, 2000-2002, census-1985-86
        add(f"decade_{year - year % 10}", i)
        if o["numeric_value"] == 0:
            add("zero", i)
        if o["raw_value"] is None:
            add("empty_cell", i)
        if o.get("uncertainty") is not None:
            add("bounds", i)
        if o.get("bound_qualifiers"):
            add("bounds_censored", i)
        if o.get("source_note"):
            add("noted", i)
        if o["numeric_value"] is not None:
            by_series.setdefault(o["series_id"], []).append(i)
    for idx in by_series.values():
        ranked = sorted(idx, key=lambda i: (observations[i]["numeric_value"], i))
        k = max(1, math.ceil(len(ranked) / 100))
        for i in ranked[:k]:
            add("extreme_low", i)
        for i in ranked[-k:]:
            add("extreme_high", i)
    return out


def draw(groups: Mapping[str, list[int]], seed: int, per_stratum: int = PER_STRATUM) -> list[int]:
    rng = random.Random(seed)  # noqa: S311 - reproducible sampling, not security
    chosen: set[int] = set()
    for name in sorted(groups):
        members = groups[name]
        chosen.update(members if len(members) <= per_stratum else rng.sample(members, per_stratum))
    return sorted(chosen)


def _expected(row: Mapping[str, str]) -> tuple[str | None, float | None]:
    raw = row["Value"].strip()
    if not raw:
        return None, None
    return raw, float(raw) if _NUMBER.match(raw) else None


def _expected_bound(row: Mapping[str, str] | None) -> tuple[float | None, dict[str, Any] | None]:
    """A bound cell as published: its number, or none with its qualifier when censored (``<0.5``)."""
    raw = (row or {}).get("Value", "").strip()
    m = _CENSORED.match(raw)
    if m:
        return None, {"comparator": m.group(1), "bound": float(m.group(2))}
    return (float(raw) if _NUMBER.match(raw) else None), None


def reconcile(
    observations: Sequence[Mapping[str, Any]],
    sources: Iterable[SourceFile | JmeSource],
    geo_types: Mapping[str, str],
    *,
    seed: int,
    per_stratum: int = PER_STRATUM,
    excluded_expected: int | None = None,
) -> dict[str, Any]:
    """The ``reconciliation`` block of the validation report. ``mismatches`` > 0 means failure.

    Rows after a series' last published year are excluded on this reader's own reading of the period.
    When the build reports how many it skipped (``excluded_expected``), the two counts must agree.
    """
    groups = strata(observations, geo_types)
    sample = draw(groups, seed, per_stratum)
    wanted = {str(observations[i]["source_row_ref"]): i for i in sample}
    found: dict[str, dict[str, str]] = {}
    found_bounds: dict[str, dict[str, dict[str, str]]] = {}
    bounded: set[str] = set()
    bound_rows = 0
    source_rows = 0
    excluded = 0
    problems: list[str] = []
    jme_found: dict[str, dict[str, Any]] = {}
    for src in sources:
        if isinstance(src, JmeSource):
            n, got = _read_jme(src, wanted)
            source_rows += n
            jme_found.update(got)
            continue
        with open_member(src.archive, src.member, src.limits) as fh:
            text = io.TextIOWrapper(io.BufferedReader(fh, 1 << 20), encoding="utf-8-sig", newline="")
            for (item, _b, dims), (element, _side) in src.bounds.items():
                bounded.add(src.series[(item, element, dims)][0])
            for row in csv.DictReader(text):
                key = _row_key(row, src.item_column)
                if key in src.bounds and _strip(row["Area Code"]) in src.areas:
                    element, side = src.bounds[key]
                    value_key = (key[0], element, key[2])
                    last_year = src.last_years.get(src.series[value_key][0])
                    if last_year is not None and _first_year(_period_id(row, src.item_column)) > last_year:
                        continue
                    bound_rows += 1
                    ref = ":".join(
                        [
                            src.domain,
                            _strip(row["Area Code"]),
                            key[0],
                            element,
                            *_period_codes(row, src.item_column),
                            *(f"{n}-{c}" for n, c in key[2]),
                        ]
                    )
                    if ref in wanted:
                        if side in found_bounds.setdefault(ref, {}):
                            problems.append(f"{ref}: {side} bound row appears twice")
                        found_bounds[ref][side] = row
                    continue
                if key not in src.series or _strip(row["Area Code"]) not in src.areas:
                    continue
                last_year = src.last_years.get(src.series[key][0])
                if last_year is not None and _first_year(_period_id(row, src.item_column)) > last_year:
                    excluded += 1
                    continue
                source_rows += 1
                ref = ":".join(
                    [
                        src.domain,
                        _strip(row["Area Code"]),
                        key[0],
                        key[1],
                        *_period_codes(row, src.item_column),
                        *(f"{n}-{c}" for n, c in key[2]),
                    ]
                )
                if ref in wanted:
                    if ref in found:
                        problems.append(f"{ref}: source row appears twice")
                    found[ref] = {
                        **row,
                        "_series": src.series[key][0],
                        "_unit": src.series[key][1],
                        "_period": _period_id(row, src.item_column),
                        "_dims": dict(key[2]),
                    }
                    found[ref]["_geo"] = src.areas[_strip(row["Area Code"])]
    if source_rows != len(observations):
        problems.append(f"row count: {source_rows} source rows, {len(observations)} published observations")
    with_bounds = sum(1 for o in observations if o["series_id"] in bounded)
    if bound_rows != 2 * with_bounds:
        problems.append(
            f"bound row count: {bound_rows} source bound rows, {with_bounds} published observations "
            "of series with bounds (two each)"
        )
    if excluded_expected is not None and excluded != excluded_expected:
        problems.append(
            f"rows after the last published year: {excluded} in the source, "
            f"{excluded_expected} skipped by the build"
        )

    for ref, i in sorted(wanted.items()):
        o = observations[i]
        if ref.startswith("JME:"):
            if ref not in jme_found:
                problems.append(f"{ref}: no source row")
            else:
                problems += _check_jme(o, jme_found[ref])
            continue
        row = found.get(ref)
        if row is None:
            problems.append(f"{ref}: no source row")
            continue
        raw, number = _expected(row)
        checks = {
            "series": (o["series_id"], row["_series"]),
            "area": (o["geo_id"], row["_geo"]),
            "period": (o["period_id"], row["_period"]),
            "dimensions": (o["dimensions"], row["_dims"]),
            "unit": (row["_unit"], row["Unit"].strip()),
            "raw_value": (o["raw_value"], raw),
            "flag": (o["flags"], [row["Flag"].strip()]),
            # 1.10.0 (M3-04): the row's Note cell as published, absent when empty or not in the file.
            "note": (o.get("source_note"), (row.get("Note") or "").strip() or None),
        }
        # A value-free status (missing, suppressed, censored) publishes no number; an empty cell never
        # has a numeric status (missing is not zero).
        numeric = o["status"] in NUMERIC_STATUSES
        checks["numeric_value"] = (o["numeric_value"], number if numeric else None)
        if raw is None:
            checks["status"] = ("numeric" if numeric else "value-free", "value-free")
        if o["series_id"] in bounded:
            sides = found_bounds.get(ref, {})
            quals = o.get("bound_qualifiers") or {}
            for side in ("lower", "upper"):
                if side not in sides:
                    problems.append(f"{ref}: no {side} bound row")
                    continue
                number, qualifier = _expected_bound(sides[side])
                checks[f"{side}_bound"] = ((o[f"{side}_bound"], quals.get(side)), (number, qualifier))
            empty = all(not r.get("Value", "").strip() for r in sides.values())
            checks["uncertainty"] = (o["uncertainty"] is None, empty)
        elif any(o.get(f) is not None for f in ("uncertainty", "lower_bound", "upper_bound")):
            problems.append(f"{ref}: bounds published for a series without bound rows")
        for field, (published, source) in checks.items():
            if published != source:
                problems.append(f"{ref}: {field} published {published!r}, source {source!r}")

    return {
        "method": METHOD,
        "seed": seed,
        "population": len(observations),
        "sample_size": len(sample),
        "strata": [
            {"stratum": name, "population": len(members), "sampled": len(set(members) & set(sample))}
            for name, members in sorted(groups.items())
        ],
        "checked_fields": list(CHECKED_FIELDS),
        "mismatches": len(problems),
        "examples": problems[:10],
    }


# -- derived series (M2-06) -------------------------------------------------------------------------------

DERIVED_METHOD = (
    "Every derived observation recomputed from the published input observations by an implementation "
    "written apart from agrinexus.derive, from each method record's formula; values agree to 1e-9 "
    "(relative) and both sides have the same observations."
)
_USABLE = ("observed", "provisional", "estimated", "imputed")
_MONTH = re.compile(r"^(\d{4})-(\d{2})$")
_FOOD_RATIO_AREAS = ("country", "territory", "historical")


def reconcile_derived(
    published: Iterable[Mapping[str, Any]],
    derived: Sequence[Mapping[str, Any]],
    indicators: Sequence[Mapping[str, Any]],
    geographies: Mapping[str, Mapping[str, Any]],
) -> dict[str, Any]:
    """The ``derived_check`` block of the validation report. ``mismatches`` > 0 means failure."""
    world = (geographies.get("5000") or {}).get("geo_id")
    area_type = {g["geo_id"]: g.get("geo_type") for g in geographies.values()}
    inputs = {i["series_id"] for ind in indicators for i in ind["inputs"]}
    values: dict[str, dict[tuple[str, str], float]] = {sid: {} for sid in inputs}
    for o in published:
        if o["series_id"] in inputs and o["status"] in _USABLE and o["numeric_value"] is not None:
            values[o["series_id"]][(o["geo_id"], o["period_id"])] = float(o["numeric_value"])
    expected: dict[tuple[str, str, str], float] = {}
    for ind in indicators:
        out = ind["output_series_id"]
        role = {i["role"]: i["series_id"] for i in ind["inputs"]}
        method = ind["method_id"]
        if method == "share_of_world":
            v = values[role["value"]]
            for (geo, period), x in v.items():
                w = v.get((world, period)) if world else None
                if w is not None and w > 0:
                    expected[(out, geo, period)] = 100.0 * x / w
        elif method in ("per_capita", "yield_recomputed"):
            num, den = ("value", "population") if method == "per_capita" else ("production", "area")
            scale = (
                1.0 if method == "per_capita" else 1000.0
            )  # t/(1000 No) is kg/person; t/ha * 1000 is kg/ha
            for key, x in values[role[num]].items():
                d = values[role[den]].get(key)
                if d is not None and d > 0:
                    expected[(out, *key)] = scale * x / d
        elif method == "trade_balance":
            # Food Trade Navigator balance: X - M, both present; zero and negative results are values.
            exp, imp = values[role["exports"]], values[role["imports"]]
            for key in exp.keys() & imp.keys():
                expected[(out, *key)] = exp[key] - imp[key]
        elif method == "unit_value":
            # Food Trade Navigator unitValue: 1000 * V / Q in USD per tonne, Q > 0, V >= 0.
            val, qty = values[role["value"]], values[role["quantity"]]
            for key in val.keys() & qty.keys():
                if qty[key] > 0 and val[key] >= 0:
                    expected[(out, *key)] = 1000.0 * val[key] / qty[key]
        elif method in ("import_dependency", "self_sufficiency"):
            # Food Trade Navigator foodRatios: supply = P + M - X > 0 with P, M, X >= 0, for areas that
            # are not aggregates; 100 * M / supply or 100 * P / supply, above 100 kept.
            prod, imp, exp = values[role["production"]], values[role["imports"]], values[role["exports"]]
            for key in prod.keys() & imp.keys() & exp.keys():
                if area_type.get(key[0]) not in _FOOD_RATIO_AREAS:
                    continue
                p_, m_, x_ = prod[key], imp[key], exp[key]
                supply = p_ + m_ - x_
                if min(p_, m_, x_) >= 0 and supply > 0:
                    expected[(out, *key)] = 100.0 * (m_ if method == "import_dependency" else p_) / supply
        elif method == "annual_mean_of_months":
            months: dict[tuple[str, str], list[float]] = {}
            for (geo, period), x in values[role["monthly"]].items():
                m = _MONTH.match(period)
                if m:
                    months.setdefault((geo, m.group(1)), []).append(x)
            for (geo, year), xs in months.items():
                if len(xs) == 12:
                    expected[(out, geo, year)] = math.fsum(xs) / 12.0
        else:
            expected[(out, "?", method)] = math.nan  # an unknown method never passes
    got = {(o["series_id"], o["geo_id"], o["period_id"]): o["numeric_value"] for o in derived}
    problems = []
    for key in sorted(set(expected) | set(got)):
        e, g = expected.get(key), got.get(key)
        where = ":".join(key)
        if e is None:
            problems.append(f"{where}: published {g!r}, no value expected from the inputs")
        elif g is None:
            problems.append(f"{where}: expected {e!r} from the inputs, not published")
        elif not abs(g - e) <= 1e-9 * max(1.0, abs(e)):
            problems.append(f"{where}: published {g!r}, recomputed {e!r}")
    return {
        "method": DERIVED_METHOD,
        "series": len(indicators),
        "checked": len(got),
        "mismatches": len(problems),
        "examples": problems[:10],
    }


# -- bilateral trade (M3-04) ------------------------------------------------------------------------------

TRADE_METHOD = (
    "Seeded stratified sample of published bilateral trade rows, re-read from the TM ZIP member with the "
    "Python csv module (independent of the build reader, with its own element table); full count of TM "
    "rows in scope."
)
TRADE_CHECKED_FIELDS = [
    "reporter",
    "partner",
    "period",
    "commodity",
    "direction",
    "measure",
    "unit",
    "element_unit",
    "raw_value",
    "numeric_value",
    "flag",
    "status",
    "row_count",
]
# Written here apart from config/trade.yaml's roles: Food Trade Navigator's element table
# (pipeline/__main__.py ELEMENTS), element -> (direction, measure, unit).
TRADE_ELEMENTS = {
    "5610": ("import", "quantity", "t"),
    "5622": ("import", "value", "1000 USD"),
    "5910": ("export", "quantity", "t"),
    "5922": ("export", "value", "1000 USD"),
}


@dataclass(frozen=True)
class TradeFile:
    """The TM archive of a release and the scope its bilateral rows were built from."""

    archive: Path
    member: str
    limits: ArchiveLimits
    items: frozenset[str]
    elements: frozenset[str]
    first_year: int | None
    areas: Mapping[str, str]  # FAOSTAT area code -> geo_id


def trade_strata(
    observations: Sequence[Mapping[str, Any]], geo_types: Mapping[str, str]
) -> dict[str, list[int]]:
    """Stratum name -> indices of trade observations in it."""
    out: dict[str, list[int]] = {}

    def add(name: str, i: int) -> None:
        out.setdefault(name, []).append(i)

    by_flow: dict[tuple[str, str], list[int]] = {}
    for i, o in enumerate(observations):
        add(f"status_{o['status']}", i)
        add(f"{o['direction']}_{o['measure']}", i)
        add(_name("item", str(o["original_codes"]["item_code"])), i)
        add(f"partner_{geo_types.get(str(o['partner_geo_id']), 'unknown')}", i)
        for flag in o["flags"] or [""]:
            add(_name("flag", flag or "none"), i)
        year = _first_year(str(o["period_id"]))
        add(f"decade_{year - year % 10}", i)
        if o["partner_geo_id"] == o["reporter_geo_id"]:
            add("self_pair", i)
        if o["numeric_value"] == 0:
            add("zero", i)
        if o["raw_value"] is None:
            add("empty_cell", i)
        if o["numeric_value"] is not None:
            by_flow.setdefault((str(o["commodity_id"]), str(o["original_codes"]["element_code"])), []).append(
                i
            )
    for idx in by_flow.values():
        ranked = sorted(idx, key=lambda i: (observations[i]["numeric_value"], i))
        k = max(1, math.ceil(len(ranked) / 100))
        for i in ranked[:k]:
            add("extreme_low", i)
        for i in ranked[-k:]:
            add("extreme_high", i)
    return out


def reconcile_trade(
    observations: Sequence[Mapping[str, Any]],
    source: TradeFile,
    geo_types: Mapping[str, str],
    *,
    seed: int,
    per_stratum: int = PER_STRATUM,
) -> dict[str, Any]:
    """The ``trade_reconciliation`` block of the validation report. ``mismatches`` > 0 means failure."""
    groups = trade_strata(observations, geo_types)
    sample = draw(groups, seed, per_stratum)
    wanted: dict[tuple[str, str, str, str, str], int] = {}
    for i in sample:
        c = observations[i]["original_codes"]
        key = (
            c["reporter_code"],
            c["partner_code"],
            c["item_code"],
            c["element_code"],
            str(observations[i]["period_id"]),
        )
        wanted[key] = i
    found: dict[tuple[str, str, str, str, str], dict[str, str]] = {}
    problems: list[str] = []
    in_scope = 0
    with open_member(source.archive, source.member, source.limits) as fh:
        text = io.TextIOWrapper(io.BufferedReader(fh, 1 << 20), encoding="utf-8-sig", newline="")
        for row in csv.DictReader(text):
            item, element = _strip(row["Item Code"]), _strip(row["Element Code"])
            if item not in source.items or element not in source.elements:
                continue
            year = row["Year"].strip()
            if source.first_year is not None and (not year.isdigit() or int(year) < source.first_year):
                continue
            in_scope += 1
            key = (
                _strip(row["Reporter Country Code"]),
                _strip(row["Partner Country Code"]),
                item,
                element,
                year,
            )
            if key in wanted:
                if key in found:
                    problems.append(f"TM:{':'.join(key)}: source row appears twice")
                found[key] = row
    if in_scope != len(observations):
        problems.append(f"row count: {in_scope} TM rows in scope, {len(observations)} published trade rows")
    for key, i in sorted(wanted.items()):
        o = observations[i]
        ref = "TM:" + ":".join(key)
        row = found.get(key)
        if row is None:
            problems.append(f"{ref}: no source row")
            continue
        direction, measure, unit = TRADE_ELEMENTS.get(key[3], (None, None, None))
        raw, number = _expected(row)
        numeric = o["status"] in NUMERIC_STATUSES
        checks: dict[str, tuple[Any, Any]] = {
            "reporter": (o["reporter_geo_id"], source.areas.get(key[0])),
            "partner": (o["partner_geo_id"], source.areas.get(key[1])),
            "period": (o["period_id"], row["Year"].strip()),
            "commodity": (o["original_codes"]["item_code"], key[2]),
            "direction": (o["direction"], direction),
            "measure": (o["measure"], measure),
            "unit": ((o["unit"] or {}).get("code"), row["Unit"].strip()),
            "element_unit": (row["Unit"].strip(), unit),
            "raw_value": (o["raw_value"], raw),
            "flag": (o["flags"], [row["Flag"].strip()]),
            "numeric_value": (o["numeric_value"], number if numeric else None),
        }
        if raw is None:
            checks["status"] = ("numeric" if numeric else "value-free", "value-free")
        for name, (published, expected) in checks.items():
            if published != expected:
                problems.append(f"{ref}: {name} published {published!r}, source {expected!r}")
    return {
        "method": TRADE_METHOD,
        "seed": seed,
        "population": len(observations),
        "sample_size": len(sample),
        "strata": [
            {"stratum": name, "population": len(members), "sampled": len(set(members) & set(sample))}
            for name, members in sorted(groups.items())
        ],
        "checked_fields": list(TRADE_CHECKED_FIELDS),
        "mismatches": len(problems),
        "examples": problems[:10],
    }


# -- the API against the bulk archive (ADR 0007) -----------------------------------------------------------


@dataclass(frozen=True)
class SourceRow:
    """One observation as a source states it, in bulk-archive codes (API codes are mapped back first)."""

    area: str
    item: str
    element: str
    period: str
    value: str | None  # the raw string, exactly as published; None only when the source gives none
    flag: str | None
    unit: str | None

    @property
    def key(self) -> tuple[str, str, str, str]:
        return (self.area, self.item, self.element, self.period)


def same_value(bulk: str | None, api: str | None) -> bool:
    """Two raw value strings agree when they are equal, or when both are plain numbers of equal value.

    The bulk files write fixed decimals (``13933400.000000``) where the API drops trailing zeros
    (``13933400``), read from the 21 December 2026 data samples. A censored or other non-numeric string (for
    example ``<2.5``) must match exactly, and an empty value agrees only with an empty value."""
    if (bulk or None) == (api or None):
        return True
    if not bulk or not api:
        return False
    try:
        a, b = Decimal(bulk), Decimal(api)
    except InvalidOperation:
        return False
    return a.is_finite() and b.is_finite() and a == b


def reconcile_api(
    bulk: Iterable[SourceRow],
    api: Iterable[SourceRow],
    *,
    seed: int,
    per_stratum: int = PER_STRATUM,
) -> dict[str, object]:
    """Compare a seeded sample of the bulk rows (stratified by element) with the API's rows for the same keys.

    Values (the raw strings; plain numbers compare by value, so ``1.50`` equals ``1.5``, and a censored
    ``<2.5`` must match exactly), flags, units, and periods must agree.
    A row the API lacks, or an API row whose value is empty where the bulk's is not, is a mismatch. Missing
    stays missing: an empty value on both sides agrees. Nothing is resolved silently: every mismatch is listed
    for the owner as a QA error.
    """
    by_key = {r.key: r for r in api}
    strata: dict[str, list[int]] = {}
    rows = list(bulk)
    for i, r in enumerate(rows):
        strata.setdefault(f"element:{r.element}", []).append(i)
    mismatches: list[dict[str, object]] = []
    sample = draw(strata, seed, per_stratum)
    for i in sample:
        want = rows[i]
        got = by_key.get(want.key)
        if got is None:
            mismatches.append({"key": want.key, "field": "row", "bulk": "present", "api": "absent"})
            continue
        for field in ("value", "flag", "unit"):
            a, b = getattr(want, field), getattr(got, field)
            equal = same_value(a, b) if field == "value" else (a or None) == (b or None)
            if not equal:
                mismatches.append({"key": want.key, "field": field, "bulk": a, "api": b})
    return {
        "checked": len(sample),
        "strata": {name: len(members) for name, members in sorted(strata.items())},
        "mismatches": mismatches,
        "ok": not mismatches,
    }
