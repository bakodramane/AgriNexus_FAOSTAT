"""Derived series and yield checks (M2-06): ported upstream vectors, then AgriNexus's own rules.

Ported, at the SHAs in docs/UPSTREAM_AUDIT.md:
- AgriWorld tests/python/test_transformation.py: test_share_of_world_and_zero_denominator,
  test_per_capita_units_and_missing_population (ee36c4a).
- AgriClimate Explorer golden values (docs/audit/agriclimate-explorer.md §12, release built from QCL
  2025-12-31): Burkina Faso maize 2024 recomputed 1.68182 t/ha; Azerbaijan millet 2024 69.57456 t/ha,
  published 69.3646 (the outlier P-CL-10 must flag).
- Zero Hunger Explorer prepare_food_cpi (57f67c3): annual mean of the monthly index, here only with all
  12 months.

All values are synthetic except the upstream golden inputs, which are FAOSTAT's published QCL figures as
recorded in the audit.
"""

from __future__ import annotations

import copy
from typing import Any

import pytest

from agrinexus import derive, units
from agrinexus.harmonise import Harmonised, Issues, SeriesDef

QCL = "faostat:QCL:2025-12-31"
OA = "faostat:OA:2026-01-07"
CP = "faostat:CP:2026-01-05"
WORLD = "fao:5000"
UNITS = units.load()


def disp(code: str) -> list[dict[str, Any]]:
    return units.display_units(UNITS, code)


def sdef(sid: str, unit: str, *, freq: str = "annual", label: str = "Wheat production") -> SeriesDef:
    domain, item, element = sid.split(".")[1:4]
    return SeriesDef(
        record={
            "series_id": sid,
            "domain": domain.upper(),
            "item": {"code": item, "label": {"en": "Item", "fr": "Produit"}, "taxonomy": "faostat_item"},
            "element": {"code": element, "label": {"en": "El", "fr": "Él"}},
            "label": {"en": label, "fr": "Production de blé"},
            "unit": {"code": unit, "label": {"en": unit, "fr": unit}, "multiplier": 1},
            "allowed_geo_types": ["country", "aggregate", "historical"],
            "period_frequency": freq,
            "dimensions": [],
        },
        source_unit=unit,
    )


def ob(
    sid: str, geo: str, period: str, value: float | None, status: str = "observed", rel: str = QCL
) -> dict:
    return {
        "series_id": sid,
        "geo_id": geo,
        "period_id": period,
        "dimensions": {},
        "source_release_id": rel,
        "raw_value": None if value is None else str(value),
        "numeric_value": value,
        "status": status,
        "flags": [],
        "source_row_ref": f"x:{geo}:{period}",
    }


def harmonised(
    series: list[SeriesDef], obs: list[dict], geo_types: dict[str, str] | None = None
) -> Harmonised:
    h = Harmonised()
    h.series = {s.series_id: s for s in series}
    h.observations = obs
    for o in obs:
        p = o["period_id"]
        start = f"{p}-01" if len(p) == 7 else f"{p}-01-01"
        h.periods.setdefault(p, {"period_id": p, "start": start})
    for geo, t in (geo_types or {}).items():
        h.geographies[geo] = {"geo_id": geo, "geo_type": t}
    return h


@pytest.fixture(scope="module")
def reg() -> derive.Register:
    return derive.load()


def spec(reg: derive.Register, sid: str) -> derive.Spec:
    return reg.specs[sid]


def run(reg: derive.Register, sid: str, h: Harmonised) -> tuple[derive.Derived, Issues]:
    issues = Issues()
    return derive.derive([spec(reg, sid)], h, WORLD, UNITS, disp, issues), issues


def values(d: derive.Derived) -> dict[tuple[str, str], float]:
    return {(o["geo_id"], o["period_id"]): o["numeric_value"] for o in d.observations}


# -- AgriWorld vectors -----------------------------------------------------------------------------------


def test_aw_share_of_world_and_zero_denominator(reg: derive.Register) -> None:
    s = "faostat.qcl.15.5510"
    h = harmonised(
        [sdef(s, "t")],
        [
            ob(s, WORLD, "2020", 200.0),
            ob(s, "m49:854", "2020", 50.0),
            ob(s, "m49:854", "2021", 50.0),  # no world value that year
            ob(s, WORLD, "2022", 0.0),
            ob(s, "m49:854", "2022", 0.0),
        ],
    )
    d, issues = run(reg, "derived.share_of_world.qcl.15.5510", h)
    v = values(d)
    assert v[("m49:854", "2020")] == pytest.approx(25.0) and v[(WORLD, "2020")] == pytest.approx(100.0)
    assert ("m49:854", "2021") not in v and ("m49:854", "2022") not in v  # no imputation, no division by 0
    assert issues.skipped["derived_input_missing"].count == 1
    assert issues.skipped["derived_zero_denominator"].count == 2


