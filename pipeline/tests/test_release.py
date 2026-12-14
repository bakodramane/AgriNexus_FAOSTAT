"""Release builder: deterministic, hashed, contract-valid output; errors write nothing.

Requirements: R-REL-01, R-REL-04, R-REL-05, R-ARCH-06.
"""

from __future__ import annotations

import dataclasses
import json
import re
from pathlib import Path
from typing import Any

import pytest
import yaml
from conftest import REPO, fixture_zip

from agrinexus import contracts, faostat, inputs, labels, licences, reconcile, registry, series, topology
from agrinexus.harmonise import geography_table, series_defs
from agrinexus.release import (
    DISCLAIMER,
    GeometryInput,
    ReleaseError,
    SourceInput,
    build_release,
    expand_shard,
    sha256_bytes,
    shard_rows,
    verify_release,
)

RELEASE = REPO / "fixtures" / "release"


def _yaml(name: str) -> Any:
    return yaml.safe_load((RELEASE / name).read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def built(tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("releases")
    result = inputs.build_fixture_release(out, repository_commit="a" * 40)
    assert result.ok and result.status == "written", result.report
    return out


def files_of(root: Path) -> dict[str, bytes]:
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob("*")) if p.is_file()}


def test_layout(built: Path) -> None:
    names = set(files_of(built))
    assert "current.json" in names
    assert {
        "fixture-0001/manifest.json",
        "fixture-0001/validation.json",
        "fixture-0001/catalogue/series.json",
        "fixture-0001/catalogue/geographies.json",
        "fixture-0001/catalogue/periods.json",
        "fixture-0001/catalogue/source-releases.json",
        "fixture-0001/shards/faostat.qcl.56.5510/2020-2029.json",
    } <= names
    assert not any(n.startswith(".") or "/." in n for n in names)


def test_build_is_deterministic(built: Path, tmp_path: Path) -> None:
    again = inputs.build_fixture_release(tmp_path, repository_commit="a" * 40)
    assert again.ok
    assert files_of(tmp_path) == files_of(built)


def test_rebuilding_in_place_reports_unchanged(tmp_path: Path) -> None:
    first = inputs.build_fixture_release(tmp_path)
    second = inputs.build_fixture_release(tmp_path)
    assert (first.status, second.status) == ("written", "unchanged")


def test_manifest_lists_every_file_with_its_hash(built: Path) -> None:
    assert verify_release(built / "fixture-0001") == []
    pointer = json.loads((built / "current.json").read_text(encoding="utf-8"))
    assert contracts.errors("release-pointer", pointer) == []
    manifest_bytes = (built / pointer["manifest"]).read_bytes()
    import hashlib

    assert hashlib.sha256(manifest_bytes).hexdigest() == pointer["manifest_sha256"]


def test_verify_catches_tampering(built: Path, tmp_path: Path) -> None:
    import shutil

    copy = tmp_path / "copy"
    shutil.copytree(built / "fixture-0001", copy)
    shard = copy / "shards" / "faostat.qcl.56.5510" / "2020-2029.json"
    shard.write_bytes(shard.read_bytes().replace(b"1100.0", b"1200.0"))
    (copy / "extra.json").write_text("{}", encoding="utf-8")
    (copy / "catalogue" / "periods.json").unlink()
    problems = verify_release(copy)
    assert "hash or size mismatch for shards/faostat.qcl.56.5510/2020-2029.json" in problems
    assert "unlisted file extra.json" in problems
    assert "missing file catalogue/periods.json" in problems


