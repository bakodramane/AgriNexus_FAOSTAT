"""Published bounds (M2-04, R-DATA-05, R-STAT-01): FIES confidence-interval rows attach to their value.

Rows mirror the FS layout of the 2026-11-23 edition (synthetic values): value element 6121 with bound
elements 61211 (lower) and 61212 (upper) on the same item, area, and three-year period.
"""

from __future__ import annotations

import copy
import csv
import io
import zipfile
from pathlib import Path
from typing import Any

import polars as pl
import pytest
from test_harmonise import GEOS, SERIES

from agrinexus import contracts, reconcile
from agrinexus.archive import ArchiveLimits
from agrinexus.harmonise import Issues, harmonise, series_defs
from agrinexus.release import expand_shard, shard_bound_qualifiers, shard_rows

SRID = "faostat:FS:2026-11-23_000000000000"
SID = "faostat.fs.210091.6121"
COLUMNS = ["Area Code", "Item Code", "Element Code", "Year Code", "Year", "Unit", "Value", "Flag"]


def _series(**bounds: Any) -> dict[Any, Any]:
    base = copy.deepcopy(next(iter(SERIES.values())).record)
    base.update(
        series_id=SID,
        domain="FS",
        item={"code": "210091", "label": {"en": "x", "fr": "x"}, "taxonomy": "faostat_item"},
        element={"code": "6121", "label": {"en": "x", "fr": "x"}},
        source_unit="%",
        period_frequency="multi_year",
        uncertainty_type=bounds.get("type", "confidence_interval"),
        bounds={"lower": "61211", "upper": "61212", "type": "confidence_interval", **bounds},
    )
    return series_defs({"series": [base]})


def _triple(value: str, lower: str | None, upper: str | None, flag: str = "E", **row: str) -> list[dict]:
    base = {
        "Area Code": "233",
        "Item Code": "210091",
        "Year Code": "20232025",
        "Year": "2023-2025",
        "Unit": "%",
        "Flag": flag,
        **row,
    }
    out = [{**base, "Element Code": "6121", "Value": value}]
    if lower is not None:
        out.append({**base, "Element Code": "61211", "Value": lower})
    if upper is not None:
        out.append({**base, "Element Code": "61212", "Value": upper})
    return out


def run(*rows: dict[str, str], series: dict[Any, Any] | None = None) -> tuple[list[dict], Issues]:
    issues = Issues()
    df = pl.DataFrame(list(rows), schema=dict.fromkeys(COLUMNS, pl.String))
    h = harmonise(df, "FS", SRID, series or _series(), GEOS, issues)
    return h.observations, issues


def codes(issues: Issues) -> dict[str, int]:
    return {k: g.count for k, g in issues.errors.items()}


def test_bounds_attach_to_their_value_with_their_type() -> None:
    obs, issues = run(*_triple("41.2", "38.7", "43.8"))
    assert issues.ok and not issues.skipped
    [o] = obs
    assert (o["numeric_value"], o["lower_bound"], o["upper_bound"]) == (41.2, 38.7, 43.8)
    # The level is not stated by FAOSTAT (element label "Confidence interval: Lower bound"): never assumed.
    assert o["uncertainty"] == {"type": "confidence_interval", "level": None}
    assert "bound_qualifiers" not in o
    assert o["source_row_ref"] == "FS:233:210091:6121:20232025"
    assert contracts.errors("observation", o) == []


def test_a_stated_level_is_carried() -> None:
    obs, _ = run(*_triple("41.2", "38.7", "43.8"), series=_series(level=0.95))
    assert obs[0]["uncertainty"] == {"type": "confidence_interval", "level": 0.95}


def test_empty_bounds_on_an_empty_value_publish_no_interval() -> None:
    """FS 2026-11-23: 6,477 triples are empty in all three cells (flags O and Q)."""
    obs, issues = run(*_triple("", "", "", flag="Q"))
    assert issues.ok
    [o] = obs
    assert o["status"] == "suppressed"
    assert (o["lower_bound"], o["upper_bound"], o["uncertainty"]) == (None, None, None)
    assert contracts.errors("observation", o) == []


