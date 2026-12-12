"""Trade scope and partner crosswalk (R-DATA-07, R-STAT-02, M3-03).

``config/trade.yaml`` sets the trade scope (items, elements, and first years) and the reviewed list of special
partners. This module types every partner code of the FAOSTAT detailed trade matrix (TM) by code, never by
label, and measures what the scope holds in the fetched TCL and TM archives: rows by partner type,
self-pairs (reporter = partner), and the rows M3-04 would build. ``agrinexus trade-scope`` runs it.

Partner types:

* ``aggregate``: the geography crosswalk's rule (:func:`agrinexus.geography.classify`);
* ``historical``: an area listed in ``config/geography.yaml`` as historical;
* ``country``: a country or territory, its code in one of the configured area lists or among TM's
  reporters, with the same M49 code there (no view on status, as in the geography crosswalk);
* ``special``: a code in none of those lists, reviewed and listed in ``config/trade.yaml``.

Any other code is a problem: reported, never mapped. Self-pairs are counted and reported; whether they count
towards identified partners is decided where partner sums are built (M3-04, M3-08).

The TM data file is 8.5 GB uncompressed, so it is read row by row from the archive, never whole. Food Trade
Navigator (``pipeline/__main__.py`` ``area``, at the SHA in ``config/upstreams.yaml``) typed partners the
same way; the differences are the reviewed special list in place of "anything without an ISO code", and
untyped codes reported in place of being called special.
"""

from __future__ import annotations

import csv
import io
import json
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator

from agrinexus import faostat, geography, registry
from agrinexus.archive import ArchiveLimits, open_member
from agrinexus.parse import clean_code, clean_m49

TRADE_PATH = registry.CONFIG_DIR / "trade.yaml"
SCHEMA_PATH = registry.CONFIG_DIR / "trade.schema.json"
PARTNER_TYPES = ("country", "historical", "aggregate", "special")


class TradeConfigError(ValueError):
    """config/trade.yaml breaks its schema or its own rules."""


@dataclass(frozen=True)
class Role:
    """What an element is from the reporter's perspective, and the unit its rows carry (M3-04)."""

    direction: str  # import | export
    measure: str  # quantity | value
    unit: str


@dataclass(frozen=True)
class Scope:
    items: tuple[str, ...]
    aggregate_items: tuple[str, ...]
    elements: tuple[str, ...]
    totals_from_year: int | None
    matrix_from_year: int | None
    roles: Mapping[str, Role] = field(default_factory=dict)

    def totals_row(self, item: str, element: str, year: str) -> bool:
        """A TCL row in scope: an item or an item aggregate, a scope element, from the first year."""
        return (
            (item in self.items or item in self.aggregate_items)
            and element in self.elements
            and _from(year, self.totals_from_year)
        )

    def matrix_row(self, item: str, element: str, year: str) -> bool:
        """A TM row in scope. Item aggregates are not in TM."""
        return item in self.items and element in self.elements and _from(year, self.matrix_from_year)


def _from(year: str, first: int | None) -> bool:
    return first is None or (year.isdigit() and int(year) >= first)


@dataclass(frozen=True)
class Special:
    m49: str
    note: str


@dataclass(frozen=True)
class Regions:
    """The five main UN M49 regions (M3-08, P-TR-09): labels by region code, region by country M49 code."""

    labels: Mapping[str, Mapping[str, str]]
    members: Mapping[str, str]

    def of(self, m49: str | None) -> str | None:
        return self.members.get(m49) if m49 else None


@dataclass(frozen=True)
class FoodBalances:
    """Food-balance group of each traded item (M3-09, P-TR-07, OV-20), from Food Trade Navigator
    pipeline/food_balances.py at bc39137: ``products`` (traded item -> FBS group), the reviewed
    ``shared_groups``, and the scope items with no group, with the reason (``unmapped``)."""

    products: Mapping[str, str]
    shared_groups: Mapping[str, tuple[str, ...]]
    unmapped: Mapping[str, Mapping[str, str]]

    def groups(self) -> list[str]:
        """Every mapped FBS group, once, in first-mapped order."""
        return list(dict.fromkeys(self.products.values()))

    def items_of(self, group: str) -> tuple[str, ...]:
        return tuple(sorted((i for i, g in self.products.items() if g == group), key=int))


