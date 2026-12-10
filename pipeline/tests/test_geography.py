"""Geography crosswalk and release geometry (R-DATA-05, R-DATA-07, R-STAT-05).

``test_classify`` and ``test_crosswalk_overrides_no_data_and_disputed`` port AgriWorld
``tests/python/test_transformation.py`` (``test_classify_area``, ``test_build_geometry_crosswalk_and_merge``)
at ee36c4a. AgriWorld merged Somaliland into Somalia with shapely; here both features keep their shape
and name the same geography."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from agrinexus import contracts, geography
from agrinexus.harmonise import Issues, geography_table
from agrinexus.labels import CodeList


def cfg(**over: Any) -> geography.GeoConfig:
    base = geography.load_config()
    fields = {
        "boundary": base.boundary,
        "m49_overrides": {"SOL": "706"},
        "disputed_overlay": ("Abyei",),
        "aggregate_areas": {"351": {"members": ["41"]}, "420": {"members": []}},
        "historical_areas": {"228": {"last_year": 1991, "successors": ["185", "999"]}},
        "boundary_notes": {},
    }
    fields.update(over)
    return geography.GeoConfig(**fields)


def sq(x: float, size: float = 1.0) -> dict[str, Any]:
    return {
        "type": "Polygon",
        "coordinates": [[[x, 0], [x + size, 0], [x + size, size], [x, size], [x, 0]]],
    }


def lists(rows: dict[str, tuple[str, str, str]]) -> tuple[CodeList, CodeList]:
    """{code: (m49, en, fr)} -> English and French area code lists."""
    en = CodeList({c: r[1] for c, r in rows.items()}, {c: r[0] or None for c, r in rows.items()})
    fr = CodeList({c: r[2] for c, r in rows.items()}, {c: r[0] or None for c, r in rows.items()})
    return en, fr


AREAS = {
    "201": ("706", "Somalia", "Somalie"),
    "185": ("643", "Russian Federation", "Fédération de Russie"),
    "228": ("810", "USSR", "URSS"),
    "351": ("159", "China", "Chine"),
    "41": ("156", "China, mainland", "Chine, continentale"),
    "420": ("202", "Sub-Saharan Africa", "Afrique subsaharienne"),
    "5101": ("014", "Eastern Africa", "Afrique orientale"),
    "5000": ("001", "World", "Monde"),
}


def test_classify() -> None:
    c = cfg()
    assert geography.classify("351", "159", c) == "aggregate"  # configured aggregate below 5000
    assert geography.classify("228", "810", c) == "historical"
    assert geography.classify("5000", "001", c) == "aggregate"
    assert geography.classify("5801", "199", c) == "aggregate"  # special group
    assert geography.classify("999", "202", c) == "aggregate"  # M49 region code below 5000
    assert geography.classify("233", "854", c) == "country"


def test_area_entries() -> None:
    issues = Issues()
    entries = {e["faostat_area"]: e for e in geography.area_entries(*lists(AREAS), cfg(), issues)}
    assert entries["201"]["geo_id"] == "m49:706" and entries["201"]["geo_type"] == "country"
    assert entries["351"]["geo_id"] == "fao:351" and entries["351"]["m49"] is None
    assert entries["351"]["mapping_status"] == "not_mappable_aggregate"
    assert entries["228"]["mapping_status"] == "historical"
    assert entries["228"]["successor_geo_ids"] == ["m49:643"]
    assert entries["41"]["label"] == {"en": "China, mainland", "fr": "Chine, continentale"}
    report = issues.report("x", False)
    assert [w["code"] for w in report["warnings"]] == ["successor_absent"]
    assert report["errors"] == []
    # Every entry becomes a valid contract Geography.
    for geo in geography_table({"geographies": list(entries.values())}).values():
        contracts.validate("geography", geo)


def test_area_entries_refuse_missing_french_and_disagreeing_codes() -> None:
    en, fr = lists({"201": ("706", "Somalia", "Somalie"), "202": ("710", "South Africa", "Afrique du Sud")})
    del fr.labels["201"]
    fr.m49["202"] = "711"
    issues = Issues()
    assert geography.area_entries(en, fr, cfg(), issues) == []
    assert sorted(e["code"] for e in issues.report("x", False)["errors"]) == [
        "m49_language_mismatch",
        "missing_french_label",
    ]


def _area_list(domain: str, edition: str, rows: dict[str, tuple[str, str, str]]) -> geography.AreaList:
    return geography.AreaList(domain, edition, *lists(rows))


def test_merged_area_lists_take_the_newest_label_and_warn() -> None:
    issues = Issues()
    old = _area_list(
        "QCL",
        "2025-12-31",
        {"148": ("520", "Nauru", "Nauru"), "233": ("854", "Burkina Faso", "Burkina Faso")},
    )
    new = _area_list(
        "FS", "2026-07-30", {"148": ("520", "Nauru", "Naoero"), "5000": ("001", "World", "Monde")}
    )
    en, fr = geography.merge_area_lists([old, new], issues)
    assert list(en.labels) == ["148", "233", "5000"]  # union, ordered by code
    assert fr.labels["148"] == "Naoero" and en.m49["5000"] == "001"
    report = issues.report("x", False)
    assert report["errors"] == []
    assert [(w["code"], w["examples"]) for w in report["warnings"]] == [
        ("area_label_differs", ["148 fr: QCL 'Nauru' -> FS 'Naoero'"])
    ]


def test_merged_area_lists_break_edition_ties_by_domain_order() -> None:
    issues = Issues()
    first = _area_list("RL", "2026-01-01", {"4": ("004", "Afghanistan", "Afghanistan")})
    second = _area_list("RP", "2026-01-01", {"4": ("004", "Afghanistan", "l\u2019Afghanistan")})
    _, fr = geography.merge_area_lists([first, second], issues)
    assert fr.labels["4"] == "Afghanistan"


def test_merged_area_lists_refuse_an_m49_disagreement() -> None:
    issues = Issues()
    a = _area_list("QCL", "2025-12-31", {"201": ("706", "Somalia", "Somalie")})
    b = _area_list("FS", "2026-07-30", {"201": ("710", "Somalia", "Somalie")})
    geography.merge_area_lists([a, b], issues)
    assert [e["code"] for e in issues.report("x", False)["errors"]] == ["area_m49_conflict"]


def test_regional_m49_variant_is_refused_on_a_country() -> None:
    issues = Issues()
    rows = {
        "233": ("854.01", "Burkina Faso", "Burkina Faso"),
        "5101": ("014.03", "Eastern Africa", "Afrique orientale"),
    }
    entries = geography.area_entries(*lists(rows), cfg(), issues)
    assert [e["faostat_area"] for e in entries] == ["5101"]
    assert entries[0]["geo_id"] == "fao:5101" and entries[0]["m49"] is None
    assert [e["code"] for e in issues.report("x", False)["errors"]] == ["m49_variant_on_area"]


def test_two_areas_with_one_m49_code_are_refused() -> None:
    issues = Issues()
    geography.area_entries(*lists({"1": ("004", "A", "A"), "2": ("004", "B", "B")}), cfg(), issues)
    assert [e["code"] for e in issues.report("x", False)["errors"]] == ["duplicate_geo_id"]


def _countries() -> dict[str, Any]:
    return {
        "features": [
            {
                "geometry": sq(0),
                "properties": {
                    "ADM0_A3": "SOM",
                    "ISO_N3_EH": "706",
                    "ISO_A3_EH": "SOM",
                    "LABEL_X": 0.5,
                    "LABEL_Y": 0.5,
                },
            },
            {
                "geometry": sq(1),
                "properties": {
                    "ADM0_A3": "SOL",
                    "ISO_N3_EH": "-99",
                    "ISO_A3_EH": "-99",
                    "LABEL_X": 1.5,
                    "LABEL_Y": 0.5,
                },
            },
            {
                "geometry": sq(5),
                "properties": {
                    "ADM0_A3": "KOS",
                    "ISO_N3_EH": "-99",
                    "NAME_EN": "Kosovo",
                    "NAME_FR": "Kosovo",
                },
            },
            {"geometry": sq(7), "properties": {"ADM0_A3": "CHN", "ISO_N3_EH": "156", "ISO_A3_EH": "CHN"}},
        ]
    }


def _disputed(names: tuple[str, ...] = ("Abyei",)) -> dict[str, Any]:
    return {
        "features": [
            {"geometry": sq(9), "properties": {"BRK_NAME": n, "BRK_A3": f"B{i}", "NAME_EN": n}}
            for i, n in enumerate(names)
        ]
    }


def test_crosswalk_overrides_no_data_and_disputed() -> None:
    c = cfg()
    issues = Issues()
    entries = geography.area_entries(*lists(AREAS), c, issues)
    build = geography.build_geometry(_countries(), _disputed(), entries, c, issues)
    feats = {f["id"]: f["properties"] for f in build.collection["features"]}
    assert feats["ne:SOM"]["geo_id"] == feats["ne:SOL"]["geo_id"] == "m49:706"  # Somaliland -> Somalia
    assert feats["ne:KOS"] == {
        "geo_id": None,
        "treatment": "no_data",
        "name": {"en": "Kosovo", "fr": "Kosovo"},
    }
    assert feats["ne-brk:B0"]["treatment"] == "disputed_no_value" and feats["ne-brk:B0"]["geo_id"] is None
    assert feats["ne:CHN"]["geo_id"] == "m49:156"  # China, mainland; never the aggregate 351
    # Overlay drawn last, after values and no-data shapes.
    assert [f["properties"]["treatment"] for f in build.collection["features"]][-1] == "disputed_no_value"
    assert build.mapped == {"m49:706": "SOM", "m49:156": "CHN"}  # ISO3 never taken from an override
    geography.apply_geometry(entries, build, c)
    som = next(e for e in entries if e["faostat_area"] == "201")
    assert som["mapping_status"] == "mapped" and som["iso3"] == "SOM"
    assert som["boundary"] == {"boundary_id": c.geometry_id, "vintage": "Natural Earth v5.1.2"}
    assert build.report["areas_without_polygon"] == ["185 Russian Federation"]
    report = issues.report("x", False)
    assert [s["code"] for s in report["skipped"]] == ["boundary_feature_without_area"]
    record = geography.geometry_record(c, build, checksum="a" * 64)
    contracts.validate("geometry", record)
    assert {m["feature_id"] for m in record["feature_mapping"]} == set(feats)


def test_missing_disputed_area_and_repeated_feature_are_errors() -> None:
    c = cfg(disputed_overlay=("Abyei", "Crimea"))
    countries = _countries()
    countries["features"].append(countries["features"][0])
    issues = Issues()
    geography.build_geometry(
        countries, _disputed(), geography.area_entries(*lists(AREAS), c, Issues()), c, issues
    )
    assert sorted(e["code"] for e in issues.report("x", False)["errors"]) == [
        "bad_boundary_feature",
        "disputed_area_absent",
    ]


def test_rounding_keeps_small_islands_and_drops_collapsed_holes() -> None:
    island = sq(10.001, size=0.004)  # collapses at 2 decimals; survives at 3
    rounded = geography.round_geometry(island, 2)
    assert rounded is not None
    ring = rounded["coordinates"][0]
    assert ring[0] == ring[-1] and len(ring) >= 4
    assert all(len(str(v).split(".")[-1]) <= 5 for pt in ring for v in pt)
    holed = {
        "type": "Polygon",
        "coordinates": [sq(0, 10)["coordinates"][0], [[1, 1], [1.000001, 1], [1, 1.000001], [1, 1]]],
    }
    out = geography.round_geometry(holed, 2)
    assert out is not None and len(out["coordinates"]) == 1  # degenerate hole dropped
    multi = {"type": "MultiPolygon", "coordinates": [sq(0)["coordinates"], sq(3)["coordinates"]]}
    assert geography.round_geometry(multi, 2)["type"] == "MultiPolygon"  # type: ignore[index]
    with pytest.raises(geography.GeographyError):
        geography.round_geometry({"type": "Point", "coordinates": [0, 0]}, 2)


def test_historical_area_after_its_last_year_is_flagged() -> None:
    c = cfg()
    entries = geography.area_entries(*lists(AREAS), c, Issues())
    periods = {"1990": {"start": "1990-01-01"}, "1995": {"start": "1995-01-01"}}
    issues = Issues()
    obs = [{"geo_id": "m49:810", "period_id": "1990"}, {"geo_id": "m49:810", "period_id": "1995"}]
    geography.check_historical_years(obs, periods, entries, c, issues)
    assert [w["examples"] for w in issues.report("x", False)["warnings"]] == [["m49:810:1995"]]


def test_repository_config_loads_and_is_consistent() -> None:
    c = geography.load_config()
    assert c.geometry_id == "ne-admin0-50m-v5-1-2"
    assert c.boundary["licence_id"] == "L-12"
    assert c.boundary["countries_url"].startswith(
        "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/"
    )
    assert "351" in c.aggregate_areas and "228" in c.historical_areas


def test_malformed_config_is_refused(tmp_path: Path) -> None:
    p = tmp_path / "g.yaml"
    p.write_text("boundary: {geometry_id: x}\n", encoding="utf-8")
    with pytest.raises(geography.GeographyError, match="boundary"):
        geography.load_config(p)
