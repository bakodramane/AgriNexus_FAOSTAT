# Upstream audit: AgriWorld (milestone M0)

Legend: **verified** = seen in code or config, or run in this audit; **assumed** = taken from README/docs or inferred, not confirmed.

## 1. Header

| Field | Value |
|---|---|
| Repository | `bakodramane/AgriWorld`, local clone `/home/user/bakodramane/agriworld` (**verified**) |
| Pinned SHA | `ee36c4af0673bcd0ce6c13b675715d525d95a63a`, branch `main`, commit dated 2026-12-08 ("Merge pull request #3 … docs/public-portfolio-20261208") (**verified**) |
| Audit date | 10 December 2026; read-only; no tracked files changed (`git status` clean apart from ignored `node_modules/`, `__pycache__/`) (**verified**) |
| `package.json` engines | `"node": ">=20"`; `.npmrc` sets `legacy-peer-deps=true`, `save-exact=true` (**verified**) |
| CI runtimes | Node 22 and Python 3.13 in all three workflows (`.github/workflows/{ci,deploy,data-refresh}.yml`) (**verified**) |
| Audit runtime | Node 22.23.5, npm 10.9.9, Python 3.13.18, uv 0.11.32 (**verified**) |
| Frontend toolchain | TypeScript 5.9.3, Vite 8.3.8 (Rolldown), Vitest 4.1.12, ESLint 9.39.5, typescript-eslint 8.72.2, @vitejs/plugin-react 6.3.0, Playwright 1.63.0, jsdom ^31.0.1 (only non-exact pin) (**verified**) |
| Python stack | `requirements.txt` (pip, not uv): polars 2.2.0, duckdb 2.0.1, pyarrow 26.0.1, shapely 2.2.0, requests 2.34.2, urllib3 2.8.0, PyYAML 6.0.4, charset-normalizer 3.5.3, pytest 9.2.0. No `pyproject.toml` or lock file (**verified**) |
| Code licence | MIT, "Copyright (c) 2026 bakodramane" (**verified**) |

## 2. Features

All UI lives in one route (no router); state in Zustand (`src/stores/appStore.ts`) and URL query (`src/utils/url.ts`). Status "works" means build, typecheck, and unit tests pass and the code path is complete; **nothing could be exercised in a browser** because `public/data/` is Git-ignored and needs FAOSTAT downloads (blocked here).

| Feature | Files | Status |
|---|---|---|
| Choropleth world map (MapLibre, no basemap tiles, Natural Earth TopoJSON) | `src/maps/WorldMap.tsx`, `src/hooks/useMapModel.ts` | Code complete (**verified**); runtime untested |
| Proportional symbols (radius ∝ √value, i.e. area-scaled) | `src/maps/WorldMap.tsx:221` | **verified** in code |
| Globe projection toggle (MapLibre native `setProjection('globe')`, no extra dependency) | `src/maps/WorldMap.tsx:256` | **verified** in code |
| Nine thematic modules / lens dock (overview, crops, livestock, land, inputs, food security, trade, farm structure, climate) | `src/components/LensDock.tsx`, `config/indicators/indicators.yaml` `modules:` | **verified** in config |
| Legend with quantile/diverging classes, mixed-period warning | `src/components/Legend.tsx`, `src/utils/stats.ts`, `src/utils/palette.ts` | **verified**, unit-tested |
| Time machine (play, change view vs base year) | `src/components/Timeline.tsx`, `useMapModel.ts:75` | **verified** in code |
| Search | `src/components/Search.tsx` | code present (**verified**) |
| Country profile (charts, print, SVG/PNG download) | `src/components/CountryProfile.tsx`, `src/charts/Chart.tsx` | code present (**verified**) |
| Compare 2–5 countries | `src/components/Compare.tsx` (`codes.length < 5`) | **verified** in code |
| Rankings by value or growth (competition ranks, aggregates excluded) | `src/components/Rankings.tsx`, `src/utils/stats.ts` | **verified**, unit-tested |
| Ten adviser questions (computed narratives) | `src/features/advisers.ts` (ids `rice_where` … `data_quality`) | **verified** (10 ids) |
| Data stories (README says four) | `src/features/stories.ts` (`maize`, `coffee_cocoa`, `hunger`, `land_forest`) | **verified** |
| Almanac (glossary/help), share dialog, settings | `src/components/Almanac.tsx`, `Dialogs.tsx`, `Guides.tsx` | code present (**verified**) |
| CSV export with metadata, citation, formula-injection guard | `src/utils/export.ts` | **verified**, unit-tested |
| EN/FR i18n (438 keys each, parity) | `src/i18n.ts`, `src/locales/{en,fr}.json` | **verified** (key parity checked and tested) |
| Light/dark themes, low-bandwidth mode (`saveData`), mobile sheet | `appStore.ts`, `styles/app.css` | code present (**verified**) |
| National data adapter with disclosure control (min 3 units, CV 30%) | `pipelines/agriworld_pipeline/adapters/national.py`, `config/sources/national_adapter.schema.json` | **verified**, 3 pytest tests pass; relevant to R-PACK |
| Live site at `bakodramane.github.io/AgriWorld` | README | **assumed**; `docs/PROJECT_STATUS.md` still says "Not yet deployed" (contradiction) |