def test_every_file_satisfies_its_contract(built: Path) -> None:
    root = built / "fixture-0001"
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    assert contracts.errors("release-manifest", manifest) == []
    for f in manifest["files"]:
        body = json.loads((root / f["path"]).read_text(encoding="utf-8"))
        if (
            f["schema"] == "topojson"
        ):  # a boundary file (ADR 0004); its record in catalogue/geometries.json is checked
            assert body["type"] == "Topology" and body["arcs"], f["path"]
            decoded = topology.decode(body)
            (record,) = json.loads((root / "catalogue" / "geometries.json").read_text(encoding="utf-8"))
            assert record["format"] == "topojson"
            assert sorted(x["id"] for x in decoded["features"]) == sorted(
                m["feature_id"] for m in record["feature_mapping"]
            )
            continue
        records = body if (f["kind"] == "catalogue" and isinstance(body, list)) else [body]
        for rec in records:
            assert contracts.errors(f["schema"], rec) == [], f["path"]


def test_manifest_content(built: Path) -> None:
    m = json.loads((built / "fixture-0001" / "manifest.json").read_text(encoding="utf-8"))
    assert m["synthetic"] is True and m["release_id"].startswith("fixture-")
    assert m["disclaimer"] == DISCLAIMER
    assert m["build"] == {
        "built_at": "2026-12-10T00:00:00Z",
        "source_date_epoch": 1796860800,
        "repository_commit": "a" * 40,
        "pipeline_version": m["build"]["pipeline_version"],
    }
    assert [u["name"] for u in m["upstreams"]] == [
        "agriworld",
        "zero-hunger-explorer",
        "food-trade-navigator",
        "agriclimate-explorer",
    ]
    assert m["licences"] == [{"licence_id": "L-14", "licence": "Apache-2.0", "permission_status": "cleared"}]
    # 21 synthetic QCL and FS rows: one has no series definition and four are bounds attached to their
    # value (M2-04), so 16 published observations; plus 3 derived shares of world maize production (M2-06);
    # plus 10 of the 11 synthetic TCL rows (M3-04; maize has no series definition); plus 2 wheat trade
    # balances (quantity) and 2 unit values of wheat imports (M3-06); plus the 30 synthetic FBS rows of
    # wheat's food-balance group and 3 import dependencies and 3 self-sufficiencies (M3-09); plus 3
    # meteorological-year temperature anomalies (M4-04); plus 11 climate fixture observations added in
    # M5-02 (1 alt-baseline ET, 5 GT with source 3050 while source 3051 is skipped, 2 SDGB water stress,
    # 1 RL irrigation, and 2 experimental LC MODIS); plus 19 synthetic observations added in M5-03 (9
    # countries and World in SDGB, 9 countries in RL so water stress vs irrigation pairs 10 countries);
    # plus 2 synthetic GT enteric fermentation observations added in M5-06 Step 0 (2024 flag E and 2030
    # flag F so stories prove they read the newest non-F value rather than hiding 2024 behind 2030);
    # plus 4 synthetic CAHD observations added in M5-07 (2024 cost of a healthy diet and unaffordability
    # share for Burkina Faso and Côte d'Ivoire so Example Gallery example 2 exercises both FS and CAHD).
    assert m["counts"]["observations"] == 110
    assert sum(m["counts"]["by_status"].values()) == 110
    assert sum(s["rows"] for s in m["shards"]) == 110
    assert sum(c["observations"] for c in m["coverage"]) == 110
    # Nine bilateral rows in scope of eleven synthetic TM rows (one before 2010, one item outside).
    assert m["counts"]["trade_observations"] == 9
    report = json.loads((built / "fixture-0001" / "validation.json").read_text(encoding="utf-8"))
    skipped = {s["code"]: s["examples"] for s in report["skipped"]}
    assert report["errors"] == []
    assert skipped["no_series_definition"] == [
        "FS:21047:6125",
        "TCL:56:5610",
        "ET:7001:7271",
        "ET:7020:6078",
        "GT:6996:723113",
    ]
    assert skipped["boundary_feature_without_area"] == ["ZZA (Synthetic area without data, M49 None)"]
    catalogue = built / "fixture-0001" / "catalogue/geometries.json"
    geometry = json.loads(catalogue.read_text(encoding="utf-8"))[0]
    assert geometry["licence_id"] == "L-14" and [n["geo_id"] for n in geometry["notes"]] == ["m49:384"]


