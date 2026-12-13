"""Reconciliation sample (R-GATE) and the real-release path (R-REL-01), on synthetic inputs only."""

from __future__ import annotations

import copy
import hashlib
import json
import shutil
from pathlib import Path
from typing import Any

import pytest
import yaml
from conftest import FIXTURES, fixture_zip

from agrinexus import faostat, geography, inputs, labels, reconcile, registry, series, topology
from agrinexus.archive import ArchiveLimits
from agrinexus.release import verify_release

QCL_MEMBER = "Production_Crops_Livestock_E_All_Data_(Normalized).csv"


def obs(
    area: str, geo: str, year: str, raw: str | None, number: float | None, flag: str, status: str
) -> dict[str, Any]:
    return {
        "series_id": "s.56.5510",
        "geo_id": geo,
        "period_id": year,
        "dimensions": {},
        "raw_value": raw,
        "numeric_value": number,
        "status": status,
        "flags": [flag],
        "source_row_ref": f"QCL:{area}:56:5510:{year}",
    }


GOOD = [
    obs("233", "m49:854", "2023", "1000.000000", 1000.0, "A", "observed"),
    obs("233", "m49:854", "2024", "1100.000000", 1100.0, "E", "estimated"),
    obs("107", "m49:384", "2024", "750.500000", 750.5, "I", "imputed"),
    obs("107", "m49:384", "2023", "700.000000", 700.0, "X", "observed"),
    {
        **obs("5000", "fao:5000", "2024", "9999.000000", 9999.0, "A", "observed"),
        "source_note": "Synthetic aggregate, not real",
    },
]
GEO_TYPES = {"m49:854": "country", "m49:384": "country", "fao:5000": "aggregate"}


def source_file(tmp: Path) -> reconcile.SourceFile:
    return reconcile.SourceFile(
        "QCL",
        fixture_zip(tmp, "QCL"),
        QCL_MEMBER,
        ArchiveLimits(),
        {("56", "5510", ()): ("s.56.5510", "t")},
        {"233": "m49:854", "107": "m49:384", "5000": "fao:5000"},
    )


def test_published_observations_match_their_source_rows(tmp_path: Path) -> None:
    out = reconcile.reconcile(GOOD, [source_file(tmp_path)], GEO_TYPES, seed=1)
    assert out["mismatches"] == 0 and out["examples"] == []
    assert out["population"] == 5 and out["sample_size"] == 5
    names = {s["stratum"] for s in out["strata"]}
    assert {"status_observed", "geo_aggregate", "decade_2020", "extreme_high", "extreme_low"} <= names
    assert {"domain_qcl", "period_annual"} <= names and any(n.startswith("flag_") for n in names)


def test_every_domain_flag_and_period_type_is_its_own_stratum() -> None:
    obs = [
        {**GOOD[0], "source_row_ref": "QCL:233:56:5510:2020", "flags": ["A"], "period_id": "2020"},
        {**GOOD[0], "source_row_ref": "FS:233:210041:6121:20002002", "flags": [""], "period_id": "2000-2002"},
        {**GOOD[0], "source_row_ref": "CP:233:23012:6125:2024", "flags": ["X"], "period_id": "2024-02"},
    ]
    groups = reconcile.strata(obs, GEO_TYPES)
    assert groups["domain_qcl"] == [0] and groups["domain_fs"] == [1] and groups["domain_cp"] == [2]
    assert groups["flag_a"] == [0] and groups["flag_none"] == [1] and groups["flag_x"] == [2]
    assert groups["period_annual"] == [0] and groups["period_multi_year"] == [1]
    assert groups["period_monthly"] == [2]


@pytest.mark.parametrize(
    ("field", "value", "expect"),
    [
        ("raw_value", "1000", "raw_value published '1000'"),
        ("numeric_value", 1000.5, "numeric_value published 1000.5"),
        ("flags", ["E"], "flag published ['E']"),
        ("period_id", "2022", "no source row"),
        ("geo_id", "m49:384", "area published 'm49:384'"),
        ("source_note", "Another note", "note published 'Another note'"),
    ],
)
def test_a_changed_field_is_caught(tmp_path: Path, field: str, value: Any, expect: str) -> None:
    tampered = copy.deepcopy(GOOD)
    tampered[0][field] = value
    if field == "period_id":
        tampered[0]["source_row_ref"] = "QCL:233:56:5510:2022"
    out = reconcile.reconcile(tampered, [source_file(tmp_path)], GEO_TYPES, seed=1)
    assert out["mismatches"] >= 1
    assert any(expect in e for e in out["examples"]), out["examples"]