## 3. Series and domains

Defined in `config/indicators/indicators.yaml` (214 lines: `domains`, `commodity_sets`, `lenses`, `extra_series`, `projections`, `unbounded_percent`) and `config/sources/geography.yaml` (**verified**). Series id = `<domain>.<item>.<element>[@derived]`.

| Domain | Dataset (manifest) | Source update | Obs. | Series | Years | Filters / notes |
|---|---|---|---:|---:|---|---|
| QCL | Production: Crops and livestock products | 2025-12-31 | 562,303 | 61 | 1961–2024 | 17 crops × prod 5510 / area 5312 / yield 5412; 7 stocks (5111, chickens 5112); meat 1765, milk 1780, eggs 1783 |
| RL | Land Use | 2026-10-02 | 170,101 | 12 | 1961–2025 | items 6601, 6610, 6620, 6621, 6646, 6650, 6655, 6690; elements 5110, 7209, 7252, 7277 |
| FS | Suite of Food Security Indicators | 2026-11-23 | 39,618 | 9 | 2000–2025 | PoU 210041, undernourished 210011, FIES 210091/210401, DES 22000, protein 21013, fat 21061, cereal import dependency 21035, DES adequacy 21010; three-year periods |
| OA | Annual population | 2026-03-09 | 64,717 | 2 | 1950–2023 | 3010 × 511 (total), 551 (rural); projections cut (511 ≥ 2024, 551 ≥ 2019) |
| GT | Emissions totals | 2026-11-06 | 49,981 | 4 | 1961–2024 | element 723113 (kt CO2eq AR5 assumed); filter `Source Code = 3050` (FAO Tier 1) |
| RFN | Fertilizers by Nutrient | 2026-07-30 | 53,959 | 4 | 1961–2024 | N 3102, P 3103, K 3104 × 5159 (per ha); 3102 × 5157 |
| RP | Pesticides Use | 2026-07-30 | 16,044 | 2 | 1990–2024 | 1357 × 5159, 5157 |
| OEA | Employment Indicators: Agriculture | 2026-06-17 | 21,897 | 3 | 1991–2025 | `Indicator Code` 21144, 21156, 21085; filter `Sex Code = 1` (total) |
| TCL | Trade: Crops and livestock products | 2026-07-24 | 383,344 | 36 | 1961–2024 | agri total 1882 and cereals 1944 values (5622, 5922) and quantities (5610, 5910); per-crop trade items 5610/5910 |
| WCAD | World Census of Agriculture | 2026-04-27 | 2,970 | 6 | 1927–2023 | census rounds; 27002, 2700510, 2700520 |
| CAHD | Cost and Affordability of a Healthy Diet | 2026-07-21 | 3,501 | 2 | 2017–2025 | 70040 × 6226 (PPP $/person/day), 7005 × 6121 (%) |

Counts above are from `data/manifests/manifest.json` (generated 2026-11-27) (**verified** as file content; not re-derived since sources are blocked).

README reconciliation (**verified** against manifest):

- "11 FAOSTAT domains": 11 configured. README's list counts crops and livestock separately (both QCL) and omits OA (population).
- "180 series" = **141 source series + 39 derived** (`@share_of_world`, `@per_capita`, `@balance`).
- "1,730,311 harmonised observations" = 1,368,435 source + **361,876 derived** (21%). Only 1,700,732 are published (projections excluded).
- "238 countries and territories": `areas_by_kind.country = 238`; plus 28 regions, 59 groups, 9 historical, 1 composite (China 351).
- "1961–2025": correct overall; most domains end in 2024; OA ends 2023 after projection cut; WCAD starts 1927.
- No non-FAOSTAT statistical sources. Only Natural Earth geometry. No FBS (food balances), no TM (bilateral matrix), no CP, ET, LC, SDGB, despite the "Trade and food balances" theme label (**verified**).