def test_shard_rows_expand_to_valid_observations(built: Path) -> None:
    root = built / "fixture-0001"
    seen = 0
    for shard_file in sorted((root / "shards").rglob("*.json")):
        shard = json.loads(shard_file.read_text(encoding="utf-8"))
        assert shard["columns"] == list(contracts.SHARD_COLUMNS)
        for row, obs in zip(shard["rows"], expand_shard(shard), strict=True):
            assert contracts.errors("observation", obs) == []
            assert shard_rows([obs]) == [row]
            seen += 1
    assert seen == 110


def test_censored_and_zero_values_in_the_release(built: Path) -> None:
    shard = json.loads(
        (built / "fixture-0001" / "shards" / "faostat.fs.210041.6121" / "2020-2029.json").read_text(
            encoding="utf-8"
        )
    )
    rows = {(r[0], r[1]): r for r in shard["rows"]}
    censored = rows[("m49:854", "2023-2025")]
    assert censored[2:7] == ["<2.5", None, "censored", "<", 2.5]
    missing = rows[("m49:384", "2023-2025")]
    assert missing[2:5] == [None, None, "missing"]


def test_disclaimer_matches_the_app_messages() -> None:
    for lang in ("en", "fr"):
        ts = (REPO / "src" / "i18n" / "messages" / f"{lang}.ts").read_text(encoding="utf-8")
        m = re.search(r"disclaimer: \{\s*text: '((?:[^'\\]|\\.)*)'", ts)
        assert m, lang
        assert m.group(1).replace("{{developer}}", "Dramane Bako") == DISCLAIMER[lang]


# -- refusals ----------------------------------------------------------------------------------------


def _fixture_inputs(
    tmp_path: Path, release_id: str = "fixture-0001", synthetic: bool = True
) -> dict[str, Any]:
    source = registry.faostat()
    table = licences.load()
    lic = table["L-14" if synthetic else "L-01"]
    inbox = tmp_path / "inbox"
    inbox.mkdir()
    built = fixture_zip(tmp_path, "QCL")
    (inbox / built.name).write_bytes(built.read_bytes())
    (inbox / "datasets_E.json").write_bytes((REPO / "fixtures" / "faostat" / "catalogue.json").read_bytes())
    result = faostat.import_local(source, "QCL", inbox, tmp_path / "data")
    receipt = dataclasses.replace(result.receipt, retrieved_at_utc="2026-12-10T08:00:00Z")
    record = inputs.source_record(receipt, release_id=release_id, licence=lic, synthetic=synthetic)
    return {
        "release_id": release_id,
        "synthetic": synthetic,
        "title": {"en": "Test", "fr": "Test"},
        "built_at": "2026-12-10T00:00:00Z",
        "source_date_epoch": None,
        "repository_commit": None,
        "sources": [SourceInput(record, faostat.read_data(result.archive, source.domain("QCL")))],
        "series": series_defs(_yaml("series.yaml")),
        "geographies": geography_table(_yaml("geographies.yaml")),
        "upstreams": inputs.upstreams(),
        "licences": table,
        "out_dir": tmp_path / "out",
    }


def _codes(report: dict[str, Any]) -> set[str]:
    return {e["code"] for e in report["errors"]}


