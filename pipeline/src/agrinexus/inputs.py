"""Release inputs: source records from fetch receipts, and the synthetic fixture build (R-DATA-02, R-ARCH-06).

A real release needs the real retrieval time from the fetch receipt; a receipt without one (an archive
registered from a local file) cannot enter a real release. The fixture release declares its own dates in
``fixtures/release/release.yaml`` so that its output is reproducible; they are not retrieval times.
"""

from __future__ import annotations

import dataclasses
import json
import os
import re
import shutil
import tempfile
import time
import zipfile
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

import yaml

from agrinexus import (
    boundaries,
    catalogue,
    derive,
    faostat,
    geography,
    jme,
    labels,
    licences,
    partners,
    reconcile,
    registry,
    trade,
    unicef,
)
from agrinexus import series as series_register
from agrinexus import units as units_register
from agrinexus.harmonise import Issues, geography_table, series_defs
from agrinexus.labels import CodeList
from agrinexus.licences import Licence
from agrinexus.release import (
    BuildResult,
    GeometryInput,
    SourceInput,
    build_release,
    epoch_from_utc,
    utc_from_epoch,
)

FIXTURES_DIR = registry.REPO_ROOT / "fixtures"
FIXTURE_RELEASE_DIR = FIXTURES_DIR / "release"
FIXTURE_FAOSTAT_DIR = FIXTURES_DIR / "faostat"
METHODOLOGY_URL = "https://www.fao.org/faostat/en/#data/{code}"
ZIP_EPOCH = (1980, 1, 1, 0, 0, 0)  # fixed member timestamps: identical bytes on every build


class InputError(ValueError):
    """A receipt or input file cannot support a release."""


def _long_date(stamp: str) -> str:
    d = datetime.strptime(stamp[:10], "%Y-%m-%d")
    return f"{d.day} {d.strftime('%B')} {d.year}"


def source_record(
    receipt: faostat.Receipt,
    *,
    release_id: str,
    licence: Licence,
    synthetic: bool,
    retrieval_utc: str | None = None,
    publisher: str | None = None,
) -> dict[str, Any]:
    """Contract ``SourceRelease`` for one fetched FAOSTAT archive.

    ``retrieval_utc`` overrides the receipt only for synthetic releases (declared fixture date).
    """
    if retrieval_utc is not None and not synthetic:
        raise InputError("only a synthetic release may declare its retrieval time")
    retrieved = retrieval_utc or receipt.retrieved_at_utc
    if not retrieved:
        raise InputError(
            f"{receipt.domain} {receipt.version}: the receipt has no retrieval time "
            "(registered from a local file); fetch it from the publisher before a real release"
        )
    edition = (receipt.catalogue_date_update or "")[:10] or receipt.version
    if synthetic:
        citation = licence.citation
        methodology = None
    else:
        methodology = METHODOLOGY_URL.format(code=receipt.domain)
        citation = licence.citation.format(
            year=edition[:4] if edition[:4].isdigit() else "n.d",  # template adds the full stop
            dataset=receipt.dataset_name,
            accessed=_long_date(retrieved),
            url=methodology,
        )
    return {
        "source_release_id": f"{receipt.source_id}:{receipt.domain}:{receipt.version}",
        "source_id": receipt.source_id,
        "publisher": publisher or "FAO",
        "domain": receipt.domain,
        "source_url": receipt.url,
        "edition": edition,
        "retrieval_utc": retrieved,
        "checksum": {"algorithm": "sha256", "value": receipt.sha256},
        "bytes": receipt.bytes,
        "etag": receipt.etag,
        "licence_id": licence.licence_id,
        "licence": licence.licence,
        "citation": citation,
        "permission_status": licence.permission_status,
        "methodology_url": methodology,
        "release_id": release_id,
    }


