# Performance (R-PERF)

Budgets of BUILD_BRIEF 9.1, how they are measured, and the latest results. Change a budget only by ADR. Decisions D-27 to D-30, ADR 0004.

## Budgets and results

Measured on 10 December 2026 (M1-11) with the first real release, `2026-12-qcl-cereals-1` (FAOSTAT QCL cereal production, 12,941 observations, Natural Earth 1:50m boundaries), on the agriculture map (`#/agriculture?v=1`: the latest year, fixed scale). Ten cold and ten warm loads per profile. The raw report is [`docs/perf/2026-12-10-m1-11.json`](perf/2026-12-10-m1-11.json).

| Budget | Target | Result (mid-tier profile) | Verdict |
|---|---|---|---|
| Initial shell JS + CSS, compressed, excluding lazy map and feature chunks | ≤ 500 KiB | 102.7 KiB | pass |
| First representative map: data + geometry, compressed | ≤ 3 MiB | 379.2 KiB (data 202.2, boundaries 176.9) | pass |
| Time to usable map, mid-tier device and network | ≤ 5 s | cold p50 4.60 s, p95 4.80 s | pass, with little margin |
| Filter response on cached slices | < 300 ms | p95 266 ms on the interactive map, 171 ms on the simple map | pass |
| Deployed artefact | < 750 MB | 9.5 MB `dist/` (7.0 MB of it source maps) + 2.9 MB release | pass |

With ten runs, the nearest-rank p95 is the slowest run.

### Both profiles in full

| Measure | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 |
|---|---|---|---|---|
| Cold: time to a usable map | 4,596 ms | 4,800 ms | 419 ms | 472 ms |
| Warm: time to a usable map | 1,564 ms | 1,781 ms | 325 ms | 354 ms |
| Cold: interactive map drawn | 6,294 ms | 6,608 ms | 937 ms | 1,005 ms |
| Warm: interactive map drawn | 2,623 ms | 2,850 ms | 857 ms | 957 ms |
| Filter response, interactive map (60 changes) | 146 ms | 266 ms | 45 ms | 64 ms |
| Filter response, simple map (60 changes) | 116 ms | 171 ms | 30 ms | 44 ms |
| Cold CPU, all main-thread tasks | 2,981 ms | 3,491 ms | 696 ms | 774 ms |
| Cold CPU, script | 1,470 ms | 1,788 ms | 325 ms | 350 ms |
| JS heap after the usable map | 33.5 MiB | | 32.0 MiB | |
| JS heap after the filter changes | 48.9 MiB | | 53.9 MiB | |

Transferred on a cold load (compressed): shell 102.7 KiB, lazily loaded code 319.6 KiB (the agriculture module, then MapLibre and its worker after the first map), data 202.2 KiB (pointer, manifest, catalogue, and seven decade shards), boundaries 176.9 KiB. On a warm load, 0.4 KiB: `current.json` is always revalidated so a new release is picked up, and everything else comes from the HTTP cache.

## How it is measured

```
npm run build
npm run perf -- --release 2026-12-qcl-cereals-1 [--releases releases] [--profile mid-tier|desktop|all] [--runs 10] [--out report.json]
```

`scripts/perf.mjs` serves `dist/` and the named release as GitHub Pages serves them (gzip, `Cache-Control: max-age=600`, ETags), with a `current.json` that points at that release. It opens the agriculture map in Chromium through Playwright and uses the DevTools protocol for throttling and metrics. The release is read from disk and never copied into `dist/`. The exit status is 1 when a measured budget fails.

- **Profiles.** *Mid-tier* uses the values of Lighthouse's mobile "slow 4G" profile: 150 ms round trip, 1.6 Mbit/s down, 750 kbit/s up, and the CPU slowed four times from the host's, at 412 × 823 px. *Desktop* is unthrottled at 1280 × 800 px.
- **Cold** is a new browser context with an empty cache. **Warm** reloads the same page with the cache from the cold load.
- **Usable map**: the map is drawn with its fills and the values table is on the page. Where WebGL works, the simple (SVG) map stands in until the interactive map is ready, so the simple map is what the reader first uses; the time at which the interactive map is drawn is recorded separately.
- **Filter response**: on the warm page, the year is changed six times among the latest six years, all in the cached newest shard. Each change is timed from the input event to the next painted frame after the heading shows the new year. This is done on the interactive map, then on the simple map, and the budget is judged on the slower of the two.
- **CPU**: main-thread task and script time from the DevTools `Performance.getMetrics` call, after the cold load.
- **Heap**: `JSHeapUsedSize` after the cold load, and after the filter changes. These are snapshots, not peaks.
- **Bytes**: the encoded (transferred) size of each response from the server, grouped into shell (the files `index.html` loads up front), lazy code, data, and boundaries.

