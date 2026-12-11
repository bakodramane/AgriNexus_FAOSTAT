"""Release entry, series indexes, and per-area latest values (M3-02, ADR 0006)."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import pytest

from agrinexus import contracts, indexes
from agrinexus.release import expand_shard, verify_release

PERIODS = {
    "2019": {"start": "2019-01-01", "end": "2019-12-31"},
    "2020": {"start": "2020-01-01", "end": "2020-12-31"},
    "2018-2020": {"start": "2018-01-01", "end": "2020-12-31"},
    "2020-2022": {"start": "2020-01-01", "end": "2022-12-31"},
}


def _row(
    geo: str, period: str, value: float | None, *, dims: dict[str, str] | None = None, ref: str = "r"
) -> list:
    status = "observed" if value is not None else "missing"
    return [
        geo, period, None if value is None else str(value), value, status, None, None, [], None, None, None,
        None, dims or {}, "faostat:QCL:2026-01", ref, None,
    ]  # fmt: skip


def _shard(sid: str, start: str, rows: list[list[Any]], quals: list[list[Any]] | None = None):
    entry = {"series_id": sid, "period_start": start, "path": f"shards/{sid}/{start[:4]}.json"}
    return entry, {"series_id": sid, "rows": rows, **({"bound_qualifiers": quals} if quals else {})}


def _sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def test_latest_rule_matches_the_app():
    # Later start wins; on the same start the later end wins; a tie keeps the first row; rows with
    # dimensions and a missing value are not skipped for being missing (missing is a status, not zero).
    shards = [
        _shard("s.a", "2010-01-01", [_row("m49:1", "2019", 1.0)]),
        _shard(
            "s.a",
            "2020-01-01",
            [
                _row("m49:1", "2020", 2.0, ref="first"),
                _row("m49:1", "2020", 3.0, ref="second"),
                _row("m49:1", "2020-2022", None),
                _row("m49:2", "2020", 5.0, dims={"sex": "female"}),
            ],
        ),
    ]
    got = indexes.latest_rows(shards, PERIODS)
    assert got["m49:1"]["s.a"][0][1] == "2020-2022"  # same start, later end, even though missing
    assert "m49:2" not in got  # only a row with dimensions
    pair = [_row("m49:1", "2020", 2.0, ref="first"), _row("m49:1", "2020", 3.0, ref="second")]
    tie = indexes.latest_rows([_shard("s.b", "2020-01-01", pair)], PERIODS)
    assert tie["m49:1"]["s.b"][0][14] == "first"
    # Shards are read oldest first whatever order they come in.
    newer = _shard("s.a", "2020-01-01", [_row("m49:1", "2020", 2.0)])
    rev = indexes.latest_rows([newer, shards[0]], PERIODS)
    assert rev["m49:1"]["s.a"][0][1] == "2020"


def test_area_document_keeps_bound_qualifiers_on_the_right_row():
    q_row = _row("m49:1", "2020", 7.0)
    shards = [
        _shard("s.b", "2020-01-01", [_row("m49:9", "2020", 1.0), q_row], quals=[[1, "lower", "<", 2.5]]),
        _shard("s.a", "2020-01-01", [_row("m49:1", "2020", 1.0)]),
    ]
    latest = indexes.latest_rows(shards, PERIODS)
    doc = indexes.area_latest_document("fixture-0001", True, "m49:1", latest["m49:1"])
    assert doc["series_ids"] == ["s.a", "s.b"]
    assert doc["bound_qualifiers"] == [[1, "lower", "<", 2.5]]
    assert contracts.errors("area-latest", {**doc, "series_ids": ["fixture.a.1", "fixture.b.1"]}) == []


def test_area_document_keeps_notes_on_the_right_row():
    # 1.10.0 (M3-04): the source row's note follows its row into the area file.
    note = "Estimated data using trading partners database"
    shard = _shard("s.b", "2020-01-01", [_row("m49:9", "2020", 1.0), _row("m49:1", "2020", 7.0)])
    shard[1]["notes"] = [[1, note]]
    latest = indexes.latest_rows([shard, _shard("s.a", "2020-01-01", [_row("m49:1", "2020", 1.0)])], PERIODS)
    doc = indexes.area_latest_document("fixture-0001", True, "m49:1", latest["m49:1"])
    assert doc["notes"] == [[1, note]]
    assert "notes" not in indexes.area_latest_document("fixture-0001", True, "m49:9", latest["m49:9"])
    assert expand_shard(shard[1])[1]["source_note"] == note
    assert "source_note" not in expand_shard(shard[1])[0]


def test_paths_are_safe_and_refuse_collisions():
    assert indexes.series_index_path("faostat.fs.210091F.6121") == "index/series/faostat.fs.210091f.6121.json"
    assert indexes.area_path("m49:854") == "index/latest/m49/854.json"
    with pytest.raises(indexes.IndexPathError):
        indexes._safe("index/latest/../x.json")
    shards = [_shard("s.a", "2020-01-01", [_row("fao:Ab", "2020", 1.0), _row("fao:aB", "2020", 2.0)])]
    files = {e["path"]: ("shard", "shard", b"{}") for e, _ in shards}
    with pytest.raises(indexes.IndexPathError, match="two areas"):
        indexes.build_indexes(
            "fixture-0001", True, files, shards, PERIODS, lambda o: json.dumps(o).encode(), _sha
        )


def _fixture(tmp_path: Path) -> Path:
    from agrinexus.inputs import build_fixture_release

    assert build_fixture_release(tmp_path).status == "written"
    return tmp_path / "fixture-0001"


def _read(base: Path, path: str) -> Any:
    return json.loads((base / path).read_text(encoding="utf-8"))


def test_fixture_release_entry_pins_everything_but_the_shards(tmp_path):
    base = _fixture(tmp_path)
    assert verify_release(base) == []
    manifest = _read(base, "manifest.json")
    pointer = json.loads((tmp_path / "current.json").read_text(encoding="utf-8"))
    entry_bytes = (base / "entry.json").read_bytes()
    assert pointer["entry"] == "fixture-0001/entry.json"
    assert pointer["entry_sha256"] == _sha(entry_bytes)
    assert contracts.errors("release-pointer", pointer) == []
    entry = json.loads(entry_bytes)
    assert (manifest["scope"], entry["scope"]) == ("complete", "entry")
    # Every field the two share is identical; only the file list differs.
    assert {k: v for k, v in entry.items() if k not in ("scope", "files")} == {
        k: v for k, v in manifest.items() if k not in ("scope", "files")
    }
    in_manifest = {f["path"]: f for f in manifest["files"]}
    assert all(in_manifest[f["path"]] == f for f in entry["files"])
    assert {f["path"] for f in entry["files"]} == {
        p for p, f in in_manifest.items() if f["kind"] != "shard" and p != "entry.json"
    }
    assert in_manifest["entry.json"]["sha256"] == _sha(entry_bytes)
    assert len(entry_bytes) < len((base / "manifest.json").read_bytes())


def test_fixture_release_series_indexes_pin_every_shard(tmp_path):
    base = _fixture(tmp_path)
    manifest = _read(base, "manifest.json")
    entry_files = {f["path"]: f for f in _read(base, "entry.json")["files"]}
    shard_files = {f["path"]: f for f in manifest["files"] if f["schema"] == "shard"}
    pinned: dict[str, dict[str, Any]] = {}
    for sid in sorted({s["series_id"] for s in manifest["shards"]}):
        path = indexes.series_index_path(sid)
        body = (base / path).read_bytes()
        assert entry_files[path]["sha256"] == _sha(body)
        doc = json.loads(body)
        assert contracts.errors("series-index", doc) == []
        assert (doc["release_id"], doc["series_id"]) == ("fixture-0001", sid)
        for f in doc["files"]:
            assert f["path"] not in pinned
            pinned[f["path"]] = f
    assert pinned == shard_files


def test_fixture_release_latest_values_equal_a_recomputation_from_the_shards(tmp_path):
    base = _fixture(tmp_path)
    manifest = _read(base, "manifest.json")
    periods = {p["period_id"]: p for p in _read(base, "catalogue/periods.json")}
    # Independent of indexes.latest_rows: expand every observation, then pick by sorting.
    expected: dict[str, dict[str, dict[str, Any]]] = {}
    for entry in sorted(manifest["shards"], key=lambda e: e["period_start"]):
        for order, o in enumerate(expand_shard(_read(base, entry["path"]))):
            if o["dimensions"]:
                continue
            p = periods[o["period_id"]]
            key = (p["start"], p["end"])
            cur = expected.setdefault(o["geo_id"], {}).get(o["series_id"])
            if cur is None or key > cur["_key"]:
                expected[o["geo_id"]][o["series_id"]] = {**o, "_key": key, "_order": order}
    latest = _read(base, "index/latest.json")
    assert contracts.errors("latest-index", latest) == []
    assert [a["geo_id"] for a in latest["areas"]] == sorted(expected)
    entry_files = {f["path"]: f for f in _read(base, "entry.json")["files"]}
    assert entry_files["index/latest.json"]["sha256"] == _sha((base / "index/latest.json").read_bytes())
    for area in latest["areas"]:
        body = (base / area["path"]).read_bytes()
        assert (area["sha256"], area["bytes"]) == (_sha(body), len(body))
        doc = json.loads(body)
        assert contracts.errors("area-latest", doc) == []
        got = {}
        for sid, o in zip(doc["series_ids"], expand_shard({**doc, "series_id": "x"}), strict=True):
            got[sid] = {**o, "series_id": sid}
        want = {
            sid: {k: v for k, v in o.items() if not k.startswith("_")}
            for sid, o in expected[area["geo_id"]].items()
        }
        assert got == want, area["geo_id"]