@pytest.mark.parametrize(
    ("value", "lower", "upper", "want"),
    [
        # FS 2026-11-23 shapes: a censored lower bound under a number, all three censored, and a
        # censored value and lower bound under a numeric upper bound.
        ("0.9", "<0.5", "1.4", (None, 1.4, {"lower": {"comparator": "<", "bound": 0.5}, "upper": None})),
        (
            "<0.5",
            "<0.5",
            "<0.5",
            (
                None,
                None,
                {"lower": {"comparator": "<", "bound": 0.5}, "upper": {"comparator": "<", "bound": 0.5}},
            ),
        ),
        ("<0.5", "<0.5", "0.7", (None, 0.7, {"lower": {"comparator": "<", "bound": 0.5}, "upper": None})),
    ],
)
def test_censored_bounds_keep_their_qualifier_and_no_invented_number(
    value: str, lower: str, upper: str, want: tuple
) -> None:
    obs, issues = run(*_triple(value, lower, upper))
    assert issues.ok
    [o] = obs
    assert (o["lower_bound"], o["upper_bound"], o["bound_qualifiers"]) == want
    assert o["uncertainty"] == {"type": "confidence_interval", "level": None}
    assert contracts.errors("observation", o) == []


def test_censored_bounds_survive_the_shard_round_trip() -> None:
    obs, _ = run(*_triple("0.9", "<0.5", "1.4"), *_triple("41.2", "38.7", "43.8", **{"Area Code": "107"}))
    quals = shard_bound_qualifiers(obs)
    assert quals == [[0, "lower", "<", 0.5]]
    shard = {"series_id": SID, "rows": shard_rows(obs), "bound_qualifiers": quals}
    assert expand_shard(shard) == obs


def test_a_bound_with_no_counterpart_is_an_error() -> None:
    rows = _triple("41.2", "38.7", "43.8")
    obs, issues = run(*rows[1:])  # bound rows without their value row
    assert obs == []
    assert codes(issues) == {"bound_without_value": 2}


@pytest.mark.parametrize(
    ("rows", "code"),
    [
        (_triple("41.2", "38.7", None), "bound_row_missing"),
        (_triple("41.2", None, None), "bound_row_missing"),
        (_triple("41.2", "38.7", ""), "half_bound"),
        (_triple("", "38.7", "43.8", flag="O"), "bounds_without_value"),
        (_triple("41.2", "43.8", "38.7"), "bounds_out_of_order"),
        (_triple("50.0", "38.7", "43.8"), "bounds_out_of_order"),
        (_triple("41.2", "38.7", "abc"), "unreadable_bound"),
    ],
)
def test_broken_bounds_are_errors(rows: list[dict], code: str) -> None:
    obs, issues = run(*rows)
    assert obs == []
    assert codes(issues) == {code: 1}


def test_a_bound_with_another_flag_or_unit_is_an_error() -> None:
    rows = _triple("41.2", "38.7", "43.8")
    rows[1]["Flag"] = "A"
    _, issues = run(*rows)
    assert codes(issues) == {"bound_flag_differs": 1}
    rows = _triple("41.2", "38.7", "43.8")
    rows[2]["Unit"] = "million No"
    _, issues = run(*rows)
    assert codes(issues) == {"unit_mismatch": 1}


def test_a_repeated_bound_row_is_an_error() -> None:
    rows = _triple("41.2", "38.7", "43.8")
    _, issues = run(*rows, rows[1])
    assert "duplicate_bound" in codes(issues)


def test_bounds_of_dropped_rows_are_dropped_with_them() -> None:
    """An area outside the geography table drops its value row with a warning; its bounds go too."""
    obs, issues = run(*_triple("41.2", "38.7", "43.8", **{"Area Code": "99999"}))
    assert obs == [] and issues.ok
    assert set(issues.warnings) == {"unmapped_area"}


def test_a_bound_never_appears_without_its_type() -> None:
    base = {**copy.deepcopy(next(iter(_series().values())).record), "source_unit": "%"}
    base["bounds"] = {"lower": "61211", "upper": "61212", "type": "confidence_interval"}
    base["uncertainty_type"] = None
    with pytest.raises(ValueError, match="a bound never appears without its type"):
        series_defs({"series": [base]})
    base.pop("bounds")
    base["uncertainty_type"] = "confidence_interval"
    with pytest.raises(ValueError, match="a bound never appears without its type"):
        series_defs({"series": [base]})


