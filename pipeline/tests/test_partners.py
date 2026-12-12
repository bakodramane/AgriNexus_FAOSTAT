"""Trade scope and partner crosswalk (M3-03, R-DATA-07, R-STAT-02).

Every archive here is synthetic: invented codes and values in the FAOSTAT layout, built in a temporary folder.
"""

from __future__ import annotations

import json
import zipfile
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
import yaml

from agrinexus import geography, partners, registry
from agrinexus.cli import main

GEO = geography.load_config()
NOT_REVIEWED = "partner {} (M49 '{}') is in no area list and not reviewed: type it in config/trade.yaml"


def cfg(**special: dict[str, str]) -> partners.TradeConfig:
    real = partners.load()
    return partners.TradeConfig(
        real.scope, real.area_lists, {k: partners.Special(v["m49"], v["note"]) for k, v in special.items()}
    )


def area(code: str, m49: str | None, label: str = "Synthetic area") -> partners.Area:
    return partners.Area(code, m49, label)


# -- configuration ------------------------------------------------------------------------------------


def test_the_committed_trade_config_loads_and_lists_reviewed_special_partners() -> None:
    c = partners.load()
    assert c.scope.items == ("15", "27", "31", "56", "162", "236", "257", "656", "661", "870", "886")
    assert c.scope.aggregate_items == ("1882", "1944")
    assert c.scope.elements == ("5610", "5622", "5910", "5922")
    assert c.scope.totals_from_year is None and c.scope.matrix_from_year == 2010
    assert c.area_lists == ("TCL", "OA")
    assert sorted(c.special, key=int) == ["31", "34", "92", "111", "139", "232", "242", "271"]
    assert all(s.note for s in c.special.values())


def test_a_config_that_breaks_its_schema_is_refused(tmp_path: Path) -> None:
    raw = yaml.safe_load(partners.TRADE_PATH.read_text(encoding="utf-8"))
    raw["partners"]["special"]["999"] = {"m49": "12"}
    p = tmp_path / "trade.yaml"
    p.write_text(yaml.safe_dump(raw), encoding="utf-8")
    with pytest.raises(partners.TradeConfigError, match="breaks its schema"):
        partners.load(p)


def test_an_item_cannot_be_both_an_item_and_an_item_aggregate(tmp_path: Path) -> None:
    raw = yaml.safe_load(partners.TRADE_PATH.read_text(encoding="utf-8"))
    raw["scope"]["aggregate_items"].append("15")
    p = tmp_path / "trade.yaml"
    p.write_text(yaml.safe_dump(raw), encoding="utf-8")
    with pytest.raises(partners.TradeConfigError, match="both item and aggregate"):
        partners.load(p)


def _with_food_balances(tmp_path: Path, change: Any) -> Path:
    raw = yaml.safe_load(partners.TRADE_PATH.read_text(encoding="utf-8"))
    change(raw["food_balances"])
    p = tmp_path / "trade.yaml"
    p.write_text(yaml.safe_dump(raw), encoding="utf-8")
    return p


def test_food_balance_groups_are_ftns_and_rice_is_the_one_reviewed_shared_group() -> None:
    # Food Trade Navigator tests/test_pipeline.py (bc39137): test_shared_groups_are_reviewed.
    fb = partners.load().food_balances
    assert fb.products == {
        "15": "2511", "56": "2514", "27": "2807", "31": "2807", "236": "2555", "162": "2542",
        "257": "2577", "661": "2633", "656": "2630", "870": "2731",
    }  # fmt: skip
    assert fb.shared_groups == {"2807": ("27", "31")}
    assert partners.unreviewed_shared_groups(fb.products, fb.shared_groups) == {}
    assert all(fb.products[i] == g for g, items in fb.shared_groups.items() for i in items)
    assert fb.items_of("2807") == ("27", "31")
    assert list(fb.unmapped) == ["886"] and fb.unmapped["886"]["en"] and fb.unmapped["886"]["fr"]


def test_a_new_shared_group_needs_review() -> None:
    # FTN test_new_shared_group_needs_review, with its synthetic items 28 and 99.
    products = {**partners.load().food_balances.products, "28": "2807", "99": "2511"}
    assert partners.unreviewed_shared_groups(products, {"2807": ("27", "31")}) == {
        "2807": ("27", "28", "31"),
        "2511": ("15", "99"),
    }