def deterministic_zip(dest: Path, members: Mapping[str, bytes]) -> Path:
    """A ZIP whose bytes depend only on its members (fixed timestamps and permissions, sorted names)."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dest, "w") as zf:
        for name in sorted(members):
            info = zipfile.ZipInfo(name, date_time=ZIP_EPOCH)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            info.create_system = 3
            zf.writestr(info, members[name], compresslevel=9)
    return dest


def _yaml(path: Path) -> Any:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


@dataclass(frozen=True)
class FixtureConfig:
    release_id: str
    built_at: str
    retrieval_utc: str
    licence: str
    publisher: str
    title: dict[str, str]
    domains: list[str]
    derived: list[str]
    yield_checks: bool
    trade: str | None = None  # M3-04: the detailed trade matrix domain, built into trade shards


def fixture_config(path: Path = FIXTURE_RELEASE_DIR / "release.yaml") -> FixtureConfig:
    raw = _yaml(path)
    if raw.get("synthetic") is not True:
        raise InputError(f"{path} must declare synthetic: true")
    return FixtureConfig(
        release_id=str(raw["release_id"]),
        built_at=str(raw["built_at"]),
        retrieval_utc=str(raw["retrieval_utc"]),
        licence=str(raw["licence"]),
        publisher=str(raw["publisher"]),
        title=dict(raw["title"]),
        domains=[str(d) for d in raw["domains"]],
        derived=[str(d) for d in raw.get("derived") or []],
        yield_checks=bool(raw.get("yield_checks")),
        trade=str((raw.get("trade") or {}).get("matrix")) if raw.get("trade") else None,
    )


def upstreams(path: Path = registry.CONFIG_DIR / "upstreams.yaml") -> list[dict[str, str]]:
    return [
        {"name": str(u["name"]), "repository": str(u["repository"]), "commit": str(u["commit"])}
        for u in _yaml(path)["upstreams"]
    ]


def geometry_for(
    geo_cfg: geography.GeoConfig,
    countries: Mapping[str, Any],
    disputed: Mapping[str, Any],
    entries: list[dict[str, Any]],
    issues: Issues,
) -> GeometryInput:
    """Boundary file and record for a release; marks mapped areas in ``entries`` (D-20)."""
    build = geography.build_geometry(countries, disputed, entries, geo_cfg, issues)
    geography.apply_geometry(entries, build, geo_cfg)
    known = {e["geo_id"] for e in entries}
    record = geography.geometry_record(geo_cfg, build, checksum="0" * 64)
    notes = [
        {"geo_id": f"m49:{m49}", "text": {k: " ".join(v.split()) for k, v in text.items()}}
        for m49, text in sorted(geo_cfg.boundary_notes.items())
        if f"m49:{m49}" in known
    ]
    if notes:
        record["notes"] = notes
    return GeometryInput(record, build.collection)


def build_fixture_release(out_dir: Path, *, repository_commit: str | None = None) -> BuildResult:
    """Build the synthetic fixture release from ``fixtures/`` into ``out_dir`` (R-REL-05: never published)."""
    cfg = fixture_config()
    derived_reg = derive.load()
    source = registry.faostat()
    lic_table = licences.load()
    lic = licences.require_publishable(lic_table, cfg.licence, synthetic=True)
    issues = Issues()
    entries = list(_yaml(FIXTURE_RELEASE_DIR / "geographies.yaml")["geographies"])
    geo_cfg = geography.load_config(FIXTURE_RELEASE_DIR / "geography.yaml")
    geometry_input = geometry_for(
        geo_cfg,
        geography.load_geojson(FIXTURE_RELEASE_DIR / "boundaries-countries.geojson", 1_000_000),
        geography.load_geojson(FIXTURE_RELEASE_DIR / "boundaries-disputed.geojson", 1_000_000),
        entries,
        issues,
    )
    with tempfile.TemporaryDirectory(prefix="agrinexus-fixture-") as tmp_name:
        tmp = Path(tmp_name)
        inbox, data_dir = tmp / "input", tmp / "data"
        inbox.mkdir()
        shutil.copyfile(FIXTURE_FAOSTAT_DIR / "catalogue.json", inbox / "datasets_E.json")
        inputs = []
        for code in cfg.domains:
            domain = source.domain(code)
            members = {p.name: p.read_bytes() for p in sorted((FIXTURE_FAOSTAT_DIR / code).glob("*.csv"))}
            deterministic_zip(inbox / domain.file, members)
            result = faostat.import_local(source, code, inbox, data_dir)
            record = source_record(
                result.receipt,
                release_id=cfg.release_id,
                licence=lic,
                synthetic=True,
                retrieval_utc=cfg.retrieval_utc,
                publisher=cfg.publisher,
            )
            inputs.append(SourceInput(record, faostat.read_data(result.archive, domain)))
        series = series_defs(_yaml(FIXTURE_RELEASE_DIR / "series.yaml"))
        table = geography_table({"geographies": entries})
        step = None
        if cfg.trade:
            domain = source.domain(cfg.trade)
            deterministic_zip(
                inbox / domain.file,
                {p.name: p.read_bytes() for p in sorted((FIXTURE_FAOSTAT_DIR / cfg.trade).glob("*.csv"))},
            )
            result = faostat.import_local(source, cfg.trade, inbox, data_dir)
            record = source_record(
                result.receipt,
                release_id=cfg.release_id,
                licence=lic,
                synthetic=True,
                retrieval_utc=cfg.retrieval_utc,
                publisher=cfg.publisher,
            )
            # The fixture's TCL area list stands in for TCL and OA; it has no special partners.
            trade_cfg = dataclasses.replace(partners.load(), area_lists=("TCL",), special={})
            step = trade_step(
                matrix=cfg.trade,
                receipt=result.receipt,
                archive=result.archive,
                record=record,
                data_dir=data_dir,
                trade_cfg=trade_cfg,
                geo_cfg=geo_cfg,
                table=table,
                series=series,
                sources=inputs,
                release_id=cfg.release_id,
                synthetic=True,
                seed=1,
                per_stratum=reconcile.PER_STRATUM,
            )
            inputs.append(SourceInput(record, harmoniser=lambda *_: None))
        fixture_snapshot = catalogue.snapshot_from_file(
            FIXTURE_FAOSTAT_DIR / "catalogue.json",
            catalogue_date=cfg.built_at[:10],
            catalogue_url=registry.faostat().catalogue_url,
            allowed_hosts=registry.faostat().allowed_hosts,
        )
        return build_release(
            release_id=cfg.release_id,
            synthetic=True,
            title=cfg.title,
            built_at=cfg.built_at,
            source_date_epoch=epoch_from_utc(cfg.built_at),
            repository_commit=repository_commit,
            sources=inputs,
            series=series,
            geographies=table,
            upstreams=upstreams(),
            licences=lic_table,
            out_dir=out_dir,
            geometry=geometry_input,
            issues=issues,
            derived=derived_reg.select(cfg.derived),
            yield_checks=derived_reg.qa if cfg.yield_checks else None,
            trade=step,
            domain_inventory=fixture_snapshot,
        )


def trade_step(
    *,
    matrix: str,
    receipt: faostat.Receipt,
    archive: Path,
    record: dict[str, Any],
    data_dir: Path,
    trade_cfg: partners.TradeConfig,
    geo_cfg: geography.GeoConfig,
    table: Mapping[str, dict[str, Any]],
    series: Mapping[Any, Any],
    sources: Sequence[SourceInput],
    release_id: str,
    synthetic: bool,
    seed: int,
    per_stratum: int,
) -> Any:
    """The release builder's trade step for a fetched TM archive (M3-04).

    Partners are typed by :func:`agrinexus.partners.crosswalk`; any problem there stops the build. The TCL
    totals of the scope's items, when the release has them, give the coverage report.
    """
    if matrix != "TM":
        raise InputError(f"trade.matrix must be TM, not {matrix!r}")
    cw = partners.crosswalk(data_dir, trade_cfg, geo_cfg, (receipt, archive))
    if cw.problems:
        raise InputError(f"partner crosswalk problems: {cw.problems[:3]}")
    source = registry.faostat()
    tcl = next((s.record for s in sources if s.record.get("domain") == "TCL"), None)
    return trade.release_step(
        archive=archive,
        member=source.domain(matrix).data_member,
        limits=faostat.archive_limits(source),
        source_release_id=record["source_release_id"],
        scope=trade_cfg.scope,
        partner_types=cw.typing.types,
        geographies=table,
        units=units_register.load(),
        release_id=release_id,
        synthetic=synthetic,
        totals=trade.totals_series((sd.record for sd in series.values()), trade_cfg.scope),
        totals_source_release_id=tcl["source_release_id"] if tcl else None,
        seed=seed,
        per_stratum=per_stratum,
        regions=trade_cfg.regions,
        food_balances=trade_cfg.food_balances,
        production=trade_cfg.production_links,
    )


def summary(result: BuildResult) -> str:
    counts = result.manifest["counts"] if result.manifest else None
    return json.dumps(
        {
            "release_id": result.release_id,
            "status": result.status,
            "path": str(result.path) if result.path else None,
            "counts": counts,
            "errors": result.report["errors"],
            "warnings": [{k: w[k] for k in ("code", "count")} for w in result.report["warnings"]],
        },
        ensure_ascii=False,
    )


# -- real releases (M1-09) ---------------------------------------------------------------------------


def _source_epoch() -> tuple[str, int]:
    env = os.environ.get("SOURCE_DATE_EPOCH")
    epoch = int(env) if env and env.isdigit() else int(time.time())
    return utc_from_epoch(epoch), epoch


def _fill_code_labels(raw: dict[str, Any], en: Mapping[str, CodeList], fr: Mapping[str, CodeList]) -> None:
    """Item and element labels from FAOSTAT's code lists, never typed by hand."""
    for entry in raw.get("series") or []:
        for kind, field_name in (("items", "item"), ("elements", "element")):
            code = str(entry[field_name]["code"])
            en_label, fr_label = en[kind].labels.get(code), fr[kind].labels.get(code)
            if not (en_label and fr_label):
                raise InputError(f"{entry['series_id']}: {field_name} {code} is not in both code lists")
            if "label" in entry[field_name]:
                raise InputError(f"{entry['series_id']}: {field_name} label must come from the code lists")
            entry[field_name]["label"] = {"en": en_label, "fr": fr_label}
        series_register.definition_text(entry)