def test_a_dropped_observation_fails_the_row_count(tmp_path: Path) -> None:
    out = reconcile.reconcile(GOOD[:-1], [source_file(tmp_path)], GEO_TYPES, seed=1)
    assert any(e.startswith("row count: 5 source rows, 4 published") for e in out["examples"])


def test_rows_after_the_last_published_year_are_excluded_and_counted(tmp_path: Path) -> None:
    """Projections (D-39): the reader drops rows after a series' last year, reading the period itself."""
    src = source_file(tmp_path)
    src = reconcile.SourceFile(
        src.domain, src.archive, src.member, src.limits, src.series, src.areas, {"s.56.5510": 2023}
    )
    up_to_2023 = [o for o in GOOD if o["period_id"] == "2023"]
    out = reconcile.reconcile(up_to_2023, [src], GEO_TYPES, seed=1, excluded_expected=3)
    assert out["mismatches"] == 0, out["examples"]
    out = reconcile.reconcile(up_to_2023, [src], GEO_TYPES, seed=1, excluded_expected=2)
    assert out["examples"] == ["rows after the last published year: 3 in the source, 2 skipped by the build"]
    # A projection that was published anyway fails the row count.
    out = reconcile.reconcile(GOOD, [src], GEO_TYPES, seed=1, excluded_expected=3)
    assert any(e.startswith("row count: 2 source rows, 5 published") for e in out["examples"])


def test_an_empty_cell_published_as_a_number_is_caught(tmp_path: Path) -> None:
    src = source_file(tmp_path)
    src = reconcile.SourceFile(
        src.domain, src.archive, src.member, src.limits, {("79", "5510", ()): ("s.79.5510", "t")}, src.areas
    )
    missing = obs("233", "m49:854", "2024", None, None, "M", "not_applicable")
    missing["series_id"] = "s.79.5510"
    missing["source_row_ref"] = "QCL:233:79:5510:2024"
    assert reconcile.reconcile([missing], [src], GEO_TYPES, seed=1)["mismatches"] == 0
    as_zero = {**missing, "raw_value": None, "numeric_value": 0.0, "status": "observed"}
    out = reconcile.reconcile([as_zero], [src], GEO_TYPES, seed=1)
    assert out["mismatches"] == 2  # a number where the cell is empty, and a numeric status
    assert any("status published 'numeric'" in e for e in out["examples"])


def test_sampling_is_seeded_and_covers_every_stratum() -> None:
    many = [
        {**GOOD[i % 5], "period_id": str(1961 + i), "numeric_value": float(i), "source_row_ref": f"QCL:r{i}"}
        for i in range(400)
    ]
    groups = reconcile.strata(many, GEO_TYPES)
    a, b = reconcile.draw(groups, 7, 3), reconcile.draw(groups, 7, 3)
    assert a == b and a != reconcile.draw(groups, 8, 3) and len(a) < len(many)
    for members in groups.values():
        assert set(members) & set(a)
    assert groups["zero"] == [0]


# -- the real-release path on synthetic inputs ---------------------------------------------------------


