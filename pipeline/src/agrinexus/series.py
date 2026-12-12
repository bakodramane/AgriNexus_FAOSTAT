"""Series register: one canonical identity per series, with aliases (R-DATA-06, R-DATA-08, R-DATA-09).

``config/series/*.yaml`` lists every series AgriNexus may publish, one file per source domain, each
validated against ``config/series.schema.json``. Rules that span files are checked here:

- a series' identity is its source, domain, item, element, and fixed dimensions; its ``series_id`` is
  derived from them (``faostat.<domain>.<item>.<element>[.<dimension>-<code>...]``), so two entries
  with the same facts cannot hide behind different names;
- no two entries share an identity or a ``series_id``;
- an alias names exactly one series and is never itself a ``series_id``;
- an upstream identifier (``AW:...``, ``ZHE:...``) is replaced by exactly one canonical series;
- an ``overlap`` reference names a row of ``docs/DATA_OVERLAP_MATRIX.csv``.

:func:`verify` re-reads the fetched bulk archives and reports, per series, the code-list labels, the
units, periods, and dimensions actually published, and the rows behind each declared bound. It never
changes the register: a mismatch is reported for a person to resolve.

Releases select series from the register by id or alias (:func:`release_series`); definitions are
never repeated in release configs, so there is one place where a series is defined.
"""

from __future__ import annotations

import copy
import csv
import json
import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import polars as pl
import yaml
from jsonschema import Draft202012Validator

from agrinexus import contracts, faostat, harmonise, registry
from agrinexus import themes as themes_register
from agrinexus import units as units_register
from agrinexus.archive import open_member
from agrinexus.labels import DATA_ITEM_COLUMNS, display_label

SERIES_DIR = registry.CONFIG_DIR / "series"
UNITS_PATH = units_register.UNITS_PATH
TEMPLATE_FIELDS = ("item", "item_label", "element", "element_label")
SCHEMA_PATH = registry.CONFIG_DIR / "series.schema.json"
ITEM_TAXONOMY = {"faostat": "faostat_item", "unicef_jme": "unicef_sdmx_indicator"}
OVERLAP_MATRIX = registry.REPO_ROOT / "docs" / "DATA_OVERLAP_MATRIX.csv"

# Columns that carry a fixed dimension of a series, by dimension name (shared with harmonisation).
DIMENSION_COLUMNS = harmonise.DIMENSION_COLUMNS
# Code lists of the item column, by data-file column (OEA uses indicators in place of items).
ITEM_COLUMNS = {"Item Code": "ItemCodes.csv", "Indicator Code": "Indicators.csv"}
PERIOD_PATTERNS = {
    "annual": re.compile(r"^\d{4}$"),
    "multi_year": re.compile(r"^\d{4}-\d{4}$"),
    "monthly": re.compile(r"^\d{4}$"),  # with a Months Code column
    "census_round": re.compile(r"^\S.*$"),  # census years are written several ways; see M2-03
}


class SeriesRegisterError(ValueError):
    """The series register breaks a schema or identity rule. Nothing is published from it."""


@dataclass(frozen=True)
class Entry:
    source_id: str
    domain: str
    series_id: str
    item: str
    element: str
    dimensions: tuple[tuple[str, str], ...]
    source_unit: str
    period_frequency: str
    modules: tuple[str, ...]
    aliases: tuple[str, ...]
    upstream: tuple[str, ...]
    file: str
    overlap: str | None = None
    bounds: Mapping[str, str] | None = None
    note: str | None = None
    release: Mapping[str, Any] | None = None
    release_defaults: Mapping[str, Any] = field(default_factory=dict)
    definition_template: Mapping[str, str] | None = None
    unit_kind: str | None = None
    period_limit: Mapping[str, Any] | None = None
    status_if_empty: str | None = None  # M2-05: what an empty publisher status means, with its basis

    @property
    def identity(self) -> tuple[str, str, str, str, tuple[tuple[str, str], ...]]:
        return (self.source_id, self.domain, self.item, self.element, self.dimensions)