def test_et_release_keeps_its_own_calendar_and_reconciles_source_rows(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path)
    source = registry.faostat()
    domain = source.domain("ET")
    archive = fixture_zip(tmp_path, "ET")
    imported = faostat.import_local(source, "ET", archive.parent, tmp_path / "data")
    limits = faostat.archive_limits(source)
    selected = faostat.read_data_for_items(imported.archive, domain, {"7020"}, limits)
    assert selected.rows_read == 6 and selected.rows_dropped == 1
    en = labels.english_code_lists(
        imported.archive, imported.receipt.members, limits, data_items=selected.label_pairs["items"]
    )
    assert en["items"].labels == {"7001": "January", "7020": "Meteorological year"}
    assert labels.check_against_data(selected.label_pairs, en) == []
    with pytest.raises(labels.LabelError, match="two labels"):
        labels.english_code_lists(
            imported.archive,
            imported.receipt.members,
            limits,
            data_items=[("7020", "Meteorological year"), ("7020", "Conflicting label")],
        )

    sid = "faostat.et.7020.7271"
    raw = series.release_series(series.load(), [sid])
    entry = raw["series"][0]
    entry["item"]["label"] = {"en": en["items"].labels["7020"], "fr": "Année météorologique"}
    entry["element"]["label"] = {"en": en["elements"].labels["7271"], "fr": "Variation de température"}
    series.definition_text(entry)
    kwargs["series"].update(series_defs(raw))
    record = inputs.source_record(
        imported.receipt,
        release_id=kwargs["release_id"],
        licence=kwargs["licences"]["L-14"],
        synthetic=True,
        retrieval_utc="2026-12-10T08:00:00Z",
    )
    kwargs["sources"].append(SourceInput(record, selected.df))
    src = reconcile.SourceFile(
        "ET",
        imported.archive,
        domain.data_member,
        limits,
        {("7020", "7271", ()): (sid, "°C")},
        {"233": "m49:854"},
        item_column=domain.item_column,
    )
    kwargs["reconciler"] = lambda rows: reconcile.reconcile(
        [r for r in rows if r["series_id"] == sid], [src], {"m49:854": "country"}, seed=1
    )
    result = build_release(**kwargs)
    assert result.ok and result.path is not None, result.report
    report = result.report["reconciliation"]
    assert report["mismatches"] == 0
    assert {s["stratum"]: s["sampled"] for s in report["strata"]}["domain_et"] == 3
    periods = json.loads((result.path / "catalogue/periods.json").read_text(encoding="utf-8"))
    by_id = {p["period_id"]: p for p in periods}
    period = by_id["met-2023"]
    assert (period["start"], period["end"]) == ("2022-12-01", "2023-11-30")
    assert (period["calendar"], period["reference_year_policy"]) == ("meteorological_year", "end_year")
    assert "2024" in by_id and "met-2024" in by_id
    shard = json.loads((result.path / f"shards/{sid}/2020-2029.json").read_text(encoding="utf-8"))
    rows = expand_shard(shard)
    assert [(r["period_id"], r["numeric_value"], r["flags"], r["source_row_ref"]) for r in rows] == [
        ("met-2022", 0.75, ["E"], "ET:233:7020:7271:2022"),
        ("met-2023", 1.25, ["E"], "ET:233:7020:7271:2023"),
        ("met-2024", None, ["O"], "ET:233:7020:7271:2024"),
    ]


def test_validation_errors_write_nothing(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path)
    raw = _yaml("series.yaml")
    raw["series"][0]["source_unit"] = "1000 t"
    kwargs["series"] = series_defs(raw)
    kwargs["out_dir"].mkdir()
    result = build_release(**kwargs)
    assert not result.ok and result.path is None
    assert _codes(result.report) == {"unit_mismatch"}
    assert list(kwargs["out_dir"].iterdir()) == []


def test_synthetic_flag_and_release_id_must_agree(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path, release_id="2026-12")
    kwargs["out_dir"].mkdir()
    result = build_release(**kwargs)
    assert not result.ok and "release_identity" in _codes(result.report)


def test_real_release_refuses_tests_only_licence(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path, release_id="2026-12", synthetic=False)
    kwargs["sources"][0].record.update(licence_id="L-14")
    kwargs["out_dir"].mkdir()
    result = build_release(**kwargs)
    assert not result.ok and "licence_not_publishable" in _codes(result.report)


