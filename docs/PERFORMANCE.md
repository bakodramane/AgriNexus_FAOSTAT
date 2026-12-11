# Performance (R-PERF)

Budgets of BUILD_BRIEF 9.1, how they are measured, and the latest results. Change a budget only by ADR. Decisions D-27 to D-30 and D-74 to D-78; ADR 0004 and ADR 0005.

## Budgets and results (M2-12, the M2 exit)

Measured on 11 December 2026 (M2-12) with the M2 release, `2026-12-agri-fs-6` (167 series, 331 areas, 1,499,302 observations, Natural Earth 1:50m boundaries as TopoJSON), on the agriculture map (`#/agriculture?v=1`: cereal production, the latest year, fixed scale). Ten cold and ten warm loads per profile; sixty filter changes per map. The raw report is [`docs/perf/2026-12-11-m2-12.json`](perf/2026-12-11-m2-12.json). **Two mid-tier budgets fail by small margins; the budgets are kept and the misses, mitigation, and remedies are in [ADR 0005](adr/0005-m2-budget-misses.md).**

| Budget | Target | Result (mid-tier profile) | Verdict |
|---|---|---|---|
| Initial shell JS + CSS, compressed, excluding lazy map and feature chunks | ≤ 500 KiB | 116.2 KiB | pass |
| First representative map: data + geometry, compressed | ≤ 3 MiB | 472.6 KiB (data 296.1, boundaries 176.5) | pass |
| Time to usable map, mid-tier device and network | ≤ 5 s | cold p50 4.86 s, **p95 5.07 s** | **fail by 70 ms** (ADR 0005) |
| Filter response on cached slices | < 300 ms | **p95 331 ms on the interactive map**, 208 ms on the simple map | **fail by 31 ms** (ADR 0005) |
| Deployed artefact | < 750 MB | 9.9 MB `dist/` (7.3 MB of it source maps) + 240 MB release (`2026-12-agri-fs-6`, uncompressed on disk) | pass |

With ten runs, the nearest-rank p95 is the slowest run. In low-bandwidth mode (D-74), which a reader or the browser's Save-Data request chooses, the same profile meets both time budgets: cold usable map p50 3.91 s, p95 4.20 s, and the simple map's filter p95 of 208 ms.

### Both profiles in full

| Measure | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 |
|---|---|---|---|---|
| Cold: time to a usable map | 4,858 ms | 5,070 ms | 433 ms | 481 ms |
| Warm: time to a usable map | 1,359 ms | 1,553 ms | 299 ms | 337 ms |
| Cold: interactive map drawn | 6,865 ms | 7,031 ms | 967 ms | 1,039 ms |
| Warm: interactive map drawn | 2,605 ms | 2,930 ms | 857 ms | 937 ms |
| Filter response, interactive map (60 changes) | 156 ms | 331 ms | 42 ms | 62 ms |
| Filter response, simple map (60 changes) | 128 ms | 208 ms | 31 ms | 43 ms |
| Cold CPU, all main-thread tasks | 3,062 ms | 3,333 ms | 738 ms | 804 ms |
| Cold CPU, script | 1,358 ms | 1,470 ms | 305 ms | 346 ms |
| JS heap after the usable map | 36.1 MiB | | 37.1 MiB | |
| JS heap after the filter changes | 52.2 MiB | | 68.7 MiB | |

Transferred on a cold load (compressed): shell 116.2 KiB, lazily loaded code 325.6 KiB, data 296.1 KiB (pointer, manifest 70 KiB, catalogue, and the seven decade shards of the series), boundaries 176.5 KiB. On a warm load, 0.4 KiB.

### Other pages (no budget of their own; R-GOAL-04, D-78)

Cold first loads, ten per profile, until the page's content is no longer busy (`aria-busy="false"`).

| Page | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 | Data | Boundaries |
|---|---|---|---|---|---|---|
| Overview, five World headline cards (`#/overview?v=1`) | 3,169 ms | 3,219 ms | 491 ms | 513 ms | 184.8 KiB | none |
| Country profile, Burkina Faso (`#/profile/m49:854?v=1`) | 8,363 ms | 8,459 ms | 548 ms | 610 ms | 1,142.1 KiB | none |
| Country profile, low-bandwidth mode (`…&lite=1`) | 5,878 ms | 5,967 ms | 410 ms | 466 ms | 742.8 KiB | none |
| Agriculture map, low-bandwidth mode (`#/agriculture?v=1&lite=1`) | 3,913 ms | 4,203 ms | 370 ms | 404 ms | 128.9 KiB | 176.5 KiB |

The profile reads every series it shows. For a crop with no value in the newest decade, it reads older shards to find the latest one, and for Burkina Faso that is several full histories (wheat, coffee, cocoa, buffaloes, and oil palm among them). Low-bandwidth mode holds those, says how many are held, and offers to load them. A per-area latest-value index in the release is the remedy (ADR 0005).

### What changed in M2-12

On the same host and release, the first M2-12 measurement (M2-11 code) gave a cold mid-tier p50 of 5.67 s and p95 of 5.85 s. Profiles of the cold load showed most of the main-thread time in d3's spherical geometry: antimeridian clipping, the rewinding it needs, and spherical areas and centroids for every area's anchor point.

