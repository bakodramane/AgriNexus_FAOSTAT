"""Bilateral trade grain in the release (M3-04, R-REL-04, R-DATA-05, R-STAT-02).

The FAOSTAT detailed trade matrix (TM) becomes bilateral :class:`TradeObservation` records in shards of
their own, one per commodity, reporter, and decade, with one index per commodity that pins the shards'
hashes::

    trade/<item code>/<namespace>-<code>/<YYYY>-<YYYY>.json   TradeShard (shard.schema.json#/$defs/TradeShard)
    index/trade/<item code>.json                            TradeIndex (release-manifest.schema.json)
    index/trade/<item code>-regions.json                    TradeRegions (1.11.0, M3-08)

Rules:

* Only the scope of ``config/trade.yaml`` is built: its items and elements, from ``matrix_from_year``.
* Every row keeps the reporter's perspective, its direction, measure, unit, raw value, status, and flag.
  An element's direction, measure, and unit come from the scope's ``roles``; a row with another unit is
  an error, never relabelled.
* Partners are typed by code (:mod:`agrinexus.partners`). An untyped partner, an aggregate partner or
  reporter, a partner or reporter outside the geography table, and a type that contradicts the table are
  errors: World and regional aggregates never enter the bilateral grain, which holds countries,
  territories, and historical areas only. TM has no aggregate partner with rows (M3-03).
* Two rows with the same reporter, partner, item, element, and period are an error (duplicate grain).
* Self-pairs (reporter = partner) are published as reported (D-89) and left out of the identified
  partner sum of the coverage report (D-90); the report also gives the sum with them, as Food Trade
  Navigator computed it.

The coverage report follows Food Trade Navigator's ``pipeline/reconcile.py`` (at the SHA in
``config/upstreams.yaml``): for each reporter, item, year, and flow with a TCL country total, the sum of
the values reported for identified (country) partners over the total. A total is never replaced by a
partner sum; the report is descriptive.

The regional sums (M3-08, P-TR-09) follow Food Trade Navigator's ``pipeline/regions.py``: one reporting
perspective, the five main UN M49 regions of ``config/trade.yaml``, self-pairs and missing values left
out, and the TCL national totals of each region's countries beside them. Historical partners and areas
with no region are left out too, and every row left out is counted in the file.

The TM data file is 8.5 GB, so it is read row by row, never whole.
"""

from __future__ import annotations

import csv
import io
import statistics
from collections import Counter
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from agrinexus import contracts
from agrinexus.archive import ArchiveLimits, open_member
from agrinexus.harmonise import Issues
from agrinexus.parse import ParseError, clean_code, parse_period, value_fields
from agrinexus.partners import FoodBalances, ProductionLinks, Regions, Scope

COMMODITY_NAMESPACE = "faostat_item"
TRADE_DIR = "trade"
INDEX_DIR = "index/trade"
# Food Trade Navigator's flow keys, used in the coverage examples so they can be compared with its report.
FLOW_KEYS = {
    ("import", "quantity"): "iq",
    ("import", "value"): "iv",
    ("export", "quantity"): "eq",
    ("export", "value"): "ev",
}
# Food Trade Navigator's reconcile sample (``pipeline/reconcile.py``): Egypt, Seychelles, Zimbabwe, the
# United States, France, and Botswana; wheat, cocoa beans, and husked rice; 2010, 2017, and 2024.
EXAMPLE_REPORTERS = ("59", "196", "181", "231", "68", "29")
EXAMPLE_ITEMS = ("15", "661", "31")
EXAMPLE_YEARS = (2010, 2017, 2024)
EXAMPLE_FLOWS = ("iv", "eq")
COVERAGE_METHOD = (
    "Food Trade Navigator's reconcile report (pipeline/reconcile.py): for each country reporter, item, "
    "year, and flow with a TCL total, the TM values reported for country partners summed and divided by "
    "the TCL total. Rows with a historical partner, empty values, and aggregate totals are outside the "
    "sum. Descriptive only: a total is never replaced by a partner sum."
)
RULES = (
    ("self_pairs_excluded", False),  # AgriNexus (D-90)
    ("self_pairs_included", True),  # Food Trade Navigator
)

_TM_COLUMNS = (
    "Reporter Country Code",
    "Partner Country Code",
    "Item Code",
    "Element Code",
    "Year Code",
    "Year",
    "Unit",
    "Value",
    "Flag",
)


def commodity_id(item: str) -> str:
    return f"{COMMODITY_NAMESPACE}:{item}"


def decade_start(year: int) -> int:
    return year - year % 10


