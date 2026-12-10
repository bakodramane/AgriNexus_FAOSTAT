"""Harmonisation: FAOSTAT rows → contract observations, with every row accounted for (R-DATA-10)."""

from __future__ import annotations

import copy
from typing import Any

import polars as pl
import pytest
import yaml
from conftest import REPO

from agrinexus import contracts
from agrinexus.harmonise import Harmonised, Issues, geography_table, harmonise, series_defs

RELEASE = REPO / "fixtures" / "release"
SRID = "faostat:QCL:2025-12-31_000000000000"
HEADER = [
    "Area Code",
    "Area Code (M49)",
    "Area",
    "Item Code",
    "Item Code (CPC)",
    "Item",
    "Element Code",
    "Element",
    "Year Code",
    "Year",
    "Unit",
    "Value",
    "Flag",
    "Note",
]


def _yaml(name: str) -> Any:
    return yaml.safe_load((RELEASE / name).read_text(encoding="utf-8"))


SERIES = series_defs(_yaml("series.yaml"))
GEOS = geography_table(_yaml("geographies.yaml"))


def frame(*rows: dict[str, str]) -> pl.DataFrame:
    base = {
        "Area Code": "233",
        "Area Code (M49)": "'854",
        "Area": "Burkina Faso",
        "Item Code": "56",
        "Item Code (CPC)": "'0112",
        "Item": "Maize (corn)",
        "Element Code": "5510",
        "Element": "Production",
        "Year Code": "2024",
        "Year": "2024",
        "Unit": "t",
        "Value": "10.0",
        "Flag": "A",
        "Note": "",
    }
    return pl.DataFrame([{**base, **r} for r in rows], schema=dict.fromkeys(HEADER, pl.String))


def run(df: pl.DataFrame, domain: str = "QCL") -> tuple[Harmonised, Issues]:
    issues = Issues()
    return harmonise(df, domain, SRID, SERIES, GEOS, issues), issues


def codes(bucket: dict[str, Any]) -> dict[str, int]:
    return {k: g.count for k, g in bucket.items()}


def test_observation_satisfies_the_contract() -> None:
    h, issues = run(frame({}))
    assert issues.ok and not issues.warnings
    [obs] = h.observations
    assert contracts.errors("observation", obs) == []
    assert obs["series_id"] == "faostat.qcl.56.5510"
    assert obs["geo_id"] == "m49:854"
    assert obs["source_row_ref"] == "QCL:233:56:5510:2024"
    assert obs["raw_value"] == "10.0" and obs["numeric_value"] == 10.0


def test_value_semantics_survive() -> None:
    h, issues = run(
        frame(
            {"Value": "0", "Year": "2020", "Year Code": "2020"},  # true zero
            {"Value": "", "Flag": "M", "Year": "2021", "Year Code": "2021"},  # cannot exist
            {"Value": "", "Flag": "A", "Year": "2022", "Year Code": "2022"},  # empty: missing, not 0
            {"Value": "<0.5", "Flag": "E", "Year": "2023", "Year Code": "2023"},  # censored
        )
    )
    assert issues.ok
    got = {o["period_id"]: (o["status"], o["numeric_value"], o["raw_value"]) for o in h.observations}
    assert got == {
        "2020": ("observed", 0.0, "0"),
        "2021": ("not_applicable", None, None),
        "2022": ("missing", None, None),
        "2023": ("censored", None, "<0.5"),
    }
    censored = next(o for o in h.observations if o["status"] == "censored")
    assert censored["qualifier"] == {"comparator": "<", "bound": 0.5}


def test_rows_without_a_series_are_skipped_and_counted() -> None:
    h, issues = run(
        frame({}, {"Item Code": "999"}, {"Item Code": "999", "Year": "2023", "Year Code": "2023"})
    )
    assert len(h.observations) == 1
    assert codes(issues.skipped) == {"no_series_definition": 2}
    assert issues.skipped["no_series_definition"].examples == ["QCL:999:5510"]
    assert issues.ok


def test_unmapped_area_is_a_warning_and_dropped() -> None:
    h, issues = run(frame({"Area Code": "4242"}))
    assert h.observations == []
    assert codes(issues.warnings) == {"unmapped_area": 1}
    assert issues.ok


