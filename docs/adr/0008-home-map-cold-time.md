# ADR 0008: the map-first home and the cold time-to-map budget

Status: accepted, with a measurement still to repeat on the reference laptop. Date: 23 December 2026. Decision records: D-150, D-153.

## Context

UX-06 puts the cereal production map on the first screen of the Overview. The budget "time to usable map, cold, p95 ≤ 5,000 ms" (BUILD_BRIEF 9.1, docs/PERFORMANCE.md) is measured on the Agriculture route. The home loads the same map (newest shard of one series, the boundaries) plus the five headline cards' latest values, so it is a map page with extra requests.

## Measured (23 December 2026, release `2026-12-faostat-ne-21`, mid-tier profile, 3 runs, this session's container, not the M6-05 laptop)

| Route | Cold p50 | Cold p95 | Warm p95 |
|---|---|---|---|
| Agriculture map, main (`32d6ba3`) | 4,481 ms | 4,775 ms | 1,273 ms |
| Agriculture map, this branch | 4,634 ms | 4,664 ms | 1,302 ms |
| Overview on main (headline cards, no map) | 3,606 ms | 3,639 ms | 1,042 ms |
| **Home, this branch** (map and cards) | 4,897 ms | **5,029 ms** | 1,638 ms |
| Home, low-bandwidth (`lite=1`) | 4,884 ms | 5,084 ms | 1,903 ms |

The home's p95 is 29 ms over the 5,000 ms line, on three runs, in a container whose own Agriculture figure moves by 300 ms between sessions (the filter budget, which this change does not touch, also failed on main here: 379 ms against 300 ms, and on the branch at 426 ms). The initial shell grew by 0.8 KiB compressed (strings and one core function); the home's extra cost is its data (170.7 KiB compressed against Agriculture's 147.8 KiB) and the geometry (176.3 KiB), which the old Overview did not fetch.

## Decision

No budget is changed. The budget stays defined on the Agriculture route, which passes in this run (4,664 ms). The home's figure is recorded here, not hidden. Two follow-ups, neither started:

1. Repeat `npm run perf -- --release <id> --profile mid-tier --runs 10` on the M6-05 reference laptop before launch (owner action).
2. If the home still misses there, hold the headline cards' requests until the map has drawn (the cards are beside the map on desktop and below it on a phone), or fetch the boundaries first.

## Consequences

`scripts/perf.mjs` now waits for the home's map as well as its headlines (`HOME_READY`) and profiles the home a second time with `lite=1` (`overview-lite`). Layout shift on the home fell from 0.81 (1,280 px) and 0.90 (360 px) on the old Overview to 0.007 and 0.067: the space of the page is held while its code and its data load.