def test_aw_per_capita_units_and_missing_population(reg: derive.Register) -> None:
    s, p = "faostat.qcl.15.5510", "faostat.oa.3010.511"
    h = harmonised(
        [sdef(s, "t"), sdef(p, "1000 No", label="Total population")],
        [
            ob(s, "m49:854", "2020", 1000.0),  # 1000 t
            ob(p, "m49:854", "2020", 500.0, rel=OA),  # 500 000 people
            ob(s, "m49:384", "2020", 10.0),
            ob(p, "m49:384", "2020", None, status="missing", rel=OA),
        ],
    )
    d, issues = run(reg, "derived.per_capita.qcl.15.5510", h)
    assert values(d) == {("m49:854", "2020"): pytest.approx(2.0)}  # 1e6 kg / 5e5 people
    assert issues.skipped["derived_input_unusable"].count == 1
    assert d.observations[0]["source_release_id"] == QCL
    ind = d.indicators[0]
    assert {(i["role"], i["source_release_id"]) for i in ind["inputs"]} == {
        ("value", QCL),
        ("population", OA),
    }


# -- AgriClimate vectors ---------------------------------------------------------------------------------


def yield_inputs(item: str, rows: list[tuple[str, str, float, float]]) -> Harmonised:
    prod, area = f"faostat.qcl.{item}.5510", f"faostat.qcl.{item}.5312"
    obs = []
    for geo, period, t, ha in rows:
        obs += [ob(prod, geo, period, t), ob(area, geo, period, ha)]
    return harmonised([sdef(prod, "t"), sdef(area, "ha")], obs)


def test_ace_recomputed_yield_goldens(reg: derive.Register) -> None:
    h = yield_inputs("56", [("m49:854", "2024", 1.85e6, 1.1e6)])
    d, _ = run(reg, "derived.yield_recomputed.qcl.56", h)
    assert values(d)[("m49:854", "2024")] / 1000 == pytest.approx(1.68182, abs=5e-6)
    h = yield_inputs("79", [("m49:031", "2024", 9462.14, 136.0)])
    d, _ = run(reg, "derived.yield_recomputed.qcl.79", h)
    assert values(d)[("m49:031", "2024")] / 1000 == pytest.approx(69.57456, abs=5e-6)
    assert d.series[0]["unit"]["code"] == "kg/ha"
    assert {u["code"] for u in d.series[0]["display_units"]} == {"t/ha"}


def test_ace_zero_or_missing_area_gives_no_value(reg: derive.Register) -> None:
    h = yield_inputs("56", [("m49:854", "2024", 100.0, 0.0)])
    h.observations.append(ob("faostat.qcl.56.5510", "m49:384", "2024", 50.0))  # no area row
    d, issues = run(reg, "derived.yield_recomputed.qcl.56", h)
    assert not d.observations and not d.series  # an empty derived series is not published
    assert "derived_series_empty" in issues.warnings
    assert issues.skipped["derived_zero_denominator"].count == 1
    assert issues.skipped["derived_input_missing"].count == 1


# -- AgriNexus rules -------------------------------------------------------------------------------------


def test_status_is_the_weakest_input_and_values_never_carry_publisher_flags(reg: derive.Register) -> None:
    s = "faostat.qcl.15.5510"
    h = harmonised([sdef(s, "t")], [ob(s, WORLD, "2020", 200.0, "estimated"), ob(s, "m49:854", "2020", 50.0)])
    d, _ = run(reg, "derived.share_of_world.qcl.15.5510", h)
    o = next(o for o in d.observations if o["geo_id"] == "m49:854")
    assert o["status"] == "estimated" and o["flags"] == [] and o["source_row_ref"] is None
    assert o["transformation_id"] == "share_of_world@1.0.0" and o["raw_value"] == "25"


@pytest.mark.parametrize("status", ["censored", "suppressed", "missing", "not_applicable", "modelled"])
def test_unusable_inputs_give_no_value(reg: derive.Register, status: str) -> None:
    s = "faostat.qcl.15.5510"
    h = harmonised([sdef(s, "t")], [ob(s, WORLD, "2020", 200.0), ob(s, "m49:854", "2020", None, status)])
    if status == "modelled":
        h.observations[1]["numeric_value"] = 5.0
    d, issues = run(reg, "derived.share_of_world.qcl.15.5510", h)
    assert ("m49:854", "2020") not in values(d)
    assert issues.skipped["derived_input_unusable"].count == 1