@dataclass(frozen=True)
class ProductionLinks:
    """Reviewed relation of traded items whose own code has no production series (M3-10, R-PROF-03):
    traded item -> (production items it may be read beside, note in each language)."""

    related: Mapping[str, tuple[tuple[str, ...], Mapping[str, str]]]


def unreviewed_shared_groups(
    products: Mapping[str, str], reviewed: Mapping[str, Sequence[str]]
) -> dict[str, tuple[str, ...]]:
    """FBS groups shared by traded items that ``reviewed`` does not list exactly (FTN
    ``unreviewed_shared_groups``)."""
    groups: dict[str, list[str]] = {}
    for trade, food in products.items():
        groups.setdefault(food, []).append(trade)
    return {
        food: tuple(sorted(trades, key=int))
        for food, trades in groups.items()
        if len(trades) > 1
        and tuple(sorted(reviewed.get(food, ()), key=int)) != tuple(sorted(trades, key=int))
    }


@dataclass(frozen=True)
class TradeConfig:
    scope: Scope
    area_lists: tuple[str, ...]
    special: Mapping[str, Special]
    regions: Regions = field(default_factory=lambda: Regions({}, {}))
    food_balances: FoodBalances = field(default_factory=lambda: FoodBalances({}, {}, {}))
    production_links: ProductionLinks = field(default_factory=lambda: ProductionLinks({}))


def load(path: Path | None = None) -> TradeConfig:
    raw = yaml.safe_load((path or TRADE_PATH).read_text(encoding="utf-8"))
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    problems = [
        f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}"
        for e in Draft202012Validator(schema).iter_errors(raw)
    ]
    if problems:
        raise TradeConfigError("config/trade.yaml breaks its schema:\n" + "\n".join(problems))
    s = raw["scope"]
    scope = Scope(
        items=tuple(s["items"]),
        aggregate_items=tuple(s["aggregate_items"]),
        elements=tuple(s["elements"]),
        totals_from_year=s["totals_from_year"],
        matrix_from_year=s["matrix_from_year"],
        roles={str(k): Role(v["direction"], v["measure"], v["unit"]) for k, v in s["roles"].items()},
    )
    if set(scope.roles) != set(scope.elements):
        raise TradeConfigError("config/trade.yaml: `roles` must name exactly the scope's elements")
    if len({(r.direction, r.measure) for r in scope.roles.values()}) != len(scope.roles):
        raise TradeConfigError("config/trade.yaml: two elements have the same direction and measure")
    overlap = set(scope.items) & set(scope.aggregate_items)
    if overlap:
        raise TradeConfigError(f"config/trade.yaml: items both item and aggregate: {sorted(overlap)}")
    p = raw["partners"]
    special = {str(k): Special(str(v["m49"]), str(v["note"])) for k, v in p["special"].items()}
    r = raw["regions"]
    labels = {str(k): {"en": str(v["en"]), "fr": str(v["fr"])} for k, v in r["labels"].items()}
    members = {str(k): str(v) for k, v in r["members"].items()}
    unknown = sorted({v for v in members.values() if v not in labels})
    if unknown:
        raise TradeConfigError(f"config/trade.yaml: regions without a label: {unknown}")
    return TradeConfig(
        scope,
        tuple(p["area_lists"]),
        special,
        Regions(labels, members),
        _food_balances(raw, scope),
        _production_links(raw, scope),
    )


def _food_balances(raw: Mapping[str, Any], scope: Scope) -> FoodBalances:
    fb = raw["food_balances"]
    products = {str(k): str(v) for k, v in fb["products"].items()}
    shared = {str(k): tuple(str(i) for i in v) for k, v in fb["shared_groups"].items()}
    unmapped = {str(k): {"en": str(v["en"]), "fr": str(v["fr"])} for k, v in fb["unmapped"].items()}
    unreviewed = unreviewed_shared_groups(products, shared)
    if unreviewed:
        raise TradeConfigError(f"config/trade.yaml: food-balance groups shared without review: {unreviewed}")
    stale = sorted(g for g in shared if g not in unreviewed_shared_groups(products, {}))
    if stale:
        raise TradeConfigError(f"config/trade.yaml: shared_groups that no two items share: {stale}")
    both = sorted(set(products) & set(unmapped))
    if both:
        raise TradeConfigError(f"config/trade.yaml: items both mapped and unmapped: {both}")
    outside = sorted((set(products) | set(unmapped)) - set(scope.items))
    if outside:
        raise TradeConfigError(f"config/trade.yaml: food_balances names items outside the scope: {outside}")
    missing = sorted(set(scope.items) - set(products) - set(unmapped), key=int)
    if missing:
        raise TradeConfigError(f"config/trade.yaml: scope items with no food-balance entry: {missing}")
    return FoodBalances(products, shared, unmapped)