def held(e: Entry) -> bool:
    """A release-ready entry whose last published year is not yet verified stays out of releases."""
    return e.release is not None and bool(e.period_limit) and not (e.period_limit or {}).get("verified")


def canonical_id(
    source_id: str, domain: str, item: str, element: str, dimensions: Iterable[tuple[str, str]] = ()
) -> str:
    """The one series_id a set of facts may have (the same function the release builder checks with)."""
    return harmonise.canonical_id(source_id, domain, item, element, dimensions)


@dataclass(frozen=True)
class Register:
    entries: tuple[Entry, ...]

    @property
    def by_id(self) -> dict[str, Entry]:
        return {e.series_id: e for e in self.entries}

    @property
    def by_alias(self) -> dict[str, Entry]:
        return {a: e for e in self.entries for a in e.aliases}

    def resolve(self, name: str) -> Entry:
        """A series by id or alias. Aliases resolve to the canonical series, never to a copy."""
        found = self.by_id.get(name) or self.by_alias.get(name)
        if found is None:
            raise SeriesRegisterError(f"{name!r} is neither a series id nor an alias in config/series/")
        return found

    def counts(self) -> dict[str, Any]:
        return {
            "series": len(self.entries),
            "aliases": sum(len(e.aliases) for e in self.entries),
            "upstream_identifiers": sum(len(e.upstream) for e in self.entries),
            "by_domain": dict(sorted(Counter(e.domain for e in self.entries).items())),
            "by_module": dict(sorted(Counter(m for e in self.entries for m in e.modules).items())),
            "release_ready": sum(1 for e in self.entries if e.release is not None and not held(e)),
            "held_until_period_limit_verified": sorted(e.series_id for e in self.entries if held(e)),
        }


# -- loading and identity rules ----------------------------------------------------------------------


def _schema_errors(data: Any, where: str) -> list[str]:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema, registry=contracts.schema_registry())
    errors = sorted(validator.iter_errors(data), key=lambda e: list(e.absolute_path))
    return [f"{where}: {'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}" for e in errors]


def _entries(data: Mapping[str, Any], where: str) -> list[Entry]:
    defaults = data.get("release_defaults") or {}
    out = []
    for raw in data["series"]:
        out.append(
            Entry(
                source_id=str(data["source_id"]),
                domain=str(data["domain"]),
                series_id=str(raw["series_id"]),
                item=str(raw["item"]),
                element=str(raw["element"]),
                dimensions=tuple(sorted((k, str(v)) for k, v in (raw.get("dimensions") or {}).items())),
                source_unit=str(raw["source_unit"]),
                period_frequency=str(raw["period_frequency"]),
                modules=tuple(raw["modules"]),
                aliases=tuple(raw["aliases"]),
                upstream=tuple(raw["upstream"]),
                file=where,
                overlap=raw.get("overlap"),
                bounds=raw.get("bounds"),
                note=raw.get("note"),
                release=raw.get("release"),
                release_defaults=defaults,
                definition_template=data.get("definition_template"),
                unit_kind=raw.get("unit_kind"),
                period_limit=raw.get("period_limit"),
                status_if_empty=raw.get("status_if_empty"),
            )
        )
    return out


def overlap_ids(path: Path = OVERLAP_MATRIX) -> set[str]:
    with path.open(encoding="utf-8", newline="") as fh:
        return {row["overlap_id"] for row in csv.DictReader(fh)}


