# Upstream audit: AgriClimate Explorer (milestone M0)

Evidence key: **verified** = seen in code, data, or a command run during this audit; **assumed** = taken from upstream README/docs or inferred, not independently checked.

## 1. Header

| Field | Value |
|---|---|
| Repository | `bakodramane/AgriClimate-Explorer`, local clone `/home/user/bakodramane/agriclimate-explorer` |
| Pinned SHA | `91c798385a7ac1ad943e9e23da0d4f5b237becd8` (branch `main`, merge of PR #3, committed 2026-12-08) — **verified** (`git rev-parse HEAD`) |
| Audit date | 10 December 2026 |
| Toolchain used | Node 22.23.5, npm 10.9.9, Python 3.13.18, uv 0.11.32, Chromium 1243 (preinstalled, `/opt/pw-browsers`) — **verified** |
| Upstream toolchain declared | Node 22 in CI (`.github/workflows/*.yml`), no `engines` field; `requires-python >=3.11`, ruff target py311 — **verified** |
| Working tree after audit | clean (`git status --short` empty; `.venv`, `node_modules`, `dist` are git-ignored) — **verified** |

## 2. Features

| Feature | Files | Works? |
|---|---|---|
| Crop production, area harvested, published yield, recomputed yield (8 crops: maize, rice, wheat, sorghum, millet, cassava, potatoes, soybeans; 1961–2024) | `config/indicators/registry.yml`, `frontend/src/state/view.ts`, `src/maps/MapView.tsx` | Yes — **verified** (data chunks present; E2E 1–5 pass) |
| Land: agricultural land, cropland, pasture (area and share), forest (area, share) | registry ids `agricultural_land_*`, `cropland_*`, `pasture_area`, `forest_*` | Yes — **verified** (chunks present) |
| EO land cover (MODIS via FAOSTAT LC), tree cover and herbaceous crops | `landcover_*_modis` | Present, `status: experimental` — **verified** |
| Water: irrigation equipped area/share, actually irrigated share, SDG 6.4.2 water stress, SDG 6.4.1 WUE (total, agriculture) | registry `irrigation_*`, `water_*` | Yes — **verified** (chunks present) |
| Temperature change (FAOSTAT ET, met. year, 1951–1980 baseline) | registry `temperature_change` | Yes — **verified** |
| Emissions: farm-gate and agrifood-system totals (GT, AR5, kt CO2eq) | registry `emissions_*` | Yes — **verified** |
| CHIRPS v3.0 precipitation, 53 African countries, 1981–2025: annual and JJAS totals, % anomaly, JJAS z-score, SPI-12, JJAS SPI | `pipeline/pipeline/climate.py`, `transforms/{zonal,spi}.py`, 10 `precip_*` chunks | Present, experimental, licence unverified — **verified** (E2E 8–9 pass) |
| Crop-season rainfall (maize, millet, sorghum): total, anomaly, SPI, CROPGRIDS-weighted | `transforms/seasons.py`, `climate_seasons.json` | Present, experimental — **verified** |
| Synchronised comparison maps (linked camera, year, selection; explicit unlink; shared scale when same series) | `src/maps/sync.ts`, `src/state/view.ts` lines ~150–160 | Yes — **verified** (E2E 6–7) |
| Presets with "can/cannot reveal" notes | `src/state/presets.ts` | Yes — **verified** |
| Change maps (percent / pp / absolute per indicator) | `src/utils/stats.ts` `change()` | Yes — **verified** (E2E 12) |
| Country profile, ranking (ties, eligible/missing), scatter with Pearson/Spearman (≥ 10 pairs) | `src/components/{CountryPanel,RankingPanel,RelationshipPanel}.tsx` | Yes — **verified** (E2E 10–11) |
| Table view, CSV/JSON export with provenance, formula-injection guard | `src/components/DataTable.tsx`, `src/utils/{csv,exporters}.ts` | Yes — **verified** (E2E 13, 15) |
| EN/FR, light/dark, mobile, reduced motion, share URL with parameter validation, globe projection toggle | `src/i18n/*`, `src/state/url.ts`, `App.tsx:287` | Yes — **verified** (E2E 14–18, unit tests) |
| Country packs (ADM1/ADM2) | `pipeline/validation/country_pack.py`, `examples/country-pack/` | Validator only; synthetic; not rendered — **verified** |
| ERA5-Land, raster layers, map image export | `SourcesPanel.tsx` (listed as planned) | Not implemented — **verified** |

## 3. Series and domains

All codes are in `config/indicators/registry.yml` (registry version `2026.12.1`); each was **verified** in the file. The upstream claims they were checked against bulk files on 2026-12-01 (**assumed**); the pipeline fails critically if a code or raw unit is absent (**assumed**, from registry header; the check lives in `validation/checks.py`).

| Domain | Series (element / item) | Raw unit → app unit | Period, baseline |
|---|---|---|---|
| QCL | production 5510; area harvested 5312; yield 5412; items 56, 27, 15, 83, 79, 125, 116, 236 | t; ha; kg/ha → t/ha (×0.001) | annual 1961–2024 |
| QCL (derived) | `crop_yield_recomputed` = 5510 ÷ 5312, zero/missing area → null | t/ha | same |
| RL | items 6610, 6620, 6655, 6646 (element 5110 area, 7209 share); 6690 (5110, 7252 share of cropland); 6611 (7208 share of agricultural land) | 1000 ha → ha (×1000); % | annual |
| ET | months 7020 (met. year Dec–Nov), element 7271 | °C | baseline 1951–1980 (GISTEMP, provider) |
| GT | items 6996 (farm gate), 6518 (agrifood systems), element 723113, source 3050 | kt → kt CO2eq (AR5 GWP-100) | annual; flag F excluded |
| SDGB | 24027-_T / 6121 (water stress, %); 24028-_T and 24028-A / 6178 (WUE, USD/m³) | as published | annual |
| LC | items 6974, 6971, element 5007 | 1000 ha → ha | annual, experimental |

- **AQUASTAT** is not ingested directly; irrigation and SDG 6.4.x come via FAOSTAT RL/SDGB. The registry caveat says irrigation "originates largely from AQUASTAT" — **verified** (registry text). AQUASTAT is not a FAOSTAT domain; AgriNexus should label provenance accordingly.
- Non-FAOSTAT sources: CHIRPS v3.0 monthly Africa GeoTIFFs; CROPGRIDS v1.08 (`harvarea` layer, maize/millet/sorghum); FAO Crop Calendar API; Natural Earth 1:50 m v4.1.0 (display via `world-atlas@2.0.2`, analysis polygons via GeoJSON on `raw.githubusercontent.com`) — **verified** (`config/sources/*.yml`).
- Precipitation baseline: 1991–2020, computed here, ≥ 27 valid years; JJAS only where JJAS ≥ 60 % of annual rainfall (16 countries); valid-area rule ≥ 80 % per country-month — **verified** (`config/sources/chirps.yml`, `climate_seasons.json`).
- **`frontend/public` (16 MB) contains** — **verified** (`du`): `data/releases/faostat-20261202-4394e266/` (7.4 MB, current: 66 chunks, 32 indicators, 495,725 fact rows, `manifest.json`, `indicators.json`, `geographies.json`, `climate_seasons.json`, `validation_report.{json,md}`); `data/releases/faostat-20261202-a516b8b8/` (7.0 MB, previous release kept for rollback, no SPI series); `data/geo/countries-ne50m-v4.1.0.topo.json` (744 KB); `data/current.json` pointer. Chunk format: `{indicator_id, item_id, unit, first_year, last_year, default_year, legend{method, breaks}, coverage{year:{valid,missing}}, series{geo_id:{v[], s(status string, one char per year), f[]}}, refs}`.

## 4. Pipeline

- Entry point: `uv run --project pipeline python -m pipeline <cmd>` (`pipeline/pipeline/cli.py`): `fetch --source faostat|chirps|cropgrids|crop_calendar --mode bulk|local|api`, `build --profile global-mvp|fixture [--crops --year-from --year-to]`, `climate --source chirps` (needs `--group geo`), `validate --release staging`, `publish --target local [--rollback]`, `validate-country`, `fixtures` — **verified**.
- Stack: **DuckDB + pyarrow + PyYAML + httpx + jsonschema**, optional `geo` group (rasterio, numpy, shapely, scipy, openpyxl). **No polars** — **verified** (`pyproject.toml`).
- Source hosts (allow-listed per source in config, HTTPS only, `net._check_host`) — **verified**: `bulks-faostat.fao.org` (catalogue `datasets_E.json` + ZIPs, file name must equal `expected_file`); `faostatservices.fao.org` (API, disabled: 401); `data.chc.ucsb.edu` (CHIRPS monthly + annual cross-check); `api.figshare.com`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com` (CROPGRIDS, 806,855,203 B, MD5 `2773d0b1…`); `api-cropcalendar.apps.fao.org`; `raw.githubusercontent.com` (Natural Earth GeoJSON, SHA-256 pinned). **`s3-eu-west-1.amazonaws.com` and `ndownloader.figshare.com` are missing from BUILD_BRIEF §2's host list.**
- Caching: `data/raw|interim|processed|releases` (git-ignored, `AGRICLIMATE_DATA_DIR` override); retries 4 with Retry-After-aware back-off, size caps, defensive ZIP extraction (`archive.py`: traversal, symlink, ratio, size) — **verified**. Fetch receipts with URL, UTC time, SHA-256, licence appear in `manifest.sources` — **verified**; ETag not recorded — **verified** (absent from manifest).
- Outputs: JSON chunks per indicator × item, manifest with file SHA-256s, coverage, transformation list, quality summary — **verified**.
- Release strategy: **data committed to Git** under `frontend/public/data/releases/` via `publish` (keeps 2, atomic `current.json` swap); `data-refresh.yml` builds a staging artefact only; `deploy-pages.yml` is manual with a typed `DEPLOY` confirmation — **verified**. This conflicts with AgriNexus R-REL-02 (no data in Git).

## 5. Tests (all run during this audit)

| Command (cwd) | Result |
|---|---|
| `npm ci` (`frontend/`) | pass, 264 packages, 0 vulnerabilities, 13 s |
| `npm run lint` | pass (0 problems) |
| `npm run typecheck` and `npx tsc -p tsconfig.node.json` | pass |
| `npm test` (Vitest 5.1.2, jsdom) | **20 passed / 4 files** (`csv`, `format_geometry`, `stats`, `url_loader`) |
| `npm run build` | pass; main JS 302 KB (97 KB gzip), maplibre 1,075 KB, echarts 535 KB |
| `npm audit --audit-level=high` | 0 vulnerabilities |
| `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npx playwright test --trace off` | **18 passed** (17 desktop, 1 mobile), 1.1 min; axe found no critical/serious violations |
| `uv sync --locked --group geo` (`pipeline/`) | pass, CPython 3.13.18 used (lock accepts ≥ 3.11) |
| `uv run --group geo pytest -q` | **76 passed** in 13.9 s: archive_geo 12, chirps_adapter 3, climate 6, country_pack 10, pipeline_fixture 14, seasons 7, spi 9, stats_units 7, zonal 8 |
| `uv run ruff check .` | pass |
| `uv run python -m pipeline validate-country --path ../examples/country-pack` | valid, 11 rows, 7 published, 3 suppressed |
| `python3 scripts/secret_scan.py` | 277 files, 0 findings |

No failures. No source data was downloaded; pipeline tests use synthetic fixtures (`pipeline/pipeline/fixtures.py`). An `integration` pytest marker exists but no test uses it — **verified**. Results match upstream `docs/VALIDATION_REPORT.md` counts — **verified**.

## 6. Dependencies (resolved versions, **verified**)

Frontend runtime: react / react-dom 19.3.1, echarts 6.1.0, maplibre-gl 6.20.0, zustand 5.1.0, topojson-client 3.1.0. Dev: vite 8.4.0, vitest 5.1.2, typescript 6.0.3, eslint 10.16.0, typescript-eslint 8.74.0, @vitejs/plugin-react 6.3.0, @playwright/test 1.65.2, @axe-core/playwright 4.14.1, jsdom 31.0.1, @testing-library/react 16.3.3, world-atlas 2.0.2 (boundary source). **No react-i18next**: i18n is a custom string table (`src/i18n/strings.ts`, 272 lines).
Pipeline: duckdb 2.0.1, pyarrow 26.0.1, httpx 0.29.0, jsonschema 4.26.0, pyyaml 6.0.4; geo: rasterio 1.5.2, numpy 2.5.5, shapely 2.2.0, scipy 1.18.1, openpyxl 3.1.5; dev: pytest 9.2.0, ruff 0.17.6, pip-audit 2.10.1. GitHub Actions are SHA-pinned.

## 7. Boundaries, geometry, and fonts

- Display: `frontend/public/data/geo/countries-ne50m-v4.1.0.topo.json`, built by `frontend/scripts/build-boundaries.mjs` from `world-atlas@2.0.2` `countries-50m.json` (Natural Earth 1:50 m v4.1.0; NE public domain, world-atlas ISC) — **verified**. Crosswalk `config/geographies/boundaries_ne50m_v4.1.0.csv` (235 ids, UN region/subregion); `special_areas.yml` lists aggregates (≥ 5000, plus 351 China and 420), 9 historical entities, and caution notes (France incl. French Guiana; Norway 578; two features with 036) — **verified**.
- Analysis polygons for CHIRPS: NE 4.1.0 GeoJSON, SHA-256 `ea085451…` — **verified**. 11 of 53 African polygons differ from FAOSTAT country area by > 5 % (Western Sahara −65.9 %, Morocco +30.4 %, Somalia −25.7 %) — **assumed** (VALIDATION_REPORT).
- Neutral EN/FR boundary disclaimer in manifest and config — **verified**. Antimeridian unwrapping tested (`format_geometry.test.ts`) — **verified**.
- Fonts: none bundled; CSS uses the system stack, MapLibre style has no `glyphs` and no tiles (GeoJSON fill + background only), so no font or basemap licence is involved — **verified** (`styles.css:21`, `MapView.tsx:92–99`).

## 8. Data rights

| Asset | Licence / status | Evidence | R-DATA-04 status for AgriNexus |
|---|---|---|---|
| Code | MIT (`LICENSE`) | **verified** | n/a (code reuse fine with notice) |
| FAOSTAT QCL, RL, ET, GT, SDGB, LC | CC BY 4.0 under FAO Statistical Database Terms; citation template in config | **verified** (config); terms read by upstream — **assumed** | likely `cleared` after our own terms check |
| CHIRPS v3.0 | `licence: unverified`; CHC pages not reachable; derived country aggregates only committed | **verified** (`chirps.yml`, manifest) | `pending` — **blocker** for public release |
| FAO Crop Calendar | `licence: unverified`; no statement in app/API; only derived season months published | **verified** (`crop_calendar.yml`) | `pending` — **blocker** |
| CROPGRIDS v1.08 | CC BY 4.0 (figshare v9), citation Tang et al. 2024 | config says so — **assumed** (not re-checked against figshare) | needs reviewer confirmation; derived weights only |
| Natural Earth 4.1.0 / world-atlas 2.0.2 | public domain / ISC | **verified** (config, package) | `cleared` likely |

Upstream README states the atlas has been deployed publicly on GitHub Pages including the experimental CHIRPS/Crop Calendar series, while `docs/DEPLOYMENT.md` says rights are unconfirmed — **assumed** (docs; live site not checked). AgriNexus must not inherit this: keep all `precip_*` series out of the public release until CHIRPS and Crop Calendar are `cleared`.

## 9. Reusable logic to port

| Logic | Upstream files | Tests | Notes |
|---|---|---|---|
| Safe ratio, ratio of sums, change rules (percent only for start > 0; pp; absolute), quantile type 7, nice rounding, sequential and zero-centred diverging breaks, Pearson/Spearman with n ≥ 3 and zero-variance guards | `pipeline/pipeline/transforms/stats.py` ↔ `frontend/src/utils/stats.ts` (mirrored) | `tests/test_stats_units.py`, `tests/unit/stats.test.ts` | Port both; keep mirrored test vectors |
| Published vs recomputed yield as separate series; yield-identity check (0.0001 t/ha + 0.5 %) | `registry.yml` (`derived:` block), `build.py`, `validation/checks.py` | `test_pipeline_fixture.py` | Satisfies R-STAT-04 |
| Unit dictionary (kg/ha→t/ha, 1000 ha→ha) | `transforms/units.py` | `test_stats_units.py` | Small, port as-is |
| Zonal mean: fractional overlap (10×10 subsample) × spherical cell area; valid-share rule; centroid cross-check | `transforms/zonal.py` | `test_zonal.py` (8, incl. sphere area = 4πR²) | Good basis for R-STAT-03 raster validation |
| SPI: Thom gamma, mixed zero distribution, AD bootstrap gate (seed 20261202, 499 draws), ±3.09 bound, exact-MLE cross-check | `transforms/spi.py` | `test_spi.py` (9) | Port only behind the rights gate |
| Crop-season derivation: AEZ majority rule, circular runs, harvest-year assignment, plausibility gate (≤ 8 months, ≥ 50 % of annual rain) | `transforms/seasons.py` | `test_seasons.py` (7) | Calendar id 0009 "Anis" treated as pearl millet |
| Synchronised maps: `CameraSync` with re-entrancy lock, `alignTo` on re-link; shared legend only when indicator, item, and unit match, otherwise a "not comparable" note | `src/maps/sync.ts`, `src/state/view.ts` | E2E only (no unit test) | Add a unit test when porting |
| Formatting: `Intl` en-GB/fr-FR, % and pp spacing per locale, accent-insensitive search | `src/utils/format.ts` | `format_geometry.test.ts` | Port |
| Release loader: LRU chunk cache, request de-duplication, abort, mixed-release detection, identifier allow-list | `src/data/loader.ts` | `url_loader.test.ts` | Maps well to R-REL-03 |
| Share-URL parse with rejection list | `src/state/url.ts` | `url_loader.test.ts` | Port |
| Flag→status mapping (A, X, E, I, U, F excluded, M/O/L missing, Q suppressed) | `config/sources/faostat.yml` | fixture tests | Align with R-DATA-10 |
| Safe download and ZIP extraction | `net.py`, `archive.py` | `test_archive_geo.py` | Reuse in the shared FAOSTAT adapter |

## 10. Statistical guardrails (R-STAT-03/04)

Present — **verified** in code/config:
- Baselines carried per indicator (`baseline.id/period/provider/derived_here`); temperature stays on the provider's 1951–1980 baseline, CHIRPS on 1991–2020; caveats forbid cross-baseline comparison.
- Emissions scope (`scope: farm_gate | agrifood_systems`, `gwp_basis: AR5`) with "never add the two" caveat; flag F excluded.
- Crop weighting (CROPGRIDS circa 2020, min 1000 ha), spatial aggregation method, and season definitions recorded in manifest `transformations` and `climate_seasons.json`.
- Raster aggregation validated against an independent centroid estimator and the CHC annual product (**assumed** results: median 0.12 %, max 2.2e-8).
- Experimental indicators flagged `status: experimental` and labelled in the Sources panel.
- Published and recomputed yields separate, formula and unit stated; zero denominator → null.
- Change rule per indicator; diverging zero-centred palettes; fixed SPI category breaks; correlation only with ≥ 10 pairs and a non-causal statement.

Missing or weak:
- No machine-enforced block on comparing two maps with different baselines or scopes: a "scale not comparable" note appears, but the comparison is allowed — **verified** (`view.ts`).
- No plausibility outlier check beyond broad `valid_range` (yield 0–200 t/ha). Example: Azerbaijan millet published yield 69.36 t/ha in 2024 (flag E) passes unflagged — **verified** (`obs/crop_yield/millet.json`).
- Legend breaks are dataset-wide quantiles over all years, so an outlier like the one above only widens `max`; documented, not a defect — **verified**.
- No ETag in fetch receipts; no schema-change quarantine distinct from the critical failure — **verified** (manifest).
- CHIRPS country means use Natural Earth territories that differ from FAOSTAT's (Morocco/Western Sahara, Somalia) — **assumed** (validation report).

## 11. Surprises and contradictions with BUILD_BRIEF §2

1. **Pipeline uses DuckDB and pyarrow, not polars**; Python is unpinned (≥ 3.11), not "3.13" — **verified**. (Brief row only says "Python via uv", consistent, but AgriNexus's polars target means porting SQL to polars or keeping DuckDB.)
2. **No react-i18next**; custom i18n — **verified**.
3. **~16 MB is two full releases** (current + previous kept for rollback) plus a 744 KB TopoJSON; the effective single release is ~7.4 MB — **verified**.
4. Data are **committed to Git** and published by a local `publish`, contradicting R-REL-02 — **verified**.
5. CHIRPS covers **53 African countries** (not only a Sahel pilot), crop seasons only 37 (maize 1) — **verified** (config) / **assumed** (counts from docs).
6. Hosts missing from brief §2: `data.chc.ucsb.edu`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com` — **verified**. `data.chc.ucsb.edu` is a hard requirement for any CHIRPS refresh.
7. Upstream `docs/STATUS.md` says "not published" while README says the atlas is deployed with experimental series — **verified** (both texts), a rights-exposure risk.
8. CI tests on Node 22; no Node 24 requirement — **verified**.
9. Calendar id 0009 is labelled "Anis" but used as pearl millet; grain maize nearly absent from the FAO Crop Calendar — **verified** (config).

Exclude or quarantine for AgriNexus P0: all `precip_*` series and `climate_seasons.json` (rights pending); `landcover_*_modis` (experimental, keep labelled); the previous release `a516b8b8`; country-pack synthetic example (not for public release).

## 12. Golden cases

From `frontend/public/data/releases/faostat-20261202-4394e266/` (**verified** by reading chunks) and `docs/VALIDATION_REPORT.md` (**assumed** raw-file match):

| Case | Value | Source |
|---|---|---|
| Burkina Faso (854) maize yield 2024 | 1.6818 t/ha (flag X); recomputed 1.68182 | `obs/crop_yield/maize.json`, `obs/crop_yield_recomputed/maize.json` |
| Burkina Faso millet yield 2024 | 0.8485 t/ha (E) | `obs/crop_yield/millet.json` |
| Brazil (076) maize production 2024 | 114,953,303 t (A) | `obs/crop_production/maize.json` |
| Azerbaijan (031) millet yield 2024 (outlier) | 69.3646 t/ha (E); recomputed 69.57456 | `obs/crop_yield*/millet.json` |
| Germany (276) temperature change 2021 | 1.319 °C (E) | chunk + VALIDATION_REPORT |
| Türkiye millet yield 1990 | raw 1377.8 kg/ha → 1.3778 t/ha | VALIDATION_REPORT |
| Japan cropland 1982 | 5426 (1000 ha) → 5,426,000 ha | VALIDATION_REPORT |
| Côte d'Ivoire potatoes 1974 | 0 t, valid zero; Malaysia maize 2011 missing (M) | VALIDATION_REPORT |
| Malta WUE 2012 | 199.41 USD/m³ | VALIDATION_REPORT |
| Egypt (818) water stress 2021 | 112.93 % (> 100 valid) | `obs/water_stress/total.json` |
| Brazil agrifood emissions 2022 | 2,306,998.6217 kt CO2eq (E) | `obs/emissions_agrifood/total.json` |
| Niger (562) SPI-12 2024 / Zambia (894) SPI-12 2024 | +3.09023 / −3.09023 (bounded) | `obs/precip_annual_spi/total.json` |
| Burkina Faso annual precipitation 1995 | 785.9846 mm | `obs/precip_annual_total/total.json` |
| Mali (466) annual anomaly 1984 | −28.4368 % | `obs/precip_annual_anomaly_pct/total.json` |
| Niger millet crop-season anomaly 2024 | +47.7686 %; season Jun–Sep, 3 AEZs, 92 % of annual rain | `obs/precip_crop_season_anomaly_pct/millet.json`, `climate_seasons.json` |
| Unit tests: Thom gamma recovers shape 4, scale 25 (±2 %); sphere cell areas sum to 4πR²; window(11, 3) = [11, 12, 1, 2, 3]; ratio of sums 101/11; `kg/ha→t/ha` 1660.2 → 1.6602 | `pipeline/tests/test_{spi,zonal,seasons,stats_units}.py` |
| Fixture: Burkina Faso synthetic annual total 1995 = 256.0 mm | `pipeline/tests/test_climate.py:87` |
| Internal consistency: sum of countries ÷ World 0.998–1.000 (maize production 2024: 0.9997, 169 countries) | VALIDATION_REPORT |
| Reconciliation: 120/120 sampled values match raw ZIPs | `validation_report.md` in the release |
