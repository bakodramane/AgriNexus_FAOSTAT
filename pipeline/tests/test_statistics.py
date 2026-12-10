"""Statistical integrity rules (M2-03; R-DATA-10 to R-DATA-12, R-STAT-01, R-STAT-04).

Named cases: every value status from a published cell, the aggregation guard (a rate is never summed, a
country is never added to its own region), unit conversions for display only, and periods that stay
what they are (a three-year window, a census, or a projection is never taken for something else).
"""

from __future__ import annotations

import copy
import json
from fractions import Fraction
from pathlib import Path

import pytest
import yaml
from conftest import REPO

from agrinexus import aggregate, contracts, series, units
from agrinexus.harmonise import Issues, harmonise, series_defs
from agrinexus.parse import parse_census_period, parse_period, value_fields

CASES = json.loads((REPO / "fixtures" / "statistics" / "value-status-cases.json").read_text(encoding="utf-8"))
assert CASES["synthetic"] is True


# -- value statuses -------------------------------------------------------------------------------


@pytest.mark.parametrize("case", CASES["cases"], ids=[c["name"] for c in CASES["cases"]])
def test_each_value_status_from_a_published_cell(case: dict) -> None:
    v = value_fields(case["raw"], case["flag"])
    assert v["status"] == case["status"]
    assert v["raw_value"] == case["raw_value"]
    assert v["numeric_value"] == case["numeric_value"]
    assert v["flags"] == [case["flag"]]  # the flag is kept as published
    assert contracts.errors("observation", _obs(v)) == []


def test_the_cases_cover_every_status_the_plan_names() -> None:
    names = {c["name"] for c in CASES["cases"]}
    assert {
        "zero",
        "missing",
        "suppressed",
        "censored",
        "estimated",
        "provisional",
        "not_applicable",
    } <= names


def test_zero_is_a_number_and_missing_is_not() -> None:
    zero = value_fields("0", "A")
    empty = value_fields("", "A")
    assert zero["numeric_value"] == 0 and zero["status"] == "observed"
    assert empty["numeric_value"] is None and empty["status"] == "missing"


def _obs(v: dict) -> dict:
    return {
        "series_id": "faostat.qcl.56.5510",
        "geo_id": "m49:854",
        "period_id": "2024",
        "dimensions": {},
        "source_release_id": "faostat:QCL:2025-12-31_000000000000",
        **v,
        "lower_bound": None,
        "upper_bound": None,
        "uncertainty": None,
        "source_row_ref": None,
        "transformation_id": None,
    }


# -- aggregation guard ------------------------------------------------------------------------------


def _m(geo: str, kind: str = "country", value: float | None = 10.0, **kw) -> aggregate.Member:
    v = value_fields("" if value is None else str(value), "A")
    return aggregate.Member(geo, kind, v, **kw)


def test_a_quantity_is_summed_over_countries() -> None:
    r = aggregate.aggregate("sum", "quantity", [_m("m49:854", value=10.0), _m("m49:384", value=0.0)])
    assert r.ok and r.value == 10.0 and r.members == 2


def test_a_planted_country_plus_region_sum_is_refused() -> None:
    members = [_m("m49:854"), _m("fao:5101", "aggregate", 99.0)]
    r = aggregate.aggregate("sum", "quantity", members, regions={"fao:5101": ["m49:854", "m49:231"]})
    assert not r.ok and r.refusals == {"country_in_own_region": ["fao:5101"]}
    r = aggregate.aggregate("sum", "quantity", [_m("m49:854"), _m("fao:5000", "aggregate")])
    assert r.refusals == {"aggregate_member": ["fao:5000"]}


def test_a_rate_aggregation_is_refused() -> None:
    r = aggregate.aggregate("sum", "rate", [_m("m49:854", value=12.5), _m("m49:384", value=30.0)])
    assert not r.ok and "rate_sum" in r.refusals


def test_publisher_aggregates_are_preferred() -> None:
    r = aggregate.aggregate("publisher_aggregates_only", "quantity", [_m("m49:854")])
    assert r.refusals == {"rule_forbids": ["*"]}


def test_a_weighted_mean_needs_every_weight() -> None:
    ok = aggregate.aggregate(
        "weighted_mean", "rate", [_m("a", value=10.0, weight=1.0), _m("b", value=40.0, weight=3.0)]
    )
    assert ok.ok and ok.value == pytest.approx(32.5)
    bad = aggregate.aggregate("weighted_mean", "rate", [_m("a", weight=1.0), _m("b", weight=None)])
    assert bad.refusals == {"missing_weight": ["b"]}


def test_missing_is_never_summed_as_zero() -> None:
    r = aggregate.aggregate("sum", "quantity", [_m("a"), _m("b", value=None)])
    assert r.refusals == {"missing_value": ["b"]}


def test_overlapping_and_repeated_members_are_refused() -> None:
    ussr = _m("fao:228", "historical", successor_geo_ids=("m49:643",))
    r = aggregate.aggregate("sum", "count", [ussr, _m("m49:643"), _m("m49:643")])
    assert r.refusals == {"duplicate_member": ["m49:643"], "overlapping_members": ["fao:228"]}


def test_the_register_refuses_a_summed_rate(tmp_path: Path) -> None:
    d = tmp_path / "series"
    d.mkdir()
    for p in (REPO / "config" / "series").glob("*.yaml"):
        (d / p.name).write_text(p.read_text(encoding="utf-8"), encoding="utf-8")
    path = d / "faostat-qcl.yaml"
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    yield_entry = next(e for e in raw["series"] if e["series_id"] == "faostat.qcl.56.5412")
    yield_entry["release"]["aggregation_rule"] = "sum"
    path.write_text(yaml.safe_dump(raw, allow_unicode=True, sort_keys=False), encoding="utf-8")
    with pytest.raises(
        series.SeriesRegisterError, match=r"faostat.qcl.56.5412 is a rate; its values may not be summed"
    ):
        series.load(d)