def identity_problems(
    entries: Sequence[Entry], *, known_overlaps: set[str] | None = None, known_domains: set[str] | None = None
) -> list[str]:
    """Every breach of the identity rules (module docstring); empty when the register is sound."""
    problems: list[str] = []
    ids: dict[str, Entry] = {}
    identities: dict[tuple[Any, ...], Entry] = {}
    alias_owner: dict[str, str] = {}
    upstream_owner: dict[str, str] = {}
    for e in entries:
        want = canonical_id(e.source_id, e.domain, e.item, e.element, e.dimensions)
        if e.series_id != want:
            problems.append(f"{e.file}: {e.series_id} should be {want} (derived from its codes)")
        if e.series_id in ids:
            problems.append(
                f"{e.file}: series {e.series_id} is defined twice (also in {ids[e.series_id].file})"
            )
        ids.setdefault(e.series_id, e)
        if e.identity in identities:
            other = identities[e.identity]
            problems.append(f"{e.file}: {e.series_id} has the same identity as {other.series_id}")
        identities.setdefault(e.identity, e)
        for alias in e.aliases:
            if alias in alias_owner and alias_owner[alias] != e.series_id:
                problems.append(f"alias {alias} points at both {alias_owner[alias]} and {e.series_id}")
            alias_owner.setdefault(alias, e.series_id)
        for ref in e.upstream:
            if ref in upstream_owner and upstream_owner[ref] != e.series_id:
                problems.append(f"upstream {ref} is replaced by both {upstream_owner[ref]} and {e.series_id}")
            upstream_owner.setdefault(ref, e.series_id)
        if known_overlaps is not None and e.overlap and e.overlap not in known_overlaps:
            problems.append(f"{e.file}: {e.series_id} cites {e.overlap}, which is not in the overlap matrix")
        if known_domains is not None and f"{e.source_id}:{e.domain}" not in known_domains:
            problems.append(f"{e.file}: domain {e.domain} is not in config/sources.yaml")
        if e.bounds and e.element in (e.bounds["lower"], e.bounds["upper"]):
            problems.append(f"{e.file}: {e.series_id} names its own element as a bound")
    for alias, owner in alias_owner.items():
        if alias in ids:
            problems.append(f"alias {alias} (of {owner}) is also a series id")
    return problems


def units(path: Path | None = None) -> dict[str, dict[str, Any]]:
    """The units register (:mod:`agrinexus.units`): published Unit string -> its entry."""
    return units_register.load(path)


def readiness_problems(entries: Sequence[Entry], unit_table: Mapping[str, Any]) -> list[str]:
    """A release-ready entry must have a definition (its own or its file's template) and a unit."""
    problems = []
    for e in entries:
        if e.release is None:
            continue
        if "definition" not in e.release and not e.definition_template:
            problems.append(f"{e.file}: {e.series_id} has no definition and its file no definition_template")
        if "unit" not in e.release and e.source_unit not in unit_table:
            problems.append(f"{e.file}: {e.series_id} unit {e.source_unit!r} is not in config/units.yaml")
        kind = e.unit_kind or unit_table.get(e.source_unit, {}).get("kind")
        if kind is None:
            problems.append(
                f"{e.file}: {e.series_id} needs a unit_kind (its unit is not in config/units.yaml)"
            )
        rule = e.release.get("aggregation_rule", e.release_defaults.get("aggregation_rule"))
        if rule == "sum" and kind not in units_register.ADDITIVE_KINDS:
            problems.append(f"{e.file}: {e.series_id} is a {kind}; its values may not be summed (R-DATA-12)")
    for e in {id(x.definition_template): x for x in entries if x.definition_template}.values():
        for lang, text in (e.definition_template or {}).items():
            try:
                text.format(**dict.fromkeys(TEMPLATE_FIELDS, "x"))
            except (KeyError, IndexError, ValueError) as exc:
                problems.append(f"{e.file}: definition_template {lang} has an unknown placeholder ({exc})")
    return problems


def theme_problems(entries: Sequence[Entry], themes: themes_register.Themes) -> list[str]:
    """Every alias falls in exactly one theme, and every release-ready series has a theme (M2-07)."""
    problems = []
    for e in entries:
        try:
            ids = themes.for_aliases(e.aliases)
        except themes_register.ThemeError as err:
            problems.append(f"{e.series_id}: {err}")
            continue
        if e.release is not None and not ids:
            problems.append(f"{e.series_id}: release-ready but has no alias, so no theme")
    return problems