@pytest.mark.parametrize(
    ("row", "code"),
    [
        ({"Unit": "1000 t"}, "unit_mismatch"),
        ({"Year": "2022-2024", "Year Code": "20222024"}, "frequency_mismatch"),
        ({"Year": "2024", "Year Code": "2023"}, "unreadable_period"),
        ({"Value": "12,5"}, "unreadable_value"),
        ({"Flag": "Z"}, "unreadable_value"),
        ({"Flag": "O", "Value": "3"}, "unreadable_value"),
    ],
)
def test_wrong_rows_are_errors(row: dict[str, str], code: str) -> None:
    h, issues = run(frame(row))
    assert h.observations == []
    assert codes(issues.errors) == {code: 1}


def test_duplicate_identity_is_an_error() -> None:
    h, issues = run(frame({}, {"Value": "11"}))
    assert len(h.observations) == 1
    assert codes(issues.errors) == {"duplicate_observation": 1}


def test_geography_type_must_be_allowed() -> None:
    raw = _yaml("series.yaml")
    raw["series"][0]["allowed_geo_types"] = ["country"]
    issues = Issues()
    h = harmonise(frame({"Area Code": "5000"}), "QCL", SRID, series_defs(raw), GEOS, issues)
    assert h.observations == []
    assert codes(issues.errors) == {"geo_type_not_allowed": 1}


def test_missing_columns_are_an_error() -> None:
    h, issues = run(frame({}).drop("Flag"))
    assert h.observations == [] and codes(issues.errors) == {"missing_columns": 1}


def test_codes_with_apostrophes_match() -> None:
    h, issues = run(frame({"Item Code": "'56", "Area Code": "'233"}))
    assert issues.ok and len(h.observations) == 1


def test_examples_are_capped() -> None:
    rows = [{"Item Code": str(900 + i)} for i in range(15)]
    _, issues = run(frame(*rows))
    group = issues.skipped["no_series_definition"]
    assert group.count == 15 and len(group.examples) == 10


def test_series_definitions_must_be_unique() -> None:
    raw = _yaml("series.yaml")
    dup = copy.deepcopy(raw)
    dup["series"].append(copy.deepcopy(raw["series"][0]))
    with pytest.raises(ValueError, match="defined twice"):
        series_defs(dup)
    clash = copy.deepcopy(raw)
    extra = copy.deepcopy(raw["series"][0])
    extra["series_id"] = "faostat.qcl.56.5510b"
    clash["series"].append(extra)
    with pytest.raises(ValueError, match=r"should be faostat\.qcl\.56\.5510"):  # FAOSTAT ids follow codes
        series_defs(clash)
    extra["provenance_class"] = "supplementary"  # no derived id, so the row-matching rule must catch it
    with pytest.raises(ValueError, match="match the same rows"):
        series_defs(clash)
    nounit = copy.deepcopy(raw)
    del nounit["series"][0]["source_unit"]
    with pytest.raises(ValueError, match="source_unit"):
        series_defs(nounit)


def test_geography_table_builds_contract_records() -> None:
    for geo in GEOS.values():
        assert contracts.errors("geography", geo) == []
    assert GEOS["5000"]["mapping_status"] == "not_mappable_aggregate"
    assert GEOS["233"]["mapping_status"] == "no_geometry"
    with pytest.raises(ValueError, match="listed twice"):
        geography_table({"geographies": [_yaml("geographies.yaml")["geographies"][0]] * 2})


def test_report_matches_the_contract() -> None:
    _, issues = run(frame({"Area Code": "4242"}, {"Item Code": "999"}, {"Unit": "kg"}))
    report = issues.report("fixture-0001", True)
    assert contracts.errors("validation-report", report) == []
    assert [g["code"] for g in report["errors"]] == ["unit_mismatch"]


# -- non-standard layouts (M2-03): OEA indicators and dimensions, WCAD census years, CP months ----------


def _layout_series(domain: str, item: str, element: str, unit: str, freq: str, dims: dict | None = None):
    base = copy.deepcopy(next(iter(SERIES.values())).record)
    sid = f"faostat.{domain.lower()}.{item}.{element}" + "".join(
        f".{k}-{v}" for k, v in sorted((dims or {}).items())
    )
    base.update(
        series_id=sid,
        domain=domain,
        item={"code": item, "label": {"en": "x", "fr": "x"}, "taxonomy": "faostat_item"},
        element={"code": element, "label": {"en": "x", "fr": "x"}},
        source_unit=unit,
        period_frequency=freq,
        dimensions=[{"name": k, "values": [v]} for k, v in sorted((dims or {}).items())],
    )
    return series_defs({"series": [base]})