def sdmx_source_record(
    receipt: unicef.SdmxReceipt, source: registry.SdmxSource, *, release_id: str, licence: Licence
) -> dict[str, Any]:
    """Contract ``SourceRelease`` for one SDMX download (M2-05). Needs a real retrieval time."""
    if not receipt.retrieved_at_utc:
        raise InputError(
            f"{source.source_id} {receipt.version}: registered from a local file without a retrieval time; "
            f"run `agrinexus fetch {source.source_id}` before a real release"
        )
    return {
        "source_release_id": f"{source.source_id}:{source.dataflow}:{receipt.version}",
        "source_id": source.source_id,
        "publisher": source.publisher,
        "domain": source.dataflow,
        "source_url": receipt.url,
        # The API states no edition or publication date (PUBLICATION_DATE is empty in every row).
        "edition": f"not stated by the API; retrieved {receipt.retrieved_at_utc[:10]}",
        "retrieval_utc": receipt.retrieved_at_utc,
        "checksum": {"algorithm": "sha256", "value": receipt.sha256},
        "bytes": receipt.bytes,
        "etag": receipt.etag,
        "licence_id": licence.licence_id,
        "licence": licence.licence,
        "citation": licence.citation.format(
            dataflow=receipt.dataflow, accessed=_long_date(receipt.retrieved_at_utc), url=receipt.url
        ),
        "permission_status": licence.permission_status,
        "methodology_url": None,
        "release_id": release_id,
    }