def load(directory: Path | None = None, *, overlap_matrix: Path | None = None) -> Register:
    """Read and check the whole register; any problem raises with every finding listed."""
    directory = directory or SERIES_DIR
    overlap_matrix = overlap_matrix or OVERLAP_MATRIX
    problems: list[str] = []
    entries: list[Entry] = []
    domains_seen: dict[tuple[str, str], str] = {}
    files = sorted(directory.glob("*.yaml"))
    if not files:
        raise SeriesRegisterError(f"no series register files in {directory}")
    for path in files:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
        errors = _schema_errors(data, path.name)
        if errors:
            problems.extend(errors)
            continue
        key = (str(data["source_id"]), str(data["domain"]))
        if key in domains_seen:
            problems.append(f"{path.name}: {key[0]} {key[1]} is already registered in {domains_seen[key]}")
        domains_seen.setdefault(key, path.name)
        entries.extend(_entries(data, path.name))
    known_domains = {f"faostat:{d}" for d in registry.faostat().domains} | {
        f"{sid}:{src.dataflow}" for sid, src in registry.sdmx_sources().items()
    }
    problems.extend(
        identity_problems(entries, known_overlaps=overlap_ids(overlap_matrix), known_domains=known_domains)
    )
    problems.extend(readiness_problems(entries, units()))
    problems.extend(theme_problems(entries, themes_register.load()))
    if problems:
        raise SeriesRegisterError("config/series/ breaks the register rules:\n" + "\n".join(problems))
    return Register(tuple(entries))


# -- release selection -------------------------------------------------------------------------------


def release_series(register: Register, names: Sequence[str]) -> dict[str, Any]:
    """Series definitions for a release, in the shape :func:`agrinexus.harmonise.series_defs` reads.

    Each name is a series id or an alias; the canonical series is selected once however it is named.
    A series is release-ready once its register entry carries a ``release`` block (label, definition,
    unit, precision). A series with bounds carries them (M2-04): the bound elements, and an uncertainty
    type equal to the bounds' type, so a bound never appears without its type.
    """
    chosen: list[Entry] = []
    seen: set[str] = set()
    for name in names:
        e = register.resolve(str(name))
        if e.series_id in seen:
            raise SeriesRegisterError(f"{name!r} selects {e.series_id}, which this release already selects")
        seen.add(e.series_id)
        if e.release is None:
            raise SeriesRegisterError(
                f"{e.series_id} is not release-ready: its register entry has no release block"
            )
        if e.period_limit and not e.period_limit.get("verified"):
            last = e.period_limit.get("last_year")
            what = f"its last published year ({last}) is" if last else "the year its projections start is"
            raise SeriesRegisterError(
                f"{e.series_id}: {what} not yet verified against the source's documentation "
                f"({e.period_limit['basis']})"
            )
        chosen.append(e)
    unit_table = units()
    themes = themes_register.load()
    out = []
    for e in chosen:
        rel = copy.deepcopy(dict(e.release or {}))
        entry: dict[str, Any] = {"series_id": e.series_id, **copy.deepcopy(dict(e.release_defaults))}
        entry["domain"] = e.domain
        entry["item"] = {"code": e.item, "taxonomy": ITEM_TAXONOMY[e.source_id]}
        entry["element"] = {"code": e.element}
        item_label = rel.pop("item_label", None)
        if item_label is not None:  # SDMX: checked against the codelist when the release is built
            entry["item"]["label"] = dict(item_label)
        if e.status_if_empty:
            entry["status_if_empty"] = e.status_if_empty
        entry["label"] = rel.pop("label")
        if "definition" in rel:
            entry["definition"] = rel.pop("definition")
        else:  # filled from the code lists by the release builder (definition_text)
            entry["definition"] = {"template": dict(e.definition_template or {})}
        entry["source_unit"] = e.source_unit
        known = unit_table.get(e.source_unit, {})
        explicit_unit = rel.pop("unit", None)
        entry["unit"] = explicit_unit or {
            "code": e.source_unit,
            "label": dict(known["label"]),
            "multiplier": known["multiplier"],
        }
        conversions = [] if explicit_unit else units_register.display_units(unit_table, e.source_unit)
        if conversions:
            entry["display_units"] = conversions
        entry["period_frequency"] = e.period_frequency
        entry["themes"] = themes.for_aliases(e.aliases)  # ids; series_defs adds the labels
        if e.period_limit and e.period_limit.get(
            "last_year"
        ):  # read by series_defs; rows after it are skipped, never published
            entry["last_year"] = int(e.period_limit["last_year"])
        if e.bounds:  # read by series_defs; bound rows attach to their value row (M2-04)
            entry["bounds"] = {k: e.bounds[k] for k in ("lower", "upper", "type", "level") if k in e.bounds}
            entry["uncertainty_type"] = e.bounds["type"]
        if e.dimensions:  # fixed: rows must carry these codes, and observations repeat them
            entry["dimensions"] = [{"name": n, "values": [c]} for n, c in e.dimensions]
        precision = rel.pop("display_precision", None)
        entry.update(rel)
        entry["display_precision"] = known.get("display_precision", 0) if precision is None else precision
        out.append(entry)
    return {"defaults": {}, "series": out}


