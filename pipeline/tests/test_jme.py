"""JME harmonisation (M2-05): statuses, survey periods, bounds, areas, totals, and reconciliation.

Rows come from the synthetic fixture fixtures/unicef/NUTRITION/NUTRITION.csv ("Synthetic test data");
series definitions come from the real register (config/series/unicef-jme.yaml).
"""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

import pytest

from agrinexus import jme, reconcile, series, unicef
from agrinexus.harmonise import Harmonised, Issues, geography_table, series_defs
from agrinexus.parse import ParseError, parse_survey_period

CSV = Path(__file__).resolve().parents[2] / "fixtures" / "unicef" / "NUTRITION" / "NUTRITION.csv"
STUNTING = "unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT"
OVERWEIGHT = "unicef_jme.nutrition.NT_ANT_WHZ_PO2_MOD.PCNT"
WASTING = "unicef_jme.nutrition.NT_ANT_WHZ_NE2.PCNT"
ISO3_M49 = {"BFA": "854", "CIV": "384"}
AGGREGATES = {"UNSDG_REGION_GLOBAL": "5000"}
GEOS = geography_table(
    {
        "geographies": [
            {"faostat_area": "233", "geo_id": "m49:854", "geo_type": "country", "m49": "854",
             "label": {"en": "Burkina Faso", "fr": "Burkina Faso"}},
            {"faostat_area": "107", "geo_id": "m49:384", "geo_type": "country", "m49": "384",
             "label": {"en": "Côte d'Ivoire", "fr": "Côte d'Ivoire"}},
            {"faostat_area": "5000", "geo_id": "fao:5000", "geo_type": "aggregate",
             "label": {"en": "World", "fr": "Monde"}},
        ]
    }
)  # fmt: skip


@pytest.fixture(scope="module")
def defs() -> dict[Any, Any]:
    raw = series.release_series(series.load(), [STUNTING, OVERWEIGHT, WASTING])
    for entry in raw["series"]:
        entry["element"]["label"] = {"en": "x", "fr": "x"}
    return series_defs(raw)


def rows() -> list[dict[str, str]]:
    return list(unicef.iter_rows(CSV))


def run(rs: list[dict[str, str]], defs: Any) -> tuple[Harmonised, Issues]:
    issues = Issues()
    h = jme.harmonise(rs, "unicef_jme:NUTRITION:test", defs, GEOS, ISO3_M49, AGGREGATES, issues)
    return h, issues


def by_key(h: Harmonised) -> dict[tuple[str, str, str], dict[str, Any]]:
    return {(o["series_id"], o["geo_id"], o["period_id"]): o for o in h.observations}


def test_the_fixture_publishes_its_totals_with_their_rules(defs: Any) -> None:
    h, issues = run(rows(), defs)
    assert issues.ok, issues.errors
    obs = by_key(h)
    assert set(obs) == {
        (STUNTING, "m49:854", "2023"),
        (STUNTING, "m49:854", "2024"),
        (STUNTING, "m49:384", "2024"),
        (OVERWEIGHT, "m49:854", "2024"),
        (STUNTING, "fao:5000", "2024"),
        (WASTING, "m49:854", "survey-2021-10"),
        (WASTING, "m49:854", "survey-2010"),
        (WASTING, "m49:384", "survey-2016"),
    }
    bfa = obs[(STUNTING, "m49:854", "2024")]
    assert bfa["status"] == "modelled" and bfa["flags"] == []
    assert (bfa["lower_bound"], bfa["upper_bound"]) == (17.0, 21.0)
    assert bfa["uncertainty"] == {"type": "model_bounds", "level": None}
    survey = obs[(WASTING, "m49:854", "survey-2021-10")]
    assert survey["status"] == "observed" and survey["flags"] == ["RA"]
    assert survey["uncertainty"] == {"type": "confidence_interval", "level": None}
    assert survey["source_row_ref"] == "JME:BFA:NT_ANT_WHZ_NE2:2021-10"
    assert obs[(WASTING, "m49:854", "survey-2010")]["uncertainty"] is None
    assert obs[(WASTING, "m49:384", "survey-2016")]["status"] == "estimated"
    assert h.periods["survey-2021-10"]["frequency"] == "survey"
    skipped = {k: g.count for k, g in issues.skipped.items()}
    # Sub-Saharan Africa grouping and the WORLD regional wasting row are not mapped; one survey is not
    # preferred; one row is broken down by age.
    assert skipped == {
        "aggregate_not_mapped": 2,
        "not_preferred_survey": 1,
        "disaggregation_not_published": 1,
    }


