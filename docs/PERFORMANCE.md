# Performance (R-PERF)

Budgets of BUILD_BRIEF 9.1, how they are measured, and the latest results. Change a budget only by ADR. Decisions D-27 to D-30, D-74 to D-78, D-81, D-105, D-107, D-121, D-124, D-125, D-127, D-128, D-129, D-130, D-131, and D-132; ADR 0004, ADR 0005, and ADR 0006.

## UX-11: after the interface work, on `-21` (24 December 2026)

`npm run perf -- --release 2026-12-faostat-ne-21 --releases releases --profile mid-tier --runs 3`, from a production build of the branch that closes UX-11 (initial shell 184.6 KiB gzip by this script's count; `npm run size` reports 183.5 KiB). Raw figures: `docs/perf/2026-12-24-ux-11-mid-tier-21.json`. The host is this session's container (4 cores, software WebGL), **not the M6-05 reference laptop**, and each figure is the median of **three** runs; with three runs the p95 is the slowest run.

| Route | Cold, usable map, median | Cold, p95 | Warm, median | Warm, p95 |
|---|---|---|---|---|
| **Agriculture** (the budget route, `faostat.qcl.15.5510`) | **4,401 ms** | 4,549 ms | **1,094 ms** | 1,112 ms |
| **Home** (`#/overview`, map and headline cards) | **4,785 ms** | 4,878 ms | **1,567 ms** | 1,630 ms |
| Home, low-bandwidth (`lite=1`) | 4,848 ms | 4,850 ms | 1,524 ms | 1,630 ms |

Against the figures in ADR 0008 (23 December 2026, the same release and profile, three runs, this kind of container):

| Figure | ADR 0008 | Now |
|---|---|---|
| Agriculture cold, main before UX-06 | p50 4,481 ms, p95 4,775 ms | |
| Agriculture cold, UX-06 branch | p50 4,634 ms, p95 4,664 ms | p50 4,401 ms, p95 4,549 ms |
| Agriculture warm, UX-06 branch | p95 1,302 ms | p95 1,112 ms |
| Home cold, UX-06 branch | p50 4,897 ms, **p95 5,029 ms** | p50 4,785 ms, p95 4,878 ms |
| Home warm, UX-06 branch | p95 1,638 ms | p95 1,630 ms |
| Old Overview (cards, no map), main | p50 3,606 ms | not re-measured |

**Budgets (BUILD_BRIEF 9.1), all four pass:** initial shell 184.6 KiB of 500; first map data and geometry 491.2 KiB of 3,072; cold time to a usable map, p95, **4,549 ms of 5,000**; filter response on cached slices, p95, **95 ms of 300**. No budget fails on this run.

**What this does and does not show.**
- Nothing in UX-07 to UX-10b slowed the Agriculture map: the median is 233 ms lower than the UX-06 figure and 80 ms lower than main's. That is inside this container's own spread (ADR 0008 notes about 300 ms between sessions), so read it as "no regression", not as a gain.
- The home's p95 is now 4,878 ms, under the 5,000 ms line that it missed by 29 ms in ADR 0008. The same caveat applies, and the budget is defined on the Agriculture route. Follow-up 1 of ADR 0008 stands: **repeat with 10 runs on the reference laptop before launch (owner action).** This session did not.
- The split-map comparison (two maps, `compare-split-maps`) takes a median of 6,092 ms cold and 8,242 ms with both interactive. No budget covers a two-map page; the figure is recorded, not judged.
- Layout shift on the home and Agriculture is asserted under 0.1 in `tests/e2e/states.spec.ts`, which passed in this session. The figures themselves are from UX-09 and were not re-measured: home 0.042 at 1280 px and 0.067 at 360 px; Agriculture 0.001 and 0.006 on `-21`.
- Not measured here: the dense-flow stress passes and the supplier-reduction response, because `-21` holds no bilateral trade data (D-123).

## M6-05: performance and size on the release candidate

Measured on 16 December 2026 on `2026-12-agri-fs-climate-18` (the M6 candidate: local only, not approved for publication, the same 334 series and 2,823,210 observations as `-17`, no bilateral TM). The comparison column is the M5 exit record on `-17`. No budget was changed and no ADR was written.

**All four budgets of BUILD_BRIEF 9.1 pass.**

| Budget (mid-tier, 10 runs) | Limit | M5 `-17` | M6 `-18` | Change | Verdict |
|---|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 173.9 KiB | **174.9 KiB** | +1.0 KiB | pass |
| First map: data + geometry, compressed | ≤ 3,072 KiB | 497.8 KiB | **494.8 KiB** | −3.0 KiB | pass |
| Time to usable map, cold p95 | ≤ 5,000 ms | 4,284 ms | **4,265 ms** (p50 4,181) | −19 ms | pass |
| Filter response on cached slices, p95 (slower of the two maps) | < 300 ms | 135 ms | **164 ms** (p50 93) | +29 ms | pass |
| Playback step, cached (part of the filter budget) | < 300 ms | 149 ms | **125 ms** (p50 85) | −24 ms | pass |
| Deployed site | < 750 MB | 606.14 MB (with TM) | 481.66 MB | −0.10 MB from M6-01 | pass |

Raw reports of record: [`mid-tier`](perf/2026-12-16-m6-05-mid-tier-18.json) and [`desktop`](perf/2026-12-16-m6-05-desktop-18.json) (ten runs each, one profile at a time), and [`peak memory`](perf/2026-12-16-m6-05-memory-18.json) (three runs).

### Host and conditions

The same laptop as M5-12: Windows 11 (10.0.22631), Intel Core Ultra 5 125U (14 logical processors), 31 GiB, Playwright bundled Chromium 159.0.8154.6 with SwiftShader WebGL; Playwright 1.65.2, Node 24.16.0, Intel graphics driver 32.0.101.6651 (not used by SwiftShader). The reports of record were taken on mains power, on the "HP Optimized (Modern Standby)" power plan, after the owner closed other programs. No Teams, Chrome, Edge, Dropbox, ChatGPT or Grammarly process was running at a check made earlier that evening; the processes were not checked again during the runs, and several were running after the last one. The M5-12 records do not say which power mode was used.

- **Earlier runs that day were slower** with the same code, because of conditions on the laptop (other programs idle in the background, and some runs on battery). The M5 build itself missed the filter budget in one of them (p95 413 ms on `-17`, [`report`](perf/2026-12-16-m6-05-filter-mid-tier-17-local-m5app-earlier.json)), the application before the two changes below gave 372 ms ([`report`](perf/2026-12-16-m6-05-filter-mid-tier-17-local-before-fix-earlier.json)), and after them 353 ms on `-17` ([`report`](perf/2026-12-16-m6-05-filter-mid-tier-17-local-fixed-earlier.json)) and **339 ms on `-18`, a failed budget** ([`printed output; its JSON was overwritten by the later run`](perf/2026-12-16-m6-05-mid-tier-18-failed-run.txt)). These are kept, not replaced: a filter p95 on this laptop moves by a factor of two with its conditions.
- **Battery.** The laptop ran on battery for part of the day. Desktop timings taken then were run again on mains power. The memory report was taken on battery; peak memory is not a timing.
- The mid-tier viewport is 412 × 823 px in the code and in every report. The M5-12 text above says 360 × 800, which is wrong.

### What was measured against M5

Times are milliseconds. A page "cold" time is until the page's own ready condition; "change" is at p95 over ten runs, so one slow run moves it.


#### Mid-tier: Agriculture map (`/#/agriculture?v=1`)

| Measure (ms, p50 / p95) | M5 `-17` | M6 `-18` | p95 change |
|---|---|---|---|
| Cold, usable map | 4,211 / 4,284 | 4,181 / 4,265 | -0% |
| Warm, usable map | 904 / 1,061 | 822 / 884 | -17% |
| Cold, interactive map drawn | 6,937 / 7,045 | 6,850 / 7,009 | -1% |
| Warm, interactive map drawn | 1,664 / 1,827 | 1,477 / 1,655 | -9% |
| Cached period switch, interactive map (n = 60) | 106 / 135 | 93 / 164 | +21% |
| Cached period switch, simple map (n = 60) | 99 / 129 | 79 / 119 | -8% |
| Cached playback step (n = 60) | 101 / 149 | 85 / 125 | -16% |
| Cold CPU, all tasks | 2,208 / 2,390 | 2,079 / 2,401 | +0% |
| Cold CPU, script | 891 / 959 | 844 / 938 | -2% |

#### Mid-tier: every other page

| Page | Cold M5 `-17` | Cold M6 `-18` | change | Warm p95 M5 → M6 | Interaction p95 M5 → M6 | Requests (shards) M5 → M6 | Transferred data + geometry + lazy code, KiB, M5 → M6 |
|---|---|---|---|---|---|---|---|
| overview | 3,498 / 3,645 | 3,447 / 3,620 | -1% | 916 → 931 | — → — | 14 (0) → 14 (0) | 156.8 + 0.0 + 38.2 → 153.8 + 0.0 + 39.5 |
| profile | 3,362 / 3,488 | 3,311 / 3,451 | -1% | 732 → 724 | — → — | 19 (0) → 20 (0) | 157.1 + 0.0 + 54.0 → 154.1 + 0.0 + 56.0 |
| profile-lite | 3,362 / 3,496 | 3,337 / 3,694 | +6% | 758 → 744 | — → — | 19 (0) → 20 (0) | 157.1 + 0.0 + 54.0 → 154.1 + 0.0 + 56.0 |
| lite | 4,197 / 4,469 | 4,145 / 4,258 | -5% | 993 → 874 | — → — | 16 (1) → 16 (1) | 154.3 + 176.3 + 37.8 → 151.4 + 176.3 + 39.1 |
| climate-temperature | 4,301 / 4,441 | 4,181 / 4,331 | -2% | 2,111 → 1,938 | — → — | 18 (1) → 18 (1) | 155.4 + 176.3 + 49.8 → 152.5 + 176.3 + 51.1 |
| compare-split-maps | 5,675 / 5,894 | 5,538 / 5,852 | -1% | 1,658 → 1,464 | — → — | 29 (7) → 30 (7) | 351.5 + 176.3 + 81.5 → 348.5 + 176.3 + 83.3 |
| compare-split-maps-interactive | 7,559 / 7,801 | 7,471 / 7,600 | -3% | 2,584 → 2,223 | — → — | 30 (7) → 31 (7) | 351.5 + 176.3 + 373.0 → 348.5 + 176.3 + 375.0 |
| compare-split-maps-lite | 5,619 / 5,723 | 5,523 / 5,821 | +2% | 1,453 → 1,370 | — → — | 28 (7) → 29 (7) | 351.5 + 176.3 + 71.4 → 348.5 + 176.3 + 73.2 |
| climate-emissions | 4,311 / 4,406 | 4,179 / 4,264 | -3% | 1,034 → 954 | — → — | 17 (1) → 18 (1) | 159.0 + 176.3 + 39.7 → 156.0 + 176.3 + 51.1 |
| compare-scatter | 5,546 / 5,782 | 5,455 / 5,527 | -4% | 1,393 → 1,204 | 196 → 100 | 32 (10) → 33 (10) | 353.8 + 0.0 + 241.4 → 350.8 + 0.0 + 243.3 |
| compare-stories² | 3,861 / 3,910 | 3,386 / 3,457 | -12% | 613 → 580 | 27 → — | 22 (0) → 21 (0) | 178.1 + 0.0 + 71.4 → 154.2 + 0.0 + 73.2 |
| catalogue | 3,029 / 3,198 | 2,960 / 3,048 | -5% | 639 → 695 | 38 → 37 | 14 (0) → 14 (0) | 156.9 + 0.0 + 13.7 → 153.9 + 0.0 + 13.9 |
| gallery | 4,016 / 4,162 | 3,950 / 4,391 | +6% | 1,059 → 1,067 | 53 → 66 | 25 (2) → 23 (2) | 231.9 + 0.0 + 24.6 → 209.5 + 0.0 + 24.8 |
| build | 1,726 / 1,811 | 1,712 / 1,810 | -0% | 681 → 645 | 36 → 37 | 6 (0) → 6 (0) | 0.5 + 0.0 + 4.6 → 0.5 + 0.0 + 4.6 |
| trade-flows¹ | 9,504 / 10,201 | 4,256 / 4,350 | -57% | 6,237 → 1,028 | — → — | 29 (7) → 19 (1) | 358.2 + 176.3 + 516.1 → 154.5 + 176.3 + 50.1 |
| trade-dense¹ | 9,342 / 9,620 | 4,197 / 4,303 | -55% | 6,110 → 979 | — → — | 29 (7) → 19 (1) | 331.9 + 176.3 + 516.1 → 151.2 + 176.3 + 50.1 |
| trade-world | 4,286 / 4,605 | 4,228 / 4,273 | -7% | 1,916 → 1,913 | — → — | 19 (1) → 19 (1) | 158.8 + 176.3 + 58.1 → 155.8 + 176.3 + 50.1 |

#### Desktop: Agriculture map (`/#/agriculture?v=1`)

| Measure (ms, p50 / p95) | M5 `-17` | M6 `-18` | p95 change |
|---|---|---|---|
| Cold, usable map | 306 / 385 | 321 / 402 | +4% |
| Warm, usable map | 179 / 203 | 174 / 207 | +2% |
| Cold, interactive map drawn | 586 / 666 | 612 / 681 | +2% |
| Warm, interactive map drawn | 415 / 466 | 409 / 484 | +4% |
| Cached period switch, interactive map (n = 60) | 29 / 35 | 29 / 43 | +23% |
| Cached period switch, simple map (n = 60) | 18 / 28 | 21 / 30 | +7% |
| Cached playback step (n = 60) | 33 / 38 | 33 / 38 | +0% |
| Cold CPU, all tasks | 551 / 634 | 568 / 653 | +3% |
| Cold CPU, script | 227 / 275 | 241 / 282 | +3% |

#### Desktop: every other page

| Page | Cold M5 `-17` | Cold M6 `-18` | change | Warm p95 M5 → M6 | Interaction p95 M5 → M6 | Requests (shards) M5 → M6 | Transferred data + geometry + lazy code, KiB, M5 → M6 |
|---|---|---|---|---|---|---|---|
| overview | 480 / 503 | 478 / 552 | +10% | 381 → 399 | — → — | 14 (0) → 14 (0) | 156.8 + 0.0 + 38.2 → 153.8 + 0.0 + 39.5 |
| profile | 212 / 225 | 209 / 258 | +15% | 104 → 129 | — → — | 19 (0) → 20 (0) | 157.1 + 0.0 + 54.0 → 154.1 + 0.0 + 56.0 |
| profile-lite | 249 / 257 | 245 / 269 | +5% | 131 → 136 | — → — | 19 (0) → 20 (0) | 157.1 + 0.0 + 54.0 → 154.1 + 0.0 + 56.0 |
| lite | 317 / 352 | 311 / 362 | +3% | 209 → 206 | — → — | 16 (1) → 16 (1) | 154.3 + 176.3 + 37.8 → 151.4 + 176.3 + 39.1 |
| climate-temperature | 314 / 383 | 310 / 381 | -1% | 223 → 262 | — → — | 19 (1) → 19 (1) | 155.4 + 176.3 + 341.3 → 152.5 + 176.3 + 342.8 |
| compare-split-maps | 457 / 526 | 443 / 518 | -2% | 323 → 350 | — → — | 29 (7) → 30 (7) | 351.5 + 176.3 + 81.5 → 348.5 + 176.3 + 83.3 |
| compare-split-maps-interactive | 948 / 1,062 | 687 / 748 | -30% | 862 → 625 | — → — | 30 (7) → 31 (7) | 351.5 + 176.3 + 373.0 → 348.5 + 176.3 + 375.0 |
| compare-split-maps-lite | 437 / 454 | 445 / 519 | +14% | 293 → 318 | — → — | 28 (7) → 29 (7) | 351.5 + 176.3 + 71.4 → 348.5 + 176.3 + 73.2 |
| climate-emissions | 323 / 388 | 319 / 386 | -1% | 232 → 219 | — → — | 19 (1) → 19 (1) | 159.0 + 176.3 + 341.3 → 156.0 + 176.3 + 342.8 |
| compare-scatter | 609 / 663 | 611 / 641 | -3% | 203 → 231 | 29 → 31 | 32 (10) → 33 (10) | 353.8 + 0.0 + 241.4 → 350.8 + 0.0 + 243.3 |
| compare-stories² | 217 / 224 | 206 / 224 | +0% | 114 → 123 | 17 → — | 22 (0) → 21 (0) | 178.1 + 0.0 + 71.4 → 154.2 + 0.0 + 73.2 |
| catalogue | 191 / 200 | 201 / 211 | +6% | 123 → 146 | 17 → 18 | 14 (0) → 14 (0) | 156.9 + 0.0 + 13.7 → 153.9 + 0.0 + 13.9 |
| gallery | 525 / 564 | 523 / 569 | +1% | 428 → 430 | 34 → 34 | 25 (2) → 23 (2) | 231.9 + 0.0 + 24.6 → 209.5 + 0.0 + 24.8 |
| build | 141 / 145 | 134 / 164 | +13% | 113 → 108 | 35 → 35 | 11 (0) → 11 (0) | 133.8 + 0.0 + 4.6 → 130.8 + 0.0 + 4.6 |
| trade-flows¹ | 1,642 / 2,005 | 271 / 344 | -83% | 2,045 → 229 | — → — | 29 (7) → 20 (1) | 358.2 + 176.3 + 516.1 → 154.5 + 176.3 + 60.3 |
| trade-dense¹ | 1,645 / 1,890 | 342 / 396 | -79% | 2,118 → 276 | — → — | 29 (7) → 20 (1) | 331.9 + 176.3 + 516.1 → 151.2 + 176.3 + 60.3 |
| trade-world | 323 / 356 | 324 / 372 | +4% | 202 → 215 | — → — | 20 (2) → 21 (1) | 183.0 + 176.3 + 58.1 → 155.8 + 176.3 + 352.0 |

#### Peak memory (`-18`, three runs, p50, MiB)

| Page | Mid-tier renderer / GPU / all processes | Desktop renderer / GPU / all processes |
|---|---|---|
| agriculture | 266 / 89 / 461 | 266 / 106 / 478 |
| overview | 112 / 51 / 267 | 116 / 59 / 278 |
| profile | 125 / 51 / 281 | 131 / 59 / 295 |
| profile-lite | 124 / 51 / 279 | 132 / 59 / 295 |
| lite | 173 / 56 / 334 | 173 / 62 / 341 |
| climate-temperature | 285 / 87 / 477 | 275 / 107 / 486 |
| compare-split-maps | 320 / 92 / 518 | 332 / 107 / 545 |
| compare-split-maps-interactive | 320 / 93 / 527 | 335 / 106 / 547 |
| compare-split-maps-lite | 223 / 61 / 408 | 225 / 62 / 392 |
| climate-emissions | 268 / 89 / 463 | 263 / 106 / 474 |
| compare-scatter | 200 / 52 / 358 | 201 / 60 / 366 |
| compare-stories | 116 / 52 / 272 | 118 / 58 / 280 |
| catalogue | 132 / 55 / 292 | 136 / 62 / 301 |
| gallery | 134 / 52 / 290 | 139 / 59 / 302 |
| build | 111 / 52 / 268 | 117 / 59 / 280 |
| trade-flows | 282 / 87 / 475 | 276 / 107 / 488 |
| trade-dense | 272 / 87 / 466 | 273 / 107 / 485 |
| trade-world | 282 / 87 / 475 | 279 / 107 / 491 |

¹ `-18` has no bilateral TM (D-123), so these two routes show national totals and the owner action 12 notice. They are **not comparable** with the `-17` flow maps and their lower times are not a speed-up. The perf script times them as that notice.

² The supplier-reduction response needs bilateral TM, so it is not measured.

**Not applicable on `-18`** (listed in each report as `notApplicable`): both bilateral flow-map draws, the dense-flow stress pass, and the supplier-reduction response.

**Bytes.** Shell 173.9 → 174.9 KiB, lazy code of the Agriculture map 339.5 → 341.0 KiB, data 321.5 → 318.5 KiB, geometry unchanged at 176.3 KiB. Where the "lazy code" of a page differs by about 300 KiB between runs, the MapLibre chunk had arrived, or not, when the page's ready condition was met: the M5 build shows the same figure in a same-day run ([`M5 build`](perf/2026-12-16-m6-05-ab-desktop-17-local-m5app.json), [`M6 build`](perf/2026-12-16-m6-05-ab-desktop-17-local-m6app.json), both `-17`, local only).

### Rows more than about 10% slower at p95

| Measure | M5 `-17` → M6 `-18` | What the measurements show |
|---|---|---|
| Mid-tier filter p95, interactive map | 135 → 164 ms | p50 is lower (106 → 93). On `-18`, map only, the M5 and M6 builds in turn gave 178, 137, 194, and 165 ms (M5 [1](perf/2026-12-16-m6-05-ab-filter-18-m5app-1.json), [2](perf/2026-12-16-m6-05-ab-filter-18-m5app-2.json); M6 [1](perf/2026-12-16-m6-05-ab-filter-18-m6app-1.json), [2](perf/2026-12-16-m6-05-ab-filter-18-m6app-2.json)): M5 was the slower of each pair, so this is variation between runs (D-137) |
| Mid-tier gallery interaction p95 | 53 → 66 ms | p50 34 → 33 ms; one frame at 60 Hz; desktop unchanged at 34 ms (D-137) |
| Desktop filter p95, interactive map | 35 → 43 ms | the M5 and M6 builds run back to back on `-17` give 42 and 41 ms |
| Desktop cold p95: profile, split maps (lite), build | 225 → 258, 454 → 519, 145 → 164 ms | back to back on `-17`: 248 → 238, 504 → 520, 176 → 163 ms |
| Desktop warm p95: profile, temperature, scatter, catalogue | 104 → 129, 223 → 262, 203 → 231, 123 → 146 ms | back to back on `-17`: 130 → 114, 233 → 245, 219 → 246 (+12%), 149 → 153 ms |

The desktop rows are differences of tens of milliseconds in the slowest of ten runs, and the M5 build gives the same figures on the same day, so no code cause was found and nothing was tuned (D-137). The M5 build could not run the full page list on `-18` (it did not reach the ready condition on a page; not investigated), so the back-to-back pages comparison is on `-17`. The gallery row has no back-to-back pair.

### Two regressions found, and fixed

1. **MapLibre was requested about 0.85 s later on slow 4G.** Against the M5 build on `-17`, run the same day, mid-tier cold p50 was 14% higher for the two trade flow pages (Egypt 9,299 → 10,620 ms; Belgium 9,141 → 10,483 ms; [before-fix report](perf/2026-12-16-m6-05-filter-mid-tier-17-local-before-fix-earlier.json)) and for the split maps with both canvases (7,769 → 8,533 ms). A request log showed the MapLibre chunk asked for after the stand-in map had been painted (about 5.15 s against 4.3 s), when it shared the link with history shards. `GeoMap` now asks for it while rendering. The stand-in map while the reader has focus on it (M6-04) is unchanged. After the fix, the Belgium page's cold p50 is 8,626 ms for the M5 build and 8,761 ms for this one, back to back.
2. **A slow first top-N switch on desktop** (dense flows, `-17`: p95 219 ms against 32 ms for M5): the interactive map replaced the stand-in while the switches were being made. After the same fix it is 33 ms for both builds.

Before-fix reports of the candidate: [mid-tier](perf/2026-12-16-m6-05-mid-tier-18-before-fix.json), [desktop](perf/2026-12-16-m6-05-desktop-18-before-fix.json).

### Dense-flow comparison: `-17`, local only, not publishable

`-18` has no partner flows. To see whether application code regressed since M5, the Belgium coffee stress pass (108 partners, 1,864 rows) was run on **`-17`, which holds bilateral TM and must not be published (D-123)**, with the M5 build and this one back to back, ten runs each. It does not describe the candidate.

| `-17`, p50 / p95 | Mid-tier, M5 build | Mid-tier, M6 | Desktop, M5 build | Desktop, M6 |
|---|---|---|---|---|
| Cold page, ms | 8,626 / 9,066 | 8,761 / 9,167 | 1,176 / 1,384 | 1,283 / 1,503 |
| Top-N switches, ms | 32 / 61 | 32 / 71 | 31 / 33 | 31 / 33 |
| Show all partners, ms | 62 / 117 | 59 / 89 | 25 / 31 | 24 / 26 |
| Rapid year and measure switches, ms | 132 / 213 | 105 / 231 | 49 / 84 | 51 / 86 |
| Heap after garbage collection, MiB | 19.7 / 20.3 | 19.6 / 35.0 | 22.8 / 22.9 | 22.8 / 22.9 |
| Page errors | 0 | 0 | 0 | 0 |

The mid-tier p95 of the post-collection heap is one run of ten; the p50 is unchanged. Reports: mid-tier [`M5`](perf/2026-12-16-m6-05-dense-mid-tier-17-local-m5app.json) and [`M6`](perf/2026-12-16-m6-05-dense-mid-tier-17-local-m6app.json), desktop [`M5`](perf/2026-12-16-m6-05-dense-desktop-17-local-m5app.json) and [`M6`](perf/2026-12-16-m6-05-dense-desktop-17-local-m6app.json).

### Slow and offline connections

Recorded with a throwaway probe on `-18` in English and French, then covered where a fault was found by `tests/e2e/release.spec.ts`.

- **Slow (mid-tier profile), cold Agriculture route:** the page says "Loading the data release…" until about 3 s, then draws the map. No blank values and no zeros are shown while loading.
- **Offline after the first load:** what is already on screen stays. Before M6-05, opening a section whose code had not been fetched left the **whole page blank**, and going back did not restore it. It now says "This section could not be loaded. Check your connection, then reload the page." (and in French), with a reload button, and sections already loaded still open. Tested in both languages, with an axe check.
- **A shard that returns 404:** before M6-05 the page said no data release was available. It now says a data file could not be downloaded, so it is not shown. Tested.
- **A shard that is aborted or corrupt** already gave a network message and a checksum message. Existing tests: `release.spec.ts` (tampered shard, no release), `catalogue.spec.ts` (tampered catalogue file, with retry), and the data client unit tests.

The Content Security Policy added in M6-02 is a `meta` tag, so it adds no request. `scripts/perf.mjs` sets `bypassCSP` for its own browser contexts, because its waits run code in the page; `tests/e2e/security.spec.ts` checks the published page with the policy in force.

### Size

`dist/` built with `AGRINEXUS_BASE=/AgriNexus_FAOSTAT/` and `-18` staged; `npm run check:dist` passes (2,601 files, all on the allowlist) and the security scan finds nothing.

| Output | Files | MB on disk | Gzip transfer MB |
|---|---:|---:|---:|
| `-18` release directory | 2,539 | 469.71 | 37.02 |
| Staged `dist/` | 2,601 | 481.66 | 40.00 |

That is 0.10 MB and one file more than M6-01 (481.56 MB, 2,600 files), 268.34 MB under the 750 MB budget, and within the GitHub Pages 1 GB limit. It includes 25 source maps (8.69 MB). `npm run size` on the default build: 173.8 KiB.

Largest ten files (MB): the `faostat.cp.23013.6125` shards 2010-2019 (4.63) and 2000-2009 (4.58); the `faostat.cp.23014.6121` shards 2010-2019 (3.94) and 2000-2009 (3.52); `cp.23013.6125` 2020-2029 (3.00); `TrendChartView-*.js.map` (2.97); `cp.23014.6121` 2020-2029 (2.54); `MapLibreMap-*.js.map` (2.35); `index-*.js.map` (1.90); the release `manifest.json` (1.16).

### Owner action 11 (GPU review), still open

The hardware evidence is M3-11's, on this laptop with local Chrome 159 and Direct3D 11 (`docs/perf/2026-12-12-m3-11-gpu.json`): desktop interactive filter p50 31 ms, p95 80 ms, against 30 and 90 ms for the simple map; dense-page cold p50 about 1.3 s. Under 4× CPU throttling, headless full Chrome stalls on both maps (p95 976 ms interactive, 776 ms simple), which looks like frame pacing and not WebGL drawing. No new hardware run was made in M6-05. The action is the owner's to close.

## M6-01 publishable candidate size

Measured on 15 December 2026 for `2026-12-agri-fs-climate-18`, with bilateral TM omitted under D-123. File counts and disk bytes include every regular file in each directory; MB means 1,000,000 bytes. Compressed transfer is the sum of each staged file gzipped separately at level 9, with each file counted once. No ten-run performance pass was done here (M6-05).

| Output | Files | MB on disk | Gzip transfer MB |
|---|---:|---:|---:|
| `-18` release directory | 2,539 | 469.71 | 37.02 |
| Staged `dist/` (app, `current.json`, and `-18` release) | 2,600 | 481.56 | 39.98 |

The staged site (481.56 MB, 459.25 MiB) is within the project's < 750 MB deployed-size budget, with 268.44 MB to spare, and within the [GitHub Pages 1 GB published-site limit](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The staged total includes 25 source maps (8.68 MB). The compressed figure is the whole site, not what a visitor downloads: the app loads only the files a view needs. The size figures describe a local candidate, not an approved or deployed release. For comparison, the `-17` manifest (with TM) lists 6,280 files and 594.30 MB, against 2,538 files and 468.54 MB for `-18`.

Largest ten files in the staged site:

| Relative file | MB on disk |
|---|---:|
| `data/2026-12-agri-fs-climate-18/shards/faostat.cp.23013.6125/2010-2019.json` | 4.63 |
| `data/2026-12-agri-fs-climate-18/shards/faostat.cp.23013.6125/2000-2009.json` | 4.58 |
| `data/2026-12-agri-fs-climate-18/shards/faostat.cp.23014.6121/2010-2019.json` | 3.94 |
| `data/2026-12-agri-fs-climate-18/shards/faostat.cp.23014.6121/2000-2009.json` | 3.52 |
| `data/2026-12-agri-fs-climate-18/shards/faostat.cp.23013.6125/2020-2029.json` | 3.00 |
| `assets/TrendChartView-Dp0NqGkV.js.map` | 2.96 |
| `data/2026-12-agri-fs-climate-18/shards/faostat.cp.23014.6121/2020-2029.json` | 2.54 |
| `assets/MapLibreMap-CoJ09-Q0.js.map` | 2.34 |
| `assets/index-CoRxYz5O.js.map` | 1.89 |
| `data/2026-12-agri-fs-climate-18/manifest.json` | 1.16 |

## M5 exit: full M5 page suite and cold-path deferral (M5-12)

Measured on 15 December 2026 (M5-12) on the M5 integrated real release `2026-12-agri-fs-climate-17` (334 series, 369 geographies, 699 periods, 69 live FAOSTAT domains in `catalogue/domains.json`, 2,823,210 series observations, 1,157,284 local-only bilateral trade observations; 566.77 MiB across 6,280 files in `manifest.json`; rebuilt from `-16` to pick up the corrected JME URL in `config/catalogue.yaml` with identical per-series row counts). Host: Windows 11 laptop, Intel Core Ultra 5 125U (14 logical processors), 31 GiB reported RAM (`os.totalmem()`), Playwright bundled Chromium `159.0.8154.6` (`chromium_headless_shell`, `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`). Profiles: `mid-tier` (4× CPU slowdown, slow 4G 1.6 Mbps down / 750 kbps up, 150 ms RTT, 360 × 800 viewport) and `desktop` (unthrottled, 1280 × 800 viewport); ten cold and ten warm runs per profile across Agriculture plus all 17 secondary pages (`overview`, `profile`, `profile-lite`, `lite`, `climate-temperature`, `compare-split-maps`, `compare-split-maps-interactive`, `compare-split-maps-lite`, `climate-emissions`, `compare-scatter`, `compare-stories`, `catalogue`, `gallery`, `build`, `trade-flows`, `trade-dense`, and `trade-world`), plus 60 cached period switches per map renderer, 60 cached playback steps, cached interactions on all five M5 pages, and the Belgium dense-flow trade stress pass. A 1-run pass on `fixture-0001` (`--route '/#/agriculture?v=1&i=faostat.qcl.56.5510'`) also verified every page key resolves cleanly.

Raw reports:

- **M5 figures of record (`2026-12-agri-fs-climate-17`, after cold-path deferral and `R-REL-01` catalogue error-handling fix):** [`docs/perf/2026-12-15-m5-12-mid-tier-17.json`](perf/2026-12-15-m5-12-mid-tier-17.json) (mid-tier, 10 runs; **all four budgets pass**) and [`docs/perf/2026-12-15-m5-12-desktop-17.json`](perf/2026-12-15-m5-12-desktop-17.json) (desktop, 10 runs).
- **Historical `-16` before and after runs (kept for traceability):**
  - Before cold-path fix (`2026-12-agri-fs-climate-16`, eager `domains.json` / `derived-indicators.json`, synchronous `UniversalSearch` indexing, eager `ReproducePanelBody` / `examples.ts`): [`docs/perf/2026-12-15-m5-12-mid-tier-before.json`](perf/2026-12-15-m5-12-mid-tier-before.json) (mid-tier, 10 runs; cold usable map p95 **5,134 ms — fail by 134 ms**) and [`docs/perf/2026-12-15-m5-12-desktop-before.json`](perf/2026-12-15-m5-12-desktop-before.json) (desktop, 10 runs).
  - After cold-path fix (`2026-12-agri-fs-climate-16`): [`docs/perf/2026-12-15-m5-12-mid-tier.json`](perf/2026-12-15-m5-12-mid-tier.json) (mid-tier, 10 runs; cold usable map p95 **4,514 ms — pass**) and [`docs/perf/2026-12-15-m5-12-desktop.json`](perf/2026-12-15-m5-12-desktop.json) (desktop, 10 runs).

- **What was fixed during M5-12:** the initial ten-run mid-tier measurement on `-16` missed the 5,000 ms cold usable-map budget by 134 ms (p50 4,423 ms, p95 5,134 ms, max 5,134 ms; first-map data + geometry 520.8 KiB) because `loadRelease()` fetched, SHA-256-hashed, parsed, and validated `catalogue/domains.json` (`16.4 KiB` gzip) and `catalogue/derived-indicators.json` (`6.6 KiB` gzip) eagerly on every cold route, `UniversalSearch` built its 815-entry search index synchronously during initial shell mount, and `ReproducePanel` pulled `examples.ts` (`4.6 KiB` gzip) onto the cold map path even when closed. Moving `domains.json` and `derived-indicators.json` to on-demand `DataClient.ensureCatalogueExtras()` (triggered by `CatalogueModule` and on first `UniversalSearch` focus/input, with explicit `failed` state, `role="alert"` verification errors, and Retry), deferring `buildSearchIndex()` until first focus/input, and splitting `ReproducePanelBody` into a `React.lazy` chunk (`2.04 kB` gzip) cut cold map data transfer by **23.0 KiB gzip** (`520.8 → 497.8 KiB`, back to M4-08's `497.7 KiB`), reduced mid-tier cold usable-map latency on `-17` to **p50 4,211 ms / p95 4,284 ms** (−850 ms p95 vs before; 716 ms below budget), and passed all four BUILD_BRIEF 9.1 budgets with zero budget changes and no new ADR required.
- **Owner action 11 (ADR 0005 — GPU measurement review):** stays open for the owner to review; all M5-12 measurements ran on Playwright bundled Chromium (`SwiftShader` software WebGL) as in M4-08 to M5-10, without re-opening or closing action 11.

### Budgets (mid-tier, 10 runs: `-16` before fix vs `-17` figures of record)

| Budget (`BUILD_BRIEF` 9.1) | Limit | Before fix (`-16`, mid-tier, 10 runs) | After fix (`-17`, mid-tier, 10 runs) | Verdict (`-17`) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed (`perf.mjs` / `npm run size`) | ≤ 500 KiB | 173.1 KiB (`172.1 KiB`) | **173.9 KiB** (`172.8 KiB`) | **pass** |
| First map: data + geometry, compressed | ≤ 3,072 KiB (3 MiB) | 520.8 KiB (344.5 + 176.3) | **497.8 KiB** (321.5 + 176.3) | **pass** |
| Time to usable map, cold p95 | ≤ 5,000 ms | 5,134 ms (p50 4,423 ms; **fail**) | **4,284 ms** (p50 4,211 ms, min 4,108, max 4,284) | **pass** |
| Filter response on cached slices, p95 (slower of the two maps) | < 300 ms | 198 ms interactive / 142 ms simple | **135 ms** interactive (p50 106 ms) / **129 ms** simple (p50 99 ms) | **pass** |
| Playback step response, cached (60 steps, map + table) | < 300 ms | 166 ms (p50 103 ms) | **149 ms** (p50 101 ms) | **pass** |
| Deployed artefact (`dist/` + release, local `-17` incl. TM) | < 750 MB | 11.28 MiB `dist/` + 566.77 MiB `-16` (578.05 MiB / 606.13 MB) | 11.29 MiB `dist/` + 566.77 MiB `-17` (578.06 MiB / 606.14 MB; public build omits TM shards under D-123) | **pass** |

### All pages measured at M5 exit (`2026-12-agri-fs-climate-17`, 10 runs per profile)

| Page / route | Mid-tier cold p50 / p95 | Mid-tier warm p95 | Desktop cold p50 / p95 | Desktop warm p95 | Filter / interaction p95 (mid / desk) | Data | Geometry | Lazy code | Budget verdict |
|---|---|---|---|---|---|---|---|---|---|
| Agriculture map (`/#/agriculture?v=1`) | 4,211 / **4,284 ms** | 1,061 ms | 306 / 385 ms | 203 ms | **135 ms** int., **129 ms** simple, **149 ms** step / 35, 28, 38 ms | 321.5 KiB | 176.3 KiB | 339.5 KiB | **pass** (all 4) |
| Overview (`/#/overview?v=1`) | 3,498 / 3,645 ms | 916 ms | 480 / 503 ms | 381 ms | — | 156.8 KiB | 0.0 KiB | 38.2 KiB | recorded |
| Country profile (`/#/profile/m49:854?v=1`) | 3,362 / 3,488 ms | 732 ms | 212 / 225 ms | 104 ms | — | 157.1 KiB | 0.0 KiB | 54.0 KiB | recorded |
| Country profile, lite (`…&lite=1`) | 3,362 / 3,496 ms | 758 ms | 249 / 257 ms | 131 ms | — | 157.1 KiB | 0.0 KiB | 54.0 KiB | recorded |
| Agriculture map, lite (`/#/agriculture?v=1&lite=1`) | 4,197 / 4,469 ms | 993 ms | 317 / 352 ms | 209 ms | — | 154.3 KiB | 176.3 KiB | 37.8 KiB | recorded (≤ 5 s) |
| Climate temperature (`/#/climate?v=1&i=faostat.et.7020.7271`) | 4,301 / 4,441 ms | 2,111 ms | 314 / 383 ms | 223 ms | — | 155.4 KiB | 176.3 KiB | 49.8 KiB (mid) / 341.3 KiB (desk) | recorded (≤ 5 s) |
| Climate emissions (`/#/climate?v=1&i=faostat.gt.6518.723113.source-3050`) | 4,311 / 4,406 ms | 1,034 ms | 323 / 388 ms | 232 ms | — | 159.0 KiB | 176.3 KiB | 39.7 KiB (mid) / 341.3 KiB (desk) | recorded (≤ 5 s) |
| Compare split maps, usable (`…&i=faostat.et.7020.7271&i2=…`) | 5,675 / 5,894 ms | 1,658 ms | 457 / 526 ms | 323 ms | — | 351.5 KiB | 176.3 KiB | 81.5 KiB | recorded |
| Compare split maps, both WebGL canvases | 7,559 / 7,801 ms | 2,584 ms | 948 / 1,062 ms | 862 ms | — | 351.5 KiB | 176.3 KiB | 373.0 KiB | recorded |
| Compare split maps, lite (`…&lite=1`) | 5,619 / 5,723 ms | 1,453 ms | 437 / 454 ms | 293 ms | — | 351.5 KiB | 176.3 KiB | 71.4 KiB | recorded |
| Compare scatter (`…&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110`) | 5,546 / 5,782 ms | 1,393 ms | 609 / 663 ms | 203 ms | **196 ms** (p50 91 ms) / 29 ms (p50 21 ms) | 353.8 KiB | 0.0 KiB | 241.4 KiB | **pass** (< 300 ms filter) |
| Compare stories (`/#/compare/m49:818?v=1&c=15&story=trade-exposure`) | 3,861 / 3,910 ms | 613 ms | 217 / 224 ms | 114 ms | **27 ms** (p50 19 ms) / 17 ms (p50 16 ms) | 178.1 KiB | 0.0 KiB | 71.4 KiB | **pass** (< 300 ms filter) |
| Data Catalogue, domains tab (`/#/catalogue?v=1&cv=domains`) | 3,029 / 3,198 ms | 639 ms | 191 / 200 ms | 123 ms | **38 ms** search (p50 18 ms) / 17 ms (p50 15 ms) | 156.9 KiB | 0.0 KiB | 13.7 KiB | **pass** (< 300 ms filter) |
| Example Gallery (`/#/catalogue/examples?v=1`) | 4,016 / 4,162 ms | 1,059 ms | 525 / 564 ms | 428 ms | **53 ms** (p50 34 ms) / 34 ms (p50 33 ms) | 231.9 KiB | 0.0 KiB | 24.6 KiB | **pass** (< 300 ms filter) |
| Build with FAOSTAT (`/#/build?v=1`) | 1,726 / 1,811 ms | 681 ms | 141 / 145 ms | 113 ms | **36 ms** copy (p50 33 ms) / 35 ms (p50 33 ms) | 0.5 KiB (mid) / 133.8 KiB (desk) | 0.0 KiB | 4.6 KiB | **pass** (< 300 ms filter) |
| Trade flows, Egypt wheat (`/#/trade/m49:818?v=1&i=faostat.tcl.15.5610`) | 9,504 / 10,201 ms | 6,237 ms | 1,642 / 2,005 ms | 2,045 ms | — | 358.2 KiB | 176.3 KiB | 516.1 KiB | recorded |
| Trade dense, Belgium coffee (`/#/trade/m49:056?v=1&i=faostat.tcl.656.5910&p=2024`) | 9,342 / 9,620 ms | 6,110 ms | 1,645 / 1,890 ms | 2,118 ms | top-N **41 ms**, show-all 98 ms, rapid **233 ms** (p50 150 ms) / 32, 32, 66 ms | 331.9 KiB | 176.3 KiB | 516.1 KiB | recorded (0 page errors; GC heap 20.4 MiB) |
| Trade World-level (`/#/trade/fao:5000?v=1&i=faostat.tcl.1882.5622`) | 4,286 / 4,605 ms | 1,916 ms | 323 / 356 ms | 202 ms | — | 158.8 KiB (mid) / 183.0 KiB (desk) | 176.3 KiB | 58.1 KiB | recorded (≤ 5 s) |

- **Notes on Compare scatter and Trade dense stress:** Compare scatter cached period-filter response improved from M5-03's 296 ms p95 to **p50 91 ms / p95 196 ms** on mid-tier (desktop p50 21 ms / p95 29 ms), over 100 ms below the 300 ms budget. In the Belgium dense-flow stress pass (108 partners, 1,864 rows), rapid year and measure switches finished at **p50 150 ms / p95 233 ms** on mid-tier (desktop p50 37 ms / p95 66 ms), with post-GC heap returning to 20.4 MiB (desktop 22.9 MiB) and zero page errors.

## Theme switch, high contrast, period playback, and globe toggle (M5-10)

Measured on 15 December 2026 (M5-10) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) on `2026-12-agri-fs-climate-16`, opening `/#/agriculture?v=1` before (at `origin/main` `53663f3`) and after M5-10 (`--profile mid-tier --runs 10`), including 60 cached period-slider switches per map renderer and 60 cached playback-step button clicks (`period-prev` / `period-next` verifying both map heading and table caption update). Raw after report: [`docs/perf/2026-12-15-m5-10-map.json`](perf/2026-12-15-m5-10-map.json). `PlaybackEngine` loads lazily on first Play click (`2.27 kB` raw / `0.91 kB` gzip JS; zero bytes transferred on cold map loads), and `src/geo/projection.ts` lives inside the already-lazy `MapLibreMap` chunk (`300.92 kB` gzip, +0.15 kB gzip). No budget was changed.

| Budget / measure (Agriculture map, 10 mid-tier runs on `-16`) | Target | Before (`53663f3`, p50 / p95) | After (M5-10, p50 / p95) | Verdict (after) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed (`perf.mjs` / `npm run size`) | ≤ 500 KiB | 171.2 KiB (`170.1 KiB`) | **173.1 KiB** (`172.1 KiB`) | **pass** |
| First map: data + geometry, compressed | ≤ 3,072 KiB (3 MiB) | 520.8 KiB (344.5 + 176.3) | **520.8 KiB** (344.5 + 176.3) | **pass** |
| Time to usable map, cold | ≤ 5,000 ms (p95) | 4,402 / **4,532 ms** | 4,374 / **4,538 ms** (min 4,294, max 4,538) | **pass** |
| Filter response on cached slices, interactive (60 switches) | < 300 ms (p95) | 106 / **191 ms** | 110 / **164 ms** | **pass** |
| Filter response on cached slices, simple (60 switches) | < 300 ms (p95) | 90 / **114 ms** | 93 / **125 ms** | **pass** |
| Playback step response, cached (60 steps, map + table) | < 300 ms (p95) | — | 99 / **133 ms** (min 71, max 214) | **pass** |
| Warm usable map | — | 984 / 1,088 ms | 946 / 1,115 ms | recorded |
| Cold / warm interactive map drawn | — | 7,168 / 7,306 ms (warm 1,744 / 2,012 ms) | 7,124 / 7,366 ms (warm 1,591 / 1,905 ms) | recorded |
| Cold CPU, all tasks / script (p50) | — | 2,481 / 969 ms | 2,214 / 899 ms | recorded |
| JS heap after usable map / after filters (p50) | — | 41.4 / 48.3 MiB | 41.3 / 44.1 MiB | recorded |
| Secondary pages cold ready (p50 / p95) | — | Overview 3,674 / 3,851 ms; Profile 3,531 / 3,677 ms; Climate temp 4,469 / 4,646 ms; Trade flows 9,209 / 9,516 ms; Trade dense 9,032 / 9,150 ms | Overview 3,660 / 3,773 ms; Profile 3,528 / 3,654 ms; Climate temp 4,396 / 4,614 ms; Trade flows 9,146 / 9,456 ms; Trade dense 8,977 / 9,053 ms (rapid filters p95 277 ms) | recorded |

- **What was fixed during M5-10:** importing `useThemePreference` and `setThemePreference` through the `@/geo` barrel in `App.tsx` initially pulled `d3-geo`, `SvgMap`, and `geo.css` into the initial shell (`170.1 → 189.6 KiB` gzip). Importing them directly from `@/geo/scheme` brought the initial shell right back to **172.1 KiB** gzip (`npm run size`; `173.1 KiB` on the wire in `perf.mjs`), keeping cold usable-map p50/p95 flat against the `53663f3` baseline (`4,402 → 4,374 ms` p50; `4,532 → 4,538 ms` p95, 462 ms below the 5,000 ms limit) and cached playback steps at **p50 99 ms / p95 133 ms**.

## Map performance with Share, Reproduce, and SVG/PNG export (M5-09)

Measured on 14 December 2026 (M5-09) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) as M4-08 to M5-08, on `2026-12-agri-fs-climate-16`, opening `/#/agriculture?v=1` (with `ShareButton` in the shell, `ReproducePanel`, and SVG/PNG export controls present on the map and trend). Ten cold and ten warm runs and sixty cached period switches per map renderer under the mid-tier profile (`--profile mid-tier --runs 10`), plus ten cold runs across the secondary pages and the dense-flow trade stress pass. Raw report: [`docs/perf/2026-12-14-m5-09-map.json`](perf/2026-12-14-m5-09-map.json). Because map PNG export rasterises the d3-geo Equal Earth SVG on demand rather than capturing a MapLibre WebGL canvas, `preserveDrawingBuffer` stays disabled (D-131), and `exportImage` loads lazily on click (`5.38 kB` raw / `2.26 kB` gzip JS; zero bytes transferred during cold or warm map loads). No budget was changed.

