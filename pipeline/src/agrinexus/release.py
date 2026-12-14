"""Release builder: contract records → an immutable release directory (R-REL-01, R-REL-04, R-ARCH-06).

Layout of ``<out>/<release_id>/``::

    manifest.json                         ReleaseManifest: every file below with its SHA-256 and size
    entry.json                            ReleaseManifest, scope "entry": every file but the shards (ADR 0006)
    index/series/<series_id, lower case>.json SeriesIndex: one series' shard files with their hashes
    index/latest.json                     LatestIndex: the per-area files with their hashes
    index/latest/<namespace>/<code>.json  AreaLatest: the latest observation of each series for one area
    validation.json                       ValidationReport
    catalogue/series.json                 [Series]
    catalogue/geographies.json            [Geography]
    catalogue/periods.json                [Period]
    catalogue/source-releases.json        [SourceRelease]
    catalogue/derived-indicators.json     [DerivedIndicator] (only when the release has derived series)
    catalogue/geometries.json             [Geometry] (only when the release has boundaries)
    geometry/<geometry_id>.json           TopoJSON Topology named by a Geometry record (ADR 0004)
    shards/<series_id, lower case>/<YYYY>-<YYYY>.json Shard: one series, periods starting in one decade

and ``<out>/current.json`` (ReleasePointer), which pins the entry and the manifest. Release data never
goes into Git (ADR 0002).

Every record is validated against its contract before anything is written, every shard row is checked
as a full Observation, and any validation error leaves the output directory untouched. Output is
deterministic: the same inputs, build time, and commit give the same bytes.
"""

from __future__ import annotations

import copy
import hashlib
import json
import os
import shutil
from collections import Counter
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import polars as pl

from agrinexus import __version__, contracts, derive, indexes, topology
from agrinexus import breaks as breaks_rule
from agrinexus import catalogue as domain_catalogue
from agrinexus import themes as themes_register
from agrinexus import units as units_register
from agrinexus.harmonise import Harmonised, Issues, SeriesDef, SeriesKey, check_series_records, harmonise
from agrinexus.licences import Licence, LicenceError, require_publishable
from agrinexus.reconcile import reconcile_derived

FIXTURE_PREFIX = "fixture-"
ID_KEYS = ("series_id", "geo_id", "period_id", "source_release_id", "shard_id", "release_id")
DEVELOPER = "Dramane Bako"
# Same wording as src/i18n/messages/{en,fr}.ts (disclaimer.text), with the developer filled in
# (R-BRAND-02). pipeline/tests/test_release.py fails if the two drift apart.
DISCLAIMER = {
    "en": (
        f"AgriNexus is an independent open-source project by {DEVELOPER}. It is not an official product "
        "of the Food and Agriculture Organization of the United Nations (FAO) or the United Nations, and "
        "is not endorsed by them."
    ),
    "fr": (
        f"AgriNexus est un projet ind\u00e9pendant et open source de {DEVELOPER}. Ce n\u2019est pas un "
        "produit officiel de l\u2019Organisation des Nations Unies pour l\u2019alimentation et "
        "l\u2019agriculture (FAO) ni des Nations Unies, et il n\u2019est pas approuv\u00e9 par elles."
    ),
}


class ReleaseError(RuntimeError):
    """The release cannot be written (it exists with different content, or its identity is wrong)."""


@dataclass(frozen=True)
class SourceInput:
    """One source release and its rows.

    FAOSTAT sources give their normalised rows (``data``), harmonised by :func:`harmonise`. A source with
    another layout gives its own ``harmoniser`` instead (M2-05: UNICEF SDMX), called with the series,
    the geography table, the issues, and the shared :class:`Harmonised`.
    """

    record: dict[str, Any]  # contract SourceRelease
    data: pl.DataFrame | None = None
    harmoniser: (
        Callable[[Mapping[SeriesKey, SeriesDef], Mapping[str, dict[str, Any]], Issues, Harmonised], None]
        | None
    ) = None


@dataclass(frozen=True)
class GeometryInput:
    """A boundary file for the release: its record (without checksum) and its feature collection."""

    record: dict[str, Any]  # contract Geometry, ``checksum`` filled in by the builder
    collection: dict[str, Any]


Reconciler = Callable[[Sequence[dict[str, Any]]], dict[str, Any]]
Files = dict[str, tuple[str, str, bytes]]  # path -> (kind, schema, bytes)