## 4. Pipeline

Entry: `python -m agriworld_pipeline {discover,download,prepare,validate,all}` (`pipelines/agriworld_pipeline/__main__.py`), wrapped by `npm run data:*` via `scripts/py.mjs` (sets `PYTHONPATH=pipelines`, prefers `.venv`) (**verified**).

1. **discover** (`pipeline.py:74`, `acquisition/catalogue.py`, `acquisition/api.py`): fetches EN and FR bulk catalogues; in `auto`/`api` mode logs into the API (`POST /auth/login`, JWT) for metadata only. Observations never come from the API (**verified** in code; ADR-002).
2. **download** (`pipeline.py:97`, `acquisition/bulk.py`): one ZIP per domain to `data/raw/en/<CODE>.zip`, conditional GET (ETag/If-Modified-Since), `.part` resume via Range, ZIP validation, sidecar `.meta.json` with SHA-256, size, ETag, Last-Modified, UTC time. French labels read by HTTP Range from FR ZIPs (`remote_zip.py`) into `data/cache/labels_fr/`. Natural Earth GeoJSON to `data/raw/geo/`. Retries: urllib3 `Retry` 5×, backoff 1.5 s, on 429/5xx; `RateLimiter` 0.5 s (API only); timeouts (30, 300) s (**verified**).
3. **prepare** (`pipeline.py:160`, `transformation/{harmonise,derive,geography}.py`, `publication/publish.py`): safe extraction, encoding detection → UTF-8, schema check, filter configured codes, parse periods and censored values, flag → status, unit conversion (`1000 An` → `An`), projection labelling, derived series, geography crosswalk (shapely union), then writes `data/processed/observations.parquet` (zstd), `public/data/catalog.json`, `public/data/series/*.json` (180), `public/data/areas/*.json` (335), `data/processed/geo/world.geojson`; then `scripts/build-geo.mjs` (mapshaper, 12% simplify) → `public/data/geo/world.topo.json` (**verified**). Published assets ≈ 56 MB uncompressed (manifest `published_assets.bytes = 56,075,018`) (**verified**).
4. **validate** (`validation/checks.py`): 19 checks → `data/manifests/validation.json` and `docs/DATA_VALIDATION_REPORT.md`; failure exits 1 (**verified**).

Hosts contacted (**verified** from code/config): `bulks-faostat.fao.org` (catalogues `datasets_E.json`/`datasets_F.json`, ZIPs), `faostatservices.fao.org` (API, optional), `raw.githubusercontent.com` (Natural Earth v5.1.2), `github.com` (release download in `scripts/fetch-data-release.mjs`, deploy). `www.fao.org` appears only as documentation/terms links. Raw download ≈ 380 MB, ≈ 1.5 GB extracted (**assumed**, README).

Release strategy (**verified** in workflows): data built in CI, `public/data/` Git-ignored (ADR-012). `data-refresh.yml` (monthly, 5th, 03:17 UTC) rebuilds, validates, runs pytest and Playwright, tars `public/data` to `agriworld-data.tar.gz`, creates a GitHub **pre-release** `data-YYYY.MM.DD`, and opens a PR adding `data/release.json` (tag, URL, SHA-256). `deploy.yml` uses `data/release.json` if present, otherwise **rebuilds from FAOSTAT at deploy time**. At the pinned SHA `data/release.json` does not exist, so no pinned data release exists (**verified**). Workflows "have not yet run on GitHub" per `docs/PROJECT_STATUS.md` (**assumed**).

`duckdb` and `pyarrow` are in `requirements.txt` but **never imported** (grep of `pipelines/` and `tests/`) (**verified**).

## 5. Tests