# -- units: display conversions only ------------------------------------------------------------------


def test_display_conversions_are_exact_and_reversible() -> None:
    table = units.load()
    f = units.factor(table, "1000 ha", "ha")
    assert f == 1000 and units.factor(table, "ha", "1000 ha") == Fraction(1, 1000)
    assert f * units.factor(table, "ha", "1000 ha") == 1
    assert units.display_units(table, "kg/ha") == [
        {"code": "t/ha", "label": {"en": "tonnes per hectare", "fr": "tonnes par hectare"}, "factor": 0.001}
    ]


def test_units_of_different_bases_are_never_converted() -> None:
    table = units.load()
    for a, b in (
        ("t", "ha"),
        ("%", "No"),
        ("ha", "kg/ha"),
        ("An", "No"),
        ("USD", "Int$ (PPP) per person per day"),
    ):
        with pytest.raises(units.UnitsError, match="different bases"):
            units.factor(table, a, b)
    assert units.display_units(table, "%") == []


def test_one_base_has_one_kind(tmp_path: Path) -> None:
    raw = yaml.safe_load((REPO / "config" / "units.yaml").read_text(encoding="utf-8"))
    raw["units"]["1000 ha"]["kind"] = "rate"
    path = tmp_path / "units.yaml"
    path.write_text(yaml.safe_dump(raw, allow_unicode=True), encoding="utf-8")
    with pytest.raises(units.UnitsError, match="base 'ha' have different kinds"):
        units.load(path)


def test_release_records_offer_display_units_and_keep_the_published_unit() -> None:
    (entry,) = series.release_series(series.load(), ["faostat.rl.6620.5110"])["series"]
    assert entry["unit"]["code"] == "1000 ha" and entry["source_unit"] == "1000 ha"
    assert entry["display_units"] == [
        {"code": "ha", "label": {"en": "hectares", "fr": "hectares"}, "factor": 1000.0}
    ]


# -- periods ------------------------------------------------------------------------------------------


def test_a_three_year_window_is_never_its_middle_or_end_year() -> None:
    window = parse_period("2000-2002", "20002002")
    for year in ("2000", "2001", "2002"):
        single = parse_period(year)
        assert single["period_id"] != window["period_id"] and single["frequency"] != window["frequency"]
    assert window["window_years"] == 3 and window["label"]["en"] == "2000\u20132002"


def test_a_multi_year_row_in_an_annual_series_is_an_error() -> None:
    sd = _series("annual")
    issues = Issues()
    harmonise(_frame("2000-2002", "20002002"), "FS", "faostat:FS:2026-07-30_000000000000", sd, _GEOS, issues)
    assert "frequency_mismatch" in issues.errors


def test_a_census_never_matches_the_calendar_year() -> None:
    assert parse_census_period("2010")["period_id"] == "census-2010" != parse_period("2010")["period_id"]


def test_rows_after_the_last_published_year_are_skipped_not_published() -> None:
    sd = _series("annual", last_year=2023)
    issues = Issues()
    import polars as pl

    df = pl.concat([_frame("2023", "2023"), _frame("2024", "2024"), _frame("2100", "2100")])
    h = harmonise(df, "FS", "faostat:FS:2026-07-30_000000000000", sd, _GEOS, issues)
    assert [o["period_id"] for o in h.observations] == ["2023"]
    assert issues.skipped["after_last_published_year"].count == 2 and not issues.errors


def test_an_unverified_last_year_keeps_a_series_out_of_releases(tmp_path: Path) -> None:
    d = tmp_path / "series"
    d.mkdir()
    for p in (REPO / "config" / "series").glob("*.yaml"):
        (d / p.name).write_text(p.read_text(encoding="utf-8"), encoding="utf-8")
    reg = series.load(d)
    oea = "faostat.oea.21144.6199.sex-1.source-3043"
    e = reg.by_id[oea]
    assert e.period_limit is not None and e.period_limit["verified"] is False
    with pytest.raises(series.SeriesRegisterError, match="not yet verified"):
        series.release_series(reg, [oea])
    # A verified limit is carried to the release builder, which skips the later rows.
    (oa,) = series.release_series(reg, ["faostat.oa.3010.511"])["series"]
    assert oa["last_year"] == 2023


_GEOS = {"233": {"geo_id": "m49:854", "geo_type": "country"}}


def _series(freq: str, last_year: int | None = None):
    rec = {
        "series_id": "faostat.fs.210041.6121",
        "provenance_class": "faostat",
        "source_id": "faostat",
        "domain": "FS",
        "item": {"code": "210041"},
        "element": {"code": "6121"},
        "source_unit": "%",
        "period_frequency": freq,
        "allowed_geo_types": ["country"],
        "dimensions": [],
    }
    if last_year is not None:
        rec["last_year"] = last_year
    return series_defs({"series": [copy.deepcopy(rec)]})


def _frame(year: str, code: str):
    import polars as pl

    row = {
        "Area Code": "233",
        "Item Code": "210041",
        "Element Code": "6121",
        "Year Code": code,
        "Year": year,
        "Unit": "%",
        "Value": "12.5",
        "Flag": "E",
    }
    return pl.DataFrame([row], schema=dict.fromkeys(row, pl.String))
