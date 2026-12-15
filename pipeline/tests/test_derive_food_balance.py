"""Import dependency and self-sufficiency (M3-09, P-TR-07, OV-20): Food Trade Navigator's ``foodRatios``,
derived from FAOSTAT food balances (FBS).

Vectors from Food Trade Navigator tests/metrics.test.ts at bc39137 ("food balance ratios ...":
foodRatios(120, 100, 20) = supply 200, dependency 50, self-sufficiency 60; foodRatios(20, 100, 40) = 80,
125, 25; foodRatios(100, 100, 200) and foodRatios(100, null, 0) and foodRatios(-10, 100, 0) give no value),
here as FBS observations, and FTN's Egypt 2024 wheat case (docs/validation.md: P 9,437, M 13,430, X 1,749
thousand tonnes, dependency 63.60 %, self-sufficiency 44.69 %), whose inputs are FAOSTAT's published FBS
figures. Every other value is synthetic.
"""

from __future__ import annotations

from typing import Any

import pytest
from test_derive import disp, harmonised, ob, sdef

from agrinexus import derive, units
from agrinexus.harmonise import Harmonised, Issues
from agrinexus.reconcile import reconcile_derived

FBS = "faostat:FBS:2026-11-23"
UNITS = units.load()
EG, BF, AFRICA = "m49:818", "m49:854", "fao:5100"
P, M, X = (f"faostat.fbs.2511.{e}" for e in ("5511", "5611", "5911"))
DEP, SELF = "derived.import_dependency.fbs.2511", "derived.self_sufficiency.fbs.2511"
TYPES = {EG: "country", BF: "country", AFRICA: "aggregate"}


@pytest.fixture(scope="module")
def reg() -> derive.Register:
    return derive.load()


def f(sid: str, geo: str, period: str, value: float | None, status: str = "imputed") -> dict[str, Any]:
    return ob(sid, geo, period, value, status, rel=FBS)


def fbs(rows: list[tuple[str, str, float | None, float | None, float | None]]) -> Harmonised:
    obs = []
    for geo, period, p, m, x in rows:
        for sid, v in ((P, p), (M, m), (X, x)):
            obs.append(f(sid, geo, period, v))
    return harmonised([sdef(P, "1000 t"), sdef(M, "1000 t"), sdef(X, "1000 t")], obs, TYPES)


def run(reg: derive.Register, h: Harmonised) -> tuple[derive.Derived, Issues]:
    issues = Issues()
    return derive.derive(reg.select([DEP, SELF]), h, None, UNITS, disp, issues), issues


def values(d: derive.Derived, sid: str) -> dict[tuple[str, str], float]:
    return {
        (o["geo_id"], o["period_id"]): o["numeric_value"] for o in d.observations if o["series_id"] == sid
    }


def test_register_has_two_ratios_for_each_of_ftns_nine_groups(reg: derive.Register) -> None:
    from agrinexus import partners

    groups = partners.load().food_balances.groups()
    for method in ("import_dependency", "self_sufficiency"):
        specs = [s for s in reg.specs.values() if s.method.method_id == method]
        assert sorted(s.series_id for s in specs) == sorted(f"derived.{method}.fbs.{g}" for g in groups)
    assert reg.specs[DEP].inputs == {"production": P, "imports": M, "exports": X}
    assert reg.specs[DEP].label == {
        "en": "Import dependency (food balance), wheat and products",
        "fr": "Dépendance aux importations (bilan alimentaire)\u202f: blé et produits",
    }


def test_ftn_food_ratio_vectors(reg: derive.Register) -> None:
    h = fbs(
        [
            (BF, "2020", 120.0, 100.0, 20.0),  # supply 200: 50 % and 60 %
            (BF, "2021", 20.0, 100.0, 40.0),  # supply 80: 125 % and 25 %, above 100 kept
            (BF, "2022", 100.0, 100.0, 200.0),  # supply 0: no value
            (BF, "2023", 100.0, None, 0.0),  # imports empty: no value
            (BF, "2024", -10.0, 100.0, 0.0),  # negative production: no value
        ]
    )
    d, issues = run(reg, h)
    assert values(d, DEP) == {(BF, "2020"): 50.0, (BF, "2021"): 125.0}
    assert values(d, SELF) == {(BF, "2020"): 60.0, (BF, "2021"): 25.0}
    assert issues.skipped["derived_zero_denominator"].count == 2
    assert issues.skipped["derived_negative_input"].count == 2
    assert issues.skipped["derived_input_unusable"].count == 2  # the empty import value