# Collapse runs of ordinary spaces and line breaks only: the French no-break spaces (U+00A0, U+202F)
# around « », :, ;, ! and ? are typography and must survive.
_ORDINARY_SPACE = re.compile(r"[ \t\r\n]+")


def definition_text(entry: dict[str, Any]) -> None:
    """Fill a templated definition from the entry's code-list labels (after the builder sets them)."""
    template = entry["definition"].get("template") if isinstance(entry["definition"], dict) else None
    if template is None:
        return
    entry["definition"] = {
        lang: _ORDINARY_SPACE.sub(
            " ",
            text.format(
                item=entry["item"]["code"],
                item_label=entry["item"]["label"][lang],
                element=entry["element"]["code"],
                element_label=entry["element"]["label"][lang],
            ),
        ).strip()
        for lang, text in template.items()
    }


# -- verification against the fetched archives -------------------------------------------------------


def _code_list(archive: Path, member: str, limits: Any) -> dict[str, str]:
    with open_member(archive, member, limits) as fh:
        text = fh.read().decode("utf-8-sig")
    rows = list(csv.reader(text.splitlines()))
    return {r[0].strip(): display_label(r[-1].strip()) for r in rows[1:] if r and r[0].strip()}


def _domain_frame(
    source: registry.FaostatSource, domain: str, data_dir: Path
) -> tuple[Any, Path, pl.DataFrame]:
    found = faostat.latest_receipt(data_dir, domain)
    if found is None:
        raise SeriesRegisterError(
            f"no intact {domain} archive; run `agrinexus fetch faostat --domain {domain}`"
        )
    receipt, archive = found
    return receipt, archive, faostat.read_data(archive, source.domain(domain), faostat.archive_limits(source))


def verify(register: Register, data_dir: Path, domains: Iterable[str] | None = None) -> dict[str, Any]:
    """Check each series against its domain's fetched archive and report what was found."""
    source = registry.faostat()
    wanted = set(domains) if domains else {e.domain for e in register.entries}
    by_domain: dict[str, list[Entry]] = defaultdict(list)
    for e in register.entries:
        if e.domain in wanted:
            by_domain[e.domain].append(e)
    report: dict[str, Any] = {"archives": {}, "series": [], "problems": []}
    flows = {src.dataflow: src for src in registry.sdmx_sources().values()}
    for domain in sorted(by_domain):
        if domain in flows:
            _verify_sdmx(flows[domain], by_domain[domain], data_dir, report)
            continue
        receipt, archive, df = _domain_frame(source, domain, data_dir)
        limits = faostat.archive_limits(source)
        dom = source.domain(domain)
        prefix = dom.prefix
        period_col = "Census Year" if "Census Year" in df.columns else "Year"
        if dom.item_column:  # no item list in the archive (ET, M4-01): labels from the data file
            item_col = dom.item_column
            label_col = DATA_ITEM_COLUMNS[item_col]["en"][1]
            items = {
                str(c).strip(): display_label(str(lab).strip())
                for c, lab in df.select(item_col, label_col).unique().iter_rows()
            }
        else:
            item_col = next(c for c in ITEM_COLUMNS if c in df.columns)
            items = _code_list(archive, prefix + ITEM_COLUMNS[item_col], limits)
        elements = _code_list(archive, prefix + "Elements.csv", limits)
        report["archives"][domain] = {
            "version": receipt.version,
            "catalogue_date_update": receipt.catalogue_date_update,
            "sha256": receipt.sha256,
            "rows": df.height,
        }
        for e in by_domain[domain]:
            report["series"].append(
                _verify_one(e, df, item_col, period_col, items, elements, report["problems"])
            )
    report["problems"].sort()
    return report