def test_unknown_status_codes_are_errors(defs: Any) -> None:
    rs = [r for r in rows() if r["TIME_PERIOD"] == "2010"]
    rs[0]["OBS_STATUS"] = "MD"
    _h, issues = run(rs, defs)
    assert "unreadable_row" in issues.errors
    assert "OBS_STATUS 'MD' is not mapped" in issues.errors["unreadable_row"].examples[0]


def test_an_empty_status_is_an_error_in_a_survey_series(defs: Any) -> None:
    rs = [r for r in rows() if r["TIME_PERIOD"] == "2010"]
    rs[0]["OBS_STATUS"] = ""
    _h, issues = run(rs, defs)
    assert "empty OBS_STATUS" in issues.errors["unreadable_row"].examples[0]


def test_a_survey_period_never_shares_an_annual_identity(defs: Any) -> None:
    h, _ = run(rows(), defs)
    assert not {p for p in h.periods if p.startswith("survey-")} & {"2010", "2016", "2021"}


def test_one_sided_bounds_are_errors(defs: Any) -> None:
    rs = [r for r in rows() if r["REF_AREA"] == "CIV" and r["INDICATOR"] == "NT_ANT_HAZ_NE2_MOD"]
    rs[0]["UPPER_BOUND"] = ""
    _h, issues = run(rs, defs)
    assert "one_sided_bounds" in issues.errors


def test_a_value_outside_its_bounds_is_an_error(defs: Any) -> None:
    rs = [r for r in rows() if r["REF_AREA"] == "CIV" and r["INDICATOR"] == "NT_ANT_HAZ_NE2_MOD"]
    rs[0]["OBS_VALUE"] = "30.0000"
    _h, issues = run(rs, defs)
    assert "value_outside_bounds" in issues.errors


def test_an_aggregate_in_a_country_only_series_is_an_error(defs: Any) -> None:
    rs = [r for r in rows() if r["REF_AREA"] == "WORLD"]
    rs[0]["REF_AREA"] = "UNSDG_REGION_GLOBAL"
    rs[0]["OBS_STATUS"] = "RA"
    _h, issues = run(rs, defs)
    assert "geo_type_not_allowed" in issues.errors


def test_an_unmapped_country_is_a_warning(defs: Any) -> None:
    rs = [r for r in rows() if r["TIME_PERIOD"] == "2010"]
    rs[0]["REF_AREA"] = "XKX"
    h, issues = run(rs, defs)
    assert issues.ok and "unmapped_area" in issues.warnings and not h.observations


def test_a_unit_multiplier_is_refused(defs: Any) -> None:
    rs = [r for r in rows() if r["TIME_PERIOD"] == "2010"]
    rs[0]["UNIT_MULTIPLIER"] = "3"
    _h, issues = run(rs, defs)
    assert "unit_multiplier" in issues.errors


def test_a_duplicate_row_is_an_error(defs: Any) -> None:
    rs = [r for r in rows() if r["TIME_PERIOD"] == "2010"]
    _h, issues = run(rs + copy.deepcopy(rs), defs)
    assert "duplicate_observation" in issues.errors