def _fill_sdmx_labels(entry: dict[str, Any], structure: unicef.Structure) -> None:
    """Item and element labels from the SDMX codelists; a register label must match the codelist's English."""
    sid, item, element = entry["series_id"], str(entry["item"]["code"]), str(entry["element"]["code"])
    names = structure.codes.get("INDICATOR", {}).get(item)
    if names is None or not names.get("en"):
        raise InputError(f"{sid}: indicator {item} is not in the structure's codelist")
    given = entry["item"].get("label")
    if given is None:
        if not names.get("fr"):
            raise InputError(f"{sid}: indicator {item} has no French name; give item_label in the register")
        entry["item"]["label"] = {"en": names["en"], "fr": names["fr"]}
    elif given["en"] != names["en"]:
        raise InputError(f"{sid}: item_label {given['en']!r} differs from the codelist's {names['en']!r}")
    unit = structure.attribute_codes.get("UNIT_MEASURE", {}).get(element)
    if unit is None or not (unit.get("en") and unit.get("fr")):
        raise InputError(f"{sid}: unit {element} is not named in both languages in the structure")
    entry["element"]["label"] = {"en": unit["en"], "fr": unit["fr"]}
    series_register.definition_text(entry)


def iso3_to_m49(countries_geojson: Mapping[str, Any]) -> dict[str, str]:
    """ISO 3166 alpha-3 -> numeric code (M49 for countries) from Natural Earth's ISO_A3_EH and ISO_N3_EH."""
    out: dict[str, str] = {}
    for f in countries_geojson.get("features") or []:
        p = f.get("properties") or {}
        a3, n3 = str(p.get("ISO_A3_EH") or ""), str(p.get("ISO_N3_EH") or "")
        if len(a3) != 3 or a3 == "-99" or not n3.isdigit():
            continue
        if out.setdefault(a3, n3.zfill(3)) != n3.zfill(3):
            raise InputError(f"Natural Earth gives {a3} two numeric codes")
    return out