def _layout_frame(rows: list[dict[str, str]], drop: tuple[str, ...] = (), **extra: str) -> pl.DataFrame:
    base = {
        "Area Code": "233",
        "Element Code": "6199",
        "Year Code": "2020",
        "Year": "2020",
        "Unit": "1000 No",
        "Value": "10.0",
        "Flag": "X",
        **extra,
    }
    out = [{k: v for k, v in {**base, **r}.items() if k not in drop} for r in rows]
    return pl.DataFrame(out, schema=dict.fromkeys(out[0], pl.String))


def test_oea_indicators_and_fixed_dimensions() -> None:
    series = _layout_series("OEA", "21144", "6199", "1000 No", "annual", {"sex": "1", "source": "3043"})
    df = _layout_frame(
        [
            {"Sex Code": "1", "Source Code": "3043"},
            {"Sex Code": "2", "Source Code": "3043", "Value": "6.0"},  # male: another series
            {"Sex Code": "1", "Source Code": "3047", "Value": "9.0"},  # another source
        ],
        **{"Indicator Code": "21144"},
    )
    issues = Issues()
    h = harmonise(df, "OEA", SRID, series, GEOS, issues)
    (o,) = h.observations
    assert o["series_id"] == "faostat.oea.21144.6199.sex-1.source-3043"
    assert o["dimensions"] == {"sex": "1", "source": "3043"} and o["numeric_value"] == 10.0
    assert o["source_row_ref"] == "OEA:233:21144:6199:2020:sex-1:source-3043"
    assert codes(issues.skipped) == {"no_series_definition": 2} and not issues.errors
    contracts.validate("observation", o)


def test_wcad_census_years_become_census_periods() -> None:
    series = _layout_series("WCAD", "27002", "60850", "No", "census_round")
    df = _layout_frame(
        [
            {"Census Year Code": "1996", "Census Year": "1996"},
            {"Census Year Code": "198586", "Census Year": "1985/86", "Area Code": "107"},
            {"Census Year Code": "20042008", "Census Year": "2004-2008", "Area Code": "5000"},
        ],
        drop=("Year", "Year Code"),
        **{
            "Item Code": "27002",
            "Element Code": "60850",
            "Unit": "No",
            "WCA Round code": "1990",
            "Flag": "A",
        },
    )
    issues = Issues()
    h = harmonise(df, "WCAD", SRID, series, GEOS, issues)
    assert not issues.errors
    assert sorted(o["period_id"] for o in h.observations) == [
        "census-1985-86",
        "census-1996",
        "census-2004-2008",
    ]
    assert {p["frequency"] for p in h.periods.values()} == {"census_round"}
    assert {o["source_row_ref"] for o in h.observations} >= {"WCAD:107:27002:60850:198586"}


def test_cp_months_become_monthly_periods_and_a_bad_month_is_an_error() -> None:
    series = _layout_series("CP", "23013", "6125", "", "monthly")
    df = _layout_frame(
        [{"Months Code": "7001"}, {"Months Code": "7012"}, {"Months Code": "7013"}],
        **{"Item Code": "23013", "Element Code": "6125", "Unit": "", "Year Code": "2024", "Year": "2024"},
    )
    issues = Issues()
    h = harmonise(df, "CP", SRID, series, GEOS, issues)
    assert sorted(o["period_id"] for o in h.observations) == ["2024-01", "2024-12"]
    assert {o["source_row_ref"] for o in h.observations} == {
        "CP:233:23013:6125:2024:7001",
        "CP:233:23013:6125:2024:7012",
    }
    assert codes(issues.errors) == {"unreadable_period": 1}


def test_a_series_without_dimensions_matches_no_row_of_a_dimensioned_layout() -> None:
    series = _layout_series("OEA", "21144", "6199", "1000 No", "annual")
    df = _layout_frame([{"Sex Code": "1", "Source Code": "3043"}], **{"Indicator Code": "21144"})
    issues = Issues()
    h = harmonise(df, "OEA", SRID, series, GEOS, issues)
    assert h.observations == [] and codes(issues.skipped) == {"no_series_definition": 1}


def test_a_dimension_with_several_values_is_refused() -> None:
    raw = copy.deepcopy(_yaml("series.yaml"))
    raw["series"][0]["dimensions"] = [{"name": "sex", "values": ["1", "2"]}]
    with pytest.raises(ValueError, match="must fix one value"):
        series_defs(raw)
