"""Domain inventory and proposed R-FAO-05 coverage roadmap tests (M5-06; R-FAO-01, R-FAO-05)."""

from __future__ import annotations

import json
from pathlib import Path

from agrinexus import catalogue, contracts, faostat, inputs, registry


def test_fixture_release_builds_valid_domain_inventory_with_all_three_states(tmp_path: Path) -> None:
    out = tmp_path / "releases"
    result = inputs.build_fixture_release(out)
    assert result.ok and result.path is not None

    domains_path = result.path / "catalogue" / "domains.json"
    assert domains_path.is_file()
    inv = json.loads(domains_path.read_text(encoding="utf-8"))
    assert contracts.errors("domain-inventory", inv) == []

    assert inv["schema_family_version"] == contracts.SCHEMA_FAMILY_VERSION
    assert inv["synthetic"] is True
    assert inv["roadmap_status"] == "proposed"
    assert "FishStatJ" in inv["non_faostat_note"]["en"]
    assert "FishStatJ" in inv["non_faostat_note"]["fr"]

    # fixtures/faostat/catalogue.json has 13 domains:
    # - 10 in AgriNexus (QCL, FS, CAHD, RL, TCL, FBS, ET, GT, SDGB, LC)
    # - 1 at source, not yet integrated (PP)
    # - 2 restricted or pending verification (TM under action 12 / D-123, OEA under action 8)
    assert inv["counts"] == {
        "total_live": 13,
        "in_agrinexus": 10,
        "at_source_not_integrated": 1,
        "restricted_or_pending": 2,
    }
    assert len(inv["domains"]) == 13

    by_code = {d["code"]: d for d in inv["domains"]}
    assert by_code["QCL"]["availability"] == "in_agrinexus"
    assert by_code["QCL"]["series_count"] > 0
    assert by_code["QCL"]["roadmap"]["priority"] == "integrated"
    assert by_code["QCL"]["roadmap"]["proposed"] is True

    # TM stays restricted_or_pending even though fixture-0001 carries local bilateral TM shards.
    assert by_code["TM"]["availability"] == "restricted_or_pending"
    assert by_code["TM"]["owner_actions"] == [12]
    assert by_code["TM"]["decisions"] == ["D-123"]
    assert by_code["TM"]["reason"] is not None

    assert by_code["OEA"]["availability"] == "restricted_or_pending"
    assert by_code["OEA"]["owner_actions"] == [8]
    assert by_code["OEA"]["reason"] is not None

    assert by_code["PP"]["availability"] == "at_source_not_integrated"
    assert by_code["PP"]["series_count"] == 0
    assert by_code["PP"]["roadmap"]["priority"] == "high"

    # Integrated domains with open owner actions carry bilingual caveats.
    assert by_code["LC"]["availability"] == "in_agrinexus"
    assert by_code["LC"]["experimental"] is True
    assert by_code["LC"]["owner_actions"] == [1]
    assert by_code["LC"]["decisions"] == ["D-118"]
    assert by_code["LC"]["reason"] is not None

    assert by_code["GT"]["owner_actions"] == [4]
    assert by_code["GT"]["decisions"] == ["D-111"]
    assert by_code["FS"]["owner_actions"] == [9]
    assert by_code["FS"]["decisions"] == ["D-42"]

    # Supplementary sources live outside the FAOSTAT domain count.
    sup_by_id = {s["source_id"]: s for s in inv["supplementary_sources"]}
    assert sup_by_id["unicef_jme"]["owner_actions"] == [10]
    assert sup_by_id["ipc"]["availability"] == "restricted_or_pending"

    # Pinned in both manifest.json and entry.json.
    manifest = json.loads((result.path / "manifest.json").read_text(encoding="utf-8"))
    entry = json.loads((result.path / "entry.json").read_text(encoding="utf-8"))
    assert any(
        f["path"] == "catalogue/domains.json" and f["schema"] == "domain-inventory" for f in manifest["files"]
    )
    assert any(
        f["path"] == "catalogue/domains.json" and f["schema"] == "domain-inventory" for f in entry["files"]
    )


def test_catalogue_cache_roundtrip_and_checksum_check(tmp_path: Path) -> None:
    source = registry.faostat()
    fixture_cat = registry.REPO_ROOT / "fixtures" / "faostat" / "catalogue.json"
    body = fixture_cat.read_bytes()

    cached = faostat.cache_catalogue_bytes(tmp_path, body, source, retrieved_at_utc="2026-12-14T12:00:00Z")
    assert cached.catalogue_date == "2026-12-14"
    assert len(cached.entries) == 13
    assert cached.path.is_file()

    loaded = faostat.cached_catalogue(tmp_path, source.allowed_hosts)
    assert loaded is not None
    assert loaded.sha256 == cached.sha256
    assert set(loaded.entries) == set(cached.entries)

    # Tampering with cached datasets_E.json invalidates the cache.
    cached.path.write_text("{}", encoding="utf-8")
    assert faostat.cached_catalogue(tmp_path, source.allowed_hosts) is None


def test_domain_group_extracts_prefix_from_dataset_name() -> None:
    assert catalogue.domain_group("Production: Crops and livestock products") == "Production"
    assert (
        catalogue.domain_group("Climate Change: Agrifood systems emissions: Emissions Totals")
        == "Climate Change"
    )
    assert catalogue.domain_group("Land Use (synthetic fixture)") == "Land Use"


def test_a_source_the_release_leaves_out_is_marked_not_included_in_this_release(tmp_path: Path) -> None:
    """D-142: the UNICEF feed stays a known source, marked not included, when none of its series is in."""
    snapshot = catalogue.snapshot_from_file(
        registry.REPO_ROOT / "fixtures" / "faostat" / "catalogue.json",
        catalogue_date="2026-12-14",
        catalogue_url="https://bulks-faostat.fao.org/production/datasets_E.json",
        allowed_hosts=registry.faostat().allowed_hosts,
    )
    faostat_only = [{"source_id": "faostat", "domain": "QCL", "series_id": "faostat.qcl.1.1"}]
    inv = catalogue.build_domain_inventory(
        release_id="2026-12-faostat-ne-21",
        synthetic=False,
        snapshot=snapshot,
        series_records=[],
        source_records=faostat_only,
    )
    assert contracts.errors("domain-inventory", inv) == []
    sup = {s["source_id"]: s for s in inv["supplementary_sources"]}
    assert sup["unicef_jme"]["availability"] == "restricted_or_pending"
    assert sup["unicef_jme"]["reason"]["en"].startswith("Not included in this release")
    assert sup["unicef_jme"]["reason"]["fr"].startswith("Absent de cette version")
    present = catalogue.build_domain_inventory(
        release_id="2026-12-agri-fs-climate-20",
        synthetic=False,
        snapshot=snapshot,
        series_records=[],
        source_records=[*faostat_only, {"source_id": "unicef_jme"}],
    )
    sup = {s["source_id"]: s for s in present["supplementary_sources"]}
    assert sup["unicef_jme"]["availability"] == "in_agrinexus"
    assert not sup["unicef_jme"]["reason"]["en"].startswith("Not included")
