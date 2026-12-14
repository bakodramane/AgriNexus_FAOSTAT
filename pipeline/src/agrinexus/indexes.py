"""Release entry, per-series shard indexes, and per-area latest values (M3-02, ADR 0006, contracts 1.9.0).

The manifest lists every file of a release. Its shard hashes are most of its bytes, and every page used
to load it before anything else. The release builder therefore also writes:

    entry.json                        the manifest's shape, ``scope: "entry"``: every file but the shards
    index/series/<series_id, lower case>.json   SeriesIndex: one series' shard files with their hashes
    index/latest.json                 LatestIndex: the per-area files below with their hashes
    index/latest/<namespace>/<code>.json        AreaLatest: the latest observation of each series

The pointer pins the entry; the entry pins the indexes; the indexes pin the shards and area files. The
manifest stays complete and lists all of them.

The latest observation of a series for an area follows the app's rule (``src/core/statistics/latest.ts``,
``latestObservation``, ``fixedDimensions``, ``matchesFixedDimensions``) over all of the series' shards,
oldest shard first and rows in file order: a row belongs when its dimensions exactly equal the series'
single-valued fixed dimensions (empty when the series has none; series with a multi-valued dimension stay
out of area files, contracts 1.15.0); a row replaces the current one only if its period starts later, or
starts at the same time and ends later. ``tests/unit/data/release-latest.test.ts`` checks the result
against the app's own function.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from typing import Any

from . import contracts

SAFE_PATH = re.compile(r"^(?!.*\.\.)[a-z0-9][a-z0-9._/-]*\.json$")
ENTRY_PATH = "entry.json"
LATEST_INDEX_PATH = "index/latest.json"
_GEO_COL = contracts.SHARD_COLUMNS.index("geo_id")
_PERIOD_COL = contracts.SHARD_COLUMNS.index("period_id")
_DIMENSIONS_COL = contracts.SHARD_COLUMNS.index("dimensions")

# path -> (kind, schema, bytes), as the release builder collects files.
Files = dict[str, tuple[str, str, bytes]]


class IndexPathError(ValueError):
    """A path the indexes would need cannot be made safe or unique."""


def series_index_path(series_id: str) -> str:
    """Where a series' shard index lives; the app derives the same path from the series id."""
    return f"index/series/{series_id.lower()}.json"


def area_path(geo_id: str) -> str:
    namespace, code = geo_id.split(":", 1)
    return f"index/latest/{namespace}/{code.lower()}.json"


def _safe(path: str) -> str:
    if not SAFE_PATH.match(path):
        raise IndexPathError(f"unsafe index path {path}")
    return path


Latest = tuple[list[Any], list[list[Any]], str | None]  # row, bound qualifiers, note


def fixed_dimensions(series: Mapping[str, Any] | None) -> dict[str, str] | None:
    """Single-valued dimensions fixed on the series itself (M5-02, contracts 1.15.0).

    Returns ``{}`` when the series has no dimensions, ``{name: value, ...}`` when every dimension has
    exactly one value, and ``None`` when any dimension has several values (or none), so breakdown series
    stay out of per-area latest files.
    """
    dims = (series or {}).get("dimensions") or []
    if not dims:
        return {}
    fixed: dict[str, str] = {}
    for d in dims:
        values = d.get("values") or []
        if len(values) != 1:
            return None
        fixed[str(d["name"])] = str(values[0])
    return fixed