def test_wrong_input_unit_is_an_error(reg: derive.Register) -> None:
    s, p = "faostat.qcl.15.5510", "faostat.oa.3010.511"
    h = harmonised([sdef(s, "1000 t"), sdef(p, "1000 No")], [ob(s, "m49:854", "2020", 1.0)])
    d, issues = run(reg, "derived.per_capita.qcl.15.5510", h)
    assert "derived_unit_mismatch" in issues.errors and not d.observations


def test_an_input_missing_from_the_release_is_an_error(reg: derive.Register) -> None:
    s = "faostat.qcl.15.5510"
    h = harmonised([sdef(s, "t")], [ob(s, "m49:854", "2020", 1.0)])
    _d, issues = run(reg, "derived.per_capita.qcl.15.5510", h)
    assert "derived_input_not_in_release" in issues.errors


def cpi(geo: str, year: str, months: range, status: str = "observed") -> list[dict]:
    s = "faostat.cp.23013.6125"
    return [ob(s, geo, f"{year}-{m:02d}", 100.0 + m, status, rel=CP) for m in months]


def test_annual_mean_needs_every_month(reg: derive.Register) -> None:
    s = "faostat.cp.23013.6125"
    obs = cpi("m49:854", "2020", range(1, 13)) + cpi("m49:854", "2021", range(1, 12))
    obs += cpi("m49:384", "2020", range(1, 13))
    obs[-1]["status"], obs[-1]["numeric_value"] = "missing", None  # December missing
    h = harmonised([sdef(s, "index (2015 = 100)", freq="monthly")], obs)
    d, issues = run(reg, "derived.annual_mean_of_months.cp.23013.6125", h)
    assert values(d) == {("m49:854", "2020"): pytest.approx(106.5)}  # mean of 101..112
    assert issues.skipped["derived_incomplete_year"].count == 2  # 11 months; a missing month
    assert h.periods["2020"]["frequency"] == "annual"
    assert d.series[0]["unit"]["code"] == "index (2015 = 100)" and d.series[0]["period_frequency"] == "annual"


def test_annual_mean_refuses_an_annual_input(reg: derive.Register) -> None:
    s = "faostat.cp.23013.6125"
    h = harmonised([sdef(s, "index (2015 = 100)")], [ob(s, "m49:854", "2020", 100.0)])
    _d, issues = run(reg, "derived.annual_mean_of_months.cp.23013.6125", h)
    assert "derived_input_frequency" in issues.errors


def test_series_and_method_records_validate_and_are_labelled_derived(reg: derive.Register) -> None:
    from agrinexus import contracts

    s = "faostat.qcl.15.5510"
    h = harmonised([sdef(s, "t")], [ob(s, WORLD, "2020", 200.0), ob(s, "m49:854", "2020", 50.0)])
    d, _ = run(reg, "derived.share_of_world.qcl.15.5510", h)
    rec = {**d.series[0], "citation": "x", "licence_id": "L-01", "permission_status": "cleared"}
    contracts.validate("series", rec)
    contracts.validate("derived-indicator", d.indicators[0])
    assert rec["provenance_class"] == "derived" and rec["derived_method_id"] == "share_of_world"
    assert rec["label"] == {
        "en": "Wheat production, share of the world total",
        "fr": "Production de blé, part du total mondial",
    }
    assert rec["definition"]["en"].startswith("AgriNexus calculation: wheat production of the area")
    assert rec["aggregation_rule"] == "none"
    for o in d.observations:
        contracts.validate("observation", o)


def test_register_ids_and_selection(reg: derive.Register) -> None:
    # 20 shares, 20 per person, 8 yields, 1 annual mean; M3-06: 22 trade balances, 22 unit values;
    # M3-09: 9 import dependencies, 9 self-sufficiencies
    assert len(reg.specs) == 111
    assert all(s.startswith("derived.") for s in reg.specs)
    with pytest.raises(derive.DerivedError):
        reg.select(["derived.nope"])
    with pytest.raises(derive.DerivedError):
        reg.select(["derived.yield_recomputed.qcl.56"] * 2)


# -- quality checks on published yields ------------------------------------------------------------------


