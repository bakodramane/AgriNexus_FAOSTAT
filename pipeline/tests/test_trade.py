"""Bilateral trade grain, coverage, and the trade reconciliation reader (M3-04, R-REL-04, R-STAT-02).

All rows here are synthetic test data (licence register L-14), written by hand; none is an FAO figure.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import zipfile
from pathlib import Path
from typing import Any

import pytest

from agrinexus import contracts, partners, reconcile, trade
from agrinexus.archive import ArchiveLimits
from agrinexus.harmonise import Issues
from agrinexus.inputs import build_fixture_release

SCOPE = partners.load().scope
UNITS = {
    "t": {"label": {"en": "tonnes", "fr": "tonnes"}, "multiplier": 1},
    "1000 USD": {"label": {"en": "thousand US dollars", "fr": "milliers de dollars"}, "multiplier": 1000},
}
GEOS = {
    "233": {"geo_id": "m49:854", "geo_type": "country"},
    "107": {"geo_id": "m49:384", "geo_type": "country"},
    "206": {"geo_id": "fao:206", "geo_type": "historical"},
    "5000": {"geo_id": "fao:5000", "geo_type": "aggregate"},
}
TYPES = {"233": "country", "107": "country", "206": "historical", "5000": "aggregate"}
UNIT_OF = {"5610": "t", "5622": "1000 USD", "5910": "t", "5922": "1000 USD"}
COLUMNS = [
    "Reporter Country Code",
    "Reporter Country Code (M49)",
    "Reporter Countries",
    "Partner Country Code",
    "Partner Country Code (M49)",
    "Partner Countries",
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
]


def row(
    reporter: str, partner: str, element: str, year: str, value: str, flag: str = "A", **kw: str
) -> dict[str, str]:
    out = {c: "" for c in COLUMNS}
    out.update(
        {
            "Reporter Country Code": reporter,
            "Partner Country Code": partner,
            "Item Code": "15",
            "Element Code": element,
            "Year Code": year,
            "Year": year,
            "Unit": UNIT_OF.get(element, "t"),
            "Value": value,
            "Flag": flag,
        }
    )
    out.update(kw)
    return out


GOOD = [
    row("233", "107", "5610", "2024", "1350.000000"),
    row("233", "107", "5622", "2024", "500.000000", "E"),
    row("233", "233", "5910", "2024", "10.000000"),  # self-pair
    row("233", "107", "5922", "2024", ""),  # empty: missing, never zero
    row("107", "233", "5922", "2024", "0.000000"),  # a reported zero
    row("107", "206", "5610", "2011", "4.000000"),  # a historical partner
    row("107", "233", "5610", "2009", "10.000000"),  # before the scope
    row("107", "233", "5510", "2024", "10.000000"),  # an element outside the scope
]


def grain(rows: list[dict[str, str]], issues: Issues | None = None) -> tuple[trade.Grain, Issues]:
    issues = issues or Issues()
    g = trade.build_grain(
        rows,
        source_release_id="faostat:TM:2025-12-23",
        scope=SCOPE,
        partner_types=TYPES,
        geographies=GEOS,
        units=UNITS,
        issues=issues,
    )
    return g, issues


def errors(issues: Issues) -> dict[str, list[str]]:
    return {e["code"]: e["examples"] for e in issues.report("fixture-0001", True)["errors"]}


def test_rows_keep_the_reporters_perspective_and_value_semantics() -> None:
    g, issues = grain(GOOD)
    assert issues.ok and g.rows == 6
    view = trade.GrainView(g)
    obs = {(o["reporter_geo_id"], o["partner_geo_id"], o["original_codes"]["element_code"]): o for o in view}
    imp = obs[("m49:854", "m49:384", "5610")]
    assert (imp["direction"], imp["measure"], imp["unit"]["code"]) == ("import", "quantity", "t")
    assert imp["record_type"] == "bilateral" and imp["commodity_id"] == "faostat_item:15"
    exp = obs[("m49:854", "m49:384", "5922")]
    assert (exp["direction"], exp["measure"], exp["status"], exp["numeric_value"]) == (
        "export",
        "value",
        "missing",
        None,
    )
    zero = obs[("m49:384", "m49:854", "5922")]
    assert (zero["status"], zero["numeric_value"], zero["raw_value"]) == ("observed", 0.0, "0.000000")
    assert obs[("m49:854", "m49:384", "5622")]["flags"] == ["E"]
    assert ("m49:854", "m49:854", "5910") in obs  # the self-pair is published as reported
    assert ("m49:384", "fao:206", "5610") in obs  # a historical partner keeps its own area
    for o in view:
        assert contracts.errors("trade-observation", o) == []
    skipped = {s["code"]: s["count"] for s in issues.report("fixture-0001", True)["skipped"]}
    assert skipped == {"trade_outside_scope": 2}
    assert (g.self_pair_rows, g.other_partner_rows) == (1, 1)


@pytest.mark.parametrize(
    ("bad", "code"),
    [
        (row("233", "999", "5610", "2024", "1"), "trade_partner_untyped"),
        (row("233", "5000", "5610", "2024", "1"), "trade_partner_not_area"),
        (row("5000", "233", "5610", "2024", "1"), "trade_area_unmapped"),
        (row("233", "107", "5610", "2024", "1", Unit="kg"), "unit_mismatch"),
        (row("233", "107", "5610", "2024", "1", Flag="Q"), "unreadable_value"),
        (row("233", "107", "5610", "2024", "1350.000000"), "trade_duplicate_grain"),
    ],
)
def test_bad_rows_are_errors(bad: dict[str, str], code: str) -> None:
    geos = {**GEOS, "5000": {"geo_id": "fao:5000", "geo_type": "aggregate"}}
    issues = Issues()
    trade.build_grain(
        [*GOOD, bad],
        source_release_id="faostat:TM:2025-12-23",
        scope=SCOPE,
        partner_types=TYPES,
        geographies={k: v for k, v in geos.items() if not (code == "trade_area_unmapped" and k == "5000")},
        units=UNITS,
        issues=issues,
    )
    assert code in errors(issues)


def test_aggregate_reporters_and_contradicting_types_are_errors() -> None:
    issues = Issues()
    trade.build_grain(
        [row("5000", "233", "5610", "2024", "1"), row("233", "206", "5610", "2024", "1")],
        source_release_id="faostat:TM:2025-12-23",
        scope=SCOPE,
        partner_types={**TYPES, "206": "country"},
        geographies=GEOS,
        units=UNITS,
        issues=issues,
    )
    assert {"trade_reporter_not_country", "trade_partner_type_mismatch"} <= set(errors(issues))


def test_shards_partition_by_commodity_reporter_and_decade_and_expand_back() -> None:
    g, issues = grain([*GOOD, row("233", "107", "5610", "2019", "7.000000")])
    files, entries = trade.shard_files(
        g,
        release_id="fixture-0001",
        synthetic=True,
        issues=issues,
        dumps=lambda o: json.dumps(o).encode(),
        sha256_bytes=lambda b: hashlib.sha256(b).hexdigest(),
    )
    assert issues.ok
    shards = sorted(p for p, f in files.items() if f[1] == "trade-shard")
    assert shards == [
        "trade/15/m49-384/2010-2019.json",
        "trade/15/m49-384/2020-2029.json",
        "trade/15/m49-854/2010-2019.json",
        "trade/15/m49-854/2020-2029.json",
    ]
    index = json.loads(files["index/trade/15.json"][2])
    assert contracts.errors("trade-index", index) == []
    assert {f["path"] for f in index["files"]} == set(shards)
    for f in index["files"]:
        body = files[f["path"]][2]
        assert (f["sha256"], f["bytes"]) == (hashlib.sha256(body).hexdigest(), len(body))
        shard = json.loads(body)
        assert contracts.errors("trade-shard", shard) == []
        for o in trade.expand_trade_shard(shard):
            assert o["reporter_geo_id"] == f["reporter_geo_id"]
            assert trade.compact_row(o) in shard["rows"]
    assert entries == [
        {
            "commodity_id": "faostat_item:15",
            "item_code": "15",
            "index": "index/trade/15.json",
            "reporters": 2,
            "partitions": 4,
            "rows": 7,
        }
    ]


def _total(geo: str, key: str, year: str, value: float | None, flag: str = "A") -> dict[str, Any]:
    return {
        "geo_id": geo,
        "period_id": year,
        "numeric_value": value,
        "flags": [flag],
        "_item": "15",
        "_key": key,
    }


def test_coverage_follows_ftn_and_reports_both_self_pair_rules() -> None:
    g, _ = grain(
        [
            row("233", "107", "5610", "2024", "90.0"),  # 90 of 100: 90 %
            row("233", "107", "5622", "2024", "60.0"),
            row("233", "233", "5622", "2024", "60.0"),  # self-pair: 60 or 120 of 100
            row("233", "233", "5910", "2024", "5.0"),  # only a self-pair
            row("107", "233", "5610", "2024", "5.0"),  # no TCL row
        ]
    )
    totals = [
        _total("m49:854", "iq", "2024", 100.0),
        _total("m49:854", "iv", "2024", 100.0),
        _total("m49:854", "eq", "2024", 50.0),
        _total("m49:854", "ev", "2024", 0.0),  # non-positive
        _total("fao:5000", "iq", "2024", 1e6),  # an aggregate: outside
        _total("m49:854", "iq", "2009", 1.0),  # before the first year
    ]
    out = trade.coverage(
        g,
        totals,
        totals_source_release_id="faostat:TCL:2026-07-24",
        first_year=2010,
        geo_types={"m49:854": "country", "m49:384": "country", "fao:5000": "aggregate"},
        geo_codes={"m49:854": "233", "m49:384": "107", "fao:5000": "5000"},
    )
    rules = {r["rule"]: r for r in out["rules"]}
    excl, incl = rules["self_pairs_excluded"], rules["self_pairs_included"]
    assert excl["counts"] == {
        "tcl_country_rows": 4,
        "tcl_null_or_nonpositive": 1,
        "positive_tcl_without_identified_tm": 1,
        "matched_positive_tcl": 2,
        "below_90": 1,
        "from_90_to_100": 1,
        "above_100": 0,
        "tm_keys_without_tcl_country_row": 1,
    }
    assert excl["median_coverage_pct"] == pytest.approx(75.0)  # 90 % and 60 %
    assert incl["counts"]["matched_positive_tcl"] == 3 and incl["counts"]["above_100"] == 1
    assert out["self_pair_rows"] == 2
    assert contracts.errors("validation-report", _report(trade_coverage=out)) == []


def _report(**blocks: Any) -> dict[str, Any]:
    return {
        "release_id": "fixture-0001",
        "synthetic": True,
        "errors": [],
        "warnings": [],
        "skipped": [],
        **blocks,
    }


# -- reconciliation reader ------------------------------------------------------------------------------


def _zip(tmp_path: Path, rows: list[dict[str, str]]) -> Path:
    buf = io.StringIO()
    w = csv.DictWriter(buf, COLUMNS, lineterminator="\r\n")
    w.writeheader()
    w.writerows(rows)
    path = tmp_path / "tm.zip"
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("TM_All_Data_(Normalized).csv", buf.getvalue())
    return path


def _source(tmp_path: Path, rows: list[dict[str, str]]) -> reconcile.TradeFile:
    return reconcile.TradeFile(
        _zip(tmp_path, rows),
        "TM_All_Data_(Normalized).csv",
        ArchiveLimits(),
        frozenset(SCOPE.items),
        frozenset(SCOPE.elements),
        2010,
        {k: v["geo_id"] for k, v in GEOS.items()},
    )


GEO_TYPES = {v["geo_id"]: v["geo_type"] for v in GEOS.values()}


def test_trade_reader_finds_no_mismatch_in_good_rows(tmp_path: Path) -> None:
    g, _ = grain(GOOD)
    out = reconcile.reconcile_trade(trade.GrainView(g), _source(tmp_path, GOOD), GEO_TYPES, seed=1)
    assert out["mismatches"] == 0 and out["examples"] == []
    assert out["population"] == out["sample_size"] == 6
    names = {s["stratum"] for s in out["strata"]}
    assert {
        "self_pair",
        "zero",
        "empty_cell",
        "partner_historical",
        "import_quantity",
        "export_value",
    } <= names
    assert contracts.errors("validation-report", _report(trade_reconciliation=out)) == []


@pytest.mark.parametrize(
    ("field", "value", "expect"),
    [
        ("raw_value", "1350", "raw_value published '1350'"),
        ("numeric_value", 1350.5, "numeric_value published 1350.5"),
        ("flags", ["E"], "flag published ['E']"),
        ("direction", "export", "direction published 'export'"),
        ("partner_geo_id", "m49:854", "partner published 'm49:854'"),
        ("period_id", "2023", "no source row"),
    ],
)
def test_trade_reader_catches_each_kind_of_mismatch(
    tmp_path: Path, field: str, value: Any, expect: str
) -> None:
    g, _ = grain(GOOD)
    published = list(trade.GrainView(g))
    i = next(
        i
        for i, o in enumerate(published)
        if o["original_codes"]["element_code"] == "5610"
        and o["partner_geo_id"] == "m49:384"
        and o["reporter_geo_id"] == "m49:854"
    )
    published[i] = {**published[i], field: value}
    out = reconcile.reconcile_trade(published, _source(tmp_path, GOOD), GEO_TYPES, seed=1)
    assert out["mismatches"] >= 1 and any(expect in e for e in out["examples"]), out["examples"]


def test_trade_reader_counts_every_row_in_scope(tmp_path: Path) -> None:
    g, _ = grain(GOOD)
    extra = [*GOOD, row("107", "233", "5910", "2024", "3.000000")]  # in the file, not published
    out = reconcile.reconcile_trade(trade.GrainView(g), _source(tmp_path, extra), GEO_TYPES, seed=1)
    assert any("row count: 7 TM rows in scope, 6 published" in e for e in out["examples"])


# -- the fixture release ----------------------------------------------------------------------------------


@pytest.fixture(scope="module")
def built(tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("releases")
    result = build_fixture_release(out, repository_commit="a" * 40)
    assert result.ok, result.report["errors"]
    return out / "fixture-0001"


def test_fixture_release_pins_trade_shards_through_the_index(built: Path) -> None:
    manifest = json.loads((built / "manifest.json").read_text(encoding="utf-8"))
    entry = json.loads((built / "entry.json").read_text(encoding="utf-8"))
    listed = {f["path"]: f for f in manifest["files"]}
    trade_shards = {p for p, f in listed.items() if f["schema"] == "trade-shard"}
    assert trade_shards and all(f["kind"] == "shard" for p, f in listed.items() if p in trade_shards)
    entry_paths = {f["path"] for f in entry["files"]}
    assert not trade_shards & entry_paths and "index/trade/15.json" in entry_paths
    assert manifest["trade"] == entry["trade"] and manifest["counts"]["trade_observations"] == 9
    pinned = set()
    for commodity in manifest["trade"]:
        index = json.loads((built / commodity["index"]).read_text(encoding="utf-8"))
        assert contracts.errors("trade-index", index) == []
        for f in index["files"]:
            body = (built / f["path"]).read_bytes()
            assert (hashlib.sha256(body).hexdigest(), len(body)) == (f["sha256"], f["bytes"])
            shard = json.loads(body)
            for o in trade.expand_trade_shard(shard):
                assert contracts.errors("trade-observation", o) == []
            pinned.add(f["path"])
    assert pinned == trade_shards
    report = json.loads((built / "validation.json").read_text(encoding="utf-8"))
    assert report["trade_reconciliation"]["mismatches"] == 0
    assert report["trade_reconciliation"]["population"] == 9
    assert report["trade_coverage"]["self_pair_rows"] == 1


def test_fixture_release_keeps_the_tcl_note(built: Path) -> None:
    shard = json.loads((built / "shards/faostat.tcl.15.5910/2020-2029.json").read_text(encoding="utf-8"))
    assert shard["notes"] == [[1, "Estimated data using trading partners database"]]


# -- regional sums (M3-08, P-TR-09) ------------------------------------------------------------------------

REGION_GEOS = {
    "233": {"geo_id": "m49:854", "geo_type": "country", "m49": "854"},  # Africa
    "107": {"geo_id": "m49:384", "geo_type": "country", "m49": "384"},  # Africa
    "68": {"geo_id": "m49:250", "geo_type": "country", "m49": "250"},  # Europe
    "259": {"geo_id": "m49:830", "geo_type": "country", "m49": "830"},  # no region in the config
    "206": {"geo_id": "fao:206", "geo_type": "historical", "m49": None},
}
REGION_TYPES = {code: g["geo_type"] for code, g in REGION_GEOS.items()}
REGIONS = partners.load().regions


def regional(rows: list[dict[str, str]], totals: list[dict[str, Any]]) -> tuple[dict[str, Any], Issues]:
    issues = Issues()
    g = trade.build_grain(
        rows,
        source_release_id="faostat:TM:2025-12-23",
        scope=SCOPE,
        partner_types=REGION_TYPES,
        geographies=REGION_GEOS,
        units=UNITS,
        issues=issues,
    )
    files, paths = trade.regional_files(
        g,
        totals,
        REGIONS,
        release_id="fixture-0001",
        synthetic=True,
        totals_source_release_id="faostat:TCL:2025-12-23",
        first_year=SCOPE.matrix_from_year,
        issues=issues,
        dumps=lambda d: json.dumps(d).encode(),
    )
    assert paths == {"15": "index/trade/15-regions.json"}
    kind, schema, body = files[paths["15"]]
    assert (kind, schema) == ("index", "trade-regions")
    return json.loads(body), issues


def total(geo: str, m49: str | None, key: str, year: str, value: float | None) -> dict[str, Any]:
    return {
        "geo_id": geo,
        "_m49": m49,
        "_geo_type": "country",
        "_item": "15",
        "_key": key,
        "period_id": year,
        "numeric_value": value,
    }


def test_the_config_names_five_regions_and_ftns_countries() -> None:
    assert sorted(REGIONS.labels) == ["002", "009", "019", "142", "150"]
    assert REGIONS.of("818") == "002" and REGIONS.of("250") == "150" and REGIONS.of("158") == "142"
    assert REGIONS.of("830") is None and REGIONS.of(None) is None


def test_regional_sums_keep_one_perspective_and_count_what_they_leave_out() -> None:
    rows = [
        row("233", "107", "5610", "2024", "1350"),  # Africa <- Africa
        row("107", "233", "5610", "2024", "50"),  # Africa <- Africa, a second reporter
        row("233", "68", "5610", "2024", "200"),  # Africa <- Europe
        row("68", "233", "5910", "2024", "180"),  # Europe -> Africa: its own perspective, a separate flow
        row("233", "233", "5610", "2024", "10"),  # self-pair: left out
        row("233", "107", "5622", "2024", ""),  # missing: left out, never zero
        row("107", "206", "5610", "2011", "4"),  # historical partner: left out
        row("233", "259", "5610", "2024", "7"),  # a partner with no region: left out, named
    ]
    totals = [
        total("m49:854", "854", "iq", "2024", 1600.0),
        total("m49:384", "384", "iq", "2024", None),  # no numeric total: not in the sum, not counted
        total("m49:250", "250", "eq", "2024", 900.0),
        total("m49:854", "854", "iq", "2005", 1.0),  # before the matrix scope
    ]
    doc, issues = regional(rows, totals)
    assert not contracts.errors("trade-regions", doc)
    flows = {
        (f["period_id"], f["direction"], f["reporter_region"], f["partner_region"]): f for f in doc["flows"]
    }
    assert flows[("2024", "import", "002", "002")]["value"] == 1400
    assert flows[("2024", "import", "002", "002")]["reporters"] == 2
    assert flows[("2024", "import", "002", "150")]["value"] == 200
    assert flows[("2024", "export", "150", "002")]["value"] == 180
    assert len(doc["flows"]) == 3
    assert doc["totals"] == [
        {
            "period_id": "2024",
            "direction": "export",
            "measure": "quantity",
            "region": "150",
            "value": 900.0,
            "reporters": 1,
            "matrix_reporters": 1,
        },
        {
            "period_id": "2024",
            "direction": "import",
            "measure": "quantity",
            "region": "002",
            "value": 1600.0,
            "reporters": 1,  # Côte d'Ivoire has no numeric total: not in the sum, not counted
            "matrix_reporters": 2,  # both report partners
        },
    ]
    assert doc["excluded"] == {
        "self_pair_rows": 1,
        "missing_value_rows": 1,
        "historical_partner_rows": 1,
        "no_region_rows": 1,
        "no_region_geo_ids": ["m49:830"],
    }
    warned = {w["code"] for w in issues.report("fixture-0001", True)["warnings"]}
    assert "trade_area_without_region" in warned


def test_negative_values_are_summed_and_counted_so_shares_can_be_withheld() -> None:
    rows = [row("233", "107", "5610", "2024", "-5"), row("233", "68", "5610", "2024", "20")]
    doc, _ = regional(rows, [])
    neg = {f["partner_region"]: f["negative_rows"] for f in doc["flows"]}
    assert neg == {"002": 1, "150": 0}
    # A region with partner rows and no national total still gets a row, with the total missing, not zero.
    assert doc["totals"] == [
        {
            "period_id": "2024",
            "direction": "import",
            "measure": "quantity",
            "region": "002",
            "value": None,
            "reporters": 0,
            "matrix_reporters": 1,
        }
    ]


# -- food-balance links (M3-09) ---------------------------------------------------------------------------


def test_food_balance_links_name_the_group_its_items_and_only_published_series() -> None:
    fb = partners.load().food_balances
    entries = [{"item_code": i} for i in ("27", "31", "886", "15")]
    published = {
        "faostat.fbs.2807.5511", "faostat.fbs.2807.5611", "faostat.fbs.2807.5911",
        "derived.import_dependency.fbs.2807", "faostat.tcl.15.5610",
    }  # fmt: skip
    assert trade.food_balance_links(entries, fb, published) == 2
    rice = entries[0]["food_balance"]
    assert rice == entries[1]["food_balance"]
    assert rice["group_code"] == "2807" and rice["items"] == ["27", "31"] and rice["note"] is None
    assert rice["series"] == {
        "production": "faostat.fbs.2807.5511",
        "imports": "faostat.fbs.2807.5611",
        "exports": "faostat.fbs.2807.5911",
        "import_dependency": "derived.import_dependency.fbs.2807",
    }
    butter = entries[2]["food_balance"]
    assert butter["group_code"] is None and butter["series"] == {} and "Butter" in butter["note"]["en"]
    assert entries[3]["food_balance"] == {"group_code": "2511", "items": ["15"], "series": {}, "note": None}


def test_no_food_balance_link_without_fbs_series() -> None:
    entries = [{"item_code": "15"}]
    assert trade.food_balance_links(entries, partners.load().food_balances, {"faostat.tcl.15.5610"}) == 0
    assert "food_balance" not in entries[0]


def test_production_links_same_item_related_items_and_none() -> None:
    links = partners.load().production_links
    entries = [{"item_code": i} for i in ("15", "31", "257", "870", "886", "656")]
    published = {"faostat.qcl.15.5510", "faostat.qcl.27.5510", "faostat.qcl.15.5312", "faostat.tcl.15.5610"}
    issues = Issues()
    trade.production_links(entries, links, published, issues)
    assert not issues.errors
    by = {e["item_code"]: e["production"] for e in entries}
    assert by["15"] == {"relation": "same", "items": ["15"], "note": None}
    assert (
        by["31"]["relation"] == "related"
        and by["31"]["items"] == ["27"]
        and "paddy" in by["31"]["note"]["en"]
    )
    # Oil palm fruit (254) is not published here, so palm oil has no production to read beside it.
    assert by["257"]["relation"] == "none" and by["257"]["items"] == [] and by["257"]["note"] is not None
    assert by["870"]["relation"] == "none" and "with the bone" in by["870"]["note"]["en"]
    assert by["886"] == {"relation": "none", "items": [], "note": by["886"]["note"]} and by["886"]["note"]
    # Not reviewed and not published: no production, and no note.
    assert by["656"] == {"relation": "none", "items": [], "note": None}


def test_a_reviewed_production_link_for_an_item_published_under_its_own_code_is_an_error() -> None:
    entries = [{"item_code": "886"}]
    issues = Issues()
    trade.production_links(entries, partners.load().production_links, {"faostat.qcl.886.5510"}, issues)
    assert list(issues.errors) == ["production_link_stale"]
    assert entries[0]["production"]["relation"] == "same"