def latest_rows(
    shards: Iterable[tuple[Mapping[str, Any], Mapping[str, Any]]],
    periods: Mapping[str, Mapping[str, Any]],
    series: Mapping[str, Mapping[str, Any]] | None = None,
) -> dict[str, dict[str, Latest]]:
    """geo_id -> series_id -> (row, bound qualifiers [side, comparator, bound], note) by the app's rule."""
    by_series: dict[str, list[tuple[Mapping[str, Any], Mapping[str, Any]]]] = {}
    for entry, shard in shards:
        by_series.setdefault(entry["series_id"], []).append((entry, shard))
    series_map = series or {}
    out: dict[str, dict[str, Latest]] = {}
    for sid in sorted(by_series):
        expected_dims = fixed_dimensions(series_map.get(sid))
        if expected_dims is None:
            continue
        best: dict[str, tuple[str, str, list[Any], list[list[Any]], str | None]] = {}
        for _, shard in sorted(by_series[sid], key=lambda es: es[0]["period_start"]):
            quals: dict[int, list[list[Any]]] = {}
            for i, side, comparator, bound in shard.get("bound_qualifiers", []):
                quals.setdefault(i, []).append([side, comparator, bound])
            notes = {i: note for i, note in shard.get("notes", [])}
            for i, row in enumerate(shard["rows"]):
                actual_dims = row[_DIMENSIONS_COL] or {}
                if actual_dims != expected_dims:
                    continue
                period = periods.get(row[_PERIOD_COL])
                if period is None:
                    continue
                geo = row[_GEO_COL]
                start, end = period["start"], period["end"]
                cur = best.get(geo)
                if cur is None or start > cur[0] or (start == cur[0] and end > cur[1]):
                    best[geo] = (start, end, row, quals.get(i, []), notes.get(i))
        for geo, (_, _, row, q, note) in best.items():
            out.setdefault(geo, {})[sid] = (list(row), q, note)
    return out


def area_latest_document(
    release_id: str, synthetic: bool, geo_id: str, by_series: Mapping[str, Latest]
) -> dict[str, Any]:
    series_ids = sorted(by_series)
    rows = [by_series[sid][0] for sid in series_ids]
    bound_qualifiers = [[i, *q] for i, sid in enumerate(series_ids) for q in by_series[sid][1]]
    notes = [[i, by_series[sid][2]] for i, sid in enumerate(series_ids) if by_series[sid][2]]
    return {
        "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
        "release_id": release_id,
        "synthetic": synthetic,
        "geo_id": geo_id,
        "columns": list(contracts.SHARD_COLUMNS),
        "series_ids": series_ids,
        "rows": rows,
        **({"bound_qualifiers": bound_qualifiers} if bound_qualifiers else {}),
        **({"notes": notes} if notes else {}),
    }


def build_indexes(
    release_id: str,
    synthetic: bool,
    files: Files,
    shards: Sequence[tuple[Mapping[str, Any], Mapping[str, Any]]],
    periods: Mapping[str, Mapping[str, Any]],
    dumps: Any,
    sha256_bytes: Any,
    series: Mapping[str, Mapping[str, Any]] | None = None,
) -> Files:
    """The series indexes, the per-area files, and the latest index, each validated against its contract."""
    out: Files = {}
    by_series: dict[str, list[Mapping[str, Any]]] = {}
    for entry, _ in shards:
        by_series.setdefault(entry["series_id"], []).append(entry)
    for sid in sorted(by_series):
        path = _safe(series_index_path(sid))
        if path in out:
            raise IndexPathError(f"two series share the index path {path}")
        doc = {
            "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
            "release_id": release_id,
            "synthetic": synthetic,
            "series_id": sid,
            "files": [_file_entry(e["path"], files[e["path"]], sha256_bytes) for e in by_series[sid]],
        }
        contracts.validate("series-index", doc)
        out[path] = ("index", "series-index", dumps(doc))

    areas = []
    for geo_id, by in sorted(latest_rows(shards, periods, series).items()):
        path = _safe(area_path(geo_id))
        if path in out:
            raise IndexPathError(f"two areas share the latest-value path {path}")
        doc = area_latest_document(release_id, synthetic, geo_id, by)
        contracts.validate("area-latest", doc)
        body = dumps(doc)
        out[path] = ("index", "area-latest", body)
        areas.append({"geo_id": geo_id, "path": path, "sha256": sha256_bytes(body), "bytes": len(body)})
    latest = {
        "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
        "release_id": release_id,
        "synthetic": synthetic,
        "areas": areas,
    }
    contracts.validate("latest-index", latest)
    out[LATEST_INDEX_PATH] = ("index", "latest-index", dumps(latest))
    return out


def _file_entry(path: str, file: tuple[str, str, bytes], sha256_bytes: Any) -> dict[str, Any]:
    kind, schema, body = file
    return {"path": path, "kind": kind, "schema": schema, "sha256": sha256_bytes(body), "bytes": len(body)}


def file_entries(files: Files, sha256_bytes: Any, *, shards: bool) -> list[dict[str, Any]]:
    """Manifest file entries, sorted by path; without the shards for the entry."""
    return [_file_entry(p, f, sha256_bytes) for p, f in sorted(files.items()) if shards or f[0] != "shard"]