| Budget / measure (Agriculture map with export controls, 10 mid-tier runs on `-16`) | Target | Mid-tier (p50 / p95) | Verdict |
|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | **171.2 KiB** (`npm run size`: 170.1 KiB) | **pass** |
| First map: data + geometry, compressed | ≤ 3,072 KiB (3 MiB) | **520.8 KiB** (data 344.5 KiB + geometry 176.3 KiB) | **pass** |
| Time to usable map, cold p95 | ≤ 5,000 ms | 4,506 ms / **4,940 ms** (min 4,203 ms, max 4,940 ms) | **pass** |
| Filter response on cached slices, p95 (slower of the two maps) | < 300 ms | interactive 81 / **114 ms**; simple 53 / **138 ms** | **pass** |
| Warm usable map | — | 858 / 1,025 ms | recorded |
| Cold / warm interactive map drawn | — | 7,414 / 7,705 ms (warm 1,485 / 1,957 ms) | recorded |
| Cold CPU, all tasks / script (p50 / p95) | — | 2,724 / 3,812 ms (script 965 / 1,488 ms) | recorded |
| JS heap after usable map / after filter changes (p50) | — | 43.2 / 51.7 MiB | recorded |
| Secondary pages cold ready (p50 / p95) | — | Overview 3,700 / 4,167 ms; Profile 3,631 / 4,180 ms (0 shards); Climate temperature 4,566 / 5,046 ms; Climate emissions 4,492 / 4,871 ms; Trade flows 9,363 / 10,265 ms; Trade dense 9,170 / 9,747 ms (rapid filters p95 127 ms) | recorded |