def test_a_bound_element_must_differ_from_the_value_element() -> None:
    base = {**copy.deepcopy(next(iter(_series().values())).record), "source_unit": "%"}
    base["bounds"] = {"lower": "6121", "upper": "61212", "type": "confidence_interval"}
    with pytest.raises(ValueError, match="bound elements must differ"):
        series_defs({"series": [base]})


# -- reconciliation: bound rows re-read by the independent reader ---------------------------------------


def _zip(tmp: Path, rows: list[dict[str, str]]) -> Path:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLUMNS, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    path = tmp / "fs.zip"
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("FS.csv", buf.getvalue())
    return path


ROWS = [
    *_triple("41.2", "38.7", "43.8"),
    *_triple("0.9", "<0.5", "1.4", **{"Area Code": "107"}),
    *_triple("", "", "", flag="Q", **{"Year Code": "20222024", "Year": "2022-2024"}),
]


def _reconcile(tmp: Path, published: list[dict], rows: list[dict] = ROWS) -> dict[str, Any]:
    src = reconcile.SourceFile(
        "FS",
        _zip(tmp, rows),
        "FS.csv",
        ArchiveLimits(),
        {("210091", "6121", ()): (SID, "%")},
        {"233": "m49:854", "107": "m49:384"},
        {},
        {("210091", "61211", ()): ("6121", "lower"), ("210091", "61212", ()): ("6121", "upper")},
    )
    return reconcile.reconcile(published, [src], {"m49:854": "country", "m49:384": "country"}, seed=1)


def test_reconciliation_reads_bounds_itself(tmp_path: Path) -> None:
    published, issues = run(*ROWS)
    assert issues.ok and len(published) == 3
    out = _reconcile(tmp_path, published)
    assert out["mismatches"] == 0, out["examples"]
    names = {s["stratum"]: s["population"] for s in out["strata"]}
    assert names["bounds"] == 2 and names["bounds_censored"] == 1
    assert {"lower_bound", "upper_bound", "bound_row_count"} <= set(out["checked_fields"])


@pytest.mark.parametrize(
    ("index", "change", "expect"),
    [
        (0, {"lower_bound": 38.8}, "lower_bound published"),
        (1, {"bound_qualifiers": {"lower": {"comparator": "<", "bound": 0.4}, "upper": None}}, "lower_bound"),
        (1, {"lower_bound": 0.0, "bound_qualifiers": None}, "lower_bound published (0.0"),
        (2, {"uncertainty": {"type": "confidence_interval", "level": None}}, "uncertainty published"),
    ],
)
def test_reconciliation_catches_a_changed_bound(
    tmp_path: Path, index: int, change: dict[str, Any], expect: str
) -> None:
    published, _ = run(*ROWS)
    published[index].update(change)
    out = _reconcile(tmp_path, published)
    assert out["mismatches"] >= 1 and any(expect in e for e in out["examples"]), out["examples"]


def test_reconciliation_counts_bound_rows(tmp_path: Path) -> None:
    published, _ = run(*ROWS)
    extra = _triple("9.9", "9.0", "10.8", **{"Year Code": "20212023", "Year": "2021-2023"})[1:]
    out = _reconcile(tmp_path, published, ROWS + extra)
    assert any(e.startswith("bound row count: 8 source bound rows, 3 published") for e in out["examples"])


def test_shard_paths_are_lower_case_and_case_collisions_are_refused() -> None:
    """FIES by sex has upper-case item codes (210091F); manifest paths allow lower case only."""
    from agrinexus.harmonise import Harmonised
    from agrinexus.release import _shards

    obs, _ = run(*_triple("41.2", "38.7", "43.8"))
    o = {**obs[0], "series_id": "faostat.fs.210091F.6121"}
    h = Harmonised(observations=[o], periods={"2023-2025": {"start": "2023-01-01"}})
    issues = Issues()
    [(entry, shard)] = _shards(h, "r-1", True, issues)
    assert entry["path"] == "shards/faostat.fs.210091f.6121/2020-2029.json"
    assert shard["series_id"] == entry["series_id"] == "faostat.fs.210091F.6121"
    h.observations.append({**o, "series_id": "faostat.fs.210091f.6121"})
    issues = Issues()
    _shards(h, "r-1", True, issues)
    assert "shard_path_collision" in issues.errors