def shard_path(item: str, reporter_geo_id: str, start: int) -> str:
    namespace, code = reporter_geo_id.split(":", 1)
    return f"{TRADE_DIR}/{item}/{namespace}-{code.lower()}/{start}-{start + 9}.json"


def regions_path(item: str) -> str:
    return f"{INDEX_DIR}/{item}-regions.json"


def index_path(item: str) -> str:
    return f"{INDEX_DIR}/{item}.json"


# -- rows -------------------------------------------------------------------------------------------------


def compact_row(o: Mapping[str, Any]) -> list[Any]:
    """A TradeObservation as a TradeShard row (columns ``contracts.TRADE_SHARD_COLUMNS``)."""
    q = o["qualifier"] or {}
    return [
        o["partner_geo_id"],
        o["original_codes"]["partner_code"],
        o["period_id"],
        o["original_codes"]["element_code"],
        o["direction"],
        o["measure"],
        o["unit"]["code"],
        o["raw_value"],
        o["numeric_value"],
        o["status"],
        q.get("comparator"),
        q.get("bound"),
        o["flags"],
    ]


def expand_trade_row(shard: Mapping[str, Any], row: Sequence[Any]) -> dict[str, Any]:
    """Inverse of :func:`compact_row`: one TradeShard row back to a full TradeObservation."""
    c = dict(zip(contracts.TRADE_SHARD_COLUMNS, row, strict=True))
    return {
        "record_type": shard["record_type"],
        "reporter_geo_id": shard["reporter_geo_id"],
        "partner_geo_id": c["partner_geo_id"],
        "period_id": c["period_id"],
        "commodity_id": shard["commodity_id"],
        "direction": c["direction"],
        "measure": c["measure"],
        "unit": shard["units"][c["unit"]],
        "source_release_id": shard["source_release_id"],
        "original_codes": {
            "reporter_code": shard["reporter_code"],
            "partner_code": c["partner_code"],
            "item_code": shard["item_code"],
            "element_code": c["element_code"],
        },
        "raw_value": c["raw_value"],
        "numeric_value": c["numeric_value"],
        "status": c["status"],
        "qualifier": None
        if c["comparator"] is None
        else {"comparator": c["comparator"], "bound": c["bound"]},
        "flags": c["flags"],
    }


def expand_trade_shard(shard: Mapping[str, Any]) -> list[dict[str, Any]]:
    return [expand_trade_row(shard, row) for row in shard["rows"]]


def tm_rows(archive: Path, member: str, limits: ArchiveLimits) -> Iterable[dict[str, str]]:
    """Stream the TM data member as dicts of the columns the grain reads (by header name)."""
    with open_member(archive, member, limits) as raw:
        reader = csv.reader(
            io.TextIOWrapper(io.BufferedReader(raw, 1 << 20), encoding="utf-8-sig", newline="")
        )
        header = next(reader)
        missing = [c for c in _TM_COLUMNS if c not in header]
        if missing:
            raise ValueError(f"TM data file lacks columns {missing}")
        idx = [(c, header.index(c)) for c in _TM_COLUMNS]
        for values in reader:
            yield {c: values[i] for c, i in idx}


# -- the grain --------------------------------------------------------------------------------------------


@dataclass
class _Flow:
    """Identified partner sums for one reporter, item, year, and flow."""

    with_self: float = 0.0
    without_self: float = 0.0
    identified_with_self: int = 0
    identified_without_self: int = 0


@dataclass
class Grain:
    """The bilateral rows of a release, by partition, and what the coverage report needs."""

    source_release_id: str
    # reporter code -> its geography; (item, reporter code, decade) -> compact rows (TRADE_SHARD_COLUMNS)
    reporters: dict[str, dict[str, Any]] = field(default_factory=dict)
    partitions: dict[tuple[str, str, int], list[list[Any]]] = field(default_factory=dict)
    units: dict[str, dict[str, Any]] = field(default_factory=dict)
    geographies: dict[str, dict[str, Any]] = field(default_factory=dict)
    periods: dict[str, dict[str, Any]] = field(default_factory=dict)
    flows: dict[tuple[str, int, str, str], _Flow] = field(default_factory=dict)  # item, year, reporter, key
    self_pair_rows: int = 0
    other_partner_rows: int = 0
    rows: int = 0

    def context(self, item: str, reporter: str) -> dict[str, Any]:
        """The shard fields a row needs to expand to a full TradeObservation."""
        return {
            "record_type": "bilateral",
            "reporter_geo_id": self.reporters[reporter]["geo_id"],
            "reporter_code": reporter,
            "commodity_id": commodity_id(item),
            "item_code": item,
            "source_release_id": self.source_release_id,
            "units": self.units,
        }