def _production_links(raw: Mapping[str, Any], scope: Scope) -> ProductionLinks:
    related: dict[str, tuple[tuple[str, ...], Mapping[str, str]]] = {}
    for k, v in raw["production_links"]["related"].items():
        items = tuple(str(i) for i in v["items"])
        if str(k) in items:
            raise TradeConfigError(f"config/trade.yaml: production_links item {k} lists itself")
        related[str(k)] = (items, {"en": str(v["en"]), "fr": str(v["fr"])})
    outside = sorted(set(related) - set(scope.items), key=int)
    if outside:
        raise TradeConfigError(
            f"config/trade.yaml: production_links names items outside the scope: {outside}"
        )
    return ProductionLinks(related)


# -- partner typing ---------------------------------------------------------------------------------


@dataclass(frozen=True)
class Area:
    code: str
    m49: str | None
    label: str


@dataclass
class Typing:
    """Each partner code's type, and what could not be typed or contradicts a list."""

    types: dict[str, str] = field(default_factory=dict)
    problems: list[str] = field(default_factory=list)


def type_partners(
    partners: Sequence[Area],
    known: Mapping[str, str | None],
    geo: geography.GeoConfig,
    cfg: TradeConfig,
) -> Typing:
    """Type each partner code. ``known`` maps the codes of current areas to their M49 codes."""
    out = Typing()
    listed = {p.code for p in partners}
    for p in partners:
        kind = geography.classify(p.code, p.m49, geo)
        if kind == "aggregate" or kind == "historical":
            out.types[p.code] = kind
        elif p.code in known:
            if known[p.code] != p.m49:
                out.problems.append(
                    f"partner {p.code}: M49 {p.m49!r} in the partner list, "
                    f"{known[p.code]!r} in the area lists"
                )
            out.types[p.code] = "country"
            if p.code in cfg.special:
                out.problems.append(
                    f"partner {p.code} is listed as special but is a current area: "
                    "remove it from config/trade.yaml"
                )
        elif p.code in cfg.special:
            if cfg.special[p.code].m49 != p.m49:
                out.problems.append(
                    f"partner {p.code}: M49 {p.m49!r} in the partner list, "
                    f"{cfg.special[p.code].m49!r} in config/trade.yaml"
                )
            out.types[p.code] = "special"
        else:
            out.problems.append(
                f"partner {p.code} (M49 {p.m49!r}) is in no area list and not reviewed: "
                "type it in config/trade.yaml"
            )
    for code in sorted(set(cfg.special) - listed, key=int):
        out.problems.append(
            f"special partner {code} is not in the partner list: remove it from config/trade.yaml"
        )
    return out


# -- row counts -------------------------------------------------------------------------------------


@dataclass
class MatrixCounts:
    """What the TM rows hold, by partner type, in all years and in scope."""

    rows: int = 0
    scope_rows: int = 0
    by_type: Counter[str] = field(default_factory=Counter)
    scope_by_type: Counter[str] = field(default_factory=Counter)
    scope_by_item: Counter[str] = field(default_factory=Counter)
    scope_by_element: Counter[str] = field(default_factory=Counter)
    self_pairs: int = 0
    self_pair_reporters: set[str] = field(default_factory=set)
    scope_self_pairs: int = 0
    scope_self_pair_reporters: set[str] = field(default_factory=set)
    untyped: Counter[str] = field(default_factory=Counter)
    partner_years: dict[str, list[str]] = field(default_factory=dict)

    def as_report(self) -> dict[str, Any]:
        return {
            "rows": self.rows,
            "rows_by_partner_type": _ordered(self.by_type),
            "scope_rows": self.scope_rows,
            "scope_rows_by_partner_type": _ordered(self.scope_by_type),
            "scope_rows_by_item": dict(sorted(self.scope_by_item.items(), key=lambda kv: int(kv[0]))),
            "scope_rows_by_element": dict(sorted(self.scope_by_element.items())),
            "self_pairs": {
                "rows": self.self_pairs,
                "reporters": len(self.self_pair_reporters),
                "scope_rows": self.scope_self_pairs,
                "scope_reporters": sorted(self.scope_self_pair_reporters, key=int),
            },
            "untyped_partner_rows": dict(sorted(self.untyped.items())),
        }