SDMX_PERIODS = {"annual": re.compile(r"^\d{4}$"), "survey": re.compile(r"^\d{4}(-\d{2})?$")}


def _verify_sdmx(
    src: registry.SdmxSource, entries: Sequence[Entry], data_dir: Path, report: dict[str, Any]
) -> None:
    """Check SDMX series (M2-05) against the fetched data file and its structure message."""
    from agrinexus import jme, unicef

    found = unicef.latest(data_dir, src)
    if found is None:
        raise SeriesRegisterError(
            f"no intact {src.source_id} download; run `agrinexus fetch {src.source_id}`"
        )
    receipt, path = found
    structure = unicef.load_structure(path, src)
    report["archives"][src.dataflow] = {
        "version": receipt.version,
        "retrieved_at_utc": receipt.retrieved_at_utc,
        "sha256": receipt.sha256,
        "rows": receipt.rows,
    }
    totals: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in unicef.iter_rows(path):
        if jme.is_total(row):
            totals[row["INDICATOR"]].append(row)
    for e in entries:

        def bad(msg: str, e: Entry = e) -> None:
            report["problems"].append(f"{e.series_id}: {msg}")

        names = structure.codes.get("INDICATOR", {}).get(e.item)
        if names is None:
            bad(f"indicator {e.item} is not in the INDICATOR codelist")
        if e.element not in structure.attribute_codes.get("UNIT_MEASURE", {}):
            bad(f"unit {e.element} is not in the UNIT_MEASURE codelist")
        rows = totals.get(e.item, [])
        if not rows:
            bad("no total rows in the data file")
        units = sorted({r["UNIT_MEASURE"] for r in rows})
        if units and units != [e.source_unit]:
            bad(f"units {units} differ from the registered {e.source_unit!r}")
        periods = [r["TIME_PERIOD"] for r in rows]
        odd = sorted({p for p in periods if not SDMX_PERIODS[e.period_frequency].match(p)})
        if odd:
            bad(f"{len(odd)} period values do not read as {e.period_frequency}: {odd[:3]}")
        statuses = Counter((r["REPORTING_LVL"], r["OBS_STATUS"]) for r in rows)
        unknown = sorted({st for (_lvl, st) in statuses if st and st not in jme.OBS_STATUS})
        if unknown:
            bad(f"OBS_STATUS codes without a mapping: {unknown}")
        if any(st == "" and lvl == "C" for (lvl, st) in statuses) and not e.status_if_empty:
            bad("country rows with an empty OBS_STATUS, and the register does not say what it means")
        kept = [r for r in rows if not (e.period_frequency == "survey" and r["DATA_SOURCE_PRIORITY"] == "0")]
        keys = Counter((r["REF_AREA"], r["TIME_PERIOD"]) for r in kept)
        dupes = sum(n - 1 for n in keys.values() if n > 1)
        if dupes:
            bad(f"{dupes} total rows repeat an area and period")
        one_sided = sum(1 for r in rows if bool(r["LOWER_BOUND"]) != bool(r["UPPER_BOUND"]))
        if one_sided:
            bad(f"{one_sided} rows give one bound without the other")
        report["series"].append(
            {
                "series_id": e.series_id,
                "item_label": (names or {}).get("en"),
                "element_label": structure.attribute_codes.get("UNIT_MEASURE", {})
                .get(e.element, {})
                .get("en"),
                "rows": len(rows),
                "units": units,
                "first_period": min(periods) if periods else None,
                "last_period": max(periods) if periods else None,
                "distinct_periods": len(set(periods)),
                "statuses": {f"{lvl}:{st or 'empty'}": n for (lvl, st), n in sorted(statuses.items())},
                "rows_with_bounds": sum(1 for r in rows if r["LOWER_BOUND"]),
            }
        )