def test_synthetic_release_refuses_a_real_licence(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path)
    kwargs["sources"][0].record.update(licence_id="L-01")
    kwargs["out_dir"].mkdir()
    result = build_release(**kwargs)
    assert not result.ok and "licence_not_publishable" in _codes(result.report)


def test_real_releases_are_immutable(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path, release_id="2026-12", synthetic=False)
    kwargs["out_dir"].mkdir()
    first = build_release(**kwargs)
    assert first.ok, first.report
    assert first.manifest and first.manifest["synthetic"] is False
    assert build_release(**kwargs).status == "unchanged"
    with pytest.raises(ReleaseError, match="immutable"):
        build_release(**{**kwargs, "built_at": "2026-12-11T00:00:00Z"})


def test_real_source_record_cites_fao(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path, release_id="2026-12", synthetic=False)
    record = kwargs["sources"][0].record
    assert contracts.errors("source-release", record) == []
    assert record["publisher"] == "FAO"
    assert record["retrieval_utc"] == "2026-12-10T08:00:00Z"
    assert record["citation"].startswith("FAO. 2025. FAOSTAT: ")
    assert "Accessed on 10 December 2026. https://www.fao.org/faostat/en/#data/QCL." in record["citation"]


def test_receipt_without_retrieval_time_cannot_enter_a_real_release(tmp_path: Path) -> None:
    source = registry.faostat()
    inbox = tmp_path / "inbox"
    inbox.mkdir()
    built = fixture_zip(tmp_path, "QCL")
    (inbox / built.name).write_bytes(built.read_bytes())
    receipt = faostat.import_local(source, "QCL", inbox, tmp_path / "data").receipt
    lic = licences.load()["L-01"]
    assert receipt.catalogue_date_update is None
    record = inputs.source_record(
        dataclasses.replace(receipt, retrieved_at_utc="2026-12-10T08:00:00Z"),
        release_id="2026-12",
        licence=lic,
        synthetic=False,
    )
    assert record["citation"].startswith("FAO. n.d. FAOSTAT: ")
    assert record["edition"] == receipt.version
    with pytest.raises(inputs.InputError, match="no retrieval time"):
        inputs.source_record(receipt, release_id="2026-12", licence=lic, synthetic=False)
    with pytest.raises(inputs.InputError, match="only a synthetic release"):
        inputs.source_record(
            receipt, release_id="2026-12", licence=lic, synthetic=False, retrieval_utc="2026-12-10T00:00:00Z"
        )


def test_deterministic_zip(tmp_path: Path) -> None:
    members = {"b.csv": b"2\r\n", "a.csv": b"1\r\n"}
    one = inputs.deterministic_zip(tmp_path / "1.zip", members).read_bytes()
    two = inputs.deterministic_zip(tmp_path / "2.zip", dict(reversed(members.items()))).read_bytes()
    assert one == two