def build_grain(
    rows: Iterable[Mapping[str, str]],
    *,
    source_release_id: str,
    scope: Scope,
    partner_types: Mapping[str, str],
    geographies: Mapping[str, dict[str, Any]],
    units: Mapping[str, dict[str, Any]],
    issues: Issues,
) -> Grain:
    """Bilateral TradeObservations from TM rows; problems go to ``issues`` as errors."""
    out = Grain(source_release_id)
    seen: set[tuple[str, str, str, str, str]] = set()
    periods: dict[tuple[str, str], dict[str, Any]] = {}
    unit_records = out.units
    outside = 0
    for row in rows:
        item = clean_code(row["Item Code"]) or ""
        element = clean_code(row["Element Code"]) or ""
        year = (row["Year"] or "").strip()
        if not scope.matrix_row(item, element, year):
            outside += 1
            continue
        reporter = clean_code(row["Reporter Country Code"]) or ""
        partner = clean_code(row["Partner Country Code"]) or ""
        ref = f"TM:{reporter}:{partner}:{item}:{element}:{year}"
        kind = partner_types.get(partner)
        if kind is None:
            issues.error("trade_partner_untyped", "A TM partner code has no type (config/trade.yaml).", ref)
            continue
        if kind in ("aggregate", "special"):
            issues.error(
                "trade_partner_not_area",
                "A TM partner in scope is an aggregate or special area; the grain holds areas only.",
                f"{ref} ({kind})",
            )
            continue
        rgeo, pgeo = geographies.get(reporter), geographies.get(partner)
        if rgeo is None or pgeo is None:
            issues.error(
                "trade_area_unmapped",
                "A TM reporter or partner is not in the release's geography table.",
                ref,
            )
            continue
        if rgeo["geo_type"] != "country":
            issues.error(
                "trade_reporter_not_country",
                "A TM reporter is not a country or territory; aggregates are kept apart from countries.",
                f"{ref} ({rgeo['geo_type']})",
            )
            continue
        if pgeo["geo_type"] != kind:
            issues.error(
                "trade_partner_type_mismatch",
                "A TM partner's type differs from its type in the geography table.",
                f"{ref} ({kind} vs {pgeo['geo_type']})",
            )
            continue
        role = scope.roles[element]
        unit = (row["Unit"] or "").strip()
        if unit != role.unit:
            issues.error(
                "unit_mismatch",
                "Row unit differs from the element's unit in config/trade.yaml; it would be mislabelled.",
                f"{ref} ({unit!r} vs {role.unit!r})",
            )
            continue
        try:
            pkey = (year, (row["Year Code"] or "").strip())
            if pkey not in periods:
                periods[pkey] = parse_period(*pkey)
            period = periods[pkey]
            values = value_fields(row["Value"], row["Flag"])
        except ParseError as exc:
            issues.error("unreadable_value", "Value, flag, or year cannot be read.", f"{ref}: {exc}")
            continue
        grain_key = (reporter, partner, item, element, period["period_id"])
        if grain_key in seen:
            issues.error(
                "trade_duplicate_grain",
                "Two TM rows give the same reporter, partner, item, element, and year.",
                ref,
            )
            continue
        seen.add(grain_key)
        if unit not in unit_records:
            u = units.get(unit)
            if u is None:
                issues.error("unit_not_registered", "A trade unit is not in config/units.yaml.", unit)
                continue
            unit_records[unit] = {"code": unit, "label": dict(u["label"]), "multiplier": u["multiplier"]}
        obs = {
            "record_type": "bilateral",
            "reporter_geo_id": rgeo["geo_id"],
            "partner_geo_id": pgeo["geo_id"],
            "period_id": period["period_id"],
            "commodity_id": commodity_id(item),
            "direction": role.direction,
            "measure": role.measure,
            "unit": unit_records[unit],
            "source_release_id": source_release_id,
            "original_codes": {
                "reporter_code": reporter,
                "partner_code": partner,
                "item_code": item,
                "element_code": element,
            },
            **values,
        }
        start = int(period["start"][:4])
        out.reporters[reporter] = rgeo
        # Each row must expand back to the observation it came from and satisfy the full contract (the
        # tuple schema alone cannot check "missing is not zero").
        row_out = compact_row(obs)
        if expand_trade_row(out.context(item, reporter), row_out) != obs:
            issues.error("shard_roundtrip", "A trade shard row does not expand to its observation.", ref)
        problems = contracts.errors("trade-observation", obs)
        if problems:
            issues.error(
                "contract_violation", "A record does not satisfy its contract.", f"{ref}: {problems[0]}"
            )
        out.partitions.setdefault((item, reporter, decade_start(start)), []).append(row_out)
        out.geographies.setdefault(rgeo["geo_id"], rgeo)
        out.geographies.setdefault(pgeo["geo_id"], pgeo)
        out.periods.setdefault(period["period_id"], period)
        out.rows += 1
        self_pair = reporter == partner
        if self_pair:
            out.self_pair_rows += 1
        if kind != "country":
            out.other_partner_rows += 1
            continue
        if obs["numeric_value"] is None:
            continue
        flow = out.flows.setdefault(
            (item, start, reporter, FLOW_KEYS[(role.direction, role.measure)]), _Flow()
        )
        flow.with_self += obs["numeric_value"]
        flow.identified_with_self += 1
        if not self_pair:
            flow.without_self += obs["numeric_value"]
            flow.identified_without_self += 1
    if outside:
        issues.skip(
            "trade_outside_scope",
            "TM rows outside the trade scope (items, elements, years of config/trade.yaml).",
            f"first year {scope.matrix_from_year}",
            outside,
        )
    return out