- **What was fixed during M5-09:** before commit `a177167`, rendering the closed `ReproducePanel` body eagerly in the DOM and rebuilding `observedSourceIds` on every period frame caused mid-tier filter response p95 to spike to 900 ms and cold usable map p95 to 5,543 ms, while pulling the full `src/core` barrel into the shell grew `npm run size` to 188.0 KiB gzip. Mounting `ReproducePanel` body content only when `<details>` is opened, memoising `observedSourceIds`, moving `pinnedShareHash`/`buildShareUrl` into `src/core/state/url.ts`, and enabling `rolldownOptions.treeshake.moduleSideEffects` for pure `src/core/` in `vite.config.ts` reduced the initial shell by 17.9 KiB gzip (`188.0 → 170.1 KiB`), cut mid-tier filter response p95 to **138 ms** (interactive **114 ms**), and brought cold usable map p95 to **4,940 ms** — passing all four BUILD_BRIEF 9.1 budgets without any budget change.

## Build with FAOSTAT hub (M5-08)

Measured on 14 December 2026 (M5-08) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) as M4-08 to M5-07, on `2026-12-agri-fs-climate-16`, opening `/#/build?v=1`. Ten cold and ten warm loads per profile, and sixty copy-button interactions across the recipe commands and data-free capacity templates per profile. Raw report: [`docs/perf/2026-12-14-m5-08-build.json`](perf/2026-12-14-m5-08-build.json). `BuildModule` loads as its own standalone Vite chunk (`8.93 kB` raw / `2.15 kB` gzip JS, `2.64 kB` raw / `0.82 kB` gzip CSS). No budget was changed.