def test_the_build_config_refuses_an_unreviewed_shared_group(tmp_path: Path) -> None:
    def share(fb: dict[str, Any]) -> None:
        fb["products"]["886"] = "2511"
        del fb["unmapped"]["886"]

    with pytest.raises(partners.TradeConfigError, match="shared without review"):
        partners.load(_with_food_balances(tmp_path, share))


def test_every_scope_item_has_a_group_or_a_stated_reason(tmp_path: Path) -> None:
    with pytest.raises(partners.TradeConfigError, match=r"no food-balance entry: \['886'\]"):
        partners.load(_with_food_balances(tmp_path, lambda fb: fb["unmapped"].clear()))
    with pytest.raises(partners.TradeConfigError, match="no two items share"):
        stale = {"2511": ["15", "56"]}
        partners.load(_with_food_balances(tmp_path, lambda fb: fb["shared_groups"].update(stale)))


# -- typing ---------------------------------------------------------------------------------------------


def test_partners_are_typed_by_code_never_by_label() -> None:
    known = {"4": "012", "177": "630"}
    listed = [
        area("4", "012", "Somewhere"),  # in an area list: country, whatever the label says
        area("177", "630", "World"),  # a misleading label changes nothing
        area("5000", "001", "Not the world"),  # code 5000 and above: aggregate
        area("351", "156", "China"),  # an aggregate area of config/geography.yaml
        area("228", "810", "Anything"),  # a historical area of config/geography.yaml
        area("31", "074", "Bouvet Island"),  # in no list, reviewed as special
    ]
    t = partners.type_partners(listed, known, GEO, cfg(**{"31": {"m49": "074", "note": "synthetic"}}))
    assert t.types == {
        "4": "country",
        "177": "country",
        "5000": "aggregate",
        "351": "aggregate",
        "228": "historical",
        "31": "special",
    }
    assert t.problems == []


def test_an_unknown_partner_is_reported_and_left_untyped() -> None:
    t = partners.type_partners([area("777", "999", "Unspecified")], {}, GEO, cfg())
    assert "777" not in t.types
    assert t.problems == [NOT_REVIEWED.format("777", "999")]


def test_a_partner_whose_m49_differs_from_the_area_lists_is_reported() -> None:
    t = partners.type_partners([area("4", "076")], {"4": "012"}, GEO, cfg())
    assert t.types == {"4": "country"}
    assert t.problems == ["partner 4: M49 '076' in the partner list, '012' in the area lists"]


def test_the_special_list_is_kept_honest() -> None:
    special = cfg(
        **{
            "4": {"m49": "012", "note": "now a current area"},
            "31": {"m49": "075", "note": "wrong M49"},
            "34": {"m49": "128", "note": "not in the partner list"},
        }
    )
    t = partners.type_partners([area("4", "012"), area("31", "074")], {"4": "012"}, GEO, special)
    assert t.types == {"4": "country", "31": "special"}
    assert sorted(t.problems) == [
        "partner 31: M49 '074' in the partner list, '075' in config/trade.yaml",
        "partner 4 is listed as special but is a current area: remove it from config/trade.yaml",
        "special partner 34 is not in the partner list: remove it from config/trade.yaml",
    ]


# -- counts ---------------------------------------------------------------------------------------------


def tm_row(reporter: str, partner: str, item: str, element: str, year: str) -> dict[str, str]:
    return {
        "Reporter Country Code": reporter,
        "Partner Country Code": partner,
        "Item Code": item,
        "Element Code": element,
        "Year": year,
    }