| Step | Mid-tier cold | Notes |
|---|---|---|
| M2-11 as merged | p50 5.67 s, p95 5.85 s (3 runs) | filter step measured nothing (D-78) |
| Filter step fixed to move the slider | cold unchanged | first real filter p95 since M1-11: 383 ms interactive, 178 ms simple |
| Simple map: no antimeridian clipping or rewinding when no edge crosses ±180°, even-odd fill; anchors only for circles or the keyboard, cached per boundary set; fixed-scale classes computed once per series; release load started before the first render (D-76) | p50 4.81 s, p95 4.84 s (4 runs) | a screenshot of the simple map before and after differs in no pixel by more than 16/255 |
| Formal ten-run measurement | p50 4.86 s, p95 5.07 s | filter p95 331 ms interactive, 208 ms simple |

Profiles of the slider after these changes show most of the interactive map's time in native drawing, which this host does in software (no GPU).

## M1-11 results (first real release)

Measured on 10 December 2026 with `2026-12-qcl-cereals-1` (12,941 observations), mid-tier, ten runs: shell 102.7 KiB; first-map bytes 379.2 KiB; cold usable map p50 4.60 s, p95 4.80 s; filter p95 266 ms interactive, 171 ms simple; desktop cold p95 472 ms. Raw report: [`docs/perf/2026-12-10-m1-11.json`](perf/2026-12-10-m1-11.json).

## How it is measured

```
npm run build
npm run perf -- --release 2026-12-agri-fs-6 [--releases releases] [--profile mid-tier|desktop|all] [--runs 10] [--out report.json] [--route '/#/agriculture?v=1']
```

`scripts/perf.mjs` serves `dist/` and the named release as GitHub Pages serves them (gzip, `Cache-Control: max-age=600`, ETags), with a `current.json` that points at that release. It opens the agriculture map in Chromium through Playwright and uses the DevTools protocol for throttling and metrics. The release is read from disk and never copied into `dist/`. The exit status is 1 when a measured budget fails.

- **Profiles.** *Mid-tier* uses the values of Lighthouse's mobile "slow 4G" profile: 150 ms round trip, 1.6 Mbit/s down, 750 kbit/s up, and the CPU slowed four times from the host's, at 412 × 823 px. *Desktop* is unthrottled at 1280 × 800 px.
- **Cold** is a new browser context with an empty cache. **Warm** reloads the same page with the cache from the cold load.
- **Usable map**: the map is drawn with its fills and the values table is on the page. Where WebGL works, the simple (SVG) map stands in until the interactive map is ready, so the simple map is what the reader first uses; the time at which the interactive map is drawn is recorded separately.
- **Filter response**: on the warm page, the period slider is moved six times among the latest six periods, all in the cached newest shard (the script stops with an error if it finds no slider, D-78). Each change is timed from the input event to the next painted frame after the slider's value text and the map's label show the new period. This is done on the interactive map, then on the simple map, and the budget is judged on the slower of the two.
- **CPU**: main-thread task and script time from the DevTools `Performance.getMetrics` call, after the cold load.
- **Heap**: `JSHeapUsedSize` after the cold load, and after the filter changes. These are snapshots, not peaks.
- **Bytes**: the encoded (transferred) size of each response from the server, grouped into shell (the files `index.html` loads up front), lazy code, data, and boundaries.

CI runs the profiler once, unthrottled, on the synthetic fixture release after the end-to-end tests, so the script keeps working. Its route names the fixture's maize production, which has two years: the fixture's first agriculture series has one, and the filter step stops with an error when the slider has nothing to move, or when the map does not show a new period within 10 s. Budgets are judged only on the real release.

### Limits of these numbers

- **Host.** A 4-core Intel Xeon at 2.10 GHz in a cloud container (Chromium 158). "Four times slower" is relative to that CPU, so this approximates a mid-tier phone without being one. Run-to-run spread here was about ±0.5 s on the cold mid-tier load across sessions (p50 4.0 s to 4.6 s on the same code).
- **No GPU.** The container renders WebGL in software, which makes the interactive map's drawing slower than on a device with a GPU. The interactive-map figures are therefore pessimistic.
- **HTTP/1.1.** The test server speaks HTTP/1.1, where Chromium opens at most six connections to one host. GitHub Pages serves HTTP/2, which has no such limit. The loading waterfall here may be slightly slower than on Pages.
- **Not yet measured:** peak memory (only snapshots), offline connections, dense trade flows (M3), a device with a GPU, and a physical phone.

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

- **Early M3 (ADR 0005):** fixed-scale breaks computed by the pipeline so the default map needs only the newest shard; a smaller manifest on the first map's path; a per-area latest-value index for the profile. Re-measure after each, with ten runs.
- Measure the interactive map's filter response on a device with a GPU, and against the deployed GitHub Pages site (HTTP/2), once it exists.
- Re-measure when trade flows arrive (M3) and when climate layers arrive (M4).
- Earlier checks (M2-02: `2026-12-agri-fs-1` cold p95 5.27 s in 3 runs; M2-03: `-2` p95 4.79 s in 3 runs) are superseded by the M2-12 measurement above. Their filter figures (241 ms and 171 ms) were real; the step stopped measuring at M2-07 (D-78).