def _ordered(c: Counter[str]) -> dict[str, int]:
    return {t: c.get(t, 0) for t in PARTNER_TYPES}


def count_matrix(rows: Iterable[Mapping[str, str]], types: Mapping[str, str], scope: Scope) -> MatrixCounts:
    """Count TM rows. ``rows`` carry the TM column names; codes may keep FAOSTAT's apostrophes."""
    out = MatrixCounts()
    years: dict[str, list[str]] = defaultdict(lambda: ["9999", "0000"])
    for row in rows:
        reporter = clean_code(row["Reporter Country Code"]) or ""
        partner = clean_code(row["Partner Country Code"]) or ""
        item = clean_code(row["Item Code"]) or ""
        element = clean_code(row["Element Code"]) or ""
        year = (row["Year"] or "").strip()
        kind = types.get(partner)
        out.rows += 1
        if kind is None:
            out.untyped[partner] += 1
            kind = "untyped"
        out.by_type[kind] += 1
        span = years[partner]
        span[0], span[1] = min(span[0], year), max(span[1], year)
        self_pair = reporter == partner
        if self_pair:
            out.self_pairs += 1
            out.self_pair_reporters.add(reporter)
        if scope.matrix_row(item, element, year):
            out.scope_rows += 1
            out.scope_by_type[kind] += 1
            out.scope_by_item[item] += 1
            out.scope_by_element[element] += 1
            if self_pair:
                out.scope_self_pairs += 1
                out.scope_self_pair_reporters.add(reporter)
    out.partner_years = dict(years)
    return out


def count_totals(rows: Iterable[Mapping[str, str]], scope: Scope) -> dict[str, Any]:
    """Count TCL rows in scope, by item and by element."""
    total = 0
    in_scope = 0
    by_item: Counter[str] = Counter()
    by_element: Counter[str] = Counter()
    for row in rows:
        total += 1
        item = clean_code(row["Item Code"]) or ""
        element = clean_code(row["Element Code"]) or ""
        if scope.totals_row(item, element, (row["Year"] or "").strip()):
            in_scope += 1
            by_item[item] += 1
            by_element[element] += 1
    return {
        "rows": total,
        "scope_rows": in_scope,
        "scope_rows_by_item": dict(sorted(by_item.items(), key=lambda kv: int(kv[0]))),
        "scope_rows_by_element": dict(sorted(by_element.items())),
    }


# -- archives -----------------------------------------------------------------------------------------


def read_csv_rows(archive: Path, member: str, limits: ArchiveLimits) -> Iterable[dict[str, str]]:
    """Stream one CSV member as dicts of strings."""
    with open_member(archive, member, limits) as raw:
        text = io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")
        yield from csv.DictReader(text)


def area_list(archive: Path, member: str, limits: ArchiveLimits) -> list[Area]:
    """A FAOSTAT area, reporter, or partner code list: code, M49, and label columns, in that order."""
    out = []
    for row in read_csv_rows(archive, member, limits):
        values = list(row.values())
        out.append(Area(clean_code(values[0]) or "", clean_m49(values[1]), str(values[2])))
    return out


def _archive(data_dir: Path, domain: str) -> tuple[faostat.Receipt, Path]:
    found = faostat.latest_receipt(data_dir, domain)
    if found is None:
        raise FileNotFoundError(
            f"no intact {domain} archive; run `agrinexus fetch faostat --domain {domain}`"
        )
    return found


@dataclass
class Crosswalk:
    """TM's partner and reporter lists, each partner's type, and the archives read (M3-04 reuses it)."""

    partners: list[Area]
    reporters: list[Area]
    typing: Typing
    archives: dict[str, Any]
    problems: list[str]