class GrainView(Sequence[dict[str, Any]]):
    """Every bilateral row of a grain as a full TradeObservation, expanded when read (for the sample)."""

    def __init__(self, grain: Grain) -> None:
        self._grain = grain
        self._index = [
            (key, j) for key in sorted(grain.partitions) for j in range(len(grain.partitions[key]))
        ]
        self._contexts: dict[tuple[str, str], dict[str, Any]] = {}

    def __len__(self) -> int:
        return len(self._index)

    def __getitem__(self, i: int) -> dict[str, Any]:  # type: ignore[override]
        (item, reporter, start), j = self._index[i]
        ctx = self._contexts.get((item, reporter))
        if ctx is None:
            ctx = self._contexts[(item, reporter)] = self._grain.context(item, reporter)
        return expand_trade_row(ctx, self._grain.partitions[(item, reporter, start)][j])


# -- shards and indexes -----------------------------------------------------------------------------------


Files = dict[str, tuple[str, str, bytes]]


_PARTNER, _PERIOD, _ELEMENT, _UNIT = (
    contracts.TRADE_SHARD_COLUMNS.index(c) for c in ("partner_geo_id", "period_id", "element_code", "unit")
)


def _row_sort(periods: Mapping[str, Mapping[str, Any]]) -> Callable[[Sequence[Any]], tuple[Any, ...]]:
    def key(r: Sequence[Any]) -> tuple[Any, ...]:
        return (periods[r[_PERIOD]]["start"], r[_PERIOD], r[_PARTNER], r[_ELEMENT])

    return key


def shard_files(
    grain: Grain,
    *,
    release_id: str,
    synthetic: bool,
    issues: Issues,
    dumps: Callable[[Any], bytes],
    sha256_bytes: Callable[[bytes], str],
) -> tuple[Files, list[dict[str, Any]]]:
    """The trade shards and per-commodity indexes, each checked against its contract (rows were checked
    one by one in :func:`build_grain`). Returns the files and the manifest's ``trade`` entries.
    """
    files: Files = {}
    by_item: dict[str, list[dict[str, Any]]] = {}
    key = _row_sort(grain.periods)
    for (item, reporter, start), rows in sorted(grain.partitions.items()):
        rows.sort(key=key)
        rgeo = grain.reporters[reporter]
        units = {r[_UNIT]: grain.units[r[_UNIT]] for r in rows}
        shard = {
            "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
            "shard_id": f"{commodity_id(item)}@{rgeo['geo_id']}@{start}-{start + 9}",
            "release_id": release_id,
            "synthetic": synthetic,
            "record_type": "bilateral",
            "commodity_id": commodity_id(item),
            "item_code": item,
            "reporter_geo_id": rgeo["geo_id"],
            "reporter_code": reporter,
            "source_release_id": grain.source_release_id,
            "period_start": f"{start:04d}-01-01",
            "period_end": f"{start + 9:04d}-12-31",
            "units": dict(sorted(units.items())),
            "columns": list(contracts.TRADE_SHARD_COLUMNS),
            "rows": rows,
        }
        path = shard_path(item, rgeo["geo_id"], start)
        problems = contracts.errors("trade-shard", shard)
        if problems:
            issues.error(
                "contract_violation", "A record does not satisfy its contract.", f"{path}: {problems[0]}"
            )
        if path in files:
            issues.error("trade_path_collision", "Two trade shards share a path.", path)
        body = dumps(shard)
        files[path] = ("shard", "trade-shard", body)
        by_item.setdefault(item, []).append(
            {
                "path": path,
                "reporter_geo_id": rgeo["geo_id"],
                "period_start": shard["period_start"],
                "period_end": shard["period_end"],
                "rows": len(rows),
                "sha256": sha256_bytes(body),
                "bytes": len(body),
            }
        )
    entries = []
    for item in sorted(by_item, key=int):
        doc = {
            "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
            "release_id": release_id,
            "synthetic": synthetic,
            "commodity_id": commodity_id(item),
            "item_code": item,
            "source_release_id": grain.source_release_id,
            "files": by_item[item],
        }
        problems = contracts.errors("trade-index", doc)
        if problems:
            issues.error(
                "contract_violation",
                "A record does not satisfy its contract.",
                f"{index_path(item)}: {problems[0]}",
            )
        files[index_path(item)] = ("index", "trade-index", dumps(doc))
        entries.append(
            {
                "commodity_id": commodity_id(item),
                "item_code": item,
                "index": index_path(item),
                "reporters": len({f["reporter_geo_id"] for f in by_item[item]}),
                "partitions": len(by_item[item]),
                "rows": sum(f["rows"] for f in by_item[item]),
            }
        )
    return files, entries