| Command | Result |
|---|---|
| `npm ci` | OK, 471 packages, 1 min; 8 advisories (7 moderate, 1 critical), all dev-only (**verified**) |
| `npm run typecheck` (`tsc -b --noEmit`) | Pass, 0 errors (**verified**) |
| `npm run lint` (`eslint .`) | Pass, 0 problems (**verified**) |
| `npm test` (`vitest run`) | **21/21 passed**, 3 files: `tests/unit/{stats,format,i18n}.test.ts` (**verified**) |
| `npm run build` | Pass; one deprecation warning (`advancedChunks` → `codeSplitting`). `dist/` removed afterwards (**verified**) |
| `npm audit --omit=dev` | 0 vulnerabilities (**verified**) |
| `PYTHONPATH=pipelines <venv>/bin/python -m pytest tests/python -q -p no:cacheprovider` (venv: `uv venv -p 3.13` + `uv pip install -r requirements.txt` at `/tmp/claude-0/s/225865924910/scratchpad/agriworld-venv`) | **56 passed, 54 skipped**, 2.4 s. All skips are `tests/python/test_statistics.py` (`skipif` no `public/data/catalog.json` or `data/cache/extract`) (**verified**) |
| Playwright e2e (`tests/e2e/*.spec.ts`, 19 `test(` calls) | **Not run**: every spec calls `openApp()` which waits for the map to render real data, and `public/data/` cannot be built without FAOSTAT downloads. Chrome exists at `/usr/bin/google-chrome`, but no Playwright browser cache (**verified**) |

Count discrepancies: README claims "108 Python, 21 unit and 18 browser tests"; collection gives **110** Python tests (56 runnable offline) and 19 e2e test declarations (some project-filtered) (**verified**). CI's offline job runs `pytest -k "not statistics"` (**verified**).

Python suites: `test_acquisition.py` (22 defs: catalogue parsing, conditional/resumed downloads, safe ZIP extraction, API auth, redaction), `test_transformation.py` (18: periods, censored values, statuses, encoding, derivations, ranking, precision, geometry crosswalk), `test_national_adapter.py` (3), `test_statistics.py` (15 defs, 54 cases against real data) (**verified**).

## 6. Dependencies

Runtime (exact pins, **verified**): `react`/`react-dom` 19.1.10, `maplibre-gl` 6.18.0, `echarts` 6.1.0 (tree-shaken: `echarts/core` + Bar/Line + SVG renderer), `zustand` 5.1.0, `i18next` 27.1.1, `react-i18next` 18.0.1, `topojson-client` 3.1.0. No router, no UI kit, no icon library (icons inline in `src/components/Icon.tsx`).

Build/dev: see §1, plus `mapshaper` 0.7.101 (geometry simplification; pulls the `cross-spawn` critical advisory and deprecated `geographiclib`), `@types/*`, `globals` 17.0.0 (**verified**). `node_modules` = 482 MB (**verified**).

Bundle (`vite build`, **verified**): maplibre 1,064 kB (290 kB gz) + worker 520 kB; echarts 562 kB (191 kB gz) lazy with `Chart`/`CountryProfile`/`Compare` chunks; react 236 kB (75 kB gz); app 145 kB (46 kB gz); CSS 93 kB. `chunkSizeWarningLimit: 1400`. Production CSP injected as `<meta>` (`vite.config.ts`). Lighthouse mobile performance 56 / desktop 67, accessibility 100 (**assumed**, `docs/PROJECT_STATUS.md`).

## 7. Boundaries, geometry, and fonts

- Boundaries: Natural Earth **v5.1.2** 1:50m `ne_50m_admin_0_countries` and `ne_50m_admin_0_breakaway_disputed_areas`, fetched from `raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/…` (`config/sources/geography.yaml`) (**verified**). Licence: public domain (**assumed** from config/docs; consistent with Natural Earth terms).
- Crosswalk: ISO numeric → M49 with overrides (Somaliland → Somalia 706, N. Cyprus → Cyprus 196), no-data features (Kosovo, Siachen), 12 disputed overlays drawn hatched without values, composite China 351 excluded from rankings, 9 historical entities with successors (**verified**). Manifest: 228 matched areas; 8 Natural Earth features unmatched (e.g. Antarctica, Jersey, Guernsey); several FAOSTAT areas without geometry (French Guiana, Gibraltar, …) (**verified**).
- Disclaimer string in `en.json`/`fr.json` `map.boundaries_disclaimer`; shown on the map (`App.tsx`) (**verified**). MapLibre `attributionControl: false`; attribution only in exports/about (**verified**). Boundaries "not reviewed by FAO or UN" (**verified**, config comment).
- Fonts: system font stacks only (`src/styles/tokens.css`); no glyph server, no font files (**verified**). Map has no text labels.

## 8. Data rights

