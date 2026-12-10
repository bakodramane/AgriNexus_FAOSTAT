# Upstream audit

Milestone M0, 10 December 2026. Requirements: R-GATE (source audit), BUILD_BRIEF section 2.

Every claim is marked **verified** (seen in code or files, or run in this repository's sandbox) or **assumed** (from upstream README or docs, or inferred). Detailed evidence per upstream is in `docs/audit/`; the one-page summary of surprises is `docs/audit/SUMMARY.md`.

## Pinned SHAs

All four are public repositories, read anonymously (shallow clone, default branch `main`). AgriNexus reads them only at these SHAs and never writes to them.

| Upstream | Repository | Pinned SHA | Commit date | Code licence | Audit notes |
|---|---|---|---|---|---|
| AgriWorld | `bakodramane/AgriWorld` | `ee36c4af0673bcd0ce6c13b675715d525d95a63a` | 2026-12-08 | MIT | `docs/audit/agriworld.md` |
| Zero Hunger Explorer | `bakodramane/Zero-Hunger-Explorer` | `57f67c3b54a01198259695c4560677cb66f88865` | 2026-12-08 | Apache-2.0 | `docs/audit/zero-hunger-explorer.md` |
| Food Trade Navigator | `bakodramane/Food-Trade-Navigator` | `bc39137d9772739cc694b82c419ea639b6d44710` | 2026-12-08 | Apache-2.0 | `docs/audit/food-trade-navigator.md` |
| AgriClimate Explorer | `bakodramane/AgriClimate-Explorer` | `91c798385a7ac1ad943e9e23da0d4f5b237becd8` | 2026-12-08 | MIT | `docs/audit/agriclimate-explorer.md` |

All **verified** (`git rev-parse HEAD`, `LICENSE`). AgriCensus Explorer (private) is out of scope (BUILD_BRIEF section 2).

## Toolchains (verified from lockfiles and manifests)

| | AgriWorld | Zero Hunger | Food Trade Navigator | AgriClimate |
|---|---|---|---|---|
| UI framework | React 19.1, Zustand 5.1, react-i18next | React 19.3, no state lib, hand-rolled i18n | Vanilla TS, d3-geo 3.1 | React 19.3, Zustand 5.1, custom i18n |
| Map / charts | MapLibre 6.18, ECharts 6.1 (tree-shaken) | MapLibre 6.20, ECharts 6.1 (full import) | d3-geo SVG | MapLibre 6.20, ECharts 6.1 |
| Build / test | Vite 8.3, Vitest 4.1, TS 5.9, ESLint 9 | Vite 6.4, Vitest 3.2, TS 5.9, ESLint 9 | Vite 7.3, node:test, TS 5.9, ESLint 10 | Vite 8.4, Vitest 5.1, TS 6.0, ESLint 10 |
| CI Node | 22 | 22 | 24 | 22 |
| Pipeline | Python 3.13, pip, polars + shapely | Python 3.12, pip, pandas + pyarrow | Python 3.12, standard library only | Python ≥ 3.11, uv, DuckDB + pyarrow |
| Boundaries | Natural Earth 5.1.2, 1:50m | world-atlas 2.0.2 (NE ~4.1.0), 1:110m | Natural Earth 5.1.2, 1:110m + 50m extras | world-atlas 2.0.2 (NE 4.1.0), 1:50m |
| Fonts | System stack | System stack | System stack | System stack |

No upstream bundles fonts or uses basemap tiles or glyph servers (**verified**), so there is no font or tile licensing burden.

## Checks run in this sandbox

Environment: Node 22.23.5, npm 10.9.9, Python 3.13.18 (and 3.12.3 via `uv`), uv 0.11.32, preinstalled Chromium. Source hosts are blocked, so nothing that needs real FAO data was run.

| Upstream | Static checks | Unit | Pipeline | Browser (Playwright + axe) | Not run |
|---|---|---|---|---|---|
| AgriWorld | typecheck, lint, build pass | 21/21 | 56 passed, 54 skipped (need real data) | not run | 19 e2e (need real data) |
| Zero Hunger | typecheck, lint, build pass | 9/9 | 7 passed, 1 failed (needs git-ignored parquet; CI deselects it) | 6/6 | none |
| Food Trade Navigator | typecheck, lint, Prettier, ruff, secret check pass | 41/41 | 5/5; Streamlit 20/20; fixture build valid | 11/11 (fixture) | 10 e2e (need real data) |
| AgriClimate | typecheck, lint, build, ruff, secret scan pass | 20/20 | 76/76 | 18/18, no serious axe findings | none |

All **verified**; exact commands are in each audit note, section 5. Upstream working trees were left clean.

## Source hosts used upstream (verified from code)

`bulks-faostat.fao.org` (all four), `faostatservices.fao.org` (optional API, three upstreams), `sdmx.data.unicef.org` (Zero Hunger), `api.ipcinfo.org` (Zero Hunger, token only), `raw.githubusercontent.com` (Natural Earth GeoJSON), `data.chc.ucsb.edu` (CHIRPS), `api.figshare.com`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com` (CROPGRIDS), `api-cropcalendar.apps.fao.org` (Crop Calendar). On 10 December 2026 all except `raw.githubusercontent.com` were refused by this sandbox's network policy (**verified**, proxy log).

## Release strategies (verified)

| Upstream | Strategy | Reproducible from repository? |
|---|---|---|
| AgriWorld | Built in CI; pre-release tarball planned via `data/release.json`, absent at the pinned SHA; deploy rebuilds from FAO | No |
| Zero Hunger | Three identical releases committed (`public/data/releases/`) | No (raw and parquet git-ignored) |
| Food Trade Navigator | Built at deploy from live FAO files checked against a hash lock | No (raw archives not retained) |
| AgriClimate | Two releases committed under `frontend/public` | No (raw git-ignored) |

AgriNexus uses one strategy: ADR 0002.

## Reuse map

| Logic | Best upstream source | Port target |
|---|---|---|
| Flag → status, censored values, period parsing | AgriWorld `harmonise.py`, Zero Hunger `common.py`, AgriClimate `faostat.yml` | `pipeline/` harmonisation + `src/core` |
| Stats: change, CAGR, ranks with ties, breaks, correlation | AgriWorld `src/utils/stats.ts`, AgriClimate `stats.ts`/`stats.py` (mirrored vectors) | `src/core/statistics` |
| Formatting EN/FR, CSV injection guard | Zero Hunger `formatters.ts`, Food Trade Navigator `data.ts` `csvCell`, AgriClimate `format.ts` | `src/i18n`, `src/core/export` |
| Trade metrics (share, HHI, mirror, food ratios, exposure, unit value) | Food Trade Navigator `src/metrics.ts` + `tests/metrics.test.ts` | `src/core/trade` |
| Flow arcs | Food Trade Navigator `src/map.ts` | `src/geo/flows` |
| Release loader (LRU, abort, mixed-release detection) | AgriClimate `src/data/loader.ts` | `src/data` |
| Synchronised maps | AgriClimate `src/maps/sync.ts` | `src/geo` |
| Safe download, ZIP extraction, receipts | AgriWorld `acquisition/`, Zero Hunger `common.py`, AgriClimate `net.py`/`archive.py` | `pipeline/` acquisition |
| Validation gates, reconciliation sample | AgriWorld `checks.py`, Zero Hunger `validate.py`, Food Trade Navigator `spotcheck.py`/`reconcile.py`, AgriClimate `checks.py` | `pipeline/` QA |
| Disclosure-control validators | AgriWorld `national.py`, Zero Hunger `validate_national.py`, AgriClimate `country_pack.py` | R-PACK (M7) |

Licence obligations when porting: MIT code keeps its copyright notice; Apache-2.0 code keeps notices and states changes. AgriNexus is Apache-2.0, so a `NOTICE` file lists ported upstream files (decision D-07 in `docs/DECISIONS.md`).