# -- regional sums (M3-08) --------------------------------------------------------------------------------

REGIONS_METHOD = (
    "Food Trade Navigator's regional sums (pipeline/regions.py): for each year, flow, and pair of UN M49 "
    "regions, the numeric values that reporters in the first region declare with partners in the second, "
    "from the reporters' perspective only. Self-pairs, missing values, historical partners, and areas with "
    "no region are left out and counted. Totals sum the numeric national totals (TCL) of each region's "
    "countries, whether or not they report partners. Descriptive: no figure replaces a reported value."
)
_DIRECTION, _MEASURE, _NUMERIC = (
    contracts.TRADE_SHARD_COLUMNS.index(c) for c in ("direction", "measure", "numeric_value")
)
_KEY_ROLE = {key: role for role, key in FLOW_KEYS.items()}
_EXCLUDED = ("self_pair_rows", "missing_value_rows", "historical_partner_rows", "no_region_rows")


def regional_files(
    grain: Grain,
    totals: Iterable[Mapping[str, Any]],
    regions: Regions,
    *,
    release_id: str,
    synthetic: bool,
    totals_source_release_id: str | None,
    first_year: int | None,
    issues: Issues,
    dumps: Callable[[Any], bytes],
) -> tuple[Files, dict[str, str]]:
    """One TradeRegions file per commodity; returns the files and the manifest path by item.

    ``totals`` are the published TCL observations of the scope's items and elements, with ``_item`` and
    ``_key`` (flow key) attached, as for :func:`coverage`.
    """
    region_of: dict[str, str | None] = {
        gid: regions.of(g.get("m49")) for gid, g in grain.geographies.items() if g["geo_type"] == "country"
    }
    flows: dict[str, dict[tuple[str, str, str, str, str], list[Any]]] = {}
    reporters: dict[tuple[str, str, str, str, str, str], set[str]] = {}
    in_matrix: dict[tuple[str, str, str, str, str], set[str]] = {}  # item, period, flow, reporter region
    excluded: dict[str, Counter[str]] = {}
    no_region: dict[str, set[str]] = {}
    for (item, reporter, _start), rows in grain.partitions.items():
        rgeo = grain.reporters[reporter]["geo_id"]
        out = flows.setdefault(item, {})
        ex = excluded.setdefault(item, Counter())
        missing_regions = no_region.setdefault(item, set())
        for r in rows:
            partner = r[_PARTNER]
            if partner == rgeo:
                ex["self_pair_rows"] += 1
                continue
            if r[_NUMERIC] is None:
                ex["missing_value_rows"] += 1
                continue
            if partner not in region_of:
                ex["historical_partner_rows"] += 1
                continue
            rreg, preg = region_of.get(rgeo), region_of[partner]
            if rreg is None or preg is None:
                ex["no_region_rows"] += 1
                missing_regions.update(g for g, reg in ((rgeo, rreg), (partner, preg)) if reg is None)
                continue
            key = (r[_PERIOD], r[_DIRECTION], r[_MEASURE], rreg, preg)
            cell = out.setdefault(key, [0.0, 0])
            cell[0] += r[_NUMERIC]
            if r[_NUMERIC] < 0:
                cell[1] += 1
            reporters.setdefault((item, *key), set()).add(rgeo)
            in_matrix.setdefault((item, *key[:4]), set()).add(rgeo)
    national: dict[str, dict[tuple[str, str, str, str], list[Any]]] = {}
    for o in totals:
        year = int(str(o["period_id"])[:4])
        if first_year is not None and year < first_year:
            continue
        reg = regions.of(o.get("_m49")) if o.get("_geo_type") == "country" else None
        if reg is None:
            continue
        direction, measure = _KEY_ROLE[o["_key"]]
        cell = national.setdefault(o["_item"], {}).setdefault(
            (str(o["period_id"]), direction, measure, reg), [None, 0]
        )
        if o["numeric_value"] is not None:
            cell[0] = (cell[0] or 0.0) + o["numeric_value"]
            cell[1] += 1
    labels = [{"code": c, "label": dict(regions.labels[c])} for c in sorted(regions.labels)]
    files: Files = {}
    paths: dict[str, str] = {}
    for item in sorted(flows, key=int):
        doc = {
            "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
            "release_id": release_id,
            "synthetic": synthetic,
            "commodity_id": commodity_id(item),
            "item_code": item,
            "source_release_id": grain.source_release_id,
            "totals_source_release_id": totals_source_release_id,
            "method": REGIONS_METHOD,
            "regions": labels,
            "flows": [
                {
                    "period_id": k[0],
                    "direction": k[1],
                    "measure": k[2],
                    "reporter_region": k[3],
                    "partner_region": k[4],
                    "value": v[0],
                    "reporters": len(reporters[(item, *k)]),
                    "negative_rows": v[1],
                }
                for k, v in sorted(flows[item].items())
            ],
            "totals": [
                {
                    "period_id": k[0],
                    "direction": k[1],
                    "measure": k[2],
                    "region": k[3],
                    "value": national.get(item, {}).get(k, [None, 0])[0],
                    "reporters": national.get(item, {}).get(k, [None, 0])[1],
                    "matrix_reporters": len(in_matrix.get((item, *k), ())),
                }
                for k in sorted(
                    national.get(item, {}).keys() | {key[1:] for key in in_matrix if key[0] == item}
                )
            ],
            "excluded": {
                **{k: excluded[item][k] for k in _EXCLUDED},
                "no_region_geo_ids": sorted(no_region[item]),
            },
        }
        path = regions_path(item)
        problems = contracts.errors("trade-regions", doc)
        if problems:
            issues.error(
                "contract_violation", "A record does not satisfy its contract.", f"{path}: {problems[0]}"
            )
        files[path] = ("index", "trade-regions", dumps(doc))
        paths[item] = path
    if any(no_region.values()):
        issues.warning(
            "trade_area_without_region",
            "Trade areas with no M49 region (config/trade.yaml) are left out of the regional sums.",
            ", ".join(sorted(set().union(*no_region.values())))[:500],
            sum(len(v) for v in no_region.values()),
        )
    return files, paths


