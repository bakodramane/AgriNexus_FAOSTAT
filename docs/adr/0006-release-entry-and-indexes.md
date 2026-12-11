# ADR 0006 — A small release entry, per-series shard indexes, and a per-area latest-value index

- **Status:** Accepted (M3-02, 11 December 2026)
- **Requirements:** R-PERF (BUILD_BRIEF 9.1), R-REL-01, R-REL-03, R-PROF-02; ADR 0005 remedies 2 and 3
- **Evidence:** `docs/PERFORMANCE.md` (M3-02 section), decisions D-84 to D-86

## Context

Every page loads `current.json`, then the release manifest, before it can ask for anything else. The manifest lists every file of the release with its SHA-256 and size, and every shard with its series and period range. On `2026-12-agri-fs-7` (167 series, 1,018 shards) it is 553 KiB raw and 70 KiB compressed:

| Part of the manifest | Compressed |
|---|---|
| `files`: 1,026 entries, almost all shards, each with a 64-character hash | 50.7 KiB |
| `shards`: 1,018 entries (series, path, period range, rows) | 14.1 KiB |
| `coverage`, `sources`, `licences`, titles, build, counts | about 5 KiB |

The hashes are the bulk, and they compress poorly. A page needs the hashes of the shards it reads, which for a map is one series.

The country profile shows the latest value of about 50 series for one area. It reads each series' newest shard and, where the area has no value there, every older shard of that series. For Burkina Faso that is 1,147 KiB of data and a cold mid-tier p50 of 8.4 s (ADR 0005).

## Decision

- **A release entry (`entry.json`).** The release builder writes a second, smaller document with the manifest's shape. It keeps everything every page needs: release, synthetic flag, titles, disclaimer, build, upstreams, sources, licences, counts, validation, coverage, and the shard list (series, path, period range, rows; no hashes). Its `files` lists the catalogues, the boundaries, the validation report, and the index files, each with its hash and size. It does not list the shards. `scope: "entry"` marks it. `current.json` names the entry and its hash (`entry`, `entry_sha256`) beside the manifest.
- **The manifest stays complete.** `manifest.json` (`scope: "complete"`) still lists every file, the entry and the indexes included, so an audit, a mirror, or `check:dist` reads one list. The app no longer loads it when the pointer names an entry.
- **Per-series shard indexes (`index/series/<series_id>.json`).** Each lists its series' shard files with their hashes and sizes. The entry pins each index by hash. The app fetches a series' index in parallel with that series' first shard, and checks the shard against the index before parsing it. The index therefore adds no round trip to the first map.
- **A per-area latest-value index.** `index/latest/<geo>.json` holds, for one area, the latest observation of every series, in shard row form with every column: status, flags, censored strings, bounds, source release. Each series' observation is chosen by the app's rule (`latestObservation`: no dimensions; latest period start, then end; the first in shard order on a tie), applied to all of the series' shards. `index/latest.json` lists the area files with their hashes and is pinned by the entry. The profile and the World headline cards read the latest index and one area file instead of shards.
- **End-to-end hash checks hold.** The pointer pins the entry, the entry pins the indexes, catalogues, and boundaries, the series indexes pin the shards, and the latest index pins the area files. A file whose size or hash differs from its pin is refused, as before.
- **Contracts 1.9.0, additive.** There are new optional pointer fields, a new optional manifest field `scope`, new file kinds and schema names, and three new definitions: `SeriesIndex`, `LatestIndex`, and `AreaLatest`. An app that predates them reads the complete manifest as before, and the current app reads a release without an entry the old way.
- **The latest values are checked twice.** A pipeline test and an app-side test (`tests/unit/data/release-latest.test.ts`, run in CI on the fixture release) recompute every area's latest values from the shards with the app's own rule and require identical rows.

## Consequences

- Each release has more small files: on `2026-12-agri-fs-8`, 463 (the entry, 167 series indexes, the latest index, and 294 area files). The release grows by 8 MB uncompressed, 240 MB against 232 MB, almost all of it the area files (5.9 MB), which repeat every column of each latest row. A page reads one area file at a time (3.4 KiB compressed for Burkina Faso).
- The entry and the manifest repeat their common fields. Both are written from the same records in one step, and a pipeline test checks that every entry field and every pinned hash equals the manifest's.
- Low-bandwidth mode no longer has older shards to hold on the profile: the latest index carries every series' latest value. The held-series notice remains for releases without the index.
- A series index is one more request per series. It is small (about 1 KiB compressed for seven shards) and runs in parallel with the first shard.

## Alternatives considered

- **Move the file list out of the manifest itself (contracts 2.0.0).** Rejected for now. It would reject every 1.x release in the app, and under `schemas/README.md` a major version needs a `v2` schema path, the old major kept for reading, and a migration function. The additive entry gives the same bytes on the page's path without breaking older releases.
- **Keep the shard list in the per-series indexes too, so the entry is smaller still (about 14 KiB less).** Rejected. The app would then need the index before it knows which shard to fetch, which adds a round trip (about 150 ms on the mid-tier profile) to every first map and makes several synchronous decisions (held shards, newest shard first) asynchronous.
- **One file of all shard hashes.** Rejected. It would be 51 KiB on the first map's path again.
- **Pin the area files in the entry.** Rejected. Their hashes would add about 17 KiB to every page for the profile's benefit alone.