| Budget / measure (Build with FAOSTAT hub, 10 runs on `-16`) | Target | Mid-tier (p50 / p95) | Desktop (p50 / p95) | Verdict (mid-tier) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 184.4 KiB | 184.4 KiB | **pass** |
| Copy interaction response (60 clicks) | < 300 ms (p95) | 33 ms / **70 ms** | 33 ms / 34 ms | **pass** |
| Cold ready (hub rendered) | — | 1,953 / 2,213 ms | 208 / 231 ms | recorded |
| Warm ready (hub rendered) | — | 637 / 772 ms | 98 / 129 ms | recorded |
| Cold transferred (shell / lazy code / data / geometry) | — | 184.4 / 3.4 / 0.5 / 0.0 KiB | 184.4 / 3.4 / 156.8 / 0.0 KiB | recorded |
| Warm transferred (shell / lazy code / data / geometry) | — | 0.2 / 0.0 / 69.0 / 0.0 KiB | 0.2 / 0.0 / 0.2 / 0.0 KiB | recorded |
| Cold CPU, all tasks / script (p50) | — | 984 / 347 ms | 211 / 67 ms | recorded |
| JS heap after ready / after clicks (p50) | — | 3.4 / 7.7 MiB | 6.4 / 12.7 MiB | recorded |