def _verify_one(
    e: Entry,
    df: pl.DataFrame,
    item_col: str,
    period_col: str,
    items: Mapping[str, str],
    elements: Mapping[str, str],
    problems: list[str],
) -> dict[str, Any]:
    def bad(msg: str) -> None:
        problems.append(f"{e.series_id}: {msg}")

    if e.item not in items:
        bad(f"item {e.item} is not in the {item_col} code list")
    if e.element not in elements:
        bad(f"element {e.element} is not in the element code list")
    cond = (pl.col(item_col) == e.item) & (pl.col("Element Code") == e.element)
    for name, code in e.dimensions:
        col = DIMENSION_COLUMNS[name]
        if col not in df.columns:
            bad(f"dimension {name} has no column {col!r} in {e.domain}")
            continue
        cond = cond & (pl.col(col) == code)
    rows = df.filter(cond)
    units = sorted(set(rows["Unit"].to_list())) if rows.height else []
    periods = rows[period_col].to_list() if rows.height else []
    pattern = PERIOD_PATTERNS[e.period_frequency]
    odd = sorted({p for p in periods if not pattern.match(p)})
    if rows.height == 0:
        bad("no rows in the data file")
    if units and units != [e.source_unit]:
        bad(f"units {units} differ from the registered {e.source_unit!r}")
    if odd:
        bad(f"{len(odd)} period values do not read as {e.period_frequency}: {odd[:3]}")
    if e.period_frequency == "monthly" and "Months Code" not in df.columns:
        bad("registered as monthly but the data file has no Months Code column")
    # A key column the register does not fix must hold one value in a series' rows; otherwise the series
    # would mix facts (R-DATA-06). Months belong to monthly series and rounds to census series.
    fixed = {DIMENSION_COLUMNS[n] for n, _ in e.dimensions}
    period_key = {"monthly": ["Months Code"], "census_round": ["WCA Round code"]}.get(e.period_frequency, [])
    for col in ("Sex Code", "Source Code", "Months Code", "WCA Round code"):
        if col in df.columns and col not in fixed and col not in period_key and rows.height:
            values = sorted(set(rows[col].to_list()))
            if len(values) > 1:
                bad(f"{col} takes {len(values)} values {values[:4]} here: register it as a dimension")
    key = ["Area Code", period_col] + [c for c in period_key if c in df.columns]
    dupes = rows.height - rows.select(key).unique().height if rows.height else 0
    if dupes:
        bad(f"{dupes} rows repeat an area and period")
    found: dict[str, Any] = {
        "series_id": e.series_id,
        "item_label": items.get(e.item),
        "element_label": elements.get(e.element),
        "rows": rows.height,
        "units": units,
        "first_period": min(periods) if periods else None,
        "last_period": max(periods) if periods else None,
        "distinct_periods": len(set(periods)),
    }
    if e.dimensions:
        found["dimensions"] = dict(e.dimensions)
    if e.bounds:
        counts = {}
        for side in ("lower", "upper"):
            b = df.filter((pl.col(item_col) == e.item) & (pl.col("Element Code") == e.bounds[side]))
            counts[side] = b.height
            label = elements.get(e.bounds[side], "")
            if (side == "lower" and "Lower" not in label) or (side == "upper" and "Upper" not in label):
                bad(f"bound element {e.bounds[side]} is labelled {label!r}")
        if counts["lower"] != rows.height or counts["upper"] != rows.height:
            bad(f"bound rows {counts} do not match the {rows.height} value rows")
        found["bound_rows"] = counts
    return found
