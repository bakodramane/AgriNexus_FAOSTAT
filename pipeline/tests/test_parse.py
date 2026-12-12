"""Values, flags, periods, and codes (R-DATA-10, P-PL-03).

Vectors ported from Zero Hunger Explorer tests/python/test_pipeline_integrity.py
(test_parse_statistical_value_censoring_and_exact_zero) at 57f67c3, plus the fixes listed in
agrinexus/parse.py.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from agrinexus import contracts
from agrinexus.parse import (
    FLAG_STATUS,
    ParseError,
    clean_code,
    clean_m49,
    is_m49_variant,
    parse_census_period,
    parse_month_period,
    parse_period,
    parse_value,
    status_for,
    value_fields,
)

REPO = Path(__file__).resolve().parents[2]


def test_zhe_vectors_censoring_and_exact_zero() -> None:
    lt = parse_value("<2.5")
    assert (lt.numeric_value, lt.raw_value, lt.comparator, lt.bound, lt.censored) == (
        None,
        "<2.5",
        "<",
        2.5,
        True,
    )
    assert parse_value("<0.1").bound == 0.1
    zero = parse_value("0")
    assert zero.numeric_value == 0.0 and not zero.censored
    assert parse_value("").numeric_value is None
    assert parse_value("11.7").numeric_value == 11.7


@pytest.mark.parametrize("raw", [None, "", "  ", "..", "-", "NaN", "null", float("nan")])
def test_empty_tokens_are_missing_never_zero(raw) -> None:
    assert parse_value(raw).numeric_value is None


@pytest.mark.parametrize("raw,comp,bound", [("<=5", "<=", 5.0), (">97.5", ">", 97.5), (">= 1", ">=", 1.0)])
def test_all_comparators(raw: str, comp: str, bound: float) -> None:
    v = parse_value(raw)
    assert (v.comparator, v.bound, v.raw_value) == (comp, bound, raw)


@pytest.mark.parametrize("raw", ["12,5", "abc", "<x", "1e999", "inf"])
def test_unreadable_values_are_errors(raw: str) -> None:
    with pytest.raises(ParseError):
        parse_value(raw)


def test_negative_and_scientific_numbers() -> None:
    assert parse_value("-1.5").numeric_value == -1.5
    assert parse_value("2.5e3").numeric_value == 2500.0
    assert parse_value("0.000000").raw_value == "0.000000"


@pytest.mark.parametrize(
    "raw,flag,status,number",
    [
        ("1000", "A", "observed", 1000.0),
        ("0.000000", "A", "observed", 0.0),
        ("1100", "E", "estimated", 1100.0),
        ("750.5", "I", "imputed", 750.5),
        ("700", "X", "observed", 700.0),
        ("5", "T", "observed", 5.0),
        ("5", "F", "modelled", 5.0),
        ("5", "P", "provisional", 5.0),
        ("", "M", "not_applicable", None),
        ("", "O", "missing", None),
        ("", "L", "missing", None),
        ("", "Q", "suppressed", None),
        ("", "E", "missing", None),
        ("<2.5", "E", "censored", None),
    ],
)
def test_flag_and_value_give_status(raw: str, flag: str, status: str, number: float | None) -> None:
    vf = value_fields(raw, flag)
    assert vf["status"] == status
    assert vf["numeric_value"] == number
    assert vf["flags"] == [flag]


@pytest.mark.parametrize("flag", ["", None, "Z", "a", "AE"])
def test_unknown_or_empty_flags_are_errors_not_defaults(flag) -> None:
    with pytest.raises(ParseError):
        status_for(flag, parse_value("1"))


def test_missing_value_flag_on_a_number_is_a_conflict() -> None:
    with pytest.raises(ParseError, match="missing value"):
        value_fields("12", "O")


def test_every_status_is_in_the_contract_enum() -> None:
    schema = json.loads((REPO / "schemas" / "common.schema.json").read_text(encoding="utf-8"))
    allowed = set(schema["$defs"]["ObservationStatus"]["enum"])
    assert set(FLAG_STATUS.values()) <= allowed


@pytest.mark.parametrize(
    "raw,flag",
    [
        ("<2.5", "E"),
        ("0.000000", "A"),
        ("", "O"),
        ("", "M"),
        ("", "Q"),
        ("12.5", "E"),
        ("", "E"),
        ("-1.5", "X"),
    ],
)
def test_value_fields_satisfy_the_observation_contract(raw: str, flag: str) -> None:
    base = json.loads(
        (REPO / "fixtures/contracts/valid/observation--true-zero.json").read_text(encoding="utf-8")
    )
    record = {**base["instance"], **value_fields(raw, flag)}
    assert contracts.errors("observation", record) == []


def test_periods_years_windows_and_months() -> None:
    y = parse_period("2024", "2024")
    assert (y["start"], y["end"], y["frequency"], y["window_years"]) == (
        "2024-01-01",
        "2024-12-31",
        "annual",
        None,
    )
    w = parse_period("2000-2002", "20002002")
    assert (w["start"], w["end"], w["frequency"], w["window_years"]) == (
        "2000-01-01",
        "2002-12-31",
        "multi_year",
        3,
    )
    assert w["label"]["en"] == "2000\u20132002"


@pytest.mark.parametrize(
    "ym,end",
    [
        ("2024-02", "2024-02-29"),
        ("2023-02", "2023-02-28"),
        ("2024-04", "2024-04-30"),
        ("2024-12", "2024-12-31"),
    ],
)
def test_fix_months_end_on_their_last_day(ym: str, end: str) -> None:
    assert parse_period(ym)["end"] == end


@pytest.mark.parametrize("bad", ["24", "2024-13", "2002-2000", "2024/2025", "", "abcd"])
def test_unreadable_periods_are_errors(bad: str) -> None:
    with pytest.raises(ParseError):
        parse_period(bad)


def test_year_code_must_match_year() -> None:
    with pytest.raises(ParseError, match="does not match"):
        parse_period("2000-2002", "20002003")


@pytest.mark.parametrize("period", ["2024", "2000-2002", "2024-02"])
def test_periods_satisfy_the_period_contract(period: str) -> None:
    assert contracts.errors("period", parse_period(period)) == []


def test_codes_lose_the_apostrophe_and_keep_leading_zeros() -> None:
    assert clean_m49("'004") == "004"
    assert clean_m49("4") == "004"
    assert clean_m49("") is None
    assert clean_code("'01371") == "01371"
    with pytest.raises(ParseError):
        clean_m49("'0041")


def test_regional_m49_variants_are_kept_verbatim() -> None:
    # RFN lists aggregates such as "Africa (excluding intra-trade)" under '002.03 (M2-02).
    assert clean_m49("'002.03") == "002.03"
    assert is_m49_variant("002.03") and not is_m49_variant("002") and not is_m49_variant(None)
    for bad in ("'002.", "'02.03", "'002.0"):
        with pytest.raises(ParseError):
            clean_m49(bad)


def test_fao_fishing_area_pseudo_codes_are_kept_verbatim() -> None:
    # SDGB lists FAO Major Fishing Areas under pseudo-M49 codes 99018 to 99032 (M4-01).
    assert clean_m49("'99029") == "99029" and is_m49_variant("99029")
    assert not is_m49_variant("990") and not is_m49_variant("98029")


# -- census and monthly periods (M2-03) ---------------------------------------------------------------


@pytest.mark.parametrize(
    ("year", "code", "pid", "start", "end", "calendar", "label"),
    [
        ("1996", "1996", "census-1996", "1996-01-01", "1996-12-31", "gregorian", "1996"),
        ("1985/86", "198586", "census-1985-86", "1985-01-01", "1986-12-31", "split_year", "1985/86"),
        ("1999/00", "199900", "census-1999-00", "1999-01-01", "2000-12-31", "split_year", "1999/00"),
        (
            "2004-2008",
            "20042008",
            "census-2004-2008",
            "2004-01-01",
            "2008-12-31",
            "gregorian",
            "2004\u20132008",
        ),
    ],
)
def test_census_years_are_census_periods(year, code, pid, start, end, calendar, label) -> None:
    p = parse_census_period(year, code)
    assert (p["period_id"], p["start"], p["end"], p["calendar"]) == (pid, start, end, calendar)
    assert p["frequency"] == "census_round" and p["window_years"] is None
    assert p["label"] == {"en": label, "fr": label}
    assert contracts.errors("period", p) == []


def test_a_census_year_never_takes_the_id_of_an_annual_period() -> None:
    assert parse_census_period("2010")["period_id"] != parse_period("2010")["period_id"]


@pytest.mark.parametrize(
    ("year", "code"),
    [("1985/87", None), ("2008-2004", None), ("1996", "1997"), ("85/86", None), ("1985/86", "1985")],
)
def test_unreadable_census_years_are_refused(year, code) -> None:
    with pytest.raises(ParseError):
        parse_census_period(year, code)


def test_months_code_gives_a_monthly_period() -> None:
    p = parse_month_period("2024", "7002", "2024")
    assert (p["period_id"], p["start"], p["end"], p["frequency"]) == (
        "2024-02",
        "2024-02-01",
        "2024-02-29",
        "monthly",
    )
    assert parse_month_period("2000", "7012")["period_id"] == "2000-12"
    for code in ("7000", "7013", "7020", "Jan", ""):
        with pytest.raises(ParseError):
            parse_month_period("2024", code)
    with pytest.raises(ParseError):
        parse_month_period("2024", "7001", "2023")