## Example gallery (M5-07)

Measured on 14 December 2026 (M5-07) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) as M4-08 to M5-06, on `2026-12-agri-fs-climate-16`, opening `/#/catalogue/examples?v=1` (six release-pinned examples computing live figures from `index/latest`, wheat bilateral trade shard, and newest-decade ET/QCL shards for D-117 scatter). Ten cold and ten warm loads per profile, and sixty cached example-type filter switches (`All`, `Thematic`, `Cross-theme`) per profile. Raw report: [`docs/perf/2026-12-14-m5-07-gallery.json`](perf/2026-12-14-m5-07-gallery.json). `ExampleGallery` loads as its own standalone Vite chunk (`17.43 kB` raw / `4.62 kB` gzip). No budget was changed.

| Budget / measure (Example gallery, 10 runs on `-16`) | Target | Mid-tier (p50 / p95) | Desktop (p50 / p95) | Verdict (mid-tier) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 177.5 KiB | 177.5 KiB | **pass** |
| Cached filter response (60 switches) | < 300 ms (p95) | 51 ms / **84 ms** | 33 ms / 34 ms | **pass** |
| Cold ready (6 examples + live figures rendered) | — | 4,292 / 4,500 ms | 633 / 726 ms | recorded |
| Warm ready (6 examples + live figures rendered) | — | 1,152 / 1,252 ms | 452 / 478 ms | recorded |
| Cold transferred (shell / lazy code / data / geometry) | — | 177.5 / 13.5 / 231.8 / 0.0 KiB | same | recorded |
| Warm transferred (shell / lazy code / data / geometry) | — | 0.2 / 0.0 / 0.2 / 0.0 KiB | same | recorded |
| Cold CPU, all tasks / script (p50) | — | 1,772 / 678 ms | 307 / 117 ms | recorded |
| JS heap after ready / after filter switches (p50) | — | 10.6 / 17.8 MiB | 9.7 / 17.1 MiB | recorded |

## Data Catalogue and universal search (M5-06)

Measured on 14 December 2026 (M5-06) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) as M4-08 to M5-05, on `2026-12-agri-fs-climate-16` (334 series, 369 geographies, 699 periods, 69 live FAOSTAT domains in `catalogue/domains.json`, 2,823,210 series observations, 1,157,284 local-only bilateral trade observations; 568.68 MiB across 6,281 files; +0.13 MiB over `-15`), opening `/#/catalogue?v=1`. Ten cold and ten warm loads per profile, and sixty universal search typing interactions (`cote d'ivoire`, `ble`, `wheat`, `emissions`, `TM`, `water stress`) per profile. Raw report: [`docs/perf/2026-12-14-m5-06-catalogue.json`](perf/2026-12-14-m5-06-catalogue.json). No budget was changed.

| Budget / measure (Data Catalogue and universal search, 10 runs on `-16`) | Target | Mid-tier (p50 / p95) | Desktop (p50 / p95) | Verdict (mid-tier) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 167.9 KiB | 167.9 KiB | **pass** |
| Universal search response (60 interactions) | < 300 ms (p95) | 22 ms / **45 ms** | 16 ms / 18 ms | **pass** |
| Cold ready (Data Catalogue rendered) | — | 3,096 / 3,260 ms | 228 / 264 ms | recorded |
| Warm ready (Data Catalogue rendered) | — | 767 / 922 ms | 124 / 146 ms | recorded |
| Cold transferred (shell / lazy code / data / geometry) | — | 167.9 / 8.2 / 156.8 / 0.0 KiB | same | recorded |
| Warm transferred (shell / lazy code / data / geometry) | — | 0.2 / 0.0 / 0.2 / 0.0 KiB | same | recorded |
| Cold CPU, all tasks / script (p50) | — | 1,319 / 455 ms | 241 / 88 ms | recorded |
| JS heap after ready / after search interactions (p50) | — | 7.6 / 13.8 MiB | 7.6 / 13.8 MiB | recorded |

- **Universal search index build time (`buildSearchIndex` on `-16`, 20 runs):** `815` entries (`369` geographies, `334` series, `43` commodities, and `69` live FAOSTAT domains) built strictly from the loaded release catalogues in **p50 2.74 ms, p95 5.91 ms, max 6.02 ms** with zero network requests.
- **Release build on this laptop:** 6,556 s (1 h 49 min) and 568.68 MiB on disk for `2026-12-agri-fs-climate-16` (6,281 files; 0 errors, 5 expected warnings, 0 reconciliation mismatches across 1,610 source rows, 927,211 derived values, and 703 bilateral trade rows).

## Story presets (M5-05)

Measured on 14 December 2026 (M5-05) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) as M4-08 to M5-03, on `2026-12-agri-fs-climate-15`, opening `/#/compare/m49:818?v=1&c=15&story=trade-exposure` (Egypt wheat trade exposure: `index/latest`, TCL, FBS, bilateral TM shard, and static hypothetical supplier reduction). Ten cold and ten warm loads per profile, and forty cached hypothetical-reduction filter switches (`story-reduction` across 50 %, 10 %, 100 %, and 25 %) per profile. Raw report: [`docs/perf/2026-12-14-m5-05-story.json`](perf/2026-12-14-m5-05-story.json). No budget was changed.

| Budget / measure (Compare Story preset 5, 10 runs on `-15`) | Target | Mid-tier (p50 / p95) | Desktop (p50 / p95) | Verdict (mid-tier) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 157.8 KiB | 157.8 KiB | **pass** |
| Cached filter response (40 switches) | < 300 ms (p95) | 36 ms / **66 ms** | 16 ms / 18 ms | **pass** |
| Cold ready (story statements rendered) | — | 4,153 / 4,550 ms | 272 / 303 ms | recorded |
| Warm ready (story statements rendered) | — | 756 / 904 ms | 120 / 140 ms | recorded |
| Cold transferred (shell / lazy code / data / geometry) | — | 157.8 / 44.3 / 178.0 / 0.0 KiB | same | recorded |
| Warm transferred (shell / lazy code / data / geometry) | — | 0.2 / 0.0 / 0.2 / 0.0 KiB | same | recorded |
| Cold CPU, all tasks / script (p50) | — | 1,716 / 624 ms | 233 / 87 ms | recorded |
| JS heap after ready / after filter switches (p50) | — | 7.1 / 10.9 MiB | 7.1 / 11.4 MiB | recorded |

## Compare scatter mode (M5-03)

Measured on 14 December 2026 (M5-03) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) as M4-08 and M5-02, on `2026-12-agri-fs-climate-15`, opening `/#/compare?v=1&p=2021&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110` (SDG 6.4.2 water stress against area equipped for irrigation). Ten cold and ten warm loads per profile, and sixty cached period switches (`scatter-period` across six years) per profile. Raw report: [`docs/perf/2026-12-14-m5-03-scatter.json`](perf/2026-12-14-m5-03-scatter.json). No budget was changed.

| Budget / measure (Compare scatter, 10 runs on `-15`) | Target | Mid-tier (p50 / p95) | Desktop (p50 / p95) | Verdict (mid-tier) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 142.4 KiB | 142.4 KiB | **pass** |
| Cached period-filter response (60 switches) | < 300 ms (p95) | 118 ms / **296 ms** | 25 ms / 45 ms | **pass** |
| Cold ready (chart SVG + matched table) | — | 5,679 / 7,157 ms | 660 / 737 ms | recorded |
| Warm ready (chart SVG + matched table) | — | 1,444 / 3,443 ms | 216 / 255 ms | recorded |
| Cold transferred (shell / lazy code / data / geometry) | — | 142.4 / 209.3 / 353.7 / 0.0 KiB | same | recorded |
| Warm transferred (shell / lazy code / data / geometry) | — | 0.2 / 0.0 / 0.2 / 0.0 KiB | same | recorded |
| Cold CPU, all tasks / script (p50) | — | 2,525 / 1,090 ms | 383 / 172 ms | recorded |
| JS heap after ready / after filter switches (p50) | — | 19.3 / 25.5 MiB | 19.1 / 32.9 MiB | recorded |

- **What was fixed during M5-03:** the initial ten-run mid-tier measurement failed the filter-response budget at p50 370 ms / p95 716 ms (heap jumping from 17.6 to 43.1 MiB) because `ScatterChartView` disposed and re-initialised ECharts on every period switch, `buildScatter` re-scanned all decade observations on every period change, the two 334-series `<select>` lists rebuilt on every render, and both country tables (~350 rows) re-rendered synchronously on the high-priority period frame. Reusing one ECharts instance with in-place updates, pre-indexing periods once per series pair (`prepareScatter` / `buildScatterForPeriod`), memoising the series option lists and geography sort order, and deferring the below-the-fold tables with `useDeferredValue` brought mid-tier filter response down to p50 118 ms / p95 296 ms (desktop p50 25 ms / p95 45 ms) and lowered post-filter heap to 25.5 MiB.

## Fixed-dimension latest index on the country profile (M5-02)

Measured on 14 December 2026 (M5-02) on the same Windows 11 laptop and Playwright bundled Chromium (`159.0.8154.6`) as M4-08, comparing pre-1.15.0 `2026-12-agri-fs-climate-14` (where GT fixed-dimension series `source: '3050'` fall back to shard reads) against contracts `1.15.0` `2026-12-agri-fs-climate-15` (334 series, 369 geographies, 699 periods, 2,823,210 series observations, 1,157,284 local-only bilateral trade observations; 568.55 MiB across 6,280 files; +0.24 MiB over `-14`). Ten cold and ten warm runs per profile on `/#/profile/m49:854?v=1` (Burkina Faso), waiting for both the main profile and the climate section (`aria-busy="false"`). No budget was changed.

Raw reports:

- Before (`2026-12-agri-fs-climate-14`, pre-1.15.0 GT shard fallback, 10 runs): [`docs/perf/2026-12-14-m5-02-profile-before-14.json`](perf/2026-12-14-m5-02-profile-before-14.json).
- After (`2026-12-agri-fs-climate-15`, contracts 1.15.0 fixed-dimension latest index, 10 runs): [`docs/perf/2026-12-14-m5-02-profile-after-15.json`](perf/2026-12-14-m5-02-profile-after-15.json).

| Profile metric (`/#/profile/m49:854?v=1`, 10 runs) | `-14` (pre-1.15.0) | `-15` (contracts 1.15.0) | Delta |
|---|---|---|---|
| Cold requests (total / shard / GT shard) | 20 / 2 / 2 | **16 / 0 / 0** | −4 requests (−2 GT shards, −2 GT series indexes) |
| Cold data transferred, compressed | 199.7 KiB | **157.0 KiB** | −42.7 KiB (−21.4 %) |
| Warm data transferred, compressed | 18.1 KiB | **0.2 KiB** | −17.9 KiB |
| Mid-tier cold ready (p50 / p95) | 3,819 / 3,949 ms | **3,408 / 3,690 ms** | −411 ms p50 / −259 ms p95 |
| Mid-tier warm ready (p50 / p95) | 951 / 1,079 ms | **784 / 945 ms** | −167 ms p50 / −134 ms p95 |
| Desktop cold ready (p50 / p95) | 301 / 391 ms | **267 / 329 ms** | −34 ms p50 / −62 ms p95 |
| Desktop warm ready (p50 / p95) | 146 / 166 ms | **130 / 157 ms** | −16 ms p50 / −9 ms p95 |
| Initial shell JS + CSS, compressed (budget ≤ 500 KiB) | 136.9 KiB | **136.9 KiB** | 0.0 KiB (pass) |

- **Release build on this laptop:** 5,870.3 s (1 h 38 min) and 568.55 MiB on disk for `2026-12-agri-fs-climate-15` (6,280 files; 0 errors, 5 expected warnings, 0 reconciliation mismatches across 1,610 source rows, 927,211 derived values, and 703 bilateral trade rows).

## Climate & Resources, comparison maps, and M4 exit (M4-08)

Measured on 13 December 2026 (M4-08) on `2026-12-agri-fs-climate-14` (334 series, 369 geographies, 699 periods, 2,823,210 series observations, 1,157,284 bilateral trade observations; 568.31 MiB on disk across 6,280 files). Same Windows 11 laptop as M3-11 (Intel Core Ultra 5 125U, 12 cores / 14 logical processors, 32 GiB RAM), Playwright bundled Chromium `159.0.8154.6` (`chromium_headless_shell`, SwiftShader software WebGL — same headless shell family as CI). Ten cold and ten warm runs per profile; sixty filter changes per map.

Raw reports:

- Agriculture route and all pages (including Climate & Resources and synchronised comparison split maps), mid-tier, 10 runs: [`docs/perf/2026-12-13-m4-08-mid-tier.json`](perf/2026-12-13-m4-08-mid-tier.json).
- Agriculture route and all pages, desktop, 10 runs: [`docs/perf/2026-12-13-m4-08-desktop.json`](perf/2026-12-13-m4-08-desktop.json).
- Climate & Resources route (`/#/climate?v=1&i=faostat.et.7020.7271`, temperature anomaly with diverging scale and meteorological-year slider), mid-tier, 10 runs: [`docs/perf/2026-12-13-m4-08-climate-mid-tier.json`](perf/2026-12-13-m4-08-climate-mid-tier.json).

### Budgets (mid-tier, 10 runs, Playwright bundled Chromium)

Every BUILD_BRIEF 9.1 budget passes on both the Agriculture and Climate & Resources routes; no budget is changed and no ADR is required.

| Budget | Target | Agriculture (mid-tier, 10 runs) | Climate & Resources (mid-tier, 10 runs) | Verdict |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 136.8 KiB | 136.8 KiB | pass |
| First representative map: data + geometry, compressed | ≤ 3 MiB | 497.7 KiB (data 321.4, geometry 176.3) | 527.7 KiB (data 351.4, geometry 176.3) | pass |
| Time to usable map, mid-tier, cold p95 | ≤ 5 s | p50 3,914 ms, **p95 4,394 ms** | p50 4,043 ms, **p95 4,265 ms** | pass |
| Filter response on cached slices, p95 | < 300 ms | **129 ms interactive** (p50 75 ms), 97 ms simple (p50 55 ms) | **220 ms interactive** (p50 122 ms), 163 ms simple (p50 87 ms) | pass |
| Deployed artefact | < 750 MB | 10.04 MiB `dist/` + 568.31 MiB release (578.35 MiB / 606.45 MB) | same release | pass |

### Both profiles and pages, including Climate & Resources and comparison split maps (10 runs)

| Measure (agriculture map) | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 |
|---|---|---|---|---|
| Cold: time to a usable map | 3,914 ms | 4,394 ms | 387 ms | 606 ms |
| Warm: time to a usable map | 808 ms | 1,201 ms | 216 ms | 292 ms |
| Cold: interactive map drawn | 6,703 ms | 6,889 ms | 715 ms | 996 ms |
| Warm: interactive map drawn | 1,399 ms | 1,845 ms | 486 ms | 603 ms |
| Filter response, interactive map (60 changes) | 75 ms | 129 ms | 35 ms | 46 ms |
| Filter response, simple map (60 changes) | 55 ms | 97 ms | 22 ms | 30 ms |
| Cold CPU, all main-thread tasks | 2,149 ms | 3,311 ms | 665 ms | 832 ms |
| Cold CPU, script | 769 ms | 1,278 ms | 269 ms | 348 ms |
| JS heap after usable map / after filters (p50) | 47.1 / 48.9 MiB | | 45.5 / 52.3 MiB | |

| Page, cold (no budget of its own) | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 | Data | Geometry | Lazy code |
|---|---|---|---|---|---|---|---|
| Overview (`#/overview?v=1`) | 3,253 ms | 3,391 ms | 500 ms | 582 ms | 156.6 KiB | 0.0 KiB | 29.3 KiB |
| Country profile, Burkina Faso (`#/profile/m49:854?v=1`, with climate and trade) | 3,022 ms | 3,426 ms | 249 ms | 284 ms | 156.9 KiB | 0.0 KiB | 33.5 KiB |
| Country profile, low-bandwidth (`…&lite=1`) | 3,017 ms | 3,377 ms | 267 ms | 285 ms | 156.9 KiB | 0.0 KiB | 33.5 KiB |
| Agriculture map, low-bandwidth (`#/agriculture?v=1&lite=1`) | 3,964 ms | 4,435 ms | 376 ms | 517 ms | 154.3 KiB | 176.3 KiB | 28.9 KiB |
| Climate & Resources, temperature (`#/climate?v=1&i=faostat.et.7020.7271`) | 3,895 ms | 4,245 ms | 363 ms | 392 ms | 155.4 KiB | 176.3 KiB | 30.7 KiB (mid-tier) / 332.5 KiB (desktop) |
| Climate & Resources, agrifood emissions (`#/climate?v=1&i=faostat.gt.6518.723113.source-3050`) | 3,935 ms | 4,132 ms | 355 ms | 411 ms | 158.9 KiB | 176.3 KiB | 30.7 KiB (mid-tier) / 332.5 KiB (desktop) |
| Compare split maps, usable (`#/compare?v=1&i=faostat.et.7020.7271&i2=faostat.et.7020.7271`) | 5,157 ms | 5,749 ms | 555 ms | 606 ms | 351.4 KiB | 176.3 KiB | 47.2 KiB |
| Compare split maps, both WebGL canvases ready (`…i2=faostat.et.7020.7271`) | 7,096 ms | 7,683 ms | 1,023 ms | 1,093 ms | 351.4 KiB | 176.3 KiB | 338.9 KiB |
| Compare split maps, low-bandwidth SVG (`…&lite=1`) | 5,272 ms | 5,542 ms | 486 ms | 537 ms | 351.4 KiB | 176.3 KiB | 37.1 KiB |
| Trade flows, Egypt wheat imports (`#/trade/m49:818?v=1&i=faostat.tcl.15.5610`) | 8,758 ms | 9,234 ms | 1,776 ms | 1,910 ms | 358.1 KiB | 176.3 KiB | 506.8 KiB |
| Trade dense flows, Belgium green coffee exports (`#/trade/m49:056?v=1&i=faostat.tcl.656.5910&p=2024`) | 8,813 ms | 9,158 ms | 1,769 ms | 2,030 ms | 331.9 KiB | 176.3 KiB | 506.8 KiB |
| Trade World-level item, Agricultural Products (`#/trade/fao:5000?v=1&i=faostat.tcl.1882.5622`) | 3,993 ms | 4,066 ms | 360 ms | 407 ms | 158.7 KiB | 176.3 KiB | 48.8 KiB (mid-tier) / 340.5 KiB (desktop) |

- **Notes on M4 measurements:** adding Climate & Resources, synchronised split maps, climate presets, and the profile climate section added 6.4 KiB to the compressed initial shell (130.4 → 136.8 KiB, still 27 % of the 500 KiB budget). The country profile cold mid-tier p50 stays at 3,022 ms (M3-11: 2,934 ms). The Climate & Resources map matches Agriculture's cold usable timing (p50 3,895–4,043 ms, p95 4,245–4,265 ms) and passes the < 300 ms cached filter budget (interactive p95 220 ms, simple p95 163 ms). Synchronised split maps load both panes in 555 ms p50 on desktop (1,023 ms for both WebGL canvases) and 5,157 ms p50 usable / 7,096 ms both WebGL canvases on mid-tier slow 4G (no BUILD_BRIEF 9.1 budget applies to the two-map workspace; recorded for M5/M6 tracking).
- **Release build on this laptop:** 6,865.2 s (1 h 54 min) and 568.31 MiB on disk for `2026-12-agri-fs-climate-14` (6,280 files).

## Dense flows, stress pass, and M3 exit (M3-11)

Measured on 12 December 2026 (M3-11) on `2026-12-agri-fs-13` (324 series, 336 geographies, 634 periods, 2,728,835 observations, 1,157,284 bilateral trade observations; 551.1 MiB on disk). **Host change:** these runs were taken on a Windows 11 laptop (Intel Core Ultra 5 125U, 12 cores / 14 logical processors, 32 GiB RAM, Intel Graphics driver `32.0.101.6651`), not the 4-core cloud Xeon used in M1-11 to M3-10, so they are not compared run-for-run with the earlier figures. Ten cold and ten warm runs per profile; sixty filter changes per map.

Raw reports:

- Playwright bundled Chromium `159.0.8154.6` (`chromium_headless_shell`, SwiftShader software WebGL — same headless shell family as CI): [`docs/perf/2026-12-12-m3-11-swiftshader.json`](perf/2026-12-12-m3-11-swiftshader.json) (mid-tier, 10 runs) and [`docs/perf/2026-12-12-m3-11-swiftshader-desktop.json`](perf/2026-12-12-m3-11-swiftshader-desktop.json) (desktop, 10 runs).
- Local Google Chrome `159.0.8154.58` (`ANGLE (Intel, Intel(R) Graphics (0x00007D45) Direct3D11 vs_5_0 ps_5_0, D3D11)` hardware GPU): [`docs/perf/2026-12-12-m3-11-gpu.json`](perf/2026-12-12-m3-11-gpu.json) (mid-tier and desktop, 10 runs each).

### Budgets (mid-tier, 10 runs, Playwright bundled Chromium)

Every BUILD_BRIEF 9.1 budget passes on this host; no budget is changed.

| Budget | Target | Result (mid-tier, 10 runs) | Verdict |
|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 130.4 KiB | pass |
| First representative map: data + geometry, compressed | ≤ 3 MiB | 490.5 KiB (data 314.0, geometry 176.5) | pass |
| Time to usable map, mid-tier, cold p95 | ≤ 5 s | p50 3,950 ms, **p95 4,073 ms** | pass |
| Filter response on cached slices, p95 | < 300 ms | **187 ms interactive** (p50 105 ms), 107 ms simple (p50 85 ms) | pass |
| Deployed artefact | < 750 MB | 9.88 MiB `dist/` + 551.1 MiB release (~561 MiB / 588 MB) | pass |

### Both profiles and trade pages (Playwright bundled Chromium, 10 runs)

