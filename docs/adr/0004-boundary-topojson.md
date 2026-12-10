# ADR 0004 — Boundary files as TopoJSON

- **Status:** Accepted (M1-11, 10 December 2026)
- **Requirements:** R-PERF (BUILD_BRIEF 9.1), R-STAT-05, R-DATA-05, R-REL-04
- **Evidence:** `docs/PERFORMANCE.md`, `docs/perf/2026-12-10-m1-11.json`, `pipeline/tests/test_topology.py`, `tests/unit/core/topology.test.ts`

## Context

The first real release (M1-09) published its Natural Earth 1:50m boundaries as a GeoJSON FeatureCollection. Coordinates were already rounded to 0.01° (about 1 km), with a finer fallback so small islands survive, so the remaining weight was 100,501 positions written as decimal text, many of them twice (every border shared by two areas is in both). The file was 1,508,870 bytes, 429 KiB with gzip. It was the largest part of the first map, and on the mid-tier profile the map took 6.8 s against a 5 s budget.

M1-09 left two options open for this milestone: the 1:110m boundaries, or TopoJSON.

## Decision

- Boundary files are published as **TopoJSON** (`format: topojson` in the `Geometry` record, `schema: topojson` in the manifest; contracts 1.3.0, additive).
- The topology is **quantised on a grid chosen from the data**: its step is the finest decimal place any coordinate uses, so encoding loses nothing. Decoding gives back every position exactly; a ring may start at a different vertex, which changes neither its shape nor its winding.
- **Shared borders are stored once**, as arcs, cut where three or more areas meet. A ring drawn twice (an island in a country and in a disputed area) is one arc.
- The topology has one object, `boundaries`, a `GeometryCollection` whose geometries carry the feature `id` and `properties`. The app decodes it to the same FeatureCollection it read before, and the checks against the `Geometry` record's feature mapping run on the decoded collection.
- The encoder is `pipeline/src/agrinexus/topology.py`; the decoder is `src/core/contracts/topology.ts`, about 100 lines with no dependency. Both are tested on their own and against each other through the fixture release that the end-to-end tests load.
- The resolution stays **1:50m**.

## Consequences

- The real boundary file is 672,225 bytes, 181 KiB with gzip: 59% less than the GeoJSON. Its round trip through the encoder and decoder is lossless on the real file (checked in this session) and on the fixture boundaries (in the test suite).
- The first map's data and geometry are 379 KiB with gzip, against a 3 MiB budget.
- GeoJSON boundary files stay valid under the contracts and the app still reads them, so older releases load.
- The release `2026-12-qcl-cereals-1` must be rebuilt with the new pipeline. It was never published; a local copy built in M1-09 has to be deleted first, because releases are immutable and the builder refuses different content under the same id.

## Alternatives considered

- **1:110m boundaries.** The 50m countries file fetched in M1-09 has 242 features; Natural Earth's 110m file has about 177 (from its documentation, not fetched in this session). Many small island states and territories have no polygon at 110m, so they would leave the map for the unmapped list. Mixing the scales would leave borders that do not meet. Rejected: it changes what the map shows, where TopoJSON changes only how it is stored.
- **Coarser rounding or simplification.** This changes shapes and needs a new rule to keep small islands. TopoJSON met the budget without it.
- **`topojson-client` from npm.** Its package depends on `commander` for a command-line tool the app does not need. The decoder the app needs is short and is tested against the pipeline's encoder.
- **Vector tiles.** These need a tiling step and many files per release, and only pay off at much larger data sizes (R-REL-04: benchmark them only if budgets fail).