def _french_labels(data_dir: Path, domain: str = "QCL") -> None:
    vdir = labels.labels_dir(data_dir, domain, "fr") / "2026-11-23_test"
    vdir.mkdir(parents=True)
    members = {}
    for kind in labels.KINDS:
        src = next((FIXTURES / f"{domain}-fr").glob(f"*_F_{labels.MEMBERS['fr'][kind]}"))
        shutil.copyfile(src, vdir / f"{kind}.csv")
        body = src.read_bytes()
        members[kind] = {
            "member": src.name,
            "file": f"{kind}.csv",
            "sha256": hashlib.sha256(body).hexdigest(),
            "bytes": len(body),
        }
    labels.LabelReceipt(
        source_id="faostat",
        domain=domain,
        language="fr",
        dataset_name="test",
        url="https://bulks-faostat.fao.org/production/x_F.zip",
        catalogue_date_update="2026-11-23T00:00:00",
        retrieved_at_utc="2026-12-10T00:00:00Z",
        etag='"e"',
        last_modified=None,
        archive_bytes=1,
        bytes_fetched=1,
        version="2026-11-23_test",
        members=members,
    ).write(vdir / "receipt.json")
    (vdir.parent / "latest.json").write_text(json.dumps({"version": "2026-11-23_test"}), encoding="utf-8")


def _boundaries(data_dir: Path, geo_yaml: Path) -> None:
    def sq(x: float) -> dict[str, Any]:
        return {"type": "Polygon", "coordinates": [[[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]]}

    countries = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": sq(0),
                "properties": {"ADM0_A3": "BFA", "ISO_N3_EH": "854", "ISO_A3_EH": "BFA"},
            },
            {
                "type": "Feature",
                "geometry": sq(2),
                "properties": {"ADM0_A3": "CIV", "ISO_N3_EH": "384", "ISO_A3_EH": "CIV"},
            },
            {
                "type": "Feature",
                "geometry": sq(4),
                "properties": {"ADM0_A3": "ESH", "ISO_N3_EH": "732", "NAME_EN": "W. Sahara"},
            },
        ],
    }
    disputed = {
        "type": "FeatureCollection",
        "features": [
            {"type": "Feature", "geometry": sq(6), "properties": {"BRK_NAME": "Abyei", "BRK_A3": "B13"}}
        ],
    }
    raw = yaml.safe_load((registry.CONFIG_DIR / "geography.yaml").read_text(encoding="utf-8"))
    raw["disputed_overlay"] = ["Abyei"]
    geo_yaml.write_text(yaml.safe_dump(raw, allow_unicode=True), encoding="utf-8")
    from agrinexus import boundaries, geography

    cfg = geography.load_config(geo_yaml)
    vdir = boundaries.boundary_dir(data_dir, cfg)
    vdir.mkdir(parents=True)
    files = {}
    for name, fc in (("countries", countries), ("disputed", disputed)):
        body = json.dumps(fc).encode()
        (vdir / f"{name}.geojson").write_bytes(body)
        files[name] = {
            "url": str(cfg.boundary[f"{name}_url"]),
            "file": f"{name}.geojson",
            "sha256": hashlib.sha256(body).hexdigest(),
            "bytes": len(body),
            "etag": None,
        }
    boundaries.BoundaryReceipt(
        cfg.geometry_id, "Natural Earth v5.1.2", "L-12", "2026-12-10T00:00:00Z", files
    ).write(vdir / "receipt.json")


def _release_yaml(tmp: Path) -> Path:
    raw = yaml.safe_load(
        (registry.CONFIG_DIR / "releases" / "2026-12-qcl-cereals-1.yaml").read_text(encoding="utf-8")
    )
    raw["release_id"] = "test-real-1"
    raw["series"] = ["agriculture.production.maize"]  # selected by alias, resolved to faostat.qcl.56.5510
    p = tmp / "release.yaml"
    p.write_text(yaml.safe_dump(raw, allow_unicode=True), encoding="utf-8")
    return p


def _series_register(tmp: Path) -> Path:
    """The committed register with the cereal entry's release block copied onto maize (fixture data)."""
    d = tmp / "series"
    shutil.copytree(series.SERIES_DIR, d)
    path = d / "faostat-qcl.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    by_id = {e["series_id"]: e for e in data["series"]}
    by_id["faostat.qcl.56.5510"]["release"] = by_id["faostat.qcl.1717.5510"]["release"]
    path.write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False), encoding="utf-8")
    return d