def boundary_sources(
    receipt: boundaries.BoundaryReceipt, release_id: str, licence: Licence
) -> list[dict[str, Any]]:
    edition = receipt.vintage.removeprefix("Natural Earth ").strip()
    out = []
    for name, f in sorted(receipt.files.items()):
        out.append(
            {
                "source_release_id": f"natural_earth:admin0-{name}:{edition}",
                "source_id": "natural_earth",
                "publisher": "Natural Earth",
                "domain": None,
                "source_url": str(f["url"]),
                "edition": edition,
                "retrieval_utc": receipt.retrieved_at_utc,
                "checksum": {"algorithm": "sha256", "value": str(f["sha256"])},
                "bytes": int(str(f["bytes"])),
                "etag": f.get("etag"),  # type: ignore[dict-item]
                "licence_id": licence.licence_id,
                "licence": licence.licence,
                "citation": licence.citation,
                "permission_status": licence.permission_status,
                "methodology_url": None,
                "release_id": release_id,
            }
        )
    return out


def build_real_release(
    config_path: Path,
    out_dir: Path,
    data_dir: Path,
    *,
    repository_commit: str | None = None,
    geography_config: Path | None = None,
    series_dir: Path | None = None,
) -> BuildResult:
    """Build a real release from fetched archives, French code lists, and boundaries (R-REL-01).

    Series come from the series register (``config/series/``, or ``series_dir``), selected by id or
    alias; a release config never defines a series itself.
    """
    cfg = _yaml(config_path)
    if cfg.get("synthetic") is not False:
        raise InputError(f"{config_path} must declare synthetic: false")
    if not isinstance(cfg.get("series"), list):
        raise InputError(f"{config_path}: `series` must list series ids or aliases from config/series/")
    try:
        register = series_register.load(series_dir) if series_dir else series_register.load()
        raw_series = series_register.release_series(register, cfg["series"])
    except series_register.SeriesRegisterError as exc:
        raise InputError(str(exc)) from exc
    sdmx_ids = [str(x) for x in cfg.get("sdmx_sources") or []]
    sdmx_srcs = {sid: registry.sdmx(source_id=sid) for sid in sdmx_ids}
    flows = {src.dataflow: sid for sid, src in sdmx_srcs.items()}
    if sdmx_ids and not cfg.get("boundaries"):
        raise InputError(f"{config_path}: SDMX sources map countries by ISO code through the boundaries")
    derived_reg = derive.load()
    try:
        derived_specs = derived_reg.select([str(x) for x in cfg.get("derived") or []])
    except derive.DerivedError as exc:
        raise InputError(f"{config_path}: {exc}") from exc
    selected = {str(s["series_id"]) for s in raw_series["series"]}
    unselected = [sid for sid in derive.input_series(derived_specs) if sid not in selected]
    if unselected:
        raise InputError(f"{config_path}: derived series need these series selected too: {unselected}")
    outside = sorted(
        {str(s["domain"]) for s in raw_series["series"]} - {str(d) for d in cfg["domains"]} - set(flows)
    )
    if outside:
        raise InputError(f"{config_path}: series from {outside} need those domains listed")
    release_id = str(cfg["release_id"])
    source = registry.faostat()
    lic_table = licences.load()
    issues = Issues()
    built_at, epoch = _source_epoch()

    inputs: list[SourceInput] = []
    recon_files: list[reconcile.SourceFile] = []
    en_lists: dict[str, dict[str, CodeList]] = {}
    fr_lists: dict[str, dict[str, CodeList]] = {}
    editions: dict[str, str] = {}
    for code in cfg["domains"]:
        domain = source.domain(str(code))
        found = faostat.latest_receipt(data_dir, domain.code)
        if found is None:
            raise InputError(
                f"no intact {domain.code} archive; run `agrinexus fetch faostat --domain {domain.code}`"
            )
        receipt, archive = found
        lic = licences.require_publishable(lic_table, domain.licence, synthetic=False)
        record = source_record(receipt, release_id=release_id, licence=lic, synthetic=False)
        limits = faostat.archive_limits(source)
        wanted = {str(s["item"]["code"]) for s in raw_series["series"] if str(s["domain"]) == domain.code}
        selection = faostat.read_data_for_items(archive, domain, wanted, limits)
        df = selection.df
        if selection.rows_dropped:
            issues.skip(
                "item_not_in_release",
                "Rows of items that no series of this release uses; left out when the data file is read.",
                f"{domain.code}: {selection.items_dropped} items",
                selection.rows_dropped,
            )
        en = labels.english_code_lists(
            archive,
            receipt.members,
            limits,
            data_items=selection.label_pairs["items"] if domain.item_column else None,
        )
        problems = labels.check_against_data(selection.label_pairs, en)
        if problems:
            raise InputError(f"{domain.code}: code-list labels differ from the data file: {problems[:3]}")
        en, adopted = labels.adopt_data_labels(selection.label_pairs, en)
        for key in adopted:
            issues.warning(
                "label_from_data_file",
                "English label taken from the data file: the code list writes ',' as ';', losing a real ';'.",
                f"{domain.code} {key}",
            )
        fr_receipt, fr = labels.load_french(data_dir, domain.code)
        if (fr_receipt.catalogue_date_update or "")[:10] != (receipt.catalogue_date_update or "")[:10]:
            issues.warning(
                "label_edition_differs",
                "The French code lists come from a different edition than the data.",
                f"{domain.code}: {fr_receipt.catalogue_date_update} vs {receipt.catalogue_date_update}",
            )
        en_lists[domain.code], fr_lists[domain.code] = en, fr
        editions[domain.code] = (receipt.catalogue_date_update or "")[:10]
        inputs.append(SourceInput(record, df))
        recon_files.append(
            reconcile.SourceFile(
                domain.code, archive, domain.data_member, limits, {}, {}, item_column=domain.item_column
            )
        )

    sdmx_found: dict[str, tuple[unicef.SdmxReceipt, Path, unicef.Structure, dict[str, Any]]] = {}
    for sid, src in sdmx_srcs.items():
        got = unicef.latest(data_dir, src)
        if got is None:
            raise InputError(f"no intact {sid} download; run `agrinexus fetch {sid}`")
        s_receipt, s_path = got
        s_lic = licences.require_publishable(lic_table, src.licence, synthetic=False)
        s_record = sdmx_source_record(s_receipt, src, release_id=release_id, licence=s_lic)
        sdmx_found[sid] = (s_receipt, s_path, unicef.load_structure(s_path, src), s_record)

    for entry in raw_series["series"]:
        d = str(entry["domain"])
        if d in flows:
            _fill_sdmx_labels(entry, sdmx_found[flows[d]][2])
            continue
        _fill_code_labels({"series": [entry]}, en_lists[d], fr_lists[d])
    try:
        series = series_defs(raw_series)
    except ValueError as exc:
        raise InputError(str(exc)) from exc

    geo_cfg = geography.load_config(geography_config) if geography_config else geography.load_config()
    area_en, area_fr = geography.merge_area_lists(
        [
            geography.AreaList(d, editions[d], en_lists[d]["areas"], fr_lists[d]["areas"])
            for d in (str(c) for c in cfg["domains"])
        ],
        issues,
    )
    entries = geography.area_entries(area_en, area_fr, geo_cfg, issues)
    if not issues.ok:
        # Stop before the long steps (TM alone is 8.5 GB): an area table with errors cannot be published.
        found = "; ".join(f"{code} ({', '.join(g.examples[:5])})" for code, g in issues.errors.items())
        raise InputError(f"the area table has errors: {found}")
    extra: list[dict[str, Any]] = []
    geometry_input = None
    iso_m49: dict[str, str] = {}
    if cfg.get("boundaries"):
        b_receipt, b_dir = boundaries.load(geo_cfg, data_dir)
        cap = int(geo_cfg.boundary.get("max_bytes", 20_000_000))
        countries = geography.load_geojson(b_dir / "countries.geojson", cap)
        iso_m49 = iso3_to_m49(countries)
        geometry_input = geometry_for(
            geo_cfg,
            countries,
            geography.load_geojson(b_dir / "disputed.geojson", cap),
            entries,
            issues,
        )
        b_lic = licences.require_publishable(lic_table, str(geo_cfg.boundary["licence_id"]), synthetic=False)
        extra = boundary_sources(b_receipt, release_id, b_lic)
    table = geography_table({"geographies": entries})

    def sdmx_harmoniser(src: registry.SdmxSource, path: Path, record: dict[str, Any]) -> Any:
        def run(defs: Any, geos: Any, found_issues: Issues, h: Any) -> None:
            jme.harmonise(
                unicef.iter_rows(path),
                record["source_release_id"],
                defs,
                geos,
                iso_m49,
                src.aggregates,
                found_issues,
                h,
            )

        return run

    for sid, (_r, s_path, _st, s_record) in sdmx_found.items():
        inputs.append(SourceInput(s_record, harmoniser=sdmx_harmoniser(sdmx_srcs[sid], s_path, s_record)))

    areas = {area: geo["geo_id"] for area, geo in table.items()}
    last_years = {sd.series_id: sd.last_year for sd in series.values() if sd.last_year is not None}
    keyed = {
        d: {(k[1], k[2], k[3]): (sd.series_id, sd.source_unit) for k, sd in series.items() if k[0] == d}
        for d in cfg["domains"]
    }
    bound_keys = {
        d: {
            (k[1], element, k[3]): (k[2], side)
            for k, sd in series.items()
            if k[0] == d and sd.bounds
            for element, side in ((sd.bounds.lower, "lower"), (sd.bounds.upper, "upper"))
        }
        for d in cfg["domains"]
    }
    by_m49 = {
        str(g["m49"]): g["geo_id"]
        for g in table.values()
        if g.get("m49") and g["geo_type"] in ("country", "territory")
    }
    jme_sources = [
        reconcile.JmeSource(
            s_path,
            {
                (k[1], k[2]): (sd.series_id, str(sd.record["period_frequency"]))
                for k, sd in series.items()
                if k[0] == sdmx_srcs[sid].dataflow
            },
            {a3: by_m49[n3] for a3, n3 in iso_m49.items() if n3 in by_m49},
            {
                code: table[area]["geo_id"]
                for code, area in sdmx_srcs[sid].aggregates.items()
                if area in table
            },
        )
        for sid, (_r, s_path, _st, _rec) in sdmx_found.items()
    ]
    recon_sources: list[reconcile.SourceFile | reconcile.JmeSource] = [
        dataclasses.replace(
            f, series=keyed[f.domain], areas=areas, last_years=last_years, bounds=bound_keys[f.domain]
        )
        for f in recon_files
    ] + jme_sources
    geo_types = {geo["geo_id"]: geo["geo_type"] for geo in table.values()}
    rc = cfg.get("reconciliation") or {}
    step = None
    if cfg.get("trade"):
        matrix = str(cfg["trade"].get("matrix"))
        found_tm = faostat.latest_receipt(data_dir, matrix)
        if found_tm is None:
            raise InputError(f"no intact {matrix} archive; run `agrinexus fetch faostat --domain {matrix}`")
        tm_receipt, tm_archive = found_tm
        tm_lic = licences.require_publishable(lic_table, source.domain(matrix).licence, synthetic=False)
        tm_record = source_record(tm_receipt, release_id=release_id, licence=tm_lic, synthetic=False)
        step = trade_step(
            matrix=matrix,
            receipt=tm_receipt,
            archive=tm_archive,
            record=tm_record,
            data_dir=data_dir,
            trade_cfg=partners.load(),
            geo_cfg=geo_cfg,
            table=table,
            series=series,
            sources=inputs,
            release_id=release_id,
            synthetic=False,
            seed=int(rc.get("seed", 0)),
            per_stratum=int(rc.get("per_stratum", reconcile.PER_STRATUM)),
        )
        inputs.append(SourceInput(tm_record, harmoniser=lambda *_: None))

    def reconciler(published: Sequence[dict[str, Any]]) -> dict[str, Any]:
        starts = {
            str(o["period_id"]): {"start": f"{re.search(r'[0-9]{4}', str(o['period_id'])).group()}-01-01"}  # type: ignore[union-attr]
            for o in published
        }
        geography.check_historical_years(published, starts, entries, geo_cfg, issues)
        return reconcile.reconcile(
            published,
            recon_sources,
            geo_types,
            seed=int(rc.get("seed", 0)),
            per_stratum=int(rc.get("per_stratum", reconcile.PER_STRATUM)),
            excluded_expected=skipped.count
            if (skipped := issues.skipped.get("after_last_published_year"))
            else 0,
        )

    cached_cat = faostat.cached_catalogue(data_dir, source.allowed_hosts)
    if cfg.get("domain_inventory") is True and cached_cat is None:
        raise InputError(
            "no cached FAOSTAT catalogue; run `agrinexus fetch faostat --catalogue` "
            "before building this release"
        )
    domain_snapshot = catalogue.snapshot_from_cached(cached_cat) if cached_cat is not None else None

    return build_release(
        release_id=release_id,
        synthetic=False,
        title=dict(cfg["title"]),
        built_at=built_at,
        source_date_epoch=epoch,
        repository_commit=repository_commit,
        sources=inputs,
        series=series,
        geographies=table,
        upstreams=upstreams(),
        licences=lic_table,
        out_dir=out_dir,
        extra_sources=extra,
        geometry=geometry_input,
        all_geographies=bool(cfg.get("all_geographies")),
        reconciler=reconciler,
        issues=issues,
        derived=derived_specs,
        yield_checks=derived_reg.qa if cfg.get("yield_checks") else None,
        trade=step,
        domain_inventory=domain_snapshot,
    )