| Item | Licence / terms | Status for R-DATA-04 |
|---|---|---|
| Code | MIT (**verified**) | Compatible |
| FAOSTAT domains (all 11) | "CC BY 4.0 (FAO Database Terms of Use)", recorded per dataset in manifest (**verified** as recorded; terms checked by upstream on 2026-11-27, **assumed**) | Likely `cleared`; reviewer must confirm current FAO terms, citation format, and the no-endorsement clause |
| OA population | FAO republishes UN WPP / WUP (**assumed**) | `pending`: third-party origin; confirm |
| OEA employment | ILO modelled estimates (flag X) (**assumed**, docs) | `pending`: third-party origin; confirm |
| CAHD | FAO/World Bank ICP-based (**assumed**) | `pending`: confirm co-publisher terms |
| TCL trade totals | FAOSTAT (**verified** domain) | TM caveat does not apply; TM is not used |
| Natural Earth | Public domain (**assumed**) | `cleared` after evidence link |

Attribution/citation text (`docs/DATA_SOURCES.md`, applied in `src/utils/export.ts` `sourceCitation`): `FAO. [year of last update]. FAOSTAT: [dataset]. Accessed on [date]. [URL] Licence: CC-BY-4.0.` (**verified** in docs; function present). The export dialog hard-codes the English boundary attribution (`src/components/Dialogs.tsx:40`), so French exports carry an English line (**verified**). Design study of `karpathy.ai/usaciv/` (no licence) informed "principles only" (**assumed**; no copied assets found in tree, **verified** by file listing).

## 9. Reusable logic

| Module | Content | Tested |
|---|---|---|
| `src/utils/stats.ts` | `percentChange`, `cagr`, `competitionRanks`, `observation` (missing vs censored vs zero), `latestObservations`, `mixedPeriods`, `rankObservations`/`isRankable` (countries only), `quantileBreaks`, `divergingBreaks`, `classify`, `niceRound`, `topShare`, `indexToBase` | Yes, `tests/unit/stats.test.ts` (11) |
| `src/utils/format.ts` | `displayUnit` (scales "1000 t", "1000 USD" etc. for display only), locale formatting helpers | Yes, `format.test.ts` |
| `src/utils/export.ts` | `csvField`/`toCsv` (formula-injection guard), `headerRows`, `observationsCsv`, `sourceCitation` | Partly (CSV escaping) |
| `src/utils/url.ts` | whitelisted share-URL state | Yes, `i18n.test.ts` |
| `src/utils/palette.ts` | sequential/diverging slices with neutral midpoint | Yes |
| `src/services/data.ts` | cached static-JSON loader with id validation, `DataError` | No |
| `pipelines/.../transformation/harmonise.py` | `FLAG_STATUS` map, `parse_period` (`2014-2016`, `2002/03`, `1999/00`), `parse_value` (censored `<2.5`), `detect_encoding`, `validate_schema` | Yes |
| `pipelines/.../transformation/derive.py` | `share_of_world` (World 5000 numerator), `per_capita`, `difference`, zero-denominator → null, `annual_growth`, `cagr` | Yes |
| `pipelines/.../transformation/geography.py` | `classify_area` (aggregates by ≥5000, M49 regions, "excluding intra-trade"), geometry merge | Yes |
| `pipelines/.../acquisition/{bulk,remote_zip,catalogue,api}.py`, `http.py` | conditional/resumable download with receipts, Range-read ZIP members, secret redaction | Yes (fakes) |
| `pipelines/.../validation/checks.py` | 19 checks incl. source cross-check, regional membership, yield consistency | Indirect |
| `pipelines/.../adapters/national.py` | country-pack adapter, disclosure rules | Yes (3) |

All **verified** by reading files and running tests.

## 10. Statistical guardrails

Present (**verified** in code/tests unless noted):

- Flags kept per value; 12 statuses incl. `censored`, `suppressed`, `not_applicable`, `projection`, `unflagged`; missing never coerced to zero; true zeros kept (89,025 in manifest).
- Censored strings kept with null numeric (`censored` map in series JSON); excluded from rankings.
- Multi-year FS periods kept as `2023-2025` with `period_start`/`period_end`; census rounds not annualised.
- Common-year comparison by default; legend warns on mixed "latest" periods (`mixedPeriods`).
- Aggregates, groups, composites, and historical entities excluded from rankings and map fills; world shares use the official World aggregate.
- Published yield (QCL 5412) shown as-is; recomputed yield is used only in a validation check (`official_yield_consistency`); no derived yield series.
- Projections (UN WPP/WUP, years > 2025) excluded from published assets.
- GT restricted to FAO Tier 1 (`Source Code 3050`); `note_key: emissions_boundary`.
- Config `aggregation: sum|ratio` per lens (rates tagged `ratio`).

