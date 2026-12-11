# ADR 0005 — Two mid-tier budgets missed at the M2 exit, budgets kept

- **Status:** Accepted (M2-12, 11 December 2026)
- **Requirements:** R-PERF (BUILD_BRIEF 9.1), R-GOAL-04
- **Evidence:** `docs/PERFORMANCE.md` (M2-12 section), `docs/perf/2026-12-11-m2-12.json`, decisions D-74 to D-78

## Context

M2-12 re-measured the budgets on the M2 release, `2026-12-agri-fs-6` (167 series, 331 areas, 1,499,302 observations), with ten cold and ten warm loads per profile on the agriculture map, which uses the fixed scale by default. Three facts shaped the result:

- The release's manifest lists every file with its hash. It is 553 KiB raw and 70 KiB compressed, against 41 KiB for `-1`, and it must load before any shard.
- The default fixed scale takes its classes from every period, so the first map waits for all seven decade shards of the series (188 KiB compressed) as well as the boundaries (177 KiB).
- From M2-07 to M2-11, the filter step of `npm run perf` looked for a period select that the slider had replaced. It measured nothing, and the budget printed as a pass at 0 ms (D-78). The step now moves the slider, so M2-12 is the first real filter measurement since M1-11.

M2-12 cut the drawing cost of the simple map (D-76): no antimeridian clipping or spherical rewinding when no edge crosses ±180°, anchors only when needed, and classes computed once per series. Over four runs, the cold mid-tier p95 went from 5.85 s to 4.84 s. The formal ten-run measurement then gave:

| Budget | Target | Mid-tier result | Verdict |
|---|---|---|---|
| Initial shell, compressed | ≤ 500 KiB | 116.2 KiB | pass |
| First map data + geometry, compressed | ≤ 3 MiB | 472.6 KiB | pass |
| Time to usable map, cold p95 | ≤ 5 s | 5,070 ms (p50 4,858 ms) | **fail by 70 ms** |
| Filter response on cached slices, p95, slower map | < 300 ms | 331 ms on the interactive map (simple map 208 ms) | **fail by 31 ms** |
| Deployed artefact | < 750 MB | 9.9 MB `dist/` + 240 MB release | pass |

With ten runs, the nearest-rank p95 is the slowest run. Both misses are within the run-to-run spread already recorded on this host, which is about ±0.5 s on the cold load. They are still misses, and they are reported as misses.

## Decision

- **The budgets stay as they are.** BUILD_BRIEF 9.1 is unchanged. M2 exits with the two misses recorded here, in `docs/PERFORMANCE.md`, and in the M2 report, and not hidden by a relaxed limit.
- **Low-bandwidth mode is the mitigation in M2 (D-74).** It is chosen by the reader or by the browser's Save-Data request. On the same profile, its cold time to a usable map is p50 3.9 s and p95 4.2 s, with 129 KiB of data, and its map is the simple map, whose filter p95 is 208 ms. A reader on a slow device or connection therefore has a path that meets both budgets.
- **The remedies are scheduled for early M3, before trade flows add weight:**
  1. **Fixed-scale breaks computed by the pipeline.** The release builder writes each series' fixed-scale class breaks into the release (computed with the same rule as `src/core/statistics/breaks.ts`, ported with its test vectors). The default map can then be drawn from the newest shard alone, as low-bandwidth mode already does. The expected saving is the difference measured between the two modes, about 1 s at p50; it is not yet measured on the default map.
  2. **A smaller critical path through the manifest.** The first map needs the series record and its newest shard. Splitting the file list out of the manifest, or adding a per-series index, would take most of its 70 KiB off the critical path. This needs a contract change and an ADR of its own.
  3. **Interactive-map filter response.** This host has no GPU, so MapLibre draws with software WebGL, and in the profiles most of the remaining slider time is native drawing. The next step is to measure on a device with a GPU (owner action), then decide whether the interactive map needs work or the measurement host does.
- The perf script keeps failing (exit status 1) while a budget fails, so the misses stay visible in every run.

## Consequences

- The M2 exit criterion "budgets measured" is met. "Budgets met" is not met for two budgets, and the gaps are 1.4% and 10%.
- A remedy that changes the release (breaks or manifest split) needs a contracts version bump and a rebuilt release. Releases are immutable, so it ships as a new release id.
- The country profile and the overview have no budget of their own. They are measured and reported (D-78). The profile's cold mid-tier load is 8.4 s with 1,142 KiB of data, mostly the full histories of crops Burkina Faso has not reported recently. Low-bandwidth mode brings it to 5.9 s and 743 KiB. A per-area latest-value index in the release is the fix, recorded with the remedies above.

## Alternatives considered

- **Raise the time budget to 5.5 s, or the filter budget to 350 ms.** Rejected. The misses are small and have known causes and remedies. A relaxed limit would hide the regression that trade flows will add in M3.
- **Make low-bandwidth mode, or the "this period only" scale, the default.** Rejected. The fixed scale keeps colours comparable across years, which upstream readers expect (P-SH-18), and changing a statistical default to pass a timing budget puts performance above statistical clarity, which CLAUDE.md ranks lower.
- **Compute the breaks in the pipeline within M2-12.** Deferred. It changes the contracts, the release builder, and the release, and it needs its own reconciliation against the TypeScript rule. That is a task in its own right, too large to slip into the exit task.

## Follow-up

- **Remedy 1, done (M3-01, 11 December 2026):** fixed-scale classes come from the release (D-81, D-82). On `2026-12-agri-fs-7`, cold time to a usable map is p50 4.03 s and p95 4.25 s on the mid-tier profile, within the 5 s budget. Colours are unchanged. The interactive map's filter p95 is 351 ms, still over 300 ms; M3-01 did not target it, and a GPU measurement (owner action 11) is the next evidence for it. See `docs/PERFORMANCE.md` (M3-01 section) and `docs/perf/2026-12-11-m3-01.json`.
- **Remedies 2 and 3:** M3-02, done: ADR 0006. On `2026-12-agri-fs-8` the first document a page loads is 41.7 KiB compressed against 92.1 KiB, and the profile's cold mid-tier p50 is 2.65 s against 8.45 s (`docs/PERFORMANCE.md`).