def test_egypt_2024_wheat_is_ftns_golden_case(reg: derive.Register) -> None:
    d, _ = run(reg, fbs([(EG, "2024", 9437.0, 13430.0, 1749.0)]))
    assert round(values(d, DEP)[(EG, "2024")], 2) == 63.60
    assert round(values(d, SELF)[(EG, "2024")], 2) == 44.69
    o = next(o for o in d.observations if o["series_id"] == DEP)
    assert o["status"] == "imputed" and o["flags"] == []
    assert o["transformation_id"] == "import_dependency@1.0.0"


def test_aggregates_get_no_ratio_and_a_missing_input_is_counted(reg: derive.Register) -> None:
    h = fbs([(AFRICA, "2024", 100.0, 50.0, 10.0), (BF, "2024", 100.0, 50.0, 10.0)])
    h.observations = [o for o in h.observations if not (o["geo_id"] == BF and o["series_id"] == X)]
    d, issues = run(reg, h)
    assert d.observations == [] and issues.skipped["derived_area_type"].count == 2
    assert issues.skipped["derived_input_missing"].count == 2


def test_series_record_says_derived_with_percent_and_no_aggregates(reg: derive.Register) -> None:
    d, _ = run(reg, fbs([(EG, "2024", 9437.0, 13430.0, 1749.0)]))
    rec = next(s for s in d.series if s["series_id"] == DEP)
    assert rec["provenance_class"] == "derived" and rec["derived_method_id"] == "import_dependency"
    assert rec["unit"]["code"] == "%" and rec["aggregation_rule"] == "none"
    assert rec["allowed_geo_types"] == ["country", "historical"]
    assert "21035" in rec["definition"]["en"] and "21035" in rec["definition"]["fr"]


def test_independent_check_agrees_and_catches_a_change(reg: derive.Register) -> None:
    rows = [(EG, "2024", 9437.0, 13430.0, 1749.0), (BF, "2021", 20.0, 100.0, 40.0)]
    h = fbs([*rows, (AFRICA, "2024", 1.0, 1.0, 0.0)])
    geos = {str(k): {"geo_id": g, "geo_type": t} for k, (g, t) in enumerate(TYPES.items())}
    d, _ = run(reg, h)
    out = reconcile_derived(h.observations, d.observations, d.indicators, geos)
    assert (out["checked"], out["mismatches"]) == (4, 0)
    d.observations[0]["numeric_value"] += 0.01
    assert reconcile_derived(h.observations, d.observations, d.indicators, geos)["mismatches"] == 1


# -- OV-14 and OV-20 never merge ----------------------------------------------------------------------------


def test_fbs_dependency_and_fs_cereal_import_dependency_never_merge(reg: derive.Register) -> None:
    """OV-14 (FAOSTAT FS 21035, cereal import dependency ratio, three-year average) and OV-20 (FBS
    dependency M/(P+M-X), annual) have different definitions: different series, themes, and inputs, and
    neither is comparable to the other."""
    from agrinexus import series as series_register
    from agrinexus import themes

    entries = series_register.load().by_id
    fs = entries["faostat.fs.21035.6121"]
    assert fs.overlap == "OV-14"
    fbs_ids = [sid for sid in entries if sid.startswith("faostat.fbs.")]
    assert len(fbs_ids) == 45 and all(entries[s].overlap == "OV-20" for s in fbs_ids)
    for method in ("import_dependency", "self_sufficiency"):
        for s in (s for s in reg.specs.values() if s.method.method_id == method):
            assert all(sid.startswith("faostat.fbs.") for sid in s.inputs.values())
            assert s.method.theme == "trade.food_balance_ratios"
    th = themes.load()
    assert th.for_aliases(fs.aliases) == ["food_security.context", "trade.dependency"]
    for sid in fbs_ids:
        assert th.for_aliases(entries[sid].aliases) == ["trade.food_balance"]
    assert all("21035" not in sid for s in reg.specs.values() for sid in s.inputs.values())
    assert not (fs.release or {}).get("comparable_series_ids")
