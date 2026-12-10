# Upstream audit: Zero Hunger Explorer (M0)

Every claim is marked **verified** (seen in code or files, or run here) or **assumed** (from README/docs, or inferred). Paths are relative to the upstream root unless stated.

## 1. Header

| Item | Value |
|---|---|
| Repository | `bakodramane/Zero-Hunger-Explorer`, local clone `/home/user/bakodramane/zero-hunger-explorer` |
| Pinned SHA | `57f67c3b54a01198259695c4560677cb66f88865` (`main`, merge of PR #7, committed 8 December 2026) **verified** |
| Audit date | 10 December 2026; working tree left clean (`git status` empty after all runs) **verified** |
| Code licence | Apache-2.0 (`LICENSE`, `package.json`) **verified** |
| `engines` | None in `package.json`; no `.nvmrc`, `.python-version`, or `pyproject.toml` **verified** |
| CI runtimes | Node 22 and Python 3.12 (`.github/workflows/ci.yml`, `data-refresh.yml`, `deploy-pages.yml`) **verified**. README claims "tested on Node 24.16, Python 3.14.3" **assumed** |
| Installed by `npm ci` (lockfile) | Vite 6.4.6, Vitest 3.2.7, TypeScript 5.9.3, ESLint 9.39.5, React 19.3.1, MapLibre GL 6.20.0, ECharts 6.1.0, Playwright 1.65.1 **verified** |
| Python | `requirements.txt`: requests 2.33.1, httpx 0.28.1, pandas 3.0.2, pyarrow 24.0.0, jsonschema 4.26.0, pytest 9.2.0 **verified** |
| Audit runtime | Node 22.23.5, npm 10.9.9; Python 3.12.3 venv built with uv 0.11.32 **verified** |

## 2. User-facing features

Views are switched by `activeView` in `src/App.tsx` (no router; state is serialised into share URL query parameters, `src/App.tsx:174-185`). All six Playwright e2e tests passed (section 5), so "works" below means exercised by e2e and/or seen in the screenshot I captured, unless marked otherwise.

| Feature | Files | Works? |
|---|---|---|
| Choropleth atlas (MapLibre, empty style, background layer only, no basemap tiles or labels) | `src/maps/AtlasMap.tsx` | Yes **verified** (e2e + screenshot) |
| Indicator rail (15 indicators in 5 lenses + IPC link), headline KPI cards (World) | `src/App.tsx`, `headlines.json` | Yes **verified** |
| "Human Scale" proportional symbols, radius = `sqrt(v/max)*34`, clamped to 3.5–34 px | `src/maps/AtlasMap.tsx:183-190` | Renders **verified**; the 3.5 px floor breaks strict area proportionality for small values **verified** |
| Split-screen period comparison with fixed breaks | `src/App.tsx`, `AtlasMap.tsx` | **assumed** (not specifically asserted in e2e) |
| Legend with bin brushing, separate censored and no-data chips | `src/components/LegendCard.tsx` | Yes **verified** (screenshot: "<2.5" bin 0, censored 64) |
| Time Machine (period slider/playback over 3-year windows) | `src/components/TimeMachineBar.tsx` | Renders **verified** |
| Accessible table with search, sort, ranks (censored/missing never ranked) | `src/components/AccessibleTableView.tsx:74-83` | Yes **verified** (e2e test 3). Ties are not handled (strict counter) **verified** |
| Low-bandwidth SVG map mode and WebGL fallback | `AtlasMap.tsx` | Yes **verified** (e2e test 5) |
| Country profile drawer (multi-domain, CSV export, print) | `src/features/profile/CountryProfileDrawer.tsx` | Yes **verified** (e2e test 2, Burkina Faso) |
| Compare explorer, 2–5 countries, cross-indicator scatter | `src/features/compare/CompareExplorer.tsx` | Loads **verified** (e2e test 4) |
| SDG 2 tracker (World/regional change since baseline, pp) | `src/features/sdg/SdgTrackerView.tsx` | Loads **verified**; no attainment claims **verified** |
| Four guided stories with release-pinned facts | `src/features/stories/StoriesView.tsx`, `stories_data.json` | Loads **verified**; stories are EN/FR inline objects |
| Scenario Lab (food budget share and affordability gap identities) | `src/features/scenario/ScenarioLabView.tsx`, `src/utils/scenarioMath.ts` | Loads **verified**; labelled hypothetical, JSON export carries disclaimer **verified** |
| Acute IPC/CH observatory (status, phase semantics, links only; zero analyses) | `src/features/acute/AcuteIpcView.tsx`, `manifest.json#ipc_status` | Yes **verified**; `analyses_count: 0`, `status: auth_required` |
| Almanac (searchable metadata/catalogue of indicators and sources) | `src/features/almanac/AlmanacView.tsx` | Loads **verified** |
| EN/FR switch, CSV exports with BOM and formula-injection escaping | `src/locales/translations.ts`, `src/utils/formatters.ts` | Yes **verified** (e2e + unit) |
| Error recovery when data request fails | `src/services/dataService.ts` | Yes **verified** (e2e test 6) |
| National observatory toolkit (templates + disclosure validator) | `templates/country_observatory/`, `pipelines/country_observatory/validate_national.py` | Validator passes on synthetic example (5 rows, 1 suppressed) **verified** |

## 3. Series and domains

Indicator definitions: `config/indicators/indicators.json` (copied into `public/data/manifest.json#indicators`). All 15 carry EN/FR labels, definitions, caveats, unit, universe, `reference_period_type`, `method_type`, `has_uncertainty`, `has_censoring`, `ranking_eligible`, `aggregation_policy`, thresholds, and map breaks **verified**.

| indicator_id | Source / domain | Item | Element | Unit | Period | Method type | Uncertainty |
|---|---|---|---|---|---|---|---|
| `pou_3yr_pct` (SDG 2.1.1) | FAOSTAT FS | 210041 | 6121 | % | 3-year avg | parametric modelled | none |
| `pou_3yr_millions` | FS | 210011 | 6132 | millions | 3-year avg | modelled | none |
| `fies_mod_sev_3yr_pct` (2.1.2) | FS | 210091 | 6121 | % | 3-year avg | Rasch survey | 95% CI 61211/61212 |
| `fies_mod_sev_3yr_millions` | FS | 210081 | 6132 | millions | 3-year avg | Rasch survey | CI 61321/61322 |
| `fies_sev_3yr_pct` | FS | 210401 | 6121 | % | 3-year avg | Rasch survey | CI 61211/61212 |
| `fies_sev_3yr_millions` | FS | 210071 | 6132 | millions | 3-year avg | Rasch survey | CI 61321/61322 |
| `coahd_cost_ppp` | FAOSTAT CAHD | 70040 | 6226 | PPP int. $/person/day | annual | ICP least-cost diet | none |
| `coahd_unaffordability_pct` | CAHD | 7005 | 6121 | % | annual | income-distribution model | none |
| `coahd_unaffordability_millions` | CAHD | 7006 | 6132 | millions | annual | model | none |
| `jme_stunting_u5_pct` (2.2.1) | UNICEF SDMX `NUTRITION` | `NT_ANT_HAZ_NE2_MOD` | PCNT | % under 5 | annual modelled | JME model | SDMX LOWER/UPPER_BOUND |
| `jme_stunting_u5_millions` | **FAOSTAT FS** (not JME SDMX) | 210250 | 6132 | millions under 5 | annual | modelled | none |
| `jme_wasting_u5_pct` (2.2.2) | UNICEF SDMX | `NT_ANT_WHZ_NE2` | PCNT | % under 5 | survey year/month | national survey | survey CI bounds |
| `jme_overweight_u5_pct` (2.2.2) | UNICEF SDMX | `NT_ANT_WHZ_PO2_MOD` | PCNT | % under 5 | annual modelled | JME model | bounds |
| `des_adequacy_3yr_pct` | FS | 21010 | 6121 | % of ADER | 3-year avg | FBS ratio | none |
| `women_anaemia_15_49_pct` (2.2.3) | FS | 21043 | 6121 | % women 15–49 | annual modelled | WHO model | none |

All **verified** in manifest and `pipelines/transformation/prepare.py`. Supplements (not counted as facts): FIES sex breakdown items `210091F/M`, `210401F/M` with CIs (`supplements/fies_disagg.json`, 1.3 MB); CoAHD food-group costs items 70070–70120 element 6226 (`coahd_food_groups.json`); Food CPI items 23013/23014 from FAOSTAT CP, **converted from monthly to annual means** requiring ≥6 months (`prepare.py:592-625`, a derived transformation); context items 21035 (cereal import dependency) and 22000 (DES kcal) (`context_extra.json`) **verified**. `NT_ANT_WHZ_NE3` (severe wasting) is downloaded but never published **verified**.

Periods: `parse_period` (`prepare.py`) turns `YYYY-YYYY` into a 3-year average with start/end dates, `YYYY-MM` into a month, `YYYY` into a year **verified**. PoU periods `2000-2002`…`2023-2025` (24), FIES `2014-2016`…`2023-2025` (10), CAHD 2017–2025, JME 2000–2024 **verified**. Wasting mixes `2000` and `2000-05` style periods, giving **102 distinct period ids** and only 6 countries in the "latest" period **verified**: a period-identity problem to fix when porting.

Censoring: `parse_statistical_value` (`pipelines/common.py`) keeps `<`, `<=`, `>`, `>=` strings in `value_raw`, nulls `value_numeric`, and sets comparator and bounds **verified**. Compact JSON keeps `r` (raw), `v` (number or null), `s` (status), `f` (flag), `bu` (bound), `lo`/`hi`, `n` (note/data source), `p` (period) **verified**. FAOSTAT flags A/E/X/L/O/Q/M map to statuses; UNICEF `OBS_STATUS` RA/RP/ER/U map to statuses, but an empty status is labelled "Modelled JME estimate" for any series, and unknown codes default to `observed` **verified** (risk for survey wasting).

Counts: the README's **53,013** "canonical observations" equals the sum of `total_rows` over the 15 indicators in `validation_summary.json`, identical in all three committed releases **verified**. That figure **includes** 3,931 censored and 7,107 missing/suppressed rows; only **41,975** rows carry a numeric value **verified**. Published country-level cells in `indicators/*.json#by_period` total 43,970 plus regional aggregates **verified**. Country coverage: PoU 169 ever / 166 latest, CAHD cost 166, JME stunting 162 **verified**.

## 4. Pipeline

Entry points (`package.json` scripts, all `python -m` from repo root) **verified**:

1. `data:discover` → `pipelines/acquisition/discover.py`: fetches FAOSTAT `datasets_E.json`, records JME probe URL, checks IPC access → `data/manifests/discovery_report.json`.
2. `data:download` → `download.py`: FAOSTAT bulk ZIPs FS, CAHD, CP (normalised CSV) from catalogue `FileLocation`; JME CSV via SDMX `UNICEF,NUTRITION,1.0/.{4 codes}._T._T._T._T._T._T.?format=csv&startPeriod=2000&endPeriod=2025`; IPC probe.
3. `data:crosswalk`/`data:prepare` → `scripts/build_geo_assets.mjs` (world-atlas + i18n-iso-countries → `public/maps/world-110m.geojson`, `config/countries/iso_m49_reference.json`), then `pipelines/transformation/prepare.py` (pandas) → `data/processed/canonical_observations.parquet` plus supplements.
4. `data:validate` → `pipelines/validation/validate.py`: 13 blocking gates and a 23-row raw reconciliation sample → `data/manifests/validation_report.json`, `docs/DATA_VALIDATION_REPORT.md`.
5. `data:publish` → `pipelines/publication/publish.py`: writes `public/data/releases/v<UTC date>/` and rewrites `public/data/manifest.json` (`active_release`, up to 5 `previous_releases`).

Hosts contacted (code allowlists) **verified**: `bulks-faostat.fao.org` (catalogue and ZIPs; `fenixservices.fao.org` also allowed), `faostatservices.fao.org` (optional API: Cognito login `POST /api/v1/auth/login`, probe of `en/definitions/domain/FS`; only with `FAOSTAT_USERNAME`/`PASSWORD` or `FAOSTAT_API_TOKEN`), `sdmx.data.unicef.org`, `api.ipcinfo.org` (only with `IPC_API_TOKEN`). `sources.json` names `cdn.jsdelivr.net` for world-atlas, but the build uses the npm package, so no fetch **verified**.

Download hygiene (`pipelines/common.py`) **verified**: host allowlist, manual same-host redirects with credential stripping, 3 retries with backoff, 429/5xx retry, ETag/Last-Modified conditional GET with `.meta.json` sidecar (URL, UTC time, bytes, SHA-256, ETag), atomic writes, zip-slip/symlink/zip-bomb guards (500 MB, 200 entries). No offline mode flag, no schema-change quarantine, licence not recorded in receipts **verified**. Raw, cache, and processed data are git-ignored **verified**, so validation cannot be reproduced from the repo.

Release strategy **verified**: three releases committed (`v2026.11.28`, `v2026.11.29`, `v2026.12.01`, 5.4 MB each, `public/data` 17 MB). The 15 indicator files and supplements are byte-identical across all three; only headlines, sources snapshot, and validation summary differ. `data-refresh.yml` (monthly cron, manual) builds a candidate and uploads reports as an artefact; it does not commit **verified**. Deploy is GitHub Pages from `npm run build` **verified**.

## 5. Tests (run here)

| Command | Result |
|---|---|
| `npm ci` | OK, 303 packages, 15 s; `npm audit`: 5 vulns (critical in `vitest`/`tinypool`, high `cross-spawn`), all dev-only **verified** |
| `npm run typecheck` (`tsc --noEmit`) | PASS **verified** |
| `npm run lint` (`eslint src tests/unit`) | PASS, 0 problems **verified** |
| `npm test` (`vitest run`) | 2 files, **9/9 passed** (`tests/unit/statistical_rules.test.ts` 4, `tests/unit/scenario_math.test.ts` 5) **verified** |
| `npm run build` | PASS; chunks echarts 1.13 MB, maplibre 1.08 MB, app 339 kB (gzip 379/299/104 kB); >500 kB warning **verified** |
| `uv venv -p 3.12 …/zhe-venv && uv pip install -r requirements.txt` then `python -m pytest tests/python -v -p no:cacheprovider` | **7 passed, 1 failed**: `test_real_validated_release_integrity` needs `data/processed/canonical_observations.parquet` (git-ignored; CI deselects it with `-k`) **verified** |
| `python pipelines/country_observatory/validate_national.py --observations … --geographies …` (synthetic) | PASS **verified** |
| `python scripts/check_secrets.py` | PASS **verified** |
| Playwright e2e (`tests/e2e/atlas.spec.ts`, axe WCAG 2.2 AA) | Bundled Chromium 1255 absent; ran with a scratch config (cwd in scratchpad so screenshots did not overwrite tracked `docs/screenshots/`) and `executablePath` `/opt/pw-browsers/chromium-1243/...`: **6/6 passed** in 9.4 s **verified** |

Python tests cover censor parsing, URL redaction, zip safety, FAOSTAT mode fallback and host guard, and IPC no-fabrication **verified**. No tests for `prepare.py`, `validate.py`, or `publish.py` transforms with fixtures **verified** (there is no `tests/fixtures/`, despite `.github/AGENTS.md` naming it).

## 6. Dependencies

Runtime: react/react-dom ^19.1, maplibre-gl ^6.20, echarts ^6.1 (full import), lucide-react ^0.511, topojson-client ^3.1, world-atlas ^2.0.2, i18n-iso-countries ^7.14 **verified**. No Zustand, no react-i18next, no router (hand-rolled `t()` and URL params) **verified**. Heavy: ECharts and MapLibre (~2.2 MB minified together) **verified**. Python: pandas + pyarrow do the work; `httpx` and `jsonschema` are pinned but **never imported**; no polars/DuckDB **verified**.

## 7. Boundaries, geometry, and fonts

- Geometry: `world-atlas@2.0.2` `countries-110m.json` → `public/maps/world-110m.geojson` (424 kB), keyed by ISO numeric/M49 **verified**. Natural Earth public domain, world-atlas ISC **verified** (notices); Natural Earth vintage (likely v4.1.0) **assumed**. 110m drops many small island states; 173 mapped countries **verified**. Footer disclaimer "do not imply official UN or FAO endorsement" **verified** (screenshot).
- No basemap tiles, no glyphs, no sprites: MapLibre style is a single background layer **verified**, so no font licensing burden. UI fonts are system stacks (`Georgia`, `Inter` if installed, `JetBrains Mono` if installed); nothing bundled or fetched **verified** (`src/styles/tokens.css:41-43`).

## 8. Data rights (R-DATA-04)

`THIRD_PARTY_NOTICES.md` and `config/sources/sources.json` **verified** state:

| Dataset | Upstream-stated licence | Redistribution class | Review needed |
|---|---|---|---|
| FAOSTAT FS, CAHD, CP | CC BY-NC-SA 3.0 IGO "(verify commercial use restrictions)" | `public_redistribution_permitted_with_attribution` | **Yes.** FAO's current statistical-database terms are understood to be CC BY 4.0 **assumed**; the upstream text may be stale. Record the real terms and evidence link |
| CAHD | as FAOSTAT, "FAO & World Bank" | same | Yes: confirm World Bank co-ownership does not alter terms **assumed** |
| JME via UNICEF SDMX | "CC BY 3.0 IGO / UNICEF Open Data Terms" | same | **Yes.** Joint UNICEF/WHO/WB product; WHO and WB terms differ **assumed**; upstream gives no evidence link |
| FAOSTAT FS 210250 (stunted children, millions) | treated as FAOSTAT | same | Yes: FAOSTAT republication of JME numbers, so dual provenance |
| IPC/CH | "IPC Data Reuse Policy (API token required)" | `requires_approval`; nothing redistributed | Keep `restricted` until reviewed |
| Natural Earth / world-atlas | Public domain / ISC | permitted | Low; record vintage |

Attribution strings exist per source in `sources.json#attribution` **verified**. Note the code is Apache-2.0 but committed `public/data/` carries the dataset terms; a share-alike/non-commercial claim, if correct, would bind redistributed AgriNexus releases **assumed**. Nothing is marked "cleared" with a reviewer; all need entries in `docs/LICENCE_REGISTER.md`.

## 9. Reusable logic

| Logic | File | Tested? | Port notes |
|---|---|---|---|
| `parse_statistical_value` (censor comparators, bounds, empty/`..` → null, exact zero kept) | `pipelines/common.py` | Yes (pytest) | Port to polars expression; keep raw string |
| `parse_period` (3-year windows with start/end, months, years) | `pipelines/transformation/prepare.py` | No | Fix month end (always day 28) and mixed survey periods |
| FAOSTAT flag map and UNICEF `OBS_STATUS` map | `prepare.py` | No | Fix empty/unknown defaults |
| FIES CI lookup by element 61211/61212/61321/61322; sex items F/M | `prepare.py` | No (gate checks ordering) | Good template for R-DATA-05 bounds |
| UNICEF aggregate → M49 map; FR region labels; composite China 351 exclusion | `prepare.py` | Gate only | Replace with versioned crosswalk (R-DATA-07) |
| `download_stream`, `safe_extract_zip`, `redact_url` | `pipelines/common.py` | Partly | Good basis for R-DATA-02 |
| 13 validation gates (ranges, censor integrity, missing≠0, CI ordering, FIES nesting, universes, vintage) | `pipelines/validation/validate.py` | Not unit-tested | Port as pipeline gates |
| `formatObservationValue`, `formatNumber` (en-GB/fr-FR), `getBinIndex`, `getChoroplethColor` (censored and no-data separate), `computeStatisticalChange` (pp and guarded relative change), `escapeCsvCell`/`buildCsvDocument` | `src/utils/formatters.ts` | Yes (Vitest) | Direct port |
| `computeBudgetPressure`, `computeAffordabilityGap` | `src/utils/scenarioMath.ts` | Yes | Only if scenario lab kept (P1) |
| EN/FR UI strings (79 keys each, parity checked), flag descriptions, food-group labels; indicator texts bilingual in config | `src/locales/translations.ts`, `config/indicators/indicators.json` | Parity **verified** here | Migrate into AgriNexus i18n catalogue |

## 10. Statistical guardrails

Present **verified**: PoU, FIES, CoAHD, JME, and IPC in separate lenses with distinct method types; IPC never inferred (test plus `ipc_status` message); 3-year periods labelled "3-year average" in UI and data; censored values kept raw, coloured separately, excluded from ranks; missing/suppressed never zero; JME stunting/overweight marked modelled and wasting marked survey with `ranking_eligible: false` and `do_not_aggregate_sparse_surveys`; FIES sex breakdowns with CIs; published aggregates only (`use_published_regional_global_only`); scenario lab labelled hypothetical; composite China excluded.

Missing or weak **verified**:
- Profile shows "95% CI" for every interval (`CountryProfileDrawer.tsx:262-264`), including JME modelled uncertainty bounds, so CIs and model uncertainty are conflated (R-STAT-01).
- `jme_stunting_u5_millions` is FAOSTAT-sourced but named and grouped as JME.
- Wasting survey periods mix years and months; "latest period" maps are near empty (6 countries).
- SDG tracker falls back silently to the first available period when the baseline is absent (`SdgTrackerView.tsx`, `|| worldSeries[0]`), and colours change "good/worse" without uncertainty.
- Food CPI annual means are derived, not published; inflation averaged across months.
- Proportional symbols have a minimum radius; ranks ignore ties.
- No FIES/PoU "not comparable" warning between overlapping windows in charts beyond caveat text **assumed** (not exhaustively checked).

## 11. Surprises versus BUILD_BRIEF section 2

- Brief lists "pandas, httpx, jsonschema": httpx and jsonschema are unused **verified**. Vite is 6.4, TypeScript 5.9 (brief range 5.8–6.0 holds) **verified**.
- "53,013 facts" counts censored and missing rows; 41,975 numeric **verified**.
- "~17 MB of versioned releases" is **three identical copies** of ~5.4 MB data **verified**; real unique payload ≈5.4 MB.
- `.github/AGENTS.md` references `tests/fixtures/`, which does not exist **verified**.
- The validation report cannot be reproduced from the repo (raw and parquet git-ignored); the one data-integrity pytest fails locally by design **verified**.
- FAOSTAT licence as stated upstream (CC BY-NC-SA 3.0 IGO) likely conflicts with current FAO terms **assumed**: a data-rights review item, not a blocker per se.
- Also contacts `faostatservices.fao.org` and `api.ipcinfo.org` only with credentials **verified**; no Natural Earth host fetch at build time.

Proposed exclusions or deferrals: Scenario Lab (P1 at most; it is hypothetical arithmetic); IPC observatory beyond status and links (no data, auth-gated); the national observatory toolkit (belongs to R-PACK later); duplicated committed releases.

## 12. Golden cases for reconciliation

Source: `data/manifests/validation_report.json#reconciliation_sample` and `docs/DATA_VALIDATION_REPORT.md` (FS release 2026-11-23, CAHD 7S2026, JME SDMX), confirmed in `public/data/releases/v2026.12.01/` **verified**:

| Geography (M49) | Indicator | Period | Raw value | Flag/status |
|---|---|---|---|---|
| World (001) | PoU % / millions | 2023-2025 | 8.1 / 663.3 (2000-2002: 13.0 / 813.2) | E |
| World (001) | FIES mod+sev % | 2023-2025 | 26.8 (CI 26.3–27.3); 2,185.7 M | E |
| World (001) | CoAHD unaffordable % | 2025 | 32.7 | E |
| World (001) | JME stunting % | 2024 | 23.225 | modelled |
| Burkina Faso (854) | PoU / FIES mod+sev / CoAHD unaff. | 2023-2025 / 2023-2025 / 2025 | 11.7 / 41.2 (CI 38.7–43.8) / 65.5 | E |
| Burkina Faso (854) | CoAHD cost PPP $/day | 2025 | 3.92 | E |
| Burkina Faso (854) | JME stunting | 2024 | 19.5408 (18.13–21.04) | modelled |
| Burkina Faso (854) | JME wasting (survey) | 2021-10 | 9.3434 (8.63–10.1), ENN 2021 | RA |
| Uganda (800) | PoU / FIES / CoAHD / stunting | as above | 20.9 / 51.6 / 73.6 / 23.4973 | E/E/E/mod |
| Italy (380) | PoU; FIES | 2023-2025 | `<2.5` censored; 1.7 | E; A |
| Brazil (076) | PoU; FIES; CoAHD; stunting | as above | `<2.5`; 9.6; 21.1; 8.8894 | E; A; E; mod |
| India (356) | PoU; FIES; CoAHD; stunting | as above | 9.8; **suppressed (Q)**; 35.5; 32.9066 | E; Q; E; mod |

Coverage golden counts (per indicator `total/observed/censored/missing`) are in `public/data/releases/v2026.12.01/validation_summary.json`, e.g. PoU % 5,880/3,561/1,437/882 **verified**. Unit goldens: `tests/unit/statistical_rules.test.ts`, `tests/unit/scenario_math.test.ts`, `tests/python/test_pipeline_integrity.py::test_parse_statistical_value_censoring_and_exact_zero` **verified**.