def test_matrix_counts_by_partner_type_scope_and_self_pairs() -> None:
    types = {"4": "country", "8": "country", "228": "historical", "31": "special"}
    rows = [
        tm_row("4", "8", "15", "5610", "2010"),  # in scope
        tm_row("4", "4", "15", "5622", "2015"),  # self-pair, in scope
        tm_row("8", "8", "15", "5610", "2009"),  # self-pair, before the scope's first year
        tm_row("4", "228", "15", "5910", "1990"),  # historical, before the first year
        tm_row("4", "31", "56", "5922", "2012"),  # special, in scope
        tm_row("4", "8", "15", "5609", "2012"),  # element out of scope
        tm_row("4", "8", "1944", "5610", "2012"),  # item aggregate: never in TM's scope
        tm_row("4", "777", "15", "5610", "2012"),  # untyped partner
    ]
    c = partners.count_matrix(rows, types, partners.load().scope)
    r = c.as_report()
    assert r["rows"] == 8 and r["scope_rows"] == 4
    assert r["rows_by_partner_type"] == {"country": 5, "historical": 1, "aggregate": 0, "special": 1}
    assert r["scope_rows_by_partner_type"] == {"country": 2, "historical": 0, "aggregate": 0, "special": 1}
    assert c.scope_by_type["untyped"] == 1
    assert r["scope_rows_by_item"] == {"15": 3, "56": 1}
    assert r["self_pairs"] == {"rows": 2, "reporters": 2, "scope_rows": 1, "scope_reporters": ["4"]}
    assert r["untyped_partner_rows"] == {"777": 1}
    assert c.partner_years["8"] == ["2009", "2012"]


def test_totals_count_items_and_item_aggregates_over_the_full_range() -> None:
    rows = [
        {"Item Code": "15", "Element Code": "5610", "Year": "1961"},
        {"Item Code": "1882", "Element Code": "5922", "Year": "2024"},
        {"Item Code": "1944", "Element Code": "5910", "Year": "1970"},
        {"Item Code": "15", "Element Code": "5609", "Year": "2000"},
        {"Item Code": "221", "Element Code": "5610", "Year": "2000"},
    ]
    t = partners.count_totals(rows, partners.load().scope)
    assert t == {
        "rows": 5,
        "scope_rows": 3,
        "scope_rows_by_item": {"15": 1, "1882": 1, "1944": 1},
        "scope_rows_by_element": {"5610": 1, "5910": 1, "5922": 1},
    }


# -- the report on synthetic archives -----------------------------------------------------------------


def _csv(header: list[str], rows: list[list[str]]) -> str:
    out = [",".join(header)]
    out += [",".join(f'"{v}"' for v in r) for r in rows]
    return "﻿" + "\n".join(out) + "\n"


def _zip(path: Path, members: dict[str, str]) -> Path:
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for name, text in members.items():
            z.writestr(name, text)
    return path


def synthetic_archives(tmp: Path) -> dict[str, Path]:
    src = registry.faostat()
    tm, tcl, oa = src.domain("TM").prefix, src.domain("TCL").prefix, src.domain("OA").prefix
    codes = ["Code", "M49 Code", "Name"]
    tm_cols = list(src.domain("TM").columns or ())
    tcl_cols = list(src.domain("TCL").columns or ())

    def tm_data(rep: str, par: str, item: str, el: str, year: str) -> list[str]:
        values = {
            "Reporter Country Code": rep,
            "Partner Country Code": par,
            "Item Code": item,
            "Element Code": el,
            "Year": year,
            "Year Code": year,
            "Value": "1.5",
            "Flag": "A",
        }
        return [values.get(c, "x") for c in tm_cols]

    def tcl_data(a: str, item: str, el: str, year: str) -> list[str]:
        values = {"Area Code": a, "Item Code": item, "Element Code": el, "Year": year, "Year Code": year}
        return [values.get(c, "x") for c in tcl_cols]

    return {
        "TM": _zip(
            tmp / "tm.zip",
            {
                tm + "PartnerCountries.csv": _csv(
                    codes,
                    [["4", "'012", "A"], ["140", "'492", "B"], ["228", "'810", "C"], ["31", "'074", "D"]],
                ),
                tm + "ReporterCountries.csv": _csv(codes, [["4", "'012", "A"]]),
                tm + "All_Data_(Normalized).csv": _csv(
                    tm_cols,
                    [
                        tm_data("4", "140", "15", "5610", "2011"),
                        tm_data("4", "4", "15", "5622", "2012"),
                        tm_data("4", "228", "15", "5610", "1990"),
                        tm_data("4", "31", "56", "5910", "2005"),
                    ],
                ),
            },
        ),
        "TCL": _zip(
            tmp / "tcl.zip",
            {
                tcl + "AreaCodes.csv": _csv(codes, [["4", "'012", "A"], ["5000", "'001", "World"]]),
                tcl + "All_Data_(Normalized).csv": _csv(
                    tcl_cols, [tcl_data("4", "15", "5610", "1961"), tcl_data("5000", "1944", "5922", "2024")]
                ),
            },
        ),
        "OA": _zip(tmp / "oa.zip", {oa + "AreaCodes.csv": _csv(codes, [["140", "'492", "B"]])}),
    }