# -- coverage ---------------------------------------------------------------------------------------------


def coverage(
    grain: Grain,
    totals: Iterable[Mapping[str, Any]],
    *,
    totals_source_release_id: str,
    first_year: int,
    geo_types: Mapping[str, str],
    geo_codes: Mapping[str, str],
) -> dict[str, Any]:
    """The ``trade_coverage`` block: identified partner sums against TCL totals (descriptive).

    ``totals`` are the published TCL observations of the scope's items and elements, with
    ``_item`` and ``_key`` (flow key) attached; ``geo_codes`` maps a geo_id to its FAOSTAT area code.
    """
    tcl: dict[tuple[str, int, str, str], Mapping[str, Any]] = {}
    for o in totals:
        year = int(str(o["period_id"])[:4])
        if year < first_year or geo_types.get(o["geo_id"]) != "country":
            continue
        tcl[(o["_item"], year, geo_codes[o["geo_id"]], o["_key"])] = o
    rules = []
    for name, with_self in RULES:
        counts = Counter(
            {
                k: 0
                for k in (
                    "tcl_country_rows",
                    "tcl_null_or_nonpositive",
                    "positive_tcl_without_identified_tm",
                    "matched_positive_tcl",
                    "below_90",
                    "from_90_to_100",
                    "above_100",
                    "tm_keys_without_tcl_country_row",
                )
            }
        )
        ratios = []
        for key, o in tcl.items():
            counts["tcl_country_rows"] += 1
            value = o["numeric_value"]
            flow = grain.flows.get(key)
            identified = (
                (flow.identified_with_self if with_self else flow.identified_without_self) if flow else 0
            )
            if value is None or value <= 0:
                counts["tcl_null_or_nonpositive"] += 1
            elif not identified:
                counts["positive_tcl_without_identified_tm"] += 1
            else:
                total = flow.with_self if with_self else flow.without_self  # type: ignore[union-attr]
                ratio = round(total / value, 11)
                ratios.append(ratio)
                counts["matched_positive_tcl"] += 1
                counts["below_90" if ratio < 0.9 else "above_100" if ratio > 1 else "from_90_to_100"] += 1
        counts["tm_keys_without_tcl_country_row"] = sum(
            1
            for key, f in grain.flows.items()
            if key not in tcl and (f.identified_with_self if with_self else f.identified_without_self)
        )
        rules.append(
            {
                "rule": name,
                "counts": dict(counts),
                "median_coverage_pct": 100 * statistics.median(ratios) if ratios else None,
            }
        )
    examples = []
    for year in EXAMPLE_YEARS:
        for item in EXAMPLE_ITEMS:
            for reporter in EXAMPLE_REPORTERS:
                for flow_key in EXAMPLE_FLOWS:
                    key = (item, year, reporter, flow_key)
                    o = tcl.get(key)
                    if o is None:
                        continue
                    f = grain.flows.get(key)
                    known = f.without_self if f and f.identified_without_self else None
                    value = o["numeric_value"]
                    examples.append(
                        {
                            "key": f"{year}/{item}/{reporter}/{flow_key}",
                            "identified": known,
                            "total": value,
                            "total_flags": list(o["flags"]),
                            "coverage_pct": 100 * known / value
                            if known is not None and value is not None and value > 0
                            else None,
                        }
                    )
    return {
        "method": COVERAGE_METHOD,
        "totals_source_release_id": totals_source_release_id,
        "matrix_source_release_id": grain.source_release_id,
        "first_year": first_year,
        "rules": rules,
        "self_pair_rows": grain.self_pair_rows,
        "other_partner_rows": grain.other_partner_rows,
        "examples": examples,
    }