@dataclass
class TradeOutput:
    """What the bilateral trade step adds to a release (M3-04): its files and what the manifest says."""

    files: Files
    entries: list[dict[str, Any]]  # the manifest's ``trade``
    rows: int
    geographies: dict[str, dict[str, Any]]
    periods: dict[str, dict[str, Any]]
    coverage: dict[str, Any] | None = None
    reconcile: Callable[[], dict[str, Any]] | None = None


# Called with the harmonised observations (TCL totals among them) and the issues, after harmonisation.
TradeStep = Callable[[Harmonised, Issues], TradeOutput]


@dataclass(frozen=True)
class BuildResult:
    ok: bool
    release_id: str
    report: dict[str, Any]
    path: Path | None = None
    manifest: dict[str, Any] | None = None
    status: str = "rejected"  # written | unchanged | rejected


# -- helpers -----------------------------------------------------------------------------------------


def dumps(obj: Any, *, indent: int | None = None) -> bytes:
    text = json.dumps(
        obj,
        ensure_ascii=False,
        allow_nan=False,
        indent=indent,
        separators=None if indent else (",", ":"),
    )
    return (text + "\n").encode("utf-8")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def utc_from_epoch(epoch: int) -> str:
    return datetime.fromtimestamp(epoch, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def epoch_from_utc(stamp: str) -> int:
    return int(datetime.strptime(stamp, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC).timestamp())


def decade(year: int) -> tuple[int, int]:
    start = year - year % 10
    return start, start + 9


def shard_rows(observations: Sequence[dict[str, Any]]) -> list[list[Any]]:
    rows = []
    for o in observations:
        q = o["qualifier"] or {}
        u = o["uncertainty"] or {}
        rows.append(
            [
                o["geo_id"],
                o["period_id"],
                o["raw_value"],
                o["numeric_value"],
                o["status"],
                q.get("comparator"),
                q.get("bound"),
                o["flags"],
                o["lower_bound"],
                o["upper_bound"],
                u.get("type"),
                u.get("level"),
                o["dimensions"],
                o["source_release_id"],
                o["source_row_ref"],
                o["transformation_id"],
            ]
        )
    return rows


def shard_bound_qualifiers(observations: Sequence[dict[str, Any]]) -> list[list[Any]]:
    """Censored bounds of shard rows (contracts 1.5.0): ``[row index, side, comparator, bound]``."""
    out = []
    for i, o in enumerate(observations):
        bq = o.get("bound_qualifiers") or {}
        for side in ("lower", "upper"):
            q = bq.get(side)
            if q:
                out.append([i, side, q["comparator"], q["bound"]])
    return out


def shard_notes(observations: Sequence[dict[str, Any]]) -> list[list[Any]]:
    """Source notes of shard rows (contracts 1.10.0): ``[row index, note]``."""
    return [[i, o["source_note"]] for i, o in enumerate(observations) if o.get("source_note")]


def expand_shard(shard: Mapping[str, Any]) -> list[dict[str, Any]]:
    """Every row of a shard back to a full Observation, censored bounds and notes included."""
    quals: dict[int, dict[str, Any]] = {}
    for i, side, comparator, bound in shard.get("bound_qualifiers") or []:
        quals.setdefault(i, {"lower": None, "upper": None})[side] = {"comparator": comparator, "bound": bound}
    notes = {i: note for i, note in shard.get("notes") or []}
    return [
        expand_row(shard["series_id"], row, quals.get(i), notes.get(i)) for i, row in enumerate(shard["rows"])
    ]


def expand_row(
    series_id: str,
    row: Sequence[Any],
    bound_qualifiers: Mapping[str, Any] | None = None,
    note: str | None = None,
) -> dict[str, Any]:
    """Inverse of :func:`shard_rows`: one shard row back to a full Observation."""
    cells = dict(zip(contracts.SHARD_COLUMNS, row, strict=True))
    comparator, bound = cells.pop("comparator"), cells.pop("bound")
    utype, ulevel = cells.pop("uncertainty_type"), cells.pop("uncertainty_level")
    return {
        "series_id": series_id,
        **cells,
        "qualifier": None if comparator is None else {"comparator": comparator, "bound": bound},
        "uncertainty": None if utype is None else {"type": utype, "level": ulevel},
        **({"bound_qualifiers": dict(bound_qualifiers)} if bound_qualifiers else {}),
        **({"source_note": note} if note else {}),
    }


# -- build -------------------------------------------------------------------------------------------


def derived_themes(method_theme: str | list[str] | None, first_input_themes: Any) -> list[dict[str, Any]]:
    """Use the themes of the method, or inherit them from the first input."""
    if method_theme is not None:
        ids = [method_theme] if isinstance(method_theme, str) else method_theme
        return themes_register.load().records(ids)
    return copy.deepcopy(list(first_input_themes or []))


def derived_licence(input_licences: Sequence[str], licences: Mapping[str, Licence]) -> tuple[str, str]:
    """Licence id and permission of a derived series (D-49). The id is the first input's (the value
    divided or averaged); the permission is cleared only when every input's is, else the weakest. The
    citation names every input, and the derived-indicator record links each input's source release and
    so its licence."""
    statuses = {licences[i].permission_status if i in licences else "pending" for i in input_licences}
    permission = next((s for s in ("restricted", "pending") if s in statuses), "cleared")
    return input_licences[0], permission


def build_release(
    *,
    release_id: str,
    synthetic: bool,
    title: Mapping[str, str],
    built_at: str,
    source_date_epoch: int | None,
    repository_commit: str | None,
    sources: Sequence[SourceInput],
    series: Mapping[SeriesKey, SeriesDef],
    geographies: Mapping[str, dict[str, Any]],
    upstreams: Sequence[dict[str, Any]],
    licences: Mapping[str, Licence],
    out_dir: Path,
    extra_sources: Sequence[dict[str, Any]] = (),
    geometry: GeometryInput | None = None,
    all_geographies: bool = False,
    reconciler: Reconciler | None = None,
    issues: Issues | None = None,
    derived: Sequence[derive.Spec] = (),
    yield_checks: Mapping[str, Any] | None = None,
    trade: TradeStep | None = None,
    domain_inventory: domain_catalogue.CatalogueSnapshot | None = None,
) -> BuildResult:
    """Build and write one release.

    ``extra_sources`` are source records without rows (boundary files). ``all_geographies`` publishes
    every geography of the table, not only those with observations, so that the map can name areas
    without data. ``reconciler`` receives the published observations and returns the reconciliation
    block of the validation report; any mismatch is an error. ``issues`` carries findings made while
    preparing the inputs (geography table, boundaries) into the same report. ``derived`` are the derived
    series to compute from the harmonised observations (M2-06); each is recomputed by an independent
    check before anything is written. ``yield_checks`` (the register's ``qa`` block) turns on the
    warnings on published yields. ``trade`` builds the bilateral trade shards and indexes (M3-04) from the
    harmonised observations; its geographies and periods join the catalogue, and its reconciliation and
    coverage blocks the report.
    """
    issues = issues if issues is not None else Issues()
    if synthetic != release_id.startswith(FIXTURE_PREFIX):
        issues.error(
            "release_identity",
            f"Synthetic releases, and only they, have ids starting {FIXTURE_PREFIX!r} (R-REL-05).",
            release_id,
        )

    # Licences: from the register only (R-DATA-04).
    used_licences: dict[str, Licence] = {}
    for rec in [*(s.record for s in sources), *extra_sources]:
        lid = rec["licence_id"]
        try:
            used_licences[lid] = require_publishable(dict(licences), lid, synthetic=synthetic)
        except LicenceError as exc:
            issues.error(
                "licence_not_publishable", "A source's licence does not allow this release.", str(exc)
            )
        if rec["release_id"] != release_id:
            issues.error("source_release_mismatch", "Source record names another release.", lid)

    h = Harmonised()
    for s in sources:
        if s.harmoniser is not None:
            s.harmoniser(series, geographies, issues, h)
            continue
        if s.data is None:
            raise ValueError(f"{s.record['source_release_id']}: a source needs rows or a harmoniser")
        harmonise(
            s.data, str(s.record["domain"]), s.record["source_release_id"], series, geographies, issues, h
        )
    check_series_records(
        [sd for sd in series.values() if sd.series_id not in h.series and _domain_built(sd, sources)], issues
    )

    if yield_checks is not None:
        derive.check_yields(h, yield_checks, issues)
    made = derive.Derived()
    if derived:
        unit_table = units_register.load()
        world = (geographies.get(derive.WORLD_AREA) or {}).get("geo_id")
        made = derive.derive(
            derived, h, world, unit_table, lambda code: units_register.display_units(unit_table, code), issues
        )

    by_domain = {str(s.record["domain"]): s.record for s in sources}
    series_records = []
    for sid in sorted(h.series):
        sd = h.series[sid]
        src = by_domain[str(sd.record["domain"])]
        lic = used_licences.get(src["licence_id"])
        series_records.append(
            {
                **sd.record,
                "citation": src["citation"],
                "licence_id": src["licence_id"],
                "permission_status": lic.permission_status if lic else "pending",
            }
        )
    for rec in made.series:
        inputs = [by_domain[str(h.series[sid].record["domain"])] for sid in made.inputs[rec["series_id"]]]
        licence_id, permission = derived_licence([src["licence_id"] for src in inputs], used_licences)
        method = rec["derived_method_id"]
        version = next(
            i["method_version"] for i in made.indicators if i["output_series_id"] == rec["series_id"]
        )
        citations = list(dict.fromkeys(src["citation"] for src in inputs))
        first = h.series[made.inputs[rec["series_id"]][0]].record
        method_theme = next(s.method.theme for s in derived if s.series_id == rec["series_id"])
        themes = derived_themes(method_theme, first.get("themes"))
        if themes:
            rec["themes"] = themes
        series_records.append(
            {
                **rec,
                "citation": f"AgriNexus calculation (method {method} {version}, {DEVELOPER}) from: "
                + " ".join(citations),
                "licence_id": licence_id,
                "permission_status": permission,
            }
        )
    series_records.sort(key=lambda r: r["series_id"])
    derived_ids = {r["series_id"] for r in made.series}
    derived_check = None
    if derived:
        derived_check = reconcile_derived(h.observations, made.observations, made.indicators, geographies)
        if derived_check["mismatches"]:
            issues.error(
                "derived_check_mismatch",
                "A derived value differs from its independent recomputation.",
                "; ".join(derived_check["examples"][:3]),
                derived_check["mismatches"],
            )
    h.observations.extend(made.observations)

    trade_out = trade(h, issues) if trade is not None else None
    if trade_out is not None:
        for gid, geo in trade_out.geographies.items():
            h.geographies.setdefault(gid, geo)
        for pid, period in trade_out.periods.items():
            h.periods.setdefault(pid, period)

    if all_geographies:
        for geo in geographies.values():
            h.geographies.setdefault(geo["geo_id"], geo)
    geo_records = [h.geographies[g] for g in sorted(h.geographies)]

    # Fixed-scale legend classes over every period (M3-01, ADR 0005): the default map can then be drawn
    # from the newest shard. Same rule as the app (src/core/statistics/breaks.ts), checked by vectors.
    geo_types = {g["geo_id"]: g["geo_type"] for g in geo_records}
    by_series: dict[str, list[dict[str, Any]]] = {}
    for o in h.observations:
        by_series.setdefault(o["series_id"], []).append(o)
    for rec in series_records:
        if not rec.get("map_eligible"):
            continue
        classes = breaks_rule.fixed_classes(
            by_series.get(rec["series_id"], ()),
            geo_types,
            zero_centred=rec["domain"] == "ET" and rec["unit"]["code"] == "°C",
        )
        if classes is not None:
            rec["fixed_classes"] = classes
    period_records = sorted(h.periods.values(), key=lambda p: (p["start"], p["end"], p["period_id"]))
    source_records = sorted(
        [*(s.record for s in sources), *extra_sources], key=lambda r: r["source_release_id"]
    )

    catalogue = {
        "catalogue/series.json": ("series", series_records),
        "catalogue/geographies.json": ("geography", geo_records),
        "catalogue/periods.json": ("period", period_records),
        "catalogue/source-releases.json": ("source-release", source_records),
    }
    if made.indicators:
        catalogue["catalogue/derived-indicators.json"] = (
            "derived-indicator",
            sorted(made.indicators, key=lambda r: r["output_series_id"]),
        )
    for path, (schema, records) in catalogue.items():
        for rec in records:
            _check(schema, rec, issues, path)

    domains_record: dict[str, Any] | None = None
    if domain_inventory is not None:
        domains_record = domain_catalogue.build_domain_inventory(
            release_id=release_id,
            synthetic=synthetic,
            snapshot=domain_inventory,
            series_records=series_records,
            source_records=source_records,
        )
        _check("domain-inventory", domains_record, issues, "catalogue/domains.json")

    geometry_files = _geometry_files(geometry, set(h.geographies), issues)
    shards = _shards(h, release_id, synthetic, issues)
    reconciliation = None
    if reconciler is not None and issues.ok:
        # Derived observations have no source row; the derived check above recomputed every one.
        published = [
            o for entry, shard in shards if entry["series_id"] not in derived_ids for o in expand_shard(shard)
        ]
        reconciliation = reconciler(published)
        if reconciliation["mismatches"]:
            issues.error(
                "reconciliation_mismatch",
                "Published observations differ from their source rows.",
                "; ".join(reconciliation["examples"][:3]),
                reconciliation["mismatches"],
            )
    trade_blocks: dict[str, Any] = {}
    if trade_out is not None:
        if trade_out.coverage is not None:
            trade_blocks["trade_coverage"] = trade_out.coverage
        if trade_out.reconcile is not None and issues.ok:
            trade_rec = trade_out.reconcile()
            trade_blocks["trade_reconciliation"] = trade_rec
            if trade_rec["mismatches"]:
                issues.error(
                    "trade_reconciliation_mismatch",
                    "Published trade rows differ from their source rows.",
                    "; ".join(trade_rec["examples"][:3]),
                    trade_rec["mismatches"],
                )
    report = _report(issues, release_id, synthetic, reconciliation, derived_check, trade_blocks)
    _check("validation-report", report, issues, "validation.json")
    if not issues.ok:
        return BuildResult(
            False,
            release_id,
            _report(issues, release_id, synthetic, reconciliation, derived_check, trade_blocks),
        )

    files: Files = dict(geometry_files)
    for path, (schema, records) in catalogue.items():
        files[path] = ("catalogue", schema, dumps(records))
    if domains_record is not None:
        files["catalogue/domains.json"] = ("catalogue", "domain-inventory", dumps(domains_record))
    for entry, shard in shards:
        files[entry["path"]] = ("shard", "shard", dumps(shard))
    if trade_out is not None:
        files.update(trade_out.files)
    files["validation.json"] = ("report", "validation-report", dumps(report))
    try:
        files.update(
            indexes.build_indexes(
                release_id,
                synthetic,
                files,
                shards,
                h.periods,
                dumps,
                sha256_bytes,
                series={r["series_id"]: r for r in series_records},
            )
        )
    except indexes.IndexPathError as err:
        issues.error("index_path", "An index file path is unsafe or not unique.", str(err))
        return BuildResult(
            False, release_id, _report(issues, release_id, synthetic, reconciliation, derived_check)
        )

    common = {
        "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
        "release_id": release_id,
        "synthetic": synthetic,
        "title": dict(title),
        "disclaimer": DISCLAIMER,
        "build": {
            "built_at": built_at,
            "source_date_epoch": source_date_epoch,
            "repository_commit": repository_commit,
            "pipeline_version": __version__,
        },
        "upstreams": list(upstreams),
        "sources": [
            {
                "source_release_id": r["source_release_id"],
                "domain": r["domain"],
                "edition": r["edition"],
                "retrieval_utc": r["retrieval_utc"],
                "licence_id": r["licence_id"],
                "permission_status": r["permission_status"],
                "checksum": r["checksum"]["value"],
            }
            for r in source_records
        ],
        "licences": [
            {"licence_id": lic.licence_id, "licence": lic.licence, "permission_status": lic.permission_status}
            for lic in sorted(used_licences.values(), key=lambda x: x.licence_id)
        ],
        "counts": {
            "series": len(series_records),
            "geographies": len(geo_records),
            "periods": len(period_records),
            "observations": len(h.observations),
            "by_status": dict(sorted(Counter(o["status"] for o in h.observations).items())),
            **({"trade_observations": trade_out.rows} if trade_out is not None else {}),
        },
        "validation": {
            "path": "validation.json",
            "errors": 0,
            "warnings": sum(i["count"] for i in report["warnings"]),
        },
        "coverage": _coverage(h, derived_ids),
        **({"trade": trade_out.entries} if trade_out is not None else {}),
    }
    shard_list = [entry for entry, _ in shards]
    # The entry (ADR 0006): what every page needs, and every file but the shards, which the series
    # indexes pin. It has the manifest's shape and is listed in the manifest like any other file.
    entry = {
        **common,
        "scope": "entry",
        "files": indexes.file_entries(files, sha256_bytes, shards=False),
        "shards": shard_list,
    }
    contracts.validate("release-manifest", entry)
    files[indexes.ENTRY_PATH] = ("index", "release-manifest", dumps(entry, indent=2))
    manifest = {
        **common,
        "scope": "complete",
        "files": indexes.file_entries(files, sha256_bytes, shards=True),
        "shards": shard_list,
    }
    contracts.validate("release-manifest", manifest)
    return _write(out_dir, release_id, synthetic, files, manifest, report)


def _report(
    issues: Issues,
    release_id: str,
    synthetic: bool,
    reconciliation: dict[str, Any] | None,
    derived_check: dict[str, Any] | None = None,
    trade_blocks: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    report = issues.report(release_id, synthetic)
    if reconciliation is not None:
        report["reconciliation"] = reconciliation
    if derived_check is not None:
        report["derived_check"] = derived_check
    report.update(trade_blocks or {})
    return report


def _geometry_files(
    geometry: GeometryInput | None, published_geo_ids: set[str], issues: Issues
) -> dict[str, tuple[str, str, bytes]]:
    if geometry is None:
        return {}
    # Published as TopoJSON (ADR 0004): shared borders once, integer coordinates, no loss.
    body = dumps(topology.encode(geometry.collection))
    record = {**geometry.record, "format": "topojson", "checksum": sha256_bytes(body)}
    gid = record["geometry_id"]
    _check("geometry", record, issues, "catalogue/geometries.json")
    for m in record["feature_mapping"]:
        if m["geo_id"] is not None and m["geo_id"] not in published_geo_ids:
            issues.error(
                "geometry_unknown_geography",
                "A boundary feature names a geography that is not in the release.",
                f"{m['feature_id']} -> {m['geo_id']}",
            )
    ids = [f.get("id") for f in geometry.collection.get("features") or []]
    if sorted(ids) != sorted(m["feature_id"] for m in record["feature_mapping"]):
        issues.error("geometry_mapping_mismatch", "Boundary features and the feature mapping differ.", gid)
    return {
        f"geometry/{gid}.json": ("geometry", "topojson", body),
        "catalogue/geometries.json": ("catalogue", "geometry", dumps([record])),
    }


def _domain_built(sd: SeriesDef, sources: Sequence[SourceInput]) -> bool:
    return any(str(s.record["domain"]) == sd.record["domain"] for s in sources)


def _check(schema: str, record: Any, issues: Issues, where: str) -> None:
    problems = contracts.errors(schema, record)
    if problems:
        ident = next((record[k] for k in ID_KEYS if isinstance(record, dict) and k in record), None)
        issues.error(
            "contract_violation",
            "A record does not satisfy its contract.",
            f"{where}:{ident or '?'}: {problems[0]}",
            len(problems),
        )


def _shards(
    h: Harmonised, release_id: str, synthetic: bool, issues: Issues
) -> list[tuple[dict[str, Any], dict[str, Any]]]:
    groups: dict[tuple[str, int], list[dict[str, Any]]] = {}
    for o in h.observations:
        start_year = int(h.periods[o["period_id"]]["start"][:4])
        groups.setdefault((o["series_id"], decade(start_year)[0]), []).append(o)

    # Paths are lower case (manifest contract; case-insensitive file systems): series ids such as
    # faostat.fs.210091F.6121 keep their case in the records, and the app reads paths from the manifest.
    owners: dict[str, str] = {}
    for sid in sorted({sid for sid, _ in groups}):
        other = owners.setdefault(sid.lower(), sid)
        if other != sid:
            issues.error("shard_path_collision", "Two series ids differ only by case.", f"{other} / {sid}")
    out = []
    for (sid, start), obs in sorted(groups.items()):
        obs.sort(key=lambda o: (o["geo_id"], h.periods[o["period_id"]]["start"], o["period_id"]))
        rows = shard_rows(obs)
        bound_qualifiers = shard_bound_qualifiers(obs)
        notes = shard_notes(obs)
        expanded_rows = expand_shard(
            {"series_id": sid, "rows": rows, "bound_qualifiers": bound_qualifiers, "notes": notes}
        )
        for expanded, original in zip(expanded_rows, obs, strict=True):
            # Each compact row must expand back to the observation it came from, and satisfy the full
            # Observation contract (the tuple schema alone cannot check "missing is not zero").
            if expanded != original:
                issues.error("shard_roundtrip", "A shard row does not expand to its observation.", sid)
            _check("observation", expanded, issues, f"shards/{sid}")
        end = start + 9
        path = f"shards/{sid.lower()}/{start}-{end}.json"
        shard = {
            "shard_id": f"{sid}@{start}-{end}",
            "release_id": release_id,
            "synthetic": synthetic,
            "series_id": sid,
            "period_start": f"{start:04d}-01-01",
            "period_end": f"{end:04d}-12-31",
            "columns": list(contracts.SHARD_COLUMNS),
            "rows": rows,
            **({"bound_qualifiers": bound_qualifiers} if bound_qualifiers else {}),
            **({"notes": notes} if notes else {}),
        }
        _check("shard", shard, issues, path)
        entry = {
            "shard_id": shard["shard_id"],
            "path": path,
            "series_id": sid,
            "period_start": shard["period_start"],
            "period_end": shard["period_end"],
            "rows": len(rows),
        }
        out.append((entry, shard))
    return out


def _coverage(h: Harmonised, extra_series: Iterable[str] = ()) -> list[dict[str, Any]]:
    by_series: dict[str, list[dict[str, Any]]] = {sid: [] for sid in [*h.series, *extra_series]}
    for o in h.observations:
        by_series[o["series_id"]].append(o)
    out = []
    for sid in sorted(by_series):
        obs = by_series[sid]
        periods = sorted({o["period_id"] for o in obs}, key=lambda p: (h.periods[p]["start"], p))
        out.append(
            {
                "series_id": sid,
                "geographies": len({o["geo_id"] for o in obs}),
                "periods": len(periods),
                "observations": len(obs),
                "first_period": periods[0] if periods else None,
                "last_period": periods[-1] if periods else None,
            }
        )
    return out


def _write(
    out_dir: Path,
    release_id: str,
    synthetic: bool,
    files: Mapping[str, tuple[str, str, bytes]],
    manifest: dict[str, Any],
    report: dict[str, Any],
) -> BuildResult:
    manifest_bytes = dumps(manifest, indent=2)
    final = out_dir / release_id
    status = "written"
    if final.exists():
        existing = final / "manifest.json"
        if existing.is_file() and existing.read_bytes() == manifest_bytes:
            status = "unchanged"
        elif not synthetic:
            raise ReleaseError(
                f"release {release_id} already exists with different content; releases are immutable"
            )
    if status == "written":
        staging = out_dir / f".staging-{release_id}"
        if staging.exists():
            shutil.rmtree(staging)
        for rel, (_, _, body) in files.items():
            target = staging / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(body)
        (staging / "manifest.json").write_bytes(manifest_bytes)
        if final.exists():  # a synthetic release may be rebuilt in place
            shutil.rmtree(final)
        staging.rename(final)

    pointer = {
        "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
        "release_id": release_id,
        "synthetic": synthetic,
        "manifest": f"{release_id}/manifest.json",
        "manifest_sha256": sha256_bytes(manifest_bytes),
        "entry": f"{release_id}/{indexes.ENTRY_PATH}",
        "entry_sha256": sha256_bytes(files[indexes.ENTRY_PATH][2]),
    }
    contracts.validate("release-pointer", pointer)
    tmp = out_dir / ".current.json.tmp"
    tmp.write_bytes(dumps(pointer, indent=2))
    os.replace(tmp, out_dir / "current.json")
    return BuildResult(True, release_id, report, final, manifest, status)


def verify_release(release_dir: Path) -> list[str]:
    """Re-check a written release against its manifest: every file present, hashed, and nothing extra."""
    problems: list[str] = []
    manifest = json.loads((release_dir / "manifest.json").read_text(encoding="utf-8"))
    problems += [f"manifest: {e}" for e in contracts.errors("release-manifest", manifest)]
    listed = {f["path"]: f for f in manifest["files"]}
    on_disk = {
        p.relative_to(release_dir).as_posix()
        for p in release_dir.rglob("*")
        if p.is_file() and p.name != "manifest.json"
    }
    problems += [f"unlisted file {p}" for p in sorted(on_disk - set(listed))]
    for path, f in sorted(listed.items()):
        target = release_dir / path
        if not target.is_file():
            problems.append(f"missing file {path}")
            continue
        body = target.read_bytes()
        if len(body) != f["bytes"] or sha256_bytes(body) != f["sha256"]:
            problems.append(f"hash or size mismatch for {path}")
    return problems