def crosswalk(
    data_dir: Path,
    cfg: TradeConfig,
    geo: geography.GeoConfig | None = None,
    tm: tuple[faostat.Receipt, Path] | None = None,
) -> Crosswalk:
    """Type every TM partner from TM's own lists and the configured area lists."""
    source = registry.faostat()
    limits = faostat.archive_limits(source)
    geo = geo or geography.load_config()
    dom = source.domain("TM")
    tm_receipt, tm_archive = tm or _archive(data_dir, "TM")
    partners = area_list(tm_archive, dom.prefix + "PartnerCountries.csv", limits)
    reporters = area_list(tm_archive, dom.prefix + "ReporterCountries.csv", limits)
    known: dict[str, str | None] = {}
    sources_of_known: dict[str, str] = {}
    archives: dict[str, Any] = {"TM": _archive_record(tm_receipt)}
    problems: list[str] = []
    for code in cfg.area_lists:
        receipt, archive = _archive(data_dir, code)
        archives[code] = _archive_record(receipt)
        for a in area_list(archive, source.domain(code).prefix + "AreaCodes.csv", limits):
            _add_known(known, sources_of_known, a, code, problems)
    for a in reporters:
        _add_known(known, sources_of_known, a, "TM reporters", problems)
    typing = type_partners(partners, known, geo, cfg)
    return Crosswalk(partners, reporters, typing, archives, problems + typing.problems)


def report(data_dir: Path, cfg: TradeConfig | None = None) -> dict[str, Any]:
    """Type TM's partners and count the TCL and TM rows the scope holds."""
    cfg = cfg or load()
    source = registry.faostat()
    limits = faostat.archive_limits(source)
    tm = source.domain("TM")
    tm_archive = _archive(data_dir, "TM")[1]
    cw = crosswalk(data_dir, cfg)
    partners, typing, archives, problems = cw.partners, cw.typing, cw.archives, list(cw.problems)
    matrix = count_matrix(read_csv_rows(tm_archive, tm.data_member, limits), typing.types, cfg.scope)
    if matrix.untyped:
        problems.append(f"TM rows with untyped partners: {dict(sorted(matrix.untyped.items()))}")

    tcl = source.domain("TCL")
    tcl_receipt, tcl_archive = _archive(data_dir, "TCL")
    archives["TCL"] = _archive_record(tcl_receipt)
    totals = count_totals(read_csv_rows(tcl_archive, tcl.data_member, limits), cfg.scope)

    by_type: dict[str, list[dict[str, Any]]] = {t: [] for t in PARTNER_TYPES}
    for p in sorted(partners, key=lambda a: int(a.code)):
        kind = typing.types.get(p.code)
        if kind is None:
            continue
        span = matrix.partner_years.get(p.code)
        entry: dict[str, Any] = {"code": p.code, "m49": p.m49, "label": p.label}
        if span:
            entry["years"] = span
        if kind == "special":
            entry["note"] = cfg.special[p.code].note
        by_type[kind].append(entry)
    return {
        "archives": archives,
        "scope": {
            "items": list(cfg.scope.items),
            "aggregate_items": list(cfg.scope.aggregate_items),
            "elements": list(cfg.scope.elements),
            "totals_from_year": cfg.scope.totals_from_year,
            "matrix_from_year": cfg.scope.matrix_from_year,
        },
        "partners": {
            "listed": len(partners),
            "with_rows": sum(1 for p in partners if p.code in matrix.partner_years),
            "codes_by_type": {t: len(v) for t, v in by_type.items()},
            "historical": by_type["historical"],
            "special": by_type["special"],
            "aggregates_with_rows": [e for e in by_type["aggregate"] if "years" in e],
        },
        "matrix": matrix.as_report(),
        "totals": totals,
        "problems": sorted(problems),
    }


def _archive_record(receipt: faostat.Receipt) -> dict[str, Any]:
    return {
        "version": receipt.version,
        "sha256": receipt.sha256,
        "catalogue_date_update": receipt.catalogue_date_update,
    }


def _add_known(
    known: dict[str, str | None], seen_in: dict[str, str], a: Area, where: str, problems: list[str]
) -> None:
    if a.code in known and known[a.code] != a.m49:
        problems.append(f"area {a.code}: M49 {known[a.code]!r} in {seen_in[a.code]}, {a.m49!r} in {where}")
        return
    known.setdefault(a.code, a.m49)
    seen_in.setdefault(a.code, where)