def yields(rows: list[tuple[str, float]], item: str = "79", period: str = "2024") -> Harmonised:
    ids = {el: f"faostat.qcl.{item}.{el}" for el in ("5412", "5510", "5312")}
    obs, types = [], {}
    for geo, y in rows:
        obs.append(ob(ids["5412"], geo, period, y))
        types[geo] = "country"
    return harmonised(
        [sdef(ids["5412"], "kg/ha"), sdef(ids["5510"], "t"), sdef(ids["5312"], "ha")], obs, types
    )


QA = {
    "yield_identity": {"absolute_kg_per_ha": 0.1, "relative": 0.005},
    "yield_outlier": {"min_areas": 10, "max_abs_z": 7},
}


def test_azerbaijan_2024_millet_raises_the_outlier_warning() -> None:
    # Published 2024 millet yields (kg/ha) around the median, and Azerbaijan's 69,364.6 (flag E).
    typical = [600.0, 700.0, 800.0, 900.0, 1000.0, 1066.0, 1100.0, 1200.0, 1400.0, 1600.0, 2000.0]
    h = yields([(f"m49:{i:03d}", y) for i, y in enumerate(typical, 100)] + [("m49:031", 69364.6)])
    before = copy.deepcopy(h.observations)
    issues = Issues()
    derive.check_yields(h, QA, issues)
    w = issues.warnings["yield_outlier"]
    assert w.count == 1 and w.examples[0].startswith("faostat.qcl.79.5412 m49:031 2024: 69364.6 kg/ha")
    assert h.observations == before  # warns, never changes a published value


@pytest.mark.parametrize("y", [6000.0, 15000.0])
def test_a_high_but_plausible_yield_is_not_flagged(y: float) -> None:
    # z = 4.1 and 6.3: past the textbook 3.5, inside the limit of 7 chosen on real data (D-51).
    typical = [600.0, 700.0, 800.0, 900.0, 1000.0, 1066.0, 1100.0, 1200.0, 1400.0, 1600.0, 2000.0]
    h = yields([(f"m49:{i:03d}", v) for i, v in enumerate(typical, 100)] + [("m49:528", y)])
    issues = Issues()
    derive.check_yields(h, QA, issues)
    assert "yield_outlier" not in issues.warnings


def test_fewer_areas_than_the_minimum_are_not_judged() -> None:
    h = yields([("m49:001", 1000.0), ("m49:031", 69364.6)])
    issues = Issues()
    derive.check_yields(h, QA, issues)
    assert "yield_outlier" not in issues.warnings


def test_yield_identity_uses_aces_tolerance() -> None:
    p, a, y = "faostat.qcl.56.5510", "faostat.qcl.56.5312", "faostat.qcl.56.5412"
    obs = [
        ob(p, "m49:854", "2024", 1.85e6),
        ob(a, "m49:854", "2024", 1.1e6),
        ob(y, "m49:854", "2024", 1681.8),
    ]
    obs += [
        ob(p, "m49:442", "2012", 1.0e5),
        ob(a, "m49:442", "2012", 1.0),
        ob(y, "m49:442", "2012", 147692.3),
    ]
    h = harmonised(
        [sdef(p, "t"), sdef(a, "ha"), sdef(y, "kg/ha")], obs, {"m49:854": "country", "m49:442": "country"}
    )
    issues = Issues()
    compared = derive.check_yields(h, QA, issues)
    assert compared["yield_identity"] == 2
    assert issues.warnings["yield_identity"].count == 1  # BFA within tolerance; the second is not


# -- release integration and the independent check -------------------------------------------------------