| Measure (agriculture map) | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 |
|---|---|---|---|---|
| Cold: time to a usable map | 3,950 ms | 4,073 ms | 308 ms | 371 ms |
| Warm: time to a usable map | 875 ms | 1,094 ms | 173 ms | 219 ms |
| Cold: interactive map drawn | 6,630 ms | 6,901 ms | 563 ms | 641 ms |
| Warm: interactive map drawn | 1,588 ms | 2,060 ms | 418 ms | 475 ms |
| Filter response, interactive map (60 changes) | 105 ms | 187 ms | 30 ms | 44 ms |
| Filter response, simple map (60 changes) | 85 ms | 107 ms | 21 ms | 29 ms |
| Cold CPU, all main-thread tasks | 2,144 ms | 2,394 ms | 539 ms | 618 ms |
| Cold CPU, script | 833 ms | 1,010 ms | 218 ms | 255 ms |
| JS heap after usable map / after filters (p50) | 40.4 / 43.6 MiB | | 53.5 / 67.2 MiB | |

| Page, cold (no budget of its own) | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 | Data | Geometry | Lazy code |
|---|---|---|---|---|---|---|---|
| Overview (`#/overview?v=1`) | 3,283 ms | 3,360 ms | 484 ms | 512 ms | 148.2 KiB | 0.0 KiB | 29.1 KiB |
| Country profile, Burkina Faso (`#/profile/m49:854?v=1`) | 2,934 ms | 3,107 ms | 217 ms | 238 ms | 148.6 KiB | 0.0 KiB | 33.1 KiB |
| Country profile, low-bandwidth (`…&lite=1`) | 3,023 ms | 3,057 ms | 234 ms | 254 ms | 148.6 KiB | 0.0 KiB | 33.1 KiB |
| Agriculture map, low-bandwidth (`#/agriculture?v=1&lite=1`) | 3,931 ms | 4,105 ms | 317 ms | 347 ms | 146.9 KiB | 176.5 KiB | 28.7 KiB |
| Trade flows, Egypt wheat imports (`#/trade/m49:818?v=1&i=faostat.tcl.15.5610`) | 8,646 ms | 8,758 ms | 1,511 ms | 1,566 ms | 350.6 KiB | 176.5 KiB | 506.6 KiB |
| Trade dense flows, Belgium green coffee exports (`#/trade/m49:056?v=1&i=faostat.tcl.656.5910&p=2024`; 108 partners in 2024, densest 2020s shard: 1,864 rows, 192.4 KB) | 8,488 ms | 8,536 ms | 1,461 ms | 1,616 ms | 324.4 KiB | 176.5 KiB | 506.6 KiB |
| Trade World-level item, Agricultural Products (`#/trade/fao:5000?v=1&i=faostat.tcl.1882.5622`) | 3,955 ms | 4,096 ms | 328 ms | 366 ms | 151.3 KiB | 176.5 KiB | 48.9 KiB (mid-tier) / 340.2 KiB (desktop) |

### Dense-flow stress pass and memory (Belgium green coffee, 108 partners)

`scripts/perf.mjs` opens the densest bilateral flow in the release, switches top-N flow caps (`5 / 20 / 10 / 20 / 5 / 10`), expands "Show all partners" to render all 108 rows and collapses back, runs rapid year and quantity/value filter changes, and records `JSHeapUsedSize` before, immediately after, and after CDP garbage collection (`HeapProfiler.collectGarbage`):

| Stress measure (Playwright Chromium) | Mid-tier | Desktop |
|---|---|---|
| Top-N switches (5/10/20, n = 6) | p50 31 ms, p95 47 ms | p50 31 ms, p95 32 ms |
| Expand all 108 partners ("Show all partners") | 68 ms | 25 ms |
| Rapid year and measure switches (n = 8) | p50 149 ms, p95 265 ms | p50 43 ms, p95 73 ms |
| JS heap: before → after → after GC | 27.4 → 63.9 → **19.2 MiB** | 20.2 → 42.9 → **22.2 MiB** |
| Page errors | 0 | 0 |

### Hardware GPU measurement (owner action 11 — recorded, left open for owner)

Measured on the same laptop and release using local Chrome `159.0.8154.58` with hardware WebGL (`ANGLE (Intel, Intel(R) Graphics (0x00007D45) Direct3D11 vs_5_0 ps_5_0, D3D11)`, [`docs/perf/2026-12-12-m3-11-gpu.json`](perf/2026-12-12-m3-11-gpu.json)):