# -- release step -----------------------------------------------------------------------------------------


def totals_series(series_records: Iterable[Mapping[str, Any]], scope: Scope) -> dict[str, tuple[str, str]]:
    """TCL series of the scope's items (not aggregates): series_id -> (item code, flow key)."""
    out = {}
    for rec in series_records:
        if rec.get("domain") != "TCL":
            continue
        item, element = str(rec["item"]["code"]), str((rec.get("element") or {}).get("code"))
        if item in scope.items and element in scope.roles:
            role = scope.roles[element]
            out[str(rec["series_id"])] = (item, FLOW_KEYS[(role.direction, role.measure)])
    return out


# FAOSTAT food-balance (FBS) elements read for a group, by role (Food Trade Navigator
# pipeline/food_balances.py ELEMENTS at bc39137), and the derived ratios on them (M3-09).
FBS_ROLES = {
    "5511": "production",
    "5611": "imports",
    "5911": "exports",
    "5301": "domestic_supply",
    "5072": "stock_variation",
}
FBS_RATIOS = ("import_dependency", "self_sufficiency")


def food_balance_links(
    entries: Sequence[dict[str, Any]], food_balances: FoodBalances, series_ids: Iterable[str]
) -> int:
    """Add ``food_balance`` (contracts 1.12.0) to each trade entry, in place, from the reviewed mapping
    and the series the release publishes. Nothing is added when the release has no FBS series. Returns
    the number of entries linked to a group with at least one series."""
    published = set(series_ids)
    if not any(s.startswith("faostat.fbs.") for s in published):
        return 0
    linked = 0
    for e in entries:
        item = e["item_code"]
        group = food_balances.products.get(item)
        if group is None:
            note = food_balances.unmapped.get(item)
            e["food_balance"] = {
                "group_code": None, "items": [], "series": {}, "note": dict(note) if note else None,
            }  # fmt: skip
            continue
        series = {
            role: sid
            for element, role in FBS_ROLES.items()
            if (sid := f"faostat.fbs.{group}.{element}") in published
        }
        series.update({m: sid for m in FBS_RATIOS if (sid := f"derived.{m}.fbs.{group}") in published})
        e["food_balance"] = {
            "group_code": group, "items": list(food_balances.items_of(group)), "series": series, "note": None,
        }  # fmt: skip
        linked += bool(series)
    return linked


# Production of an item (QCL element 5510): the series the crop thread links a traded item to (M3-10).
PRODUCTION = "faostat.qcl.{item}.5510"


