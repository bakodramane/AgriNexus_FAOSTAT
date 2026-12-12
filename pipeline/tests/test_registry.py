"""Source register (R-DATA-03)."""

from __future__ import annotations

from pathlib import Path

import pytest
import yaml

from agrinexus import registry

REAL = registry.CONFIG_DIR / "sources.yaml"


def test_real_register_is_valid_and_covers_the_brief_domains() -> None:
    src = registry.faostat()
    assert set(src.domains) >= {"QCL", "RL", "FS", "CAHD", "TCL", "TM", "FBS", "CP", "ET", "GT", "SDGB", "LC"}
    assert src.allowed_hosts == ("bulks-faostat.fao.org",)
    assert src.catalogue_url.startswith("https://bulks-faostat.fao.org/")
    raw = registry.load_raw()
    assert raw["sources"]["natural_earth"]["adapter"] is None  # files named in config/geography.yaml


def test_sdmx_source_builds_the_query_checked_against_the_api() -> None:
    """The key has one position per dimension of DSD_NUTRITION(1.0), in its order (read 2026-12-10)."""
    jme = registry.sdmx(source_id="unicef_jme")
    assert jme.flow_ref == "UNICEF,NUTRITION,1.0" and len(jme.dimensions) == 8
    assert jme.key_string == ".NT_ANT_HAZ_NE2_MOD+NT_ANT_WHZ_PO2_MOD+NT_ANT_WHZ_NE2._T....."
    assert jme.key_string.count(".") == len(jme.dimensions) - 1
    assert jme.data_url == (
        "https://sdmx.data.unicef.org/ws/public/sdmxapi/rest/data/UNICEF,NUTRITION,1.0/"
        ".NT_ANT_HAZ_NE2_MOD+NT_ANT_WHZ_PO2_MOD+NT_ANT_WHZ_NE2._T.....?format=csv"
    )
    assert jme.structure_url.endswith(
        "/dataflow/UNICEF/NUTRITION/1.0?references=all&detail=full&format=sdmx-json"
    )
    assert jme.allowed_hosts == ("sdmx.data.unicef.org",) and jme.aggregates == {
        "UNSDG_REGION_GLOBAL": "5000"
    }
    assert set(registry.sdmx_sources()) == {"unicef_jme"}


def test_sdmx_key_naming_an_unknown_dimension_is_refused(tmp_path: Path) -> None:
    path = _mutated(tmp_path, lambda d: d["sources"]["unicef_jme"]["key"].update(REPORTING_LVL=["C"]))
    with pytest.raises(registry.RegistryError, match="REPORTING_LVL"):
        registry.sdmx(path, "unicef_jme")
    with pytest.raises(registry.RegistryError, match="not an SDMX source"):
        registry.sdmx(path, "faostat")


def test_member_names_follow_the_archive_prefix() -> None:
    qcl = registry.faostat().domain("QCL")
    assert qcl.data_member == "Production_Crops_Livestock_E_All_Data_(Normalized).csv"
    assert qcl.expected_members is not None
    assert "Production_Crops_Livestock_E_Flags.csv" in qcl.expected_members
    et = registry.faostat().domain("ET")
    assert qcl.reviewed and qcl.item_column is None
    assert et.reviewed and et.item_column == "Months Code"  # ET has no item list (M4-01)


def test_every_licence_id_exists_in_the_licence_register() -> None:
    text = (registry.REPO_ROOT / "docs" / "LICENCE_REGISTER.md").read_text(encoding="utf-8")
    raw = registry.load_raw()
    ids = {d["licence"] for d in raw["sources"]["faostat"]["domains"].values()}
    ids |= {s["licence"] for s in raw["sources"].values() if "licence" in s}
    for lid in ids:
        assert f"| {lid} |" in text, lid


def _mutated(tmp_path: Path, mutate) -> Path:
    data = yaml.safe_load(REAL.read_text(encoding="utf-8"))
    mutate(data)
    path = tmp_path / "sources.yaml"
    path.write_text(yaml.safe_dump(data), encoding="utf-8")
    return path


@pytest.mark.parametrize(
    "mutate",
    [
        pytest.param(lambda d: d["sources"]["faostat"].update(allowed_hosts=["evil example"]), id="bad-host"),
        pytest.param(
            lambda d: d["sources"]["faostat"].update(catalogue_url="http://x.org/a.json"), id="http"
        ),
        pytest.param(
            lambda d: d["sources"]["faostat"]["domains"]["QCL"].pop("members"), id="columns-without-members"
        ),
        pytest.param(
            lambda d: d["sources"]["faostat"]["domains"]["QCL"].update(licence="CC-BY"), id="licence-id"
        ),
        pytest.param(
            lambda d: d["sources"]["faostat"]["domains"]["QCL"].update(file="../x.zip"), id="file-path"
        ),
        pytest.param(lambda d: d["sources"]["faostat"].update(unexpected_key="x"), id="unknown-key"),
        pytest.param(lambda d: d["sources"]["faostat"].pop("limits"), id="no-limits"),
        pytest.param(lambda d: d["sources"]["natural_earth"].pop("licence"), id="no-adapter-without-licence"),
        pytest.param(lambda d: d["sources"]["unicef_jme"].pop("columns"), id="sdmx-without-columns"),
    ],
)
def test_invalid_registers_are_refused(tmp_path: Path, mutate) -> None:
    with pytest.raises(registry.RegistryError):
        registry.faostat(_mutated(tmp_path, mutate))


def test_unknown_domain_is_an_error() -> None:
    with pytest.raises(registry.RegistryError, match="XYZ"):
        registry.faostat().domain("XYZ")