- **Desktop (unthrottled, 10 runs, n = 60):** interactive map filter response **p50 31 ms, p95 80 ms** (min 16 ms, max 95 ms), matching the simple SVG map (**p50 30 ms, p95 90 ms**, min 12 ms, max 98 ms). Trade flow pages are slightly faster than SwiftShader: Egypt wheat cold p50 **1,331 ms** (p95 1,374 ms) and Belgium coffee cold p50 **1,321 ms** (p95 1,387 ms). Dense-flow stress pass on desktop: top-N p50 31 ms / p95 32 ms; show-all 68 ms; rapid filters p50 83 ms / p95 138 ms; heap 20.5 → 45.6 → 22.5 MiB after GC.
- **Mid-tier (4× CPU throttling in Chrome `--headless=new` on Windows):** cold usable map passes at p50 4,186 ms / p95 4,299 ms, but the filter step stalls periodically on **both** maps — interactive p50 385 ms / p95 976 ms and simple SVG p50 310 ms / p95 776 ms (against 187 ms and 107 ms on the exact same machine in Playwright's `chromium_headless_shell`). Because the pure-SVG map with no WebGL shows the same 7× jump under Chrome `--headless=new` + 4× CDP throttling on Windows, those stalls are frame-pacing overhead in headless full Chrome rather than WebGL drawing cost. Owner action 11 stays open for the owner to review.

- **Release build on this laptop:** 6,825.9 s (1 h 54 min) and 551.1 MiB on disk for `2026-12-agri-fs-13` (6,212 files).

## Crop thread and profile trade (M3-10)

Measured on 12 December 2026 (M3-10) with `2026-12-agri-fs-13` (-12 plus the reviewed production links, contracts 1.13.0), ten cold loads on the mid-tier profile. The raw report is [`docs/perf/2026-12-12-m3-10.json`](perf/2026-12-12-m3-10.json); the failing measurement before the fix is [`docs/perf/2026-12-12-m3-10-before-fix.json`](perf/2026-12-12-m3-10-before-fix.json).

- **Budgets** all pass (mid-tier): shell 130.4 KiB; first map 490.6 KiB; cold usable map p95 4,213 ms; filter response p95 201 ms (p50 138 ms; simple map p95 160 ms, p50 115 ms; 60 changes each).
- **What was fixed.** The first ten-run measurement failed the filter budget: p95 354 ms, p50 160 ms (a three-run measurement gave 344 and 140). The same release, with the crop thread taken out of the Agriculture view in a build that was not committed, gave p95 169 ms and p50 132 ms, so the thread was the cause. It re-rendered on every period change although nothing it shows depends on the period; it is now memoised (D-105) and moving the period leaves it alone.
- **Other pages** (measured before the fix, which does not touch them): Trade page of Egypt, flow map drawn at 8,813 ms cold p50 mid-tier and 1,700 ms desktop (M3-09: 8,763 and 1,733); profile of Burkina Faso, with its new trade section, p50 2,951 ms and p95 3,012 ms mid-tier, 186 ms desktop p50. Desktop filter response p95 49 ms.
- **Release build:** 5,035 s and 573 MB on disk for -13 (-12: 5,074 s and 573 MB); the production links add nothing measurable.

## Food-balance panel (M3-09)

Measured on 12 December 2026 (M3-09) with `2026-12-agri-fs-12` (-11 plus 45 FBS series and 18 derived ratios), three cold loads per profile. The raw report is [`docs/perf/2026-12-12-m3-09.json`](perf/2026-12-12-m3-09.json).

- **Budgets** all pass (mid-tier): shell 129.6 KiB; first map 490.0 KiB; cold usable map p95 4,056 ms; filter response p95 259 ms.
- **Trade page of Egypt:** flow map drawn at 8,763 ms cold p50 mid-tier and 1,733 ms desktop (M3-08: 8,506 and 1,535), data 350.1 KiB (M3-08: 338.3). A first run, with the food-balance table loading its seven series at once, gave 10,310 and 1,942 ms with 574.6 KiB of data, so the table now loads only when the reader opens it (D-103).
- **Release build:** 5,074 s and 573 MB on disk for -12 (-11: 3,820 s and 547 MB); it adds the FBS archive (5.4 million rows) and 63 series to what -11 reads and writes; the time of each step was not measured.

## Partner analysis (M3-08)

Measured on 12 December 2026 (M3-08) with `2026-12-agri-fs-11` (-10 plus 11 regional files), three cold loads per profile. The raw report is [`docs/perf/2026-12-12-m3-08.json`](perf/2026-12-12-m3-08.json).

- **Budgets** all pass (mid-tier): shell 127.8 KiB; first map 478.2 KiB; cold usable map p95 3,827 ms; filter response p95 156 ms.
- **Trade page of Egypt:** flow map drawn at 8,506 ms cold p50 mid-tier and 1,535 ms desktop (M3-07: 8,729 and 1,837). The coverage, concentration, and mirror panels use rows the page already holds; the trade lazy code grows from 500.2 to 504.0 KiB.
- **Regional files** load only when their panel opens: 241–280 KB each, 17–21 KB compressed.
- **Release build:** 3,820 s and 547 MB on disk for -11, which adds the regional sums to -10's content.

## Flow map (M3-07)

Measured on 11 December 2026 (M3-07) with `2026-12-agri-fs-10` (M3-06's release; 261 series, 1,157,284 trade rows), three cold loads per profile. The raw report is [`docs/perf/2026-12-11-m3-07.json`](perf/2026-12-11-m3-07.json). `npm run perf` now also opens the Trade page of Egypt (`#/trade/m49:818?v=1&i=faostat.tcl.15.5610`, wheat import quantity) and stops when the interactive flow map is idle with its lines drawn (`data-flows-drawn`). BUILD_BRIEF 9.1 has no budget for this page; the numbers are recorded so later changes can be compared.

| Profile | Flow map drawn, cold p50 / p95 | Data | Geometry | Lazy code |
|---|---|---|---|---|
| Mid-tier phone, slow 4G | 8,729 / 8,761 ms | 337.6 KiB | 176.5 KiB | 500.2 KiB |
| Desktop, no throttling | 1,837 / 1,858 ms | 337.6 KiB | 176.5 KiB | 500.2 KiB |

- **What the page loads:** the indicator map (TCL wheat imports), the trend chart of the selected area, the wheat trade index, and Egypt's 2020s trade shard, then a second MapLibre map for the flows. For comparison, the agriculture page's interactive map is drawn at 6,760 ms (mid-tier p50) in the same run.
- **Budgets on the agriculture page** all pass in the same run: shell 123.3 KiB; first map 477.5 KiB; cold usable map p95 4,048 ms (mid-tier); filter response p95 230 ms. Three runs are fewer than the ten of M3-01 and M3-02, so these are not a new baseline for the budgets.
- **Candidates for M3-11:** draw the flow map with the simple renderer until the reader asks for the interactive one, or start it only when it scrolls into view.

## Release build (M4-03, climate and trade)

The integrated `2026-12-agri-fs-climate-14` build took 3,882.658 s (64 min 42.658 s) on a Linux cloud environment. The release occupied 595,920,886 bytes (568.31 MiB) across 6,280 files, including 1,157,284 bilateral trade observations. These measurements cover the build and its local output. Reader performance profiling is scheduled for M4-08.

## Release build (M3-04, trade files)

The pipeline has no budget in BUILD_BRIEF 9.1; these numbers are recorded so a later change can be compared.

| Release | Build time | Peak resident memory | On disk |
|---|---|---|---|
| `2026-12-agri-fs-6` (no trade) | 2,191 s (37 min) | not measured | — |
| `2026-12-agri-fs-9` (1,157,284 trade rows) | 5,344 s (89 min) | 4.9 GB | 477.6 MB; trade shards 121.9 MB in 3,720 files (median 17.4 KB, largest 358 KB) |
| `2026-12-agri-fs-10` (M3-06: -9 plus 44 derived trade series) | 5,695 s (95 min) | not measured | 544 MB |

- **Memory:** reading TCL's 2.4 GB data file whole passed 14 GB and was killed. Since M3-04 a data file is read row by row and only the release's items are kept (D-96).
- **Time:** about 4,000 trade rows a second are validated against the JSON schema, and each trade row is validated twice, as a row and again inside its shard. That is the largest part of the increase. Validating once, or validating shards with a compiled validator, is a candidate for a later task; readers are not affected.
- **Readers:** no page loads a trade file before M3-06, so `npm run perf` was not rerun in M3-04. Trade files are sized for one commodity, one reporter, and one decade: the largest is 358 KB before compression.

## Budgets and results (M3-02, a small release entry and a latest-value index)

Measured on 11 December 2026 (M3-02) with `2026-12-agri-fs-8`, the M3-01 release rebuilt with its entry, series indexes, and per-area latest-value index (contracts 1.9.0, ADR 0006; same 167 series, 331 areas, 1,499,302 observations as `-7`), on the same page and host as M3-01. Two runs of the same app on the same release, ten cold and ten warm loads per profile each:

- **After:** the pointer names the entry. Report [`docs/perf/2026-12-11-m3-02.json`](perf/2026-12-11-m3-02.json).
- **Before:** `--manifest-only`, a pointer without the entry, so the app loads the complete manifest and reads shards for the profile, as for a release built before 1.9.0. Report [`docs/perf/2026-12-11-m3-02-manifest-only.json`](perf/2026-12-11-m3-02-manifest-only.json).

**The country profile is three times faster cold on the mid-tier profile, and the first document every page loads is less than half the size. The interactive map's filter response still fails in the "after" run (ADR 0005).**

| First document a page loads (`2026-12-agri-fs-8`) | Raw | Compressed (gzip -9) |
|---|---|---|
| Complete manifest, `manifest.json` (1,489 files listed) | 640.4 KiB | 92.1 KiB |
| Entry, `entry.json` (470 files listed: no shards) | 409.9 KiB | **41.7 KiB** |
| For reference: `-7`'s manifest, before the indexes existed (1,026 files) | 540.3 KiB | 70.0 KiB |

The complete manifest grows from `-7` to `-8` because it now also lists the indexes; no page loads it when the pointer names the entry. The entry still carries the shard list (series, path, period range, rows; about 14 KiB compressed), so that the app knows which shard to fetch without a round trip (ADR 0006, alternatives).

| Budget | Target | After (entry) | Before (manifest only) | Verdict (after) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 118.9 KiB | 118.9 KiB | pass |
| First representative map: data + geometry, compressed | ≤ 3 MiB | 451.7 KiB | 497.2 KiB | pass |
| Time to usable map, mid-tier, cold | ≤ 5 s | p50 3.95 s, p95 4.07 s | p50 4.01 s, p95 4.14 s | pass |
| Filter response on cached slices, p95 | < 300 ms | **376 ms interactive map**, 215 ms simple map | 278 ms, 178 ms | **fail by 76 ms** (ADR 0005) |

| Page, cold, mid-tier | After p50 | After p95 | Before p50 | Before p95 | Data after | Data before |
|---|---|---|---|---|---|---|
| Country profile, Burkina Faso | **2,647 ms** | 2,794 ms | 8,448 ms | 8,534 ms | 105.4 KiB | 1,166.7 KiB |
| Country profile, low-bandwidth mode | **2,592 ms** | 2,673 ms | 6,001 ms | 6,106 ms | 105.4 KiB | 767.4 KiB |
| Overview | 2,846 ms | 2,930 ms | 3,281 ms | 3,393 ms | 105.2 KiB | 209.4 KiB |
| Agriculture map, low-bandwidth mode | 3,806 ms | 4,017 ms | 4,028 ms | 4,185 ms | 108.1 KiB | 153.5 KiB |

| Measure (after) | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 |
|---|---|---|---|---|
| Cold: time to a usable map | 3,949 ms | 4,071 ms | 303 ms | 390 ms |
| Warm: time to a usable map | 1,184 ms | 1,286 ms | 203 ms | 294 ms |
| Cold: interactive map drawn | 6,817 ms | 7,125 ms | 636 ms | 723 ms |
| Warm: interactive map drawn | 2,485 ms | 2,898 ms | 532 ms | 643 ms |
| Filter response, interactive map (60 changes) | 167 ms | 376 ms | 37 ms | 59 ms |
| Filter response, simple map (60 changes) | 124 ms | 215 ms | 24 ms | 34 ms |
| Cold CPU, all main-thread tasks | 3,208 ms | 3,510 ms | 607 ms | 695 ms |
| Cold CPU, script | 1,444 ms | 1,528 ms | 246 ms | 288 ms |
| JS heap after the usable map | 39.0 MiB | | 41.0 MiB | |
| JS heap after the filter changes | 44.1 MiB | | 61.9 MiB | |

On desktop, the profile's cold p50 is 158 ms after and 547 ms before; the overview's is 428 ms and 486 ms.

What changed:

- **The profile reads one area file.** It loads the latest-value index (15.1 KiB compressed) and Burkina Faso's area file (3.4 KiB), and no shard. Before, it read every series' newest shard and, where the area had no value there, the older ones. Low-bandwidth mode no longer has anything to hold on the profile (D-86).
- **The overview's World cards read the World area file** in place of their series' shards, hence half the data.
- **Every page starts from a smaller document.** 41.7 KiB against 92.1 KiB compressed on the same release; the first map's data is 45 KiB smaller, and its cold mid-tier p50 is 58 ms earlier, within run-to-run spread.
- **Cold CPU is not lower.** The mid-tier cold CPU p50 is 3,208 ms after and 2,776 ms before. Each shard is now checked against its series index, which arrives in parallel, and the run-to-run spread on this host is about 400 ms (M3-01 measured 3,346 ms with the complete manifest on `-7`). It does not move the usable-map time.
- **The filter response is the same code in both runs.** Filtering reads no manifest or index; the p95 was 278 ms in the "before" run and 376 ms in the "after" run, against 351 ms at M3-01 and 331 ms at M2-12. It is single slow frames on this software-WebGL host (maximum 424 ms and 340 ms). The verdict stays a fail, recorded in ADR 0005; a GPU measurement (owner action 11) is the next evidence.

## Budgets and results (M3-01, fixed-scale classes from the pipeline)

Measured on 11 December 2026 (M3-01) with `2026-12-agri-fs-7`, the M2 release rebuilt with each mappable series' fixed-scale classes (contracts 1.8.0, D-81; same 167 series, 331 areas, 1,499,302 observations as `-6`), on the same page and host as M2-12. Ten cold and ten warm loads per profile; sixty filter changes per map. The raw report is [`docs/perf/2026-12-11-m3-01.json`](perf/2026-12-11-m3-01.json). **The cold time-to-usable-map budget now passes; the interactive map's filter response still fails by a small margin (ADR 0005).**

| Budget | Target | Result (mid-tier profile) | Verdict | M2-12 (`-6`) |
|---|---|---|---|---|
| Initial shell JS + CSS, compressed | ≤ 500 KiB | 117.8 KiB | pass | 116.2 KiB |
| First representative map: data + geometry, compressed | ≤ 3 MiB | 477.4 KiB | pass | 472.6 KiB |
| Time to usable map, mid-tier, cold | ≤ 5 s | p50 4.03 s, **p95 4.25 s** | **pass** | p50 4.86 s, p95 5.07 s (fail) |
| Filter response on cached slices, p95 | < 300 ms | **351 ms interactive map**, 200 ms simple map | **fail by 51 ms** (ADR 0005) | 331 ms, 208 ms |

| Measure | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Desktop p95 |
|---|---|---|---|---|
| Cold: time to a usable map | 4,031 ms | 4,245 ms | 361 ms | 390 ms |
| Warm: time to a usable map | 1,084 ms | 1,254 ms | 236 ms | 299 ms |
| Cold: interactive map drawn | 6,997 ms | 7,243 ms | 724 ms | 776 ms |
| Warm: interactive map drawn | 2,339 ms | 2,816 ms | 617 ms | 747 ms |
| Filter response, interactive map (60 changes) | 152 ms | 351 ms | 40 ms | 66 ms |
| Filter response, simple map (60 changes) | 123 ms | 200 ms | 27 ms | 37 ms |
| Cold CPU, all main-thread tasks | 3,346 ms | 3,550 ms | 698 ms | 750 ms |
| Cold CPU, script | 1,399 ms | 1,662 ms | 296 ms | 321 ms |
| JS heap after the usable map | 39.5 MiB | | 42.1 MiB | |
| JS heap after the filter changes | 44.5 MiB | | 55.5 MiB | |

| Page, cold (no budget of their own) | Mid-tier p50 | Mid-tier p95 | Desktop p50 | Data |
|---|---|---|---|---|
| Overview | 3,239 ms | 3,323 ms | 480 ms | 189.7 KiB |
| Country profile, Burkina Faso | 8,398 ms | 8,519 ms | 554 ms | 1,146.9 KiB |
| Country profile, low-bandwidth mode | 5,957 ms | 6,028 ms | 393 ms | 747.6 KiB |
| Agriculture map, low-bandwidth mode | 4,014 ms | 4,196 ms | 352 ms | 133.8 KiB |

What changed:

- **The default map no longer waits for every shard.** With the release's classes, the fixed-scale map is drawn from the newest shard; the older decades load after the boundaries, for the period slider, the trend, and the table. The bytes on a cold load are the same (all seven shards still arrive); what moved is when the map becomes usable, 0.8 s earlier at p50.
- **The catalogue is larger.** `catalogue/series.json` grows from 16.2 to 21.1 KiB compressed with the classes, hence the 4.8 KiB more data.
- **Low-bandwidth mode keeps the fixed scale** when the release carries classes (D-81), so its legend matches the full map's; its timings are within run-to-run variation of M2-12.
- **Colours are unchanged.** On the default interactive map, the screenshots of `-6` and `-7` are identical byte for byte, with the same legend. On the simple map with the fixed scale, all 254 areas have the same fill on both releases; the screenshots differ in 223 edge pixels, by at most 6/255, because the "Load earlier years" notice moves the map 120 px down (the paths, their order, and their strokes are identical).
- **The filter response is not what M3-01 changes.** Its interactive-map p95 moved from 331 to 351 ms, within the spread of single slow frames on this software-WebGL host (max 435 ms, as at M2-12). A GPU measurement (owner action 11) is the next evidence for it.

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
npm run perf -- --release 2026-12-agri-fs-6 [--releases releases] [--profile mid-tier|desktop|all] [--runs 10] [--out report.json] [--route '/#/agriculture?v=1'] [--dense-only] [--memory-only]
```

`--dense-only` runs the dense-flow page and its stress pass alone; `--memory-only` records each page's peak working set in a browser of its own (Windows).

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

- **Hosts.** M1-11 to M3-10 ran on a 4-core Intel Xeon at 2.10 GHz in a cloud container (Chromium 158, software WebGL). M3-11 ran on a Windows 11 laptop (Intel Core Ultra 5 125U, 12 cores / 14 logical processors, 32 GiB RAM, Intel Graphics GPU; Chromium 159 headless shell with SwiftShader and local Chrome 159 with D3D11 GPU). "Four times slower" is relative to each host's CPU, so figures from different hosts are never compared run-for-run.
- **GPU vs software WebGL.** Container measurements render WebGL in software (SwiftShader). On this laptop's Intel Graphics GPU, unthrottled interactive-map filter response is 31 ms p50 / 80 ms p95; full Chrome `--headless=new` on Windows exhibits periodic frame-pacing stalls under 4× CDP CPU throttling even on the pure-SVG map.
- **HTTP/1.1.** The test server speaks HTTP/1.1, where Chromium opens at most six connections to one host. GitHub Pages serves HTTP/2, which has no such limit. The loading waterfall here may be slightly slower than on Pages.
- **Not yet measured:** a physical phone and the deployed GitHub Pages site. Peak memory (`--memory-only`) and offline behaviour were first recorded in M6-05.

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

- **M3 complete (M3-11):** fixed-scale classes (M3-01), release entry and latest-value index (M3-02), memoised crop thread (M3-10), and dense-flow / World-item / rapid-filter / memory profiling (M3-11) are done; all four budgets pass on 10 mid-tier runs.
- **Owner action 11:** laptop GPU measurements are recorded above; awaits owner review and closure (or an interactive physical-device check).
- **M4 and M6:** re-measure when climate layers and synchronised comparison maps arrive (M4), and against the deployed GitHub Pages site (HTTP/2) once deployed (M6).
- **Candidate optimisation for later:** on the Trade page, two MapLibre GL maps mount at once (the TCL choropleth and the bilateral flow map below it), putting cold mid-tier flow-map draw at ~8.5–8.8 s; starting the flow map as the simple renderer until requested, or mounting its interactive renderer when scrolled into view, remains a clean option if needed.
- Earlier checks (M2-02: `2026-12-agri-fs-1` cold p95 5.27 s in 3 runs; M2-03: `-2` p95 4.79 s in 3 runs) are superseded by the M2-12, M3-01, M3-02, M3-10, and M3-11 measurements above. Their filter figures (241 ms and 171 ms) were real; the step stopped measuring at M2-07 (D-78).