def test_an_annual_series_refuses_a_survey_month(defs: Any) -> None:
    rs = [r for r in rows() if r["REF_AREA"] == "CIV" and r["INDICATOR"] == "NT_ANT_HAZ_NE2_MOD"]
    rs[0]["TIME_PERIOD"] = "2024-06"
    _h, issues = run(rs, defs)
    assert "unreadable_row" in issues.errors


@pytest.mark.parametrize(
    ("raw", "pid", "start", "end", "en", "fr"),
    [
        ("2021", "survey-2021", "2021-01-01", "2021-12-31", "2021 survey", "enquête 2021"),
        ("2021-10", "survey-2021-10", "2021-10-01", "2021-10-31", "October 2021 survey",
         "enquête d\u2019octobre 2021"),
        ("2024-02", "survey-2024-02", "2024-02-01", "2024-02-29", "February 2024 survey",
         "enquête de février 2024"),
    ],
)  # fmt: skip
def test_survey_periods(raw: str, pid: str, start: str, end: str, en: str, fr: str) -> None:
    p = parse_survey_period(raw)
    assert (p["period_id"], p["start"], p["end"]) == (pid, start, end)
    assert p["frequency"] == "survey" and p["reference_year_policy"] == "survey_fieldwork"
    assert p["label"] == {"en": en, "fr": fr}


@pytest.mark.parametrize("raw", ["2021-13", "21", "2021-1", "2021/10", ""])
def test_unreadable_survey_periods(raw: str) -> None:
    with pytest.raises(ParseError):
        parse_survey_period(raw)


# -- reconciliation reader (independent of agrinexus.jme) -------------------------------------------


def jme_source() -> reconcile.JmeSource:
    return reconcile.JmeSource(
        CSV,
        {
            ("NT_ANT_HAZ_NE2_MOD", "PCNT"): (STUNTING, "annual"),
            ("NT_ANT_WHZ_PO2_MOD", "PCNT"): (OVERWEIGHT, "annual"),
            ("NT_ANT_WHZ_NE2", "PCNT"): (WASTING, "survey"),
        },
        {"BFA": "m49:854", "CIV": "m49:384"},
        {"UNSDG_REGION_GLOBAL": "fao:5000"},
    )


GEO_TYPES = {"m49:854": "country", "m49:384": "country", "fao:5000": "aggregate"}


def test_reconciliation_matches_the_published_rows(defs: Any) -> None:
    h, _ = run(rows(), defs)
    out = reconcile.reconcile(h.observations, [jme_source()], GEO_TYPES, seed=1, per_stratum=50)
    assert out["mismatches"] == 0, out["examples"]
    assert out["population"] == 8


@pytest.mark.parametrize(
    ("field", "value", "expect"),
    [
        ("raw_value", "9.3", "raw_value published"),
        ("lower_bound", 7.5, "lower_bound published"),
        ("flags", ["RP"], "flag published"),
        ("period_id", "2021", "period published"),
        ("uncertainty", None, "uncertainty does not follow"),
    ],
)
def test_reconciliation_catches_a_changed_field(defs: Any, field: str, value: Any, expect: str) -> None:
    h, _ = run(rows(), defs)
    obs = copy.deepcopy(h.observations)
    target = next(o for o in obs if o["source_row_ref"] == "JME:BFA:NT_ANT_WHZ_NE2:2021-10")
    target[field] = value
    out = reconcile.reconcile(obs, [jme_source()], GEO_TYPES, seed=1, per_stratum=50)
    assert out["mismatches"] >= 1
    assert any(expect in e for e in out["examples"]), out["examples"]


def test_reconciliation_counts_a_dropped_row(defs: Any) -> None:
    h, _ = run(rows(), defs)
    out = reconcile.reconcile(h.observations[:-1], [jme_source()], GEO_TYPES, seed=1, per_stratum=50)
    assert any(e.startswith("row count: 8 source rows, 7 published") for e in out["examples"])