def test_report_on_synthetic_archives(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    archives = synthetic_archives(tmp_path)

    def fake(_data_dir: Path, domain: str) -> tuple[Any, Path]:
        receipt = SimpleNamespace(version=f"synthetic-{domain}", sha256="0" * 64, catalogue_date_update=None)
        return receipt, archives[domain]

    monkeypatch.setattr(partners, "_archive", fake)
    r = partners.report(tmp_path, cfg(**{"31": {"m49": "074", "note": "synthetic special"}}))
    assert r["problems"] == []
    assert r["partners"]["codes_by_type"] == {"country": 2, "historical": 1, "aggregate": 0, "special": 1}
    assert r["partners"]["special"] == [
        {"code": "31", "m49": "074", "label": "D", "years": ["2005", "2005"], "note": "synthetic special"}
    ]
    assert r["matrix"]["rows"] == 4 and r["matrix"]["scope_rows"] == 2
    assert r["matrix"]["self_pairs"] == {"rows": 1, "reporters": 1, "scope_rows": 1, "scope_reporters": ["4"]}
    assert r["totals"]["scope_rows"] == 2
    assert set(r["archives"]) == {"TM", "TCL", "OA"}


def test_report_refuses_rows_with_an_untyped_partner(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    archives = synthetic_archives(tmp_path)
    monkeypatch.setattr(
        partners,
        "_archive",
        lambda _d, d: (SimpleNamespace(version="s", sha256="0", catalogue_date_update=None), archives[d]),
    )
    r = partners.report(tmp_path, cfg())  # partner 31 is not reviewed here
    assert NOT_REVIEWED.format("31", "074") in r["problems"]
    assert "TM rows with untyped partners: {'31': 1}" in r["problems"]


# -- command line -------------------------------------------------------------------------------------


def test_cli_trade_scope_without_archives_is_a_source_problem(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["trade-scope", "--data-dir", str(tmp_path)]) == 3
    assert "agrinexus fetch faostat --domain TM" in json.loads(capsys.readouterr().out)["reason"]


# -- production links (M3-10, R-PROF-03) --------------------------------------------------------------


def _with_production_links(tmp_path: Path, change: Any) -> Path:
    raw = yaml.safe_load(partners.TRADE_PATH.read_text(encoding="utf-8"))
    change(raw["production_links"]["related"])
    p = tmp_path / "trade.yaml"
    p.write_text(yaml.safe_dump(raw), encoding="utf-8")
    return p


def test_production_links_review_the_items_whose_own_code_has_no_production_series() -> None:
    related = partners.load().production_links.related
    # Checked against the QCL and TCL code lists: milled rice and boneless cattle meat have no QCL item;
    # raw sugar, palm oil, and butter do, but the release carries none of them.
    assert sorted(related, key=int) == ["31", "162", "257", "870", "886"]
    assert {k: v[0] for k, v in related.items()} == {
        "31": ("27",), "162": ("156",), "257": ("254",), "870": ("867",), "886": (),
    }  # fmt: skip
    assert all(note["en"] and note["fr"] for _, note in related.values())
    assert "not comparable" in related["31"][1]["en"]


def test_a_production_link_outside_the_scope_or_to_itself_stops_the_build(tmp_path: Path) -> None:
    def outside(r: dict[str, Any]) -> None:
        r["999"] = {"items": [], "en": "x", "fr": "x"}

    with pytest.raises(partners.TradeConfigError, match="outside the scope"):
        partners.load(_with_production_links(tmp_path, outside))

    def itself(r: dict[str, Any]) -> None:
        r["31"]["items"] = ["31"]

    with pytest.raises(partners.TradeConfigError, match="lists itself"):
        partners.load(_with_production_links(tmp_path, itself))