Missing or weak:

- No uncertainty/bounds fields (FIES, PoU confidence intervals not carried).
- Flag `T` (unofficial) and other unlisted flags fall to `unflagged`, not modelled (**verified**: absent from `FLAG_STATUS`).
- `censored` status overwrites the flag-derived status (flag retained separately) (**verified**).
- No source-release id inside each observation; identity is `(series, area, period)` only (R-DATA-06 gap) (**verified** via `duplicate_observations` check key).
- Derived observations counted in headline totals (README).
- Trade: totals only; no partner, mirror, or HHI logic (nothing to port for R-STAT-02).
- No table alternative for the map found beyond rankings (**assumed**; not exhaustively checked).

## 11. Surprises

1. Headline counts mix source and derived: 180 series = 141 + 39 derived; 1,730,311 obs include 361,876 derived. BUILD_BRIEF §2 repeats them as facts.
2. DuckDB and pyarrow are declared but unused; pipeline is polars + shapely only; pip, not uv.
3. No `data/release.json` at the pinned SHA: no reproducible data release; deploy rebuilds from FAOSTAT. `PROJECT_STATUS.md` says "not yet deployed" while README links a live site.
4. "Trade and food balances" uses TCL totals and FS indicators; there is no FBS or TM domain.
5. Test counts in README/STATUS (108 Python, 18 e2e) differ from collection (110 Python, 19 e2e); 54 Python tests and all e2e need real data.
6. R-DATA-04: OA, OEA, and CAHD contain third-party estimates under FAO terms; mark `pending` until reviewed. No blockers found for FAOSTAT or Natural Earth.
7. Propose to exclude or rework: decorative hex "atlas texture" (ADR-007), the `@balance` derived trade series unless clearly labelled, and the `mapshaper` dev dependency (critical `cross-spawn` advisory) if AgriNexus simplifies geometry in Python.

## 12. Golden cases

From `data/manifests/validation.json` `source_crosscheck.details.examples` (source value = published value; **verified** as file content):

| Series | Area | Period | Value | Flag |
|---|---|---|---|---|
| CAHD.70040.6226 | Brazil | 2020 / 2024 | 3.69 / 4.69 | E |
| CAHD.7005.6121 | Burkina Faso | 2020 / 2024 | 63.2 / 65.1 | E |
| CAHD.7005.6121 | World | 2020 / 2024 | 39.6 / 34.3 | E |
| CAHD.70040.6226 | United States of America | 2024 | 2.79 | E |
| FS.210041.6121 (PoU) | Afghanistan | 2023-2025 | 27.8 | E |
| FS.210041.6121 | Brazil | 2023-2025 | `<2.5` → null, censored | E |
| FS.210011.6132 | Brazil | 2023-2025 | empty → null | Q (suppressed) |
| FS.210091.6121 (FIES mod+sev) | Burkina Faso | 2023-2025 | 41.2 | E |
| FS.22000.6128 (DES) | France | 2023-2025 | 3524 | E |

Aggregate checks (`validation.json`, `docs/DATA_VALIDATION_REPORT.md`):

- `regional_membership`: QCL.1717.5510 (cereal production) 2020, Eastern Africa official 72,443,451.15 t vs member sum 72,443,451.16 (18 members); Northern America 498,574,169.82 (5 members); Western Africa 71,406,389.38 (17).
- `official_yield_consistency`: 99.32% of 144,021 yields within 1% of production ÷ area; wheat max deviation 0.5.
- `world_aggregate_consistency` (warn): FS.210011.6132 sum-of-countries vs World max 10.24%, median 6.99%.
- `share_of_world_totals`: 1,088 share totals in [98.66%, 100.00%].
- Archive receipts: QCL ZIP SHA-256 `c5835418c18f9322e7decbd6800f93a216eaae3cdfa31acb08f0518c0c6d6853`, 33,921,825 bytes, Last-Modified 2025-12-31.

Use only with matching source vintages (manifest catalogue dates); FAOSTAT revisions will change values.