CI runs the profiler once, unthrottled, on the synthetic fixture release after the end-to-end tests, so the script keeps working. Budgets are judged only on the real release.

### Limits of these numbers

- **Host.** A 4-core Intel Xeon at 2.10 GHz in a cloud container (Chromium 158). "Four times slower" is relative to that CPU, so this approximates a mid-tier phone without being one. Run-to-run spread here was about ±0.5 s on the cold mid-tier load across sessions (p50 4.0 s to 4.6 s on the same code).
- **No GPU.** The container renders WebGL in software, which makes the interactive map's drawing slower than on a device with a GPU. The interactive-map figures are therefore pessimistic.
- **HTTP/1.1.** The test server speaks HTTP/1.1, where Chromium opens at most six connections to one host. GitHub Pages serves HTTP/2, which has no such limit. The loading waterfall here may be slightly slower than on Pages.
- **Not yet measured:** peak memory (only snapshots), slow or offline connections, dense trade flows (M3), large shards from other domains (M2), and a physical phone.

## What changed in M1-11 to meet the budgets

The first measurement used the M1-09 code and release: a GeoJSON boundary file, every shard and the boundary file competing for bandwidth, and no keyboard layer. On the mid-tier profile, the cold time to a usable map was 6.8 s and 6.9 s in two single runs, and the filter response p95 was 279 ms over the six changes of one run. Later steps were measured with three to seven runs each.

| Step | Mid-tier cold p50 | Notes |
|---|---|---|
| M1-09 as merged | 6.8 s (single runs) | boundaries 428.3 KiB, data 202.2 KiB |
| Boundaries as TopoJSON (ADR 0004), measured with the newest-shard-first order that was later limited to the "this year only" scale | 5.1 s | boundaries 176.9 KiB |
| Fewer projection steps on the simple map (no adaptive resampling, frame fitted to the globe outline, one decimal in path data); keyboard anchors worked out on the first key press, not on the first render | 4.0 to 4.6 s | CPU on the cold load down about 20% (task time p50 3.6 s to 2.9 to 3.0 s) |
| Boundary file fetched alongside its catalogue record | (part of the row above) | one round trip less |
| Interactive map colours as feature state, filters set only when they change | no change | filter p95 on the interactive map from 405 ms to 191 to 266 ms |

Two loading orders were tried and changed:

- **Newest shard first.** For the "this year only" scale, the newest shard is fetched first and the map is drawn from it, and the older decades are held until the boundaries are in (D-28). For the **fixed scale, the default**, this was wrong: its classes come from every year, so a map drawn from the newest shard alone showed different colours from the final one. The unit tests caught it. The fixed-scale map therefore waits for every shard, which costs no time here, because the shards and the boundaries load in parallel.
- **Older shards after the boundaries.** This applies only to the "this year only" scale, for the same reason.

## Next

- **M2-02 check (10 December 2026, mid-tier, 3 runs each, same host):** release `2026-12-agri-fs-1` (97 series, 328 areas, 580 shards): cold time to a usable map p50 4.74 s, **p95 5.27 s (over the 5 s budget)**; data on a cold load 248.9 KiB, against 202.2 KiB for `2026-12-qcl-cereals-1`, which measured p50 4.41 s, p95 4.41 s in the same session. The extra bytes are mostly the manifest (298 KiB raw, 41 KiB compressed), which lists every file and must load before any shard. Filter response p95 241 ms (pass); first-map bytes 425.5 KiB (pass). Nothing is deployed. The formal re-measure and any ADR are M2-12.
- **M2-03 check (10 December 2026, mid-tier, 3 runs, same host):** release `2026-12-agri-fs-2` (107 series, 331 areas, 660 files; manifest 337 KiB raw, 46 KiB compressed): cold time to a usable map p50 4.78 s, **p95 4.79 s (pass)**; data on a cold load 263.2 KiB; filter response p95 171 ms (pass); first-map bytes 439.8 KiB (pass). The release is larger than `-1`, which measured 5.27 s in the M2-02 session, so the difference is read as run-to-run variance on a shared host, not an improvement. The cold time stays close to the budget; M2-12 re-measures it with more runs.
- Re-measure when M2 adds series and domains (larger catalogues and shards), and when trade flows arrive (M3).
- If a later release brings the cold time over 5 s, the next steps are: fixed-scale breaks computed by the pipeline (so the default map needs only the newest shard), a more compact shard encoding, and preloading the agriculture chunk.
- Measure on a physical mid-tier phone over a throttled connection, and against the deployed GitHub Pages site (HTTP/2), once it exists.
