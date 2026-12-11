"""Zero Hunger Explorer golden cases for JME, with their bounds (M2-05 exit evidence; P-FS-05).

Values from docs/audit/zero-hunger-explorer.md §12 (ZHE release v2026.12.01, built from the UNICEF SDMX
NUTRITION dataflow). They are compared with what the pipeline publishes from the fetched data file,
through the series register, so the check covers register, adapter, harmonisation, and bounds. ZHE
rounds the bounds it shows to two decimals; they are compared at that precision.

Needs the data file (`agrinexus fetch unicef_jme`), which is not in Git (ADR 0002): skipped when it is
absent or is not the file the goldens were checked against, so CI on a clean runner skips it. The run is
recorded in docs/PROJECT_STATUS.md. The API states no edition, so the file is pinned by its SHA-256.
"""

from __future__ import annotations

from typing import Any

import pytest

from agrinexus import faostat, geography, jme, registry, series, unicef
from agrinexus.harmonise import Issues, geography_table, series_defs
from agrinexus.inputs import iso3_to_m49

SHA256_PREFIX = "abb30fa9d706"
STUNTING = "unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT"
OVERWEIGHT = "unicef_jme.nutrition.NT_ANT_WHZ_PO2_MOD.PCNT"
WASTING = "unicef_jme.nutrition.NT_ANT_WHZ_NE2.PCNT"
AREAS = {  # FAOSTAT area code -> (geo_id, geo_type, M49)
    "5000": ("fao:5000", "aggregate", None),
    "233": ("m49:854", "country", "854"),
    "226": ("m49:800", "country", "800"),
    "21": ("m49:076", "country", "076"),
    "100": ("m49:356", "country", "356"),
}
ISO3_M49 = {"BFA": "854", "UGA": "800", "BRA": "076", "IND": "356"}
# (geo_id, series, period) -> (raw value, status, flags, lower, upper); None bounds are not in §12.
GOLDEN: dict[tuple[str, str, str], tuple[str, str, list[str], float | None, float | None]] = {
    ("fao:5000", STUNTING, "2024"): ("23.2250", "modelled", [], None, None),
    ("m49:854", STUNTING, "2024"): ("19.5408", "modelled", [], 18.13, 21.04),
    ("m49:854", WASTING, "survey-2021-10"): ("9.3434", "observed", ["RA"], 8.63, 10.10),
    ("m49:800", STUNTING, "2024"): ("23.4973", "modelled", [], None, None),
    ("m49:076", STUNTING, "2024"): ("8.8894", "modelled", [], None, None),
    ("m49:356", STUNTING, "2024"): ("32.9066", "modelled", [], None, None),
}


@pytest.fixture(scope="module")
def jme_file() -> Any:
    src = registry.sdmx(source_id="unicef_jme")
    found = unicef.latest(faostat.default_data_dir(), src)
    if found is None:
        pytest.skip("no fetched JME data file (run `agrinexus fetch unicef_jme`)")
    receipt, path = found
    if not receipt.sha256.startswith(SHA256_PREFIX):
        pytest.skip(f"JME file {receipt.sha256[:12]} is not the one the goldens were checked against")
    return src, receipt, path


@pytest.fixture(scope="module")
def published(jme_file: Any) -> dict[tuple[str, str, str], dict[str, Any]]:
    src, receipt, path = jme_file
    raw = series.release_series(series.load(), [STUNTING, OVERWEIGHT, WASTING])
    for entry in raw["series"]:  # labels are filled from the codelists by the builder; not needed here
        entry["element"]["label"] = {"en": "x", "fr": "x"}
    geos = geography_table(
        {
            "geographies": [
                {"faostat_area": a, "geo_id": g, "geo_type": t, "m49": m, "label": {"en": g, "fr": g}}
                for a, (g, t, m) in AREAS.items()
            ]
        }
    )
    issues = Issues()
    h = jme.harmonise(
        unicef.iter_rows(path),
        f"unicef_jme:NUTRITION:{receipt.version}",
        series_defs(raw),
        geos,
        ISO3_M49,
        src.aggregates,
        issues,
    )
    assert issues.ok, {k: (g.count, g.examples[:3]) for k, g in issues.errors.items()}
    assert set(issues.warnings) <= {"unmapped_area"}  # countries outside AREAS, dropped here on purpose
    return {(o["geo_id"], o["series_id"], o["period_id"]): o for o in h.observations}


@pytest.mark.parametrize("key", list(GOLDEN), ids=["/".join(k) for k in GOLDEN])
def test_zhe_jme_golden_case(published: dict, key: tuple[str, str, str]) -> None:
    raw, status, flags, lower, upper = GOLDEN[key]
    o = published[key]
    assert (o["raw_value"], o["status"], o["flags"]) == (raw, status, flags)
    if lower is not None:
        assert (round(o["lower_bound"], 2), round(o["upper_bound"], 2)) == (lower, upper)
    kind = "confidence_interval" if key[1] == WASTING else "model_bounds"
    if o["lower_bound"] is not None:
        assert o["uncertainty"] == {"type": kind, "level": None}


def test_every_jme_country_code_maps_to_m49_through_natural_earth(jme_file: Any) -> None:
    _src, _receipt, path = jme_file
    b_dirs = sorted((faostat.default_data_dir() / "raw" / "natural_earth").glob("*/countries.geojson"))
    if not b_dirs:
        pytest.skip("no fetched Natural Earth boundaries (run `agrinexus fetch boundaries`)")
    iso = iso3_to_m49(geography.load_geojson(b_dirs[-1], 50_000_000))
    countries = {r["REF_AREA"] for r in unicef.iter_rows(path) if r["REPORTING_LVL"] == "C"}
    assert sorted(countries - set(iso)) == []