@pytest.fixture
def real_inputs(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> tuple[Path, Path, Path]:
    data_dir = tmp_path / "data"
    inbox = tmp_path / "inbox"
    inbox.mkdir()
    for domain in ("QCL", "FS"):
        archive = fixture_zip(tmp_path, domain)
        shutil.copyfile(archive, inbox / archive.name)
        result = faostat.import_local(registry.faostat(), domain, inbox, data_dir)
        receipt_path = result.archive.parent / "receipt.json"
        receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
        receipt["retrieved_at_utc"] = "2026-12-10T00:00:00Z"  # as a fetch from the publisher would record
        receipt_path.write_text(json.dumps(receipt), encoding="utf-8")
        _french_labels(data_dir, domain)
    geo_yaml = tmp_path / "geography.yaml"
    _boundaries(data_dir, geo_yaml)
    monkeypatch.setenv("SOURCE_DATE_EPOCH", "1765324800")
    monkeypatch.setattr(series, "SERIES_DIR", _series_register(tmp_path))
    return _release_yaml(tmp_path), data_dir, geo_yaml


def test_real_release_from_receipts_labels_and_boundaries(tmp_path: Path, real_inputs) -> None:
    config, data_dir, geo_yaml = real_inputs
    out = tmp_path / "releases"
    result = inputs.build_real_release(config, out, data_dir, geography_config=geo_yaml)
    assert result.ok, result.report["errors"]
    rel = out / "test-real-1"
    assert verify_release(rel) == []
    manifest = json.loads((rel / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["synthetic"] is False
    kinds = {f["path"]: (f["kind"], f["schema"]) for f in manifest["files"]}
    assert kinds["geometry/ne-admin0-50m-v5-1-2.json"] == ("geometry", "topojson")
    assert kinds["catalogue/geometries.json"] == ("catalogue", "geometry")
    assert {s["source_release_id"].split(":")[0] for s in manifest["sources"]} == {"faostat", "natural_earth"}
    assert manifest["counts"]["observations"] == 5
    report = json.loads((rel / "validation.json").read_text(encoding="utf-8"))
    assert report["reconciliation"]["mismatches"] == 0 and report["reconciliation"]["population"] == 5
    series = json.loads((rel / "catalogue/series.json").read_text(encoding="utf-8"))[0]
    assert series["item"]["label"] == {"en": "Maize (corn)", "fr": "Maïs (grain)"}  # from the code lists
    geos = {
        g["geo_id"]: g for g in json.loads((rel / "catalogue/geographies.json").read_text(encoding="utf-8"))
    }
    assert geos["m49:854"]["mapping_status"] == "mapped" and geos["m49:854"]["iso3"] == "BFA"
    assert geos["fao:5000"]["mapping_status"] == "not_mappable_aggregate"
    assert geos["fao:5000"]["label"] == {"en": "World", "fr": "Monde"}
    geometry = topology.decode(
        json.loads((rel / "geometry/ne-admin0-50m-v5-1-2.json").read_text(encoding="utf-8"))
    )
    record = json.loads((rel / "catalogue/geometries.json").read_text(encoding="utf-8"))[0]
    body = (rel / "geometry/ne-admin0-50m-v5-1-2.json").read_bytes()
    assert record["checksum"] == hashlib.sha256(body).hexdigest()
    assert {f["id"] for f in geometry["features"]} == {"ne:BFA", "ne:CIV", "ne:ESH", "ne-brk:B13"}
    # Same inputs and SOURCE_DATE_EPOCH: the same bytes, reported as unchanged.
    again = inputs.build_real_release(config, out, data_dir, geography_config=geo_yaml)
    assert again.status == "unchanged"


def test_real_release_from_two_domains_shares_one_area_table(tmp_path: Path, real_inputs) -> None:
    """M2-02: QCL and FS in one release; areas joined on codes; definitions filled from code lists."""
    config, data_dir, geo_yaml = real_inputs
    raw = yaml.safe_load(config.read_text(encoding="utf-8"))
    raw.update(release_id="test-multi-1", domains=["QCL", "FS"])
    raw["series"] = ["agriculture.production.maize", "food_security.pou"]
    config.write_text(yaml.safe_dump(raw, allow_unicode=True), encoding="utf-8")
    out = tmp_path / "releases"
    result = inputs.build_real_release(config, out, data_dir, geography_config=geo_yaml)
    assert result.ok, result.report["errors"]
    rel = out / "test-multi-1"
    assert verify_release(rel) == []
    manifest = json.loads((rel / "manifest.json").read_text(encoding="utf-8"))
    domains = {s["domain"] for s in manifest["sources"] if s["source_release_id"].startswith("faostat:")}
    assert domains == {"QCL", "FS"}
    catalogue = {
        s["series_id"]: s for s in json.loads((rel / "catalogue/series.json").read_text(encoding="utf-8"))
    }
    pou = catalogue["faostat.fs.210041.6121"]
    assert pou["period_frequency"] == "multi_year" and pou["unit"]["label"]["fr"] == "pour cent"
    assert pou["definition"]["en"].startswith(
        'FAOSTAT item "Prevalence of undernourishment (percent) (3-year average)" (210041), element "Value"'
    )
    assert "«\u00a0Prévalence de la sous-alimentation" in pou["definition"]["fr"]
    geos = json.loads((rel / "catalogue/geographies.json").read_text(encoding="utf-8"))
    assert len({g["geo_id"] for g in geos}) == len(geos)  # one entry per area across both domains
    report = json.loads((rel / "validation.json").read_text(encoding="utf-8"))
    recon = report["reconciliation"]
    assert recon["mismatches"] == 0
    assert recon["population"] == manifest["counts"]["observations"]
    assert manifest["counts"]["series"] == 2


def test_real_release_refuses_hand_typed_code_labels(tmp_path: Path, real_inputs) -> None:
    """Item labels come from the code lists: the register has no place for them (M2-01)."""
    config, data_dir, geo_yaml = real_inputs
    path = series.SERIES_DIR / "faostat-qcl.yaml"
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    entry = next(e for e in raw["series"] if e["series_id"] == "faostat.qcl.56.5510")
    entry["release"]["item"] = {"code": "56", "label": {"en": "Corn", "fr": "Maïs"}}
    path.write_text(yaml.safe_dump(raw, allow_unicode=True, sort_keys=False), encoding="utf-8")
    with pytest.raises(inputs.InputError, match="item"):
        inputs.build_real_release(config, tmp_path / "out", data_dir, geography_config=geo_yaml)


def test_real_release_stops_before_the_long_steps_when_the_area_table_has_errors(
    tmp_path: Path, real_inputs, monkeypatch: pytest.MonkeyPatch
) -> None:
    """M3-04: an area error found at the start stops the build there, not after TM is read (83 min)."""
    config, data_dir, geo_yaml = real_inputs
    original = geography.area_entries

    def with_error(*args, **kwargs):
        entries = original(*args, **kwargs)
        args[3].error("m49_variant_on_area", "A regional M49 variant is given to a non-aggregate.", "261")
        return entries

    def never(*args, **kwargs):
        raise AssertionError("the release builder ran")

    monkeypatch.setattr(geography, "area_entries", with_error)
    monkeypatch.setattr(inputs, "build_release", never)
    with pytest.raises(inputs.InputError, match=r"area table has errors: m49_variant_on_area \(261\)"):
        inputs.build_real_release(config, tmp_path / "out", data_dir, geography_config=geo_yaml)


def test_tcl_trade_only_aggregates_are_aggregates() -> None:
    """TCL's "excluding intra-trade" groups carry M49 variants (097.2703); they are aggregates (D-96)."""
    cfg = geography.load_config()
    for code, m49 in (
        ("261", "097.1203"),
        ("265", "159.03"),
        ("266", "097.1503"),
        ("268", "097.2503"),
        ("269", "097.2703"),
    ):
        assert geography.classify(code, m49, cfg) == "aggregate"


def test_real_release_needs_a_retrieval_time(tmp_path: Path, real_inputs) -> None:
    config, data_dir, geo_yaml = real_inputs
    receipt = next((data_dir / "raw/faostat/QCL").glob("*/receipt.json"))
    raw = json.loads(receipt.read_text(encoding="utf-8"))
    raw["retrieved_at_utc"] = None
    receipt.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(inputs.InputError, match="no retrieval time"):
        inputs.build_real_release(config, tmp_path / "out", data_dir, geography_config=geo_yaml)


def test_real_release_config_must_not_be_synthetic(tmp_path: Path) -> None:
    p = tmp_path / "r.yaml"
    p.write_text("synthetic: true\nrelease_id: x\n", encoding="utf-8")
    with pytest.raises(inputs.InputError, match="synthetic: false"):
        inputs.build_real_release(p, tmp_path, tmp_path)


# -- non-standard layouts (M2-03): the reconciliation reader keys and dates them on its own ------------

_LAYOUTS = {
    "OEA": (
        {
            "Indicator Code": "21144",
            "Element Code": "6199",
            "Unit": "1000 No",
            "Year Code": "2020",
            "Year": "2020",
        },
        [{"Sex Code": "1", "Source Code": "3043"}, {"Sex Code": "2", "Source Code": "3043", "Value": "4.0"}],
        ("21144", "6199", (("sex", "1"), ("source", "3043"))),
        "annual",
    ),
    "WCAD": (
        {"Item Code": "27002", "Element Code": "60850", "Unit": "No", "WCA Round code": "1990"},
        [
            {"Census Year Code": "198586", "Census Year": "1985/86"},
            {"Census Year Code": "20042008", "Census Year": "2004-2008", "Area Code": "107"},
        ],
        ("27002", "60850", ()),
        "census_round",
    ),
    "CP": (
        {"Item Code": "23013", "Element Code": "6125", "Unit": "", "Year Code": "2024", "Year": "2024"},
        [{"Months Code": "7001"}, {"Months Code": "7002", "Value": "11.5"}],
        ("23013", "6125", ()),
        "monthly",
    ),
    # A synthetic domain named MET proves that the item and period layout follows the register field.
    "MET": (
        {"Months Code": "7020", "Element Code": "7271", "Unit": "°C"},
        [{"Year Code": "2023", "Year": "2023"}, {"Year Code": "2024", "Year": "2024", "Value": "11.5"}],
        ("7020", "7271", ()),
        "annual",
    ),
}


@pytest.mark.parametrize("domain", sorted(_LAYOUTS))
def test_reconciliation_reads_each_layout(tmp_path: Path, domain: str) -> None:
    import csv
    import io
    import zipfile

    from test_harmonise import GEOS, SRID, _layout_series

    from agrinexus.harmonise import Issues, harmonise

    fixed, rows, key, freq = _LAYOUTS[domain]
    full = [{"Area Code": "233", "Value": "10.0", "Flag": "A", **fixed, **r} for r in rows]
    cols = list(dict.fromkeys(c for r in full for c in r))
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=cols, lineterminator="\r\n")
    w.writeheader()
    w.writerows(full)
    archive = tmp_path / f"{domain}.zip"
    with zipfile.ZipFile(archive, "w") as zf:
        zf.writestr("data.csv", buf.getvalue())
    import polars as pl

    df = pl.DataFrame(full, schema=dict.fromkeys(cols, pl.String))
    unit = fixed["Unit"]
    defs = _layout_series(domain, key[0], key[1], unit, freq, dict(key[2]) or None)
    issues = Issues()
    h = harmonise(df, domain, SRID, defs, GEOS, issues)
    assert not issues.errors and h.observations
    (sd,) = defs.values()
    src = reconcile.SourceFile(
        domain,
        archive,
        "data.csv",
        ArchiveLimits(),
        {key: (sd.series_id, unit)},
        {"233": "m49:854", "107": "m49:384"},
        item_column="Months Code" if domain == "MET" else None,
    )
    out = reconcile.reconcile(h.observations, [src], {"m49:854": "country", "m49:384": "country"}, seed=1)
    assert out["mismatches"] == 0, out["examples"]
    assert "dimensions" in out["checked_fields"]
    # A shifted period or dropped dimension is caught.
    bad = copy.deepcopy(h.observations)
    bad[0]["dimensions"] = {"sex": "2"} if key[2] else {"x": "1"}
    assert (
        reconcile.reconcile(bad, [src], {"m49:854": "country", "m49:384": "country"}, seed=1)["mismatches"]
        == 1
    )