def production_links(
    entries: Sequence[dict[str, Any]],
    links: ProductionLinks,
    series_ids: Iterable[str],
    issues: Issues,
) -> None:
    """Add ``production`` (contracts 1.13.0) to each trade entry, in place (M3-10, R-PROF-03).

    ``same`` when the release publishes production under the traded item's own code (FAOSTAT uses one item
    list across domains); ``related`` when a reviewed entry names production items the release carries,
    with its note; ``none`` otherwise, with the reviewed note if there is one. A reviewed entry for an item
    the release publishes under its own code is an error: the note would describe a gap that is not there.
    """
    published = set(series_ids)
    for e in entries:
        item = e["item_code"]
        reviewed = links.related.get(item)
        if PRODUCTION.format(item=item) in published:
            if reviewed is not None:
                issues.error(
                    "production_link_stale",
                    "A reviewed production link (config/trade.yaml production_links) names an item the "
                    "release publishes under its own code; remove or revise the entry.",
                    f"item {item}",
                )
            e["production"] = {"relation": "same", "items": [item], "note": None}
            continue
        if reviewed is None:
            e["production"] = {"relation": "none", "items": [], "note": None}
            continue
        items, note = reviewed
        present = [i for i in items if PRODUCTION.format(item=i) in published]
        e["production"] = {"relation": "related" if present else "none", "items": present, "note": dict(note)}


def _derived_ids(h: Any) -> set[str]:
    """Derived series ids in the harmonised observations (the derived step runs before trade)."""
    return {o["series_id"] for o in h.observations if o["series_id"].startswith("derived.")}


def release_step(
    *,
    archive: Path,
    member: str,
    limits: ArchiveLimits,
    source_release_id: str,
    scope: Scope,
    partner_types: Mapping[str, str],
    geographies: Mapping[str, dict[str, Any]],
    units: Mapping[str, dict[str, Any]],
    release_id: str,
    synthetic: bool,
    totals: Mapping[str, tuple[str, str]],
    totals_source_release_id: str | None,
    seed: int,
    per_stratum: int,
    regions: Regions | None = None,
    food_balances: FoodBalances | None = None,
    production: ProductionLinks | None = None,
) -> Any:
    """The release builder's trade step (:data:`agrinexus.release.TradeStep`) for one TM archive.

    With ``regions``, each commodity also gets its regional sums (M3-08).
    """
    from agrinexus import reconcile
    from agrinexus.release import TradeOutput, dumps, sha256_bytes

    geo_types = {g["geo_id"]: g["geo_type"] for g in geographies.values()}
    geo_codes = {g["geo_id"]: code for code, g in geographies.items()}
    geo_m49 = {g["geo_id"]: g.get("m49") for g in geographies.values()}

    def run(h: Any, issues: Issues) -> TradeOutput:
        grain = build_grain(
            tm_rows(archive, member, limits),
            source_release_id=source_release_id,
            scope=scope,
            partner_types=partner_types,
            geographies=geographies,
            units=units,
            issues=issues,
        )
        files, entries = shard_files(
            grain,
            release_id=release_id,
            synthetic=synthetic,
            issues=issues,
            dumps=dumps,
            sha256_bytes=sha256_bytes,
        )

        def published() -> Iterable[dict[str, Any]]:
            return (
                {**o, "_item": totals[o["series_id"]][0], "_key": totals[o["series_id"]][1]}
                for o in h.observations
                if o["series_id"] in totals
            )

        if regions is not None:
            region_files, region_paths = regional_files(
                grain,
                (
                    {**o, "_m49": geo_m49.get(o["geo_id"]), "_geo_type": geo_types.get(o["geo_id"])}
                    for o in published()
                ),
                regions,
                release_id=release_id,
                synthetic=synthetic,
                totals_source_release_id=totals_source_release_id,
                first_year=scope.matrix_from_year,
                issues=issues,
                dumps=dumps,
            )
            files.update(region_files)
            for e in entries:
                if e["item_code"] in region_paths:
                    e["regions"] = region_paths[e["item_code"]]
        if food_balances is not None:
            food_balance_links(entries, food_balances, {*h.series, *_derived_ids(h)})
        if production is not None:
            production_links(entries, production, h.series, issues)
        cov = None
        if totals_source_release_id is not None and scope.matrix_from_year is not None:
            cov = coverage(
                grain,
                published(),
                totals_source_release_id=totals_source_release_id,
                first_year=scope.matrix_from_year,
                geo_types=geo_types,
                geo_codes=geo_codes,
            )
        source = reconcile.TradeFile(
            archive,
            member,
            limits,
            frozenset(scope.items),
            frozenset(scope.elements),
            scope.matrix_from_year,
            {code: g["geo_id"] for code, g in geographies.items()},
        )

        def check() -> dict[str, Any]:
            return reconcile.reconcile_trade(
                GrainView(grain), source, geo_types, seed=seed, per_stratum=per_stratum
            )

        return TradeOutput(files, entries, grain.rows, grain.geographies, grain.periods, cov, check)

    return run