def test_release_gate_rejects_observations_that_break_the_contract(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A parser regression that published a missing value as a number is stopped before writing."""
    from agrinexus import harmonise as harmonise_module

    def zero_for_missing(raw: Any, flag: str | None) -> dict[str, Any]:
        return {
            "raw_value": raw,
            "numeric_value": 0.0,
            "status": "missing",
            "qualifier": None,
            "flags": [flag],
        }

    monkeypatch.setattr(harmonise_module, "value_fields", zero_for_missing)
    kwargs = _fixture_inputs(tmp_path)
    kwargs["out_dir"].mkdir()
    result = build_release(**kwargs)
    assert not result.ok and "contract_violation" in _codes(result.report)
    assert list(kwargs["out_dir"].iterdir()) == []


def _geometry(geo_id: str | None = "m49:854", extra_feature: bool = False) -> GeometryInput:
    shape = {"type": "Polygon", "coordinates": [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]}
    features = [
        {
            "type": "Feature",
            "id": "ne:BFA",
            "properties": {"geo_id": geo_id, "treatment": "value"},
            "geometry": shape,
        }
    ]
    if extra_feature:
        features.append({"type": "Feature", "id": "ne:XXX", "properties": {}, "geometry": shape})
    record = {
        "geometry_id": "test-boundaries",
        "source_url": "https://example.org/b.geojson",
        "boundary_vintage": "test",
        "resolution": "1:50m",
        "format": "geojson",
        "licence_id": "L-14",
        "attribution": {"en": "Synthetic", "fr": "Synthétique"},
        "disclaimer": {"en": "Display only.", "fr": "Affichage seulement."},
        "feature_mapping": [{"feature_id": "ne:BFA", "geo_id": geo_id, "treatment": "value"}],
    }
    return GeometryInput(record, {"type": "FeatureCollection", "features": features})


def test_geometry_is_written_with_its_checksum(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path)
    result = build_release(**kwargs, geometry=_geometry())
    assert result.ok, result.report["errors"]
    rel = result.path
    assert rel is not None and verify_release(rel) == []
    body = (rel / "geometry/test-boundaries.json").read_bytes()
    record = json.loads((rel / "catalogue/geometries.json").read_text(encoding="utf-8"))[0]
    assert record["checksum"] == sha256_bytes(body)


@pytest.mark.parametrize(
    ("geometry", "code"),
    [
        (_geometry(geo_id="m49:999"), "geometry_unknown_geography"),
        (_geometry(extra_feature=True), "geometry_mapping_mismatch"),
    ],
)
def test_geometry_must_match_the_release(tmp_path: Path, geometry: GeometryInput, code: str) -> None:
    kwargs = _fixture_inputs(tmp_path)
    kwargs["out_dir"].mkdir()
    result = build_release(**kwargs, geometry=geometry)
    assert not result.ok and code in _codes(result.report)
    assert list(kwargs["out_dir"].iterdir()) == []


def test_all_geographies_publishes_areas_without_rows(tmp_path: Path) -> None:
    kwargs = _fixture_inputs(tmp_path)
    kwargs["geographies"] = {
        **kwargs["geographies"],
        "999": {**next(iter(kwargs["geographies"].values())), "geo_id": "m49:999"},
    }
    result = build_release(**kwargs, all_geographies=True)
    assert result.ok and result.path is not None
    geos = json.loads((result.path / "catalogue/geographies.json").read_text(encoding="utf-8"))
    assert "m49:999" in {g["geo_id"] for g in geos}


def test_reconciliation_is_reported_and_a_mismatch_writes_nothing(tmp_path: Path) -> None:
    seen: list[int] = []

    def ok(published: Any) -> dict[str, Any]:
        seen.append(len(published))
        return {
            "method": "test",
            "seed": 1,
            "population": len(published),
            "sample_size": len(published),
            "strata": [],
            "checked_fields": ["raw_value"],
            "mismatches": 0,
            "examples": [],
        }

    kwargs = _fixture_inputs(tmp_path)
    result = build_release(**kwargs, reconciler=ok)
    assert result.ok and result.path is not None
    assert result.manifest is not None and seen == [result.manifest["counts"]["observations"]]
    report = json.loads((result.path / "validation.json").read_text(encoding="utf-8"))
    assert report["reconciliation"]["mismatches"] == 0

    def bad(published: Any) -> dict[str, Any]:
        return {**ok(published), "mismatches": 1, "examples": ["QCL:233:56:5510:2024: raw_value differs"]}

    (tmp_path / "second").mkdir()
    kwargs = _fixture_inputs(tmp_path / "second")
    kwargs["out_dir"].mkdir()
    result = build_release(**kwargs, reconciler=bad)
    assert not result.ok and "reconciliation_mismatch" in _codes(result.report)
    assert result.report["reconciliation"]["mismatches"] == 1
    assert list(kwargs["out_dir"].iterdir()) == []