def test_fixture_release_publishes_derived_series_with_their_method(tmp_path) -> None:
    import json

    from agrinexus import contracts, inputs

    result = inputs.build_fixture_release(tmp_path)
    assert result.ok, result.report
    root = tmp_path / "fixture-0001"
    series = {s["series_id"]: s for s in json.loads((root / "catalogue/series.json").read_text("utf-8"))}
    d = series["derived.share_of_world.qcl.56.5510"]
    assert d["provenance_class"] == "derived" and d["licence_id"] == "L-14"
    assert d["citation"].startswith(
        "AgriNexus calculation (method share_of_world 1.0.0, Dramane Bako) from: "
    )
    methods = json.loads((root / "catalogue/derived-indicators.json").read_text("utf-8"))
    for m in methods:
        contracts.validate("derived-indicator", m)
    assert sorted(m["output_series_id"] for m in methods) == [
        "derived.import_dependency.fbs.2511",  # M3-09
        "derived.self_sufficiency.fbs.2511",
        "derived.share_of_world.qcl.56.5510",
        "derived.trade_balance.tcl.15.quantity",  # M3-06
        "derived.unit_value.tcl.15.import",
    ]
    report = json.loads((root / "validation.json").read_text("utf-8"))
    assert report["derived_check"]["checked"] == 13 and report["derived_check"]["mismatches"] == 0
    # M3-09: the synthetic ratios (Burkina Faso 2024: 60 / (20 + 60 - 0); Côte d'Ivoire 2023 above 100 %).
    dep = json.loads((root / "shards/derived.import_dependency.fbs.2511/2020-2029.json").read_text("utf-8"))
    rows = {(r[0], r[1]): r[3] for r in dep["rows"]}
    assert rows == {
        ("m49:384", "2023"): 114.2857143,
        ("m49:854", "2023"): 75.75757576,
        ("m49:854", "2024"): 75.0,
    }
    link = json.loads((root / "manifest.json").read_text("utf-8"))["trade"][0]["food_balance"]
    assert link["group_code"] == "2511" and len(link["series"]) == 7
    manifest = json.loads((root / "manifest.json").read_text("utf-8"))
    assert {
        "path": "catalogue/derived-indicators.json",
        "kind": "catalogue",
        "schema": "derived-indicator",
    }.items() <= next(
        f for f in manifest["files"] if f["path"] == "catalogue/derived-indicators.json"
    ).items()


def check_inputs(reg: derive.Register) -> tuple[Harmonised, derive.Derived]:
    s = "faostat.qcl.15.5510"
    h = harmonised([sdef(s, "t")], [ob(s, WORLD, "2020", 200.0), ob(s, "m49:854", "2020", 50.0)])
    d, _ = run(reg, "derived.share_of_world.qcl.15.5510", h)
    return h, d


GEOS = {"5000": {"geo_id": WORLD}}


def test_independent_check_agrees(reg: derive.Register) -> None:
    from agrinexus.reconcile import reconcile_derived

    h, d = check_inputs(reg)
    out = reconcile_derived(h.observations, d.observations, d.indicators, GEOS)
    assert (out["checked"], out["mismatches"]) == (2, 0)


@pytest.mark.parametrize(
    ("tamper", "expect"),
    [
        (lambda obs: obs[0].update(numeric_value=obs[0]["numeric_value"] + 0.001), "recomputed"),
        (lambda obs: obs.pop(), "not published"),
        (lambda obs: obs.append({**obs[0], "geo_id": "m49:384"}), "no value expected"),
    ],
)
def test_independent_check_catches_a_changed_value(reg: derive.Register, tamper: Any, expect: str) -> None:
    from agrinexus.reconcile import reconcile_derived

    h, d = check_inputs(reg)
    tamper(d.observations)
    out = reconcile_derived(h.observations, d.observations, d.indicators, GEOS)
    assert out["mismatches"] == 1 and expect in out["examples"][0]


def test_release_config_must_select_derived_inputs(tmp_path) -> None:
    from agrinexus import inputs

    cfg = tmp_path / "r.yaml"
    cfg.write_text(
        "synthetic: false\nrelease_id: x-1\ntitle: {en: x, fr: x}\ndomains: [QCL]\n"
        "series: [faostat.qcl.15.5510]\nderived: [derived.per_capita.qcl.15.5510]\n",
        encoding="utf-8",
    )
    with pytest.raises(inputs.InputError, match=r"faostat\.oa\.3010\.511"):
        inputs.build_real_release(cfg, tmp_path / "out", tmp_path)


def test_a_derived_series_from_two_licences_takes_the_first_and_the_weakest_permission() -> None:
    from agrinexus.licences import Licence
    from agrinexus.release import derived_licence

    def lic(i: str, status: str) -> Licence:
        return Licence(i, "CC BY 4.0", "c", status, False)

    # Per person: production (L-01) over population (L-03), both cleared (the real -5 release).
    assert derived_licence(
        ["L-01", "L-03"], {"L-01": lic("L-01", "cleared"), "L-03": lic("L-03", "cleared")}
    ) == (
        "L-01",
        "cleared",
    )
    assert derived_licence(
        ["L-01", "L-03"], {"L-01": lic("L-01", "cleared"), "L-03": lic("L-03", "pending")}
    ) == (
        "L-01",
        "pending",
    )
    assert derived_licence(["L-01", "L-09"], {"L-01": lic("L-01", "cleared")})[1] == "pending"
    assert (
        derived_licence(
            ["L-01", "L-02"], {"L-01": lic("L-01", "restricted"), "L-02": lic("L-02", "pending")}
        )[1]
        == "restricted"
    )
