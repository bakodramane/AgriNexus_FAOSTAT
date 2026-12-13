# Feature parity matrix

Requirement: R-PAR (BUILD_BRIEF section 3.2), gate "Parity" (section 12). One row per working upstream feature, built from the M0 audits (`docs/audit/`). Upstreams: **AW** AgriWorld, **ZHE** Zero Hunger Explorer, **FTN** Food Trade Navigator, **ACE** AgriClimate Explorer.

- **Disposition:** reuse (copy with light changes), refactor (port logic and tests, restructure), reimplement (rebuild in the AgriNexus stack), defer (later milestone; impact stated), exclude (with reason).
- **Module:** `overview`, `agriculture`, `food-security`, `trade`, `climate`, `compare`, `profile`, `catalogue`, `build`, or `shared` (`src/app`, `src/core`, `src/data`, `src/geo`, `src/ui`, `src/i18n`, `pipeline/`).
- **Test ID:** acceptance test reserved for the feature (`T-<area>-<nn>`); written in the target milestone. None exist yet.
- **Status:** every row was `planned` at M0. Status changes only with test evidence: `in progress` means part of the row is built and tested.

## Shared

| ID | Feature | Upstreams | Disposition | Module | Priority | Test ID | Milestone | Status | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| P-SH-01 | Choropleth world map, no basemap tiles, no-data colour | AW, ZHE, ACE | refactor | shared (`src/geo`) | P0 | T-GEO-01 | M1 | done (M1-09: `src/geo` GeoMap, MapLibre over the release's boundaries, no tiles; M1-11: boundaries as TopoJSON, ADR 0004) | Three near-identical MapLibre setups; keep one |
| P-SH-02 | SVG / low-bandwidth map fallback and WebGL-failure fallback | ZHE, FTN | refactor | shared (`src/geo`) | P0 | T-GEO-02 | M1 | done (M1-09: d3-geo SVG map on request, without WebGL, or on MapLibre failure) | R-UX-06; ZHE has a tested SVG mode, FTN a d3-geo renderer |
| P-SH-03 | Accessible table equivalent for every map | ZHE, ACE | refactor | shared (`src/ui`) | P0 | T-A11Y-01 | M1 | done (M1-09: agriculture table and trend table; M1-11: keyboard access to each map area, D-29) | R-STAT-05, R-UX-06. AW lacks one |
| P-SH-04 | Legend: quantile and diverging breaks, censored and no-data chips, mixed-period warning | AW, ZHE, ACE | refactor | shared (`src/ui`, `src/core`) | P0 | T-CORE-01 | M1 | done (core logic M1-03; legend with no-data and hatched states M1-09; M2-07: zero-centred diverging classes on a validated palette, and legend notes for censored values, diverging scales, three-year averages, census rounds, and mixed periods; D-56, D-57, D-58) | Merge AW `stats.ts`, ZHE `formatters.ts`, ACE `stats.ts` with their test vectors |
| P-SH-05 | Proportional symbols scaled by area | AW, ZHE | refactor | shared (`src/geo`) | P0 | T-GEO-03 | M2 | done (M2-09) | Drop ZHE's 3.5 px floor that breaks area proportionality (R-STAT-05); amounts only, no floor (D-66) |
| P-SH-06 | Synchronised comparison maps (linked camera, year, selection) | ACE | refactor | shared (`src/geo`) | P0 | T-GEO-04 | M4 | done (M4-05) | Compare links both renderers, reporting periods, and area selection, with independent panes on unlink. The link restores both views. D-112 blocks incompatible climate metadata. D-115 defines the fixed legends and period matching. |
| P-SH-07 | Globe projection toggle | AW, ACE | reuse | shared (`src/geo`) | P1 | T-GEO-05 | M5 | planned | MapLibre native, no extra dependency |
| P-SH-08 | Time machine (period slider, playback) | AW, ZHE | refactor | shared (`src/ui`) | P0 | T-UI-01 | M2 | done for the slider (M2-07: period slider in the shared indicator view, keyboard operable, label and period type beside it, latest button, URL round-trip, D-55); playback (P1) deferred to M5, see the M2 exit review below | Playback is P1; slider is P0 |
| P-SH-09 | Universal search (country, indicator, commodity) | AW, FTN | reimplement | shared (`src/app`) | P0 | T-UI-02 | M1 | planned | One search over the catalogue (R-UX-01) |
| P-SH-10 | EN/FR interface with key parity tests and French typography | AW, ZHE, FTN, ACE | reimplement | shared (`src/i18n`) | P0 | T-I18N-01 | M1 | in progress (framework, parity, and typography tests done in M1-04; every M2 and M3 module is in both languages with parity and French typography tests; strings of climate, catalogue, and build arrive with those modules, M4 to M5) | i18next with typed dictionaries; migrate upstream strings (R-UX-07) |
| P-SH-11 | Share URL with validated parameters and release pin | AW, ZHE, FTN, ACE | reimplement | shared (`src/app`) | P0 | T-URL-01 | M1 | in progress (codec, rejection tests, history, and pin status done in M1-05; pin warning and catalogue checks of link settings done in M1-08; a share action that adds the pin comes with the first data view) | ADR 0003; port ACE's rejection-list tests |
| P-SH-12 | CSV export with metadata JSON, citation, formula-injection guard | AW, ZHE, FTN, ACE | refactor | shared (`src/core`) | P0 | T-EXP-01 | M1 | done for agriculture, food security, change, compare, and trade (M1-09: year and series CSV, metadata JSON with citation, licences, and disclaimers; M2-09/M2-10: change and compare CSVs; M3-08: untruncated partner CSV with FAO citation and TM third-party note, verified under dense-flow stress in M3-11) | Use FTN `csvCell` rules (leading whitespace, BOM, control characters) (R-EXP-02, R-EXP-03) |
| P-SH-13 | SVG/PNG chart and map export with source caption | AW, FTN | refactor | shared (`src/ui`) | P1 | T-EXP-02 | M5 | planned | R-EXP-04 |
| P-SH-14 | Print-friendly country brief | AW, ZHE, FTN | reimplement | profile | P1 | T-PROF-04 | M5 | planned | R-PROF-04 |
| P-SH-15 | Light/dark theme, high contrast, reduced motion, 360 px mobile layout | AW, ACE | reimplement | shared (`src/ui`) | P0 | T-A11Y-02 | M1 | planned | Design tokens (R-UX-06) |
| P-SH-16 | Low-bandwidth mode (`saveData`) | AW, ZHE | refactor | shared (`src/app`) | P0 | T-PERF-01 | M2 | done (M2-12: `lite` link setting and shell switch, Save-Data by default; simple map first, the shown period's classes, older shards held until asked in the indicator view and the profile; D-74; M3-02: the profile reads the per-area latest-value index, so nothing is held there on releases that have it, D-86) | R-GOAL-04 |
| P-SH-17 | Release loader: LRU cache, request de-duplication, abort, mixed-release detection | ACE | refactor | shared (`src/data`) | P0 | T-DATA-01 | M1 | done (M1-08; adds hash checks against the manifest, a row bound on the cache, real cancellation once no caller remains, and keeping the last good release) | Matches R-REL-03, R-UX-05 |
| P-SH-18 | Data error recovery and empty/loading states | ZHE, ACE | refactor | shared (`src/ui`) | P0 | T-UI-03 | M1 | done (M1-08: data errors with retry; M2-07: the indicator view says when a series is loading, when earlier periods are still loading, when a period has no values, and when a requested period is unavailable; M2-10 and M2-11: value cards say loading, error, or no value; M2-12: held earlier years are named with a button to load them) | ZHE e2e test 6 is the model |
| P-SH-19 | Glossary / almanac of indicators and sources | AW, ZHE | reimplement | catalogue | P0 | T-CAT-01 | M5 | planned | Folded into the Data Catalogue (R-FAO-01) |
| P-SH-20 | Rankings with ties, aggregates excluded, censored never ranked | AW, ZHE, ACE | refactor | shared (`src/core`) | P0 | T-CORE-02 | M1 | done (core M1-03; UI M2-09) | Use AW competition ranks; ZHE ignores ties (D-65) |
| P-SH-21 | Change maps (percent, pp, absolute; zero-centred palette) | AW, FTN, ACE | refactor | shared (`src/core`) | P0 | T-CORE-03 | M2 | done (M2-09) | R-CMP-04; port ACE change rules with tests (D-63, D-64) |

## Agriculture (AW, ACE)

| ID | Feature | Upstreams | Disposition | Module | Priority | Test ID | Milestone | Status | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| P-AG-01 | Crop production, area, published yield (17 crops + cereals) | AW, ACE | refactor | agriculture | P0 | T-AG-01 | M1 (cereals), M2 (rest) | done (M2-02: production, area, and yield for 17 crops and cereals in release `2026-12-agri-fs-1`, reconciled; M1-09: QCL cereal production shown as map, trend, table, and exports; M2-07: every crop and measure chosen by theme and item in the agriculture view, published yield before recomputed, D-53) | M1 vertical slice is QCL cereal production (OV-01) |
| P-AG-02 | Recomputed yield as a separate derived series | ACE | refactor | agriculture | P0 | T-AG-02 | M2 | done (M2-06: `derived.yield_recomputed.qcl.<item>` for ACE's eight crops, next to the published yield; D-50) | R-STAT-04 (OV-04) |
| P-AG-03 | Livestock stocks and products | AW | refactor | agriculture | P0 | T-AG-03 | M2 | done (series registered in M2-01, D-31; built and reconciled in release `2026-12-agri-fs-1` in M2-02; M2-07: chosen by theme in the agriculture view, D-53) | Stock vs flow concept kept |
| P-AG-04 | Land use: agricultural land, cropland, arable, permanent crops, pasture, forest | AW, ACE | refactor | agriculture / climate | P0 | T-AG-04 | M2 | done (series registered in M2-01, D-31; built and reconciled in release `2026-12-agri-fs-1` in M2-02; M2-07: chosen by theme in the agriculture view, D-53) | OV-05, OV-06 |
| P-AG-05 | Inputs: fertiliser and pesticide use per ha, irrigation | AW, ACE | refactor | agriculture | P0 | T-AG-05 | M2 | done (series registered in M2-01, D-31; built and reconciled in release `2026-12-agri-fs-1` in M2-02; M2-07: chosen by theme in the agriculture view, D-53) | OV-07 |
| P-AG-06 | Farm structure: employment, rural population, census holdings | AW | refactor | agriculture | P0 | T-AG-06 | M2 | in progress (M2-03: WCAD census holdings released as census periods, D-36; OA total and rural population released up to the last UN estimate year (2023 and 2018), projections skipped; OEA employment held until the year ILO projections start is verified, D-39; M2-07: census rounds and population shown in the agriculture view, period type on every value). OEA employment blocked on owner action 8, see the M2 exit review below | OA and OEA third-party estimates (L-03, L-04) labelled with source; census periods not annualised |
| P-AG-07 | Share of world and per-capita derived series | AW | refactor | agriculture | P0 | T-AG-07 | M2 | done (M2-06: share of world and per person for 20 QCL production series, labelled derived with their method in the agriculture view; D-50) | Label as derived with method (R-BRAND-06) |
| P-AG-08 | Multi-country comparison (2–5 countries) | AW, ZHE | reimplement | compare | P0 | T-CMP-01 | M2 | done (M2-10) | One comparison set in global state (R-UX-02); trends and table, no scatter (D-68, D-70) |
| P-AG-09 | Adviser questions (computed narratives) | AW | defer | agriculture | P1 | T-STORY-02 | M5 | planned | Becomes rule-based story presets (R-STORY); impact: no guided Q&A before M5 |
| P-AG-10 | Data stories (four) | AW, ZHE | reimplement | compare | P1 | T-STORY-01 | M5 | planned | Merged into R-STORY presets with fact checks |
| P-AG-11 | Decorative hex "atlas texture" | AW | exclude | — | — | — | — | — | Visual only; no analytical value |

## Food security and nutrition (ZHE, AW)

| ID | Feature | Upstreams | Disposition | Module | Priority | Test ID | Milestone | Status | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| P-FS-01 | PoU prevalence and counts, three-year periods | ZHE, AW | refactor | food-security | P0 | T-FS-01 | M2 | done (series registered and checked against the archive in M2-01, D-31; M2-08: shown in the Food Security module, each period with its type, censored values kept, coverage, D-59, D-60) | OV-09, OV-10; censored `<2.5` kept |
| P-FS-02 | FIES moderate+severe and severe, with 95% CIs | ZHE, AW | refactor | food-security | P0 | T-FS-02 | M2 | done (data done in M2-04: released with their confidence-interval bounds, censored bounds kept, ZHE goldens match; D-40 to D-42. M2-07: bounds column named by type, censored bounds kept, trend band, D-58; module M2-08: shown with a note that names the confidence interval and states no level when none is published, D-60) | OV-11; keep ZHE's bounds. Level not stated by FAO, published as unknown (D-42) |
| P-FS-03 | FIES sex breakdown with published uncertainty | ZHE | refactor | food-security | P0 | T-FS-03 | M2 | done (data done in M2-04: four series of their own, with bounds. M2-08: shown in the Food Security module, each sex its own series with its bounds) | Supplement items 210091F/M, 210401F/M |
| P-FS-04 | Healthy-diet cost, unaffordability (% and millions), food-group costs | ZHE, AW | refactor | food-security | P0 | T-FS-04 | M2 | done (data done: nine CAHD series, food groups 70070 to 70120 each their own series, released since M2-02. M2-08: shown in the Food Security module under diet cost) | OV-15; CAHD co-published with World Bank (L-05) |
| P-FS-05 | JME stunting, wasting, overweight; modelled vs survey distinct | ZHE | refactor | food-security | P0 | T-FS-05 | M2 | done (M2-05: pipeline done. UNICEF SDMX adapter; stunting and overweight annual modelled with model bounds; wasting survey periods with confidence intervals; 210250 stays FAOSTAT; ZHE goldens match, D-43 to D-47. M2-08: model bounds and survey confidence intervals named apart, wasting by each area's latest survey, D-56, D-60) | Fix "95% CI" label for model bounds, mixed year/month wasting periods, mislabelled 210250 (OV-18). JME attribution to UNICEF, WHO, World Bank (L-07) |
| P-FS-06 | Women's anaemia, DES adequacy, DES, protein and fat supply | ZHE, AW | refactor | food-security | P0 | T-FS-06 | M2 | done (series registered and checked against the archive in M2-01, D-31; M2-08: shown in the Food Security module under nutrition and supply) | OV-12, OV-13 |
| P-FS-07 | SDG 2 tracker (change since baseline, pp) | ZHE | refactor | food-security | P0 | T-FS-07 | M2 | done (M2-09) | Remove silent fallback when baseline absent; no attainment claims (R-STAT-01, D-67) |
| P-FS-08 | Food CPI and supply context | ZHE | refactor | food-security | P0 | T-FS-08 | M2 | done (M2-03: monthly CP food index and food price inflation released as monthly periods, D-36; annual mean in M2-06; M2-06: `derived.annual_mean_of_months.cp.23013.6125`, only from twelve months, inflation not averaged, D-50; M2-08: food price inflation and the derived annual index under "Food prices" in the Food Security module; M2-12: checked on the real release) | Publish monthly CP; annual mean labelled derived (OV-21) |
| P-FS-09 | Headline KPI cards (World) | ZHE | reimplement | overview | P0 | T-UI-04 | M2 | done (M2-10) | Each card shows period, unit, flag, source (R-PROF-02, D-71) |
| P-FS-10 | Coverage display per indicator | ZHE | refactor | food-security | P0 | T-FS-09 | M2 | done (M2-08: coverage beside the map for every indicator, from the areas the series covers, D-59) | |
| P-FS-11 | Scenario Lab (budget share, affordability gap) | ZHE | defer | food-security | P1 | T-FS-10 | M5 | planned | Hypothetical arithmetic; impact: no scenarios before M5. Labelled hypothetical when ported |
| P-FS-12 | IPC/CH acute observatory | ZHE | refactor (status and links only) | food-security | P0 (status), P1 (data) | T-FS-11 | M2 | done for status (M2-08: IPC/CH status, the five phases, and official links only, never inferred from PoU or FIES, unit-tested, D-61); data P1, needs a token and licence review (L-08) | IPC data needs an API token (L-08); never inferred from PoU/FIES |
| P-FS-13 | National observatory toolkit and disclosure validator | ZHE | defer | build | P1 | T-PACK-01 | M7 | planned | Belongs to R-PACK |

## Trade and markets (FTN, AW)

| ID | Feature | Upstreams | Disposition | Module | Priority | Test ID | Milestone | Status | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| P-TR-01 | National trade totals (TCL) map and rankings, quantity/value toggle | FTN, AW | refactor | trade | P0 | T-TR-01 | M3 | done (M3-06: Trade module, TCL totals in the shared indicator view with flow and measure choices; e2e with axe on desktop and at 360 px, and on real release 2026-12-agri-fs-10) | OV-16, OV-17; M3-03: 50 TCL series registered and verified, item aggregates kept apart (D-88) |
| P-TR-02 | Bilateral flow map with direction preserved | FTN | refactor (logic), reimplement (UI) | trade | P0 | T-TR-02 | M3 | done (M3-07) | TM cleared by owner decision (L-02, OD-01); third-party note in exports. M3-04: bilateral rows in the release with direction, measure, unit, flags, and reporter kept; 0 mismatches on the trade reconciliation sample; not published before owner action 12. M3-07: one reporter's flow map (interactive and simple) with import lines partner → reporter and export lines reporter → partner, the top 5, 10, or 20 identified partners with the omitted share stated, and a partner table; direction and antimeridian unit tests; e2e with axe at 360 px and desktop; real-release e2e on Egypt ← Russia 2024 (D-99) |
| P-TR-03 | Partner rankings and full tables | FTN | reimplement | trade | P0 | T-TR-03 | M3 | done (M3-08: every partner row of a flow and year, ranked identified partners first, roles labelled, shares for identified partners only; CSV; D-101) | |
| P-TR-04 | Coverage of partner sum vs official total; unknown and unallocated partners | FTN | refactor | trade | P0 | T-TR-04 | M3 | logic done (M3-05: `partnerBreakdown` gives identified, self-pair, historical, missing, and unallocated = total − identified, not clipped; D-97); UI done (M3-08: coverage of the reported total, unallocated unclipped, self-pair and historical amounts, note above 100 %; D-101) | M3-03: partners typed by code; TM has no unspecified partner, so the unallocated share is computed against TCL (D-87, D-89) |
| P-TR-05 | Mirror declarations (descriptive gap) | FTN | refactor | trade | P0 | T-TR-05 | M3 | logic done (M3-05: `mirrorDiscrepancy` ported with FTN's tests); UI done (M3-08: the selected partner's own declaration beside the reporter's, absolute and relative gap, CIF/FOB note; D-101) | Descriptive only: never replaces a value |
| P-TR-06 | Concentration: HHI (scale stated) and top-three share, withheld below 90 % coverage | FTN | refactor | trade | P0 | T-TR-06 | M3 | logic done (M3-05: `tradeConcentration`, self-pairs left out, 0–1 scale and both denominators in EN/FR labels, a reason when withheld; D-97); UI done (M3-08: HHI and top-three share shown at 90 to 100 % coverage, otherwise the reason; D-101) | |
| P-TR-07 | FBS import dependency and self-sufficiency | FTN | refactor | trade | P0 | T-TR-07 | M3 | logic done (M3-05: `foodRatios` ported with FTN's tests); data and UI done (M3-09: 45 FBS series for nine groups, the two ratios as derived series, the food-balance panel under Trade; D-102, D-103) | Butter (886) has no FBS group: the panel says so (`config/trade.yaml` `unmapped`) |
| P-TR-08 | Trends, CAGR with gap count, unit value | FTN | refactor | trade | P0 | T-TR-08 | M3 | done (M3-06: the trend states compound annual growth with the count of years without a value; unit value of imports and exports as derived series, USD/t, D-98) | Logic ported in M3-05 with FTN's tests |
| P-TR-09 | Regional within/outside shares (M49) | FTN | refactor | trade | P0 | T-TR-09 | M3 | done (M3-08: regional sums built by the release, `TradeRegions` 1.11.0; within, outside, shares, coverage of national totals, reporter counts, and the region matrix; D-100) | |
| P-TR-10 | Trade balance (derived) | AW, FTN | refactor | trade | P0 | T-TR-10 | M3 | done (M3-06: value and quantity balance per item, derived, labelled with its method, recomputed by the independent check, D-98) | Labelled derived |
| P-TR-11 | Change map (year-on-year) | FTN | refactor | trade | P0 | T-CORE-03 | M3 | done (M3-06: the shared change view P-SH-21 on every trade series) | Uses P-SH-21 |
| P-TR-12 | Supplier-loss scenario (static) | FTN | defer | trade | P1 | T-TR-11 | M5 | planned | Story preset 5; no substitution or price forecast |
| P-TR-13 | Year animation, top-five grouped columns, bar race | FTN | defer | trade | P1 | T-TR-12 | M7 | planned | Brief P1 |
| P-TR-14 | Video export (MediaRecorder) | FTN | defer | trade | P1 | T-TR-13 | M7 | planned | Ship only where tested, with fallback (R-EXP-04) |
| P-TR-15 | Label collision placement for flows | FTN | reuse | shared (`src/geo`) | P0 | T-GEO-06 | M3 | done (M3-07) | Tested upstream (`labels.test.ts`). M3-07: `src/geo/labels.ts` ported with its ten tests run unchanged; used by both renderers (D-99) |
| P-TR-16 | Streamlit dashboard | FTN | exclude | — | — | — | — | — | Brief excludes it as a public entry point; not static |
| P-TR-17 | National CSV trade adapter | FTN | defer | build | P1 | T-PACK-02 | M7 | planned | R-PACK |

## Climate and resources (ACE, AW)

| ID | Feature | Upstreams | Disposition | Module | Priority | Test ID | Milestone | Status | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| P-CL-01 | Temperature change (ET, 1951–1980 baseline) | ACE | refactor | climate | P0 | T-CL-01 | M4 | done (M4-04; profile and Compare M4-07) | M4-01 verified ET 7020/7271 for 1961–2025. The view shows zero-centred anomaly colours, absolute °C changes, the reporting year, and the typed NASA GISS GISTEMP baseline. D-112 blocks comparisons with incompatible baselines. M4-07 adds the temperature card to the country profile and temperature trends to Compare (verified against Germany 2021 `1.319 °C`, flag E). |
| P-CL-02 | Emissions: farm-gate and agrifood-system totals; IPCC agriculture; enteric | ACE, AW | refactor | climate | P0 | T-CL-02 | M4 | in progress (M4-04; profile and Compare M4-07) | M4-01 verified GT 6996, 6518, 1711, and 5058 from source 3050. The view, profile cards, Compare, and exports show the available scope and AR5 basis. The totals remain separate (OV-08), and D-112 blocks incompatible comparisons. Verified against Brazil 2022 agrifood emissions `2,306,998.6217 kt`, flag E (M4-07). Forecast flag F occurs only in 2030 and 2050 rows, and its display awaits owner action 4 (D-111). |
| P-CL-03 | Water stress (SDG 6.4.2) and water-use efficiency (6.4.1) | ACE | refactor | climate | P0 | T-CL-03 | M4 | done (M4-04; profile and Compare M4-07) | M4-01 verified SDGB 24027-_T, 24028-_T, and 24028-A for 2000–2023. The view cites AQUASTAT and explains why water stress can exceed 100%. M4-07 adds water stress to the profile and Compare (verified against Egypt 2021 `112.93 %`, flag E). |
| P-CL-04 | Irrigation equipped and actually irrigated | ACE, AW | refactor | climate | P0 | T-CL-04 | M4 | in progress (M4-04; profile and Compare M4-07) | The view and profile offer equipped irrigation area and share under Land and irrigation and identify AQUASTAT as the primary source (OV-07). Adding actual irrigated area requires a verified source series. |
| P-CL-05 | Presets with "can/cannot reveal" notes | ACE | refactor | climate | P0 | T-CL-05 | M4 | done for cleared series (M4-06) | All eight presets have English and French guidance. Six work with the integrated release. The millet rainfall and sorghum SPI presets explain their availability limit. Readers can use them once their inputs are cleared and published (P-CL-08 and P-CL-09). Yield year N pairs with the December–November temperature year ending in N (D-117). |
| P-CL-06 | Scatter with Pearson/Spearman, n ≥ 10, non-causal note | ACE, ZHE | refactor | compare | P0 | T-CMP-02 | M5 | planned | R-CMP-03; show excluded observations |
| P-CL-07 | MODIS land cover (LC) | ACE | defer | climate | P1 | T-CL-06 | M4 | done (experimental, M4-04; profile and Compare M4-07; allowlist-enforced M4-08) | M4-01 verified LC 6974 and 6971. The picker, view, profile cards, Compare, and exports show the series as experimental; `check:dist` refuses unlabelled or rankable experimental series (D-120). |
| P-CL-08 | CHIRPS precipitation, anomalies, SPI | ACE | defer | climate | P1 | T-CL-07 | M7 | planned (quarantined by `check:dist`, M4-08) | Rights cleared by owner decision (L-09); quarantined out of releases by `config/publish-allowlist.json` until M7 (D-120) |
| P-CL-09 | Crop-season rainfall (Crop Calendar, CROPGRIDS) | ACE | defer | climate | P1 | T-CL-08 | M7 | planned (quarantined by `check:dist`, M4-08) | Rights cleared by owner decision (L-10, L-11); quarantined out of releases by `config/publish-allowlist.json` until M7 (D-120) |
| P-CL-10 | Yield outlier flag (for example Azerbaijan 2024 millet) | none (gap) | reimplement | pipeline | P0 | T-QA-05 | M2 | done (M2-06: `yield_outlier` warning in the validation report, robust z of log yield above 7, Azerbaijan 2024 millet z = 8.9; D-51) | QA warning only; never alters published values |

## Country profile, catalogue, build

| ID | Feature | Upstreams | Disposition | Module | Priority | Test ID | Milestone | Status | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| P-PR-01 | Country profile across themes | AW, ZHE, FTN, ACE | reimplement | profile | P0 | T-PROF-01 | M2 (first), M5 (full) | first done (M2-11); trade section done (M3-10: one commodity with its cards, main suppliers as shares of the reported total, and the crop thread to and from Agriculture; D-104, D-105); climate section done (M4-07: temperature change, separate farm-gate and agrifood-system emissions, water stress, irrigation, forest land, and experimental MODIS land cover; D-118) | R-PROF-01; one geography across themes; print and profile CSV arrive in M5 (P-PR-02) |
| P-PR-02 | Profile CSV export and print | ZHE, AW | refactor | profile | P0 | T-PROF-02 | M5 | planned | |
| P-CA-01 | Indicator catalogue with source codes and links | AW, ZHE (almanac) | reimplement | catalogue | P0 | T-CAT-02 | M5 | planned | R-FAO-01, R-EXP-01 |
| P-BU-01 | Bulk-download and pipeline recipes | AW, FTN (docs) | reimplement | build | P0 | T-BUILD-01 | M5 | planned | R-FAO-03 |
| P-BU-02 | National data adapters with disclosure control | AW, ACE, ZHE | defer | build | P1 | T-PACK-03 | M7 | planned | R-PACK |

## Pipeline capabilities

| ID | Capability | Upstreams | Disposition | Module | Priority | Test ID | Milestone | Status | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| P-PL-01 | Conditional, resumable bulk download with receipts (ETag, SHA-256, UTC time) | AW, ZHE, ACE | refactor | pipeline | P0 | T-PL-01 | M1 | done (M1-06) | R-DATA-02; ZHE and ACE lack ETag, AW has it |
| P-PL-02 | Safe ZIP extraction, host allowlist, credential stripping | AW, ZHE, FTN, ACE | refactor | pipeline | P0 | T-PL-02 | M1 | done (M1-06) | R-SEC-01 |
| P-PL-03 | Flag → status, censored parsing, period parsing | AW, ZHE, ACE | refactor | pipeline | P0 | T-PL-03 | M1 | done (FAOSTAT flags, censoring, and periods done in M1-06, flag `T` included; census years and months in M2-03 with month ends from the calendar, D-36; shared value-status cases in pytest and Vitest; UNICEF OBS_STATUS map explicit, unknown codes are errors and an empty status only where the series defines it, M2-05, D-44) | Add flag `T`; fix ZHE month-end and empty-status defaults (R-DATA-10) |
| P-PL-04 | Geography crosswalk with disputed areas, historical entities, aggregates | AW, ACE, FTN | refactor | pipeline | P0 | T-PL-04 | M1 | done (M1-09: `config/geography.yaml`, `geography.py`; codes only, bilingual labels from FAOSTAT code lists, Natural Earth v5.1.2 geometry with no-data and disputed overlay; D-20, D-22) | R-DATA-07 |
| P-PL-05 | Validation gates and seeded reconciliation sample | AW, ZHE, FTN, ACE | refactor | pipeline | P0 | T-QA-01 | M1 | done (M2-12: each release's sample size, strata, mismatches, and derived recomputation shown to readers in the release panel; M3-04: bilateral trade reconciliation sample and TM/TCL coverage report added; on `2026-12-agri-fs-13` all three checks pass with 0 mismatches: 1,484 source rows, 927,211 derived values across 111 series, and 703 bilateral trade rows; D-23, D-94) | R-GATE reconciliation |
| P-PL-06 | Release diff and change log | FTN | refactor | pipeline | P0 | T-PL-05 | M6 | planned | `data-release.yml` |
| P-PL-07 | Source approval lock (catalogue date + hash) | FTN | refactor | pipeline | P0 | T-PL-06 | M1 | planned | Plus raw-archive retention (ADR 0002) |
| P-PL-08 | Secret scanning script | ZHE, FTN, ACE | reuse | `scripts/` | P0 | T-SEC-01 | M1 | planned | R-SEC-03 |

## M2 exit review (M2-12)

Every AgriWorld (AW) and Zero Hunger Explorer (ZHE) row that is not done, with what a reader misses today and the milestone that closes it. Rows owned by later milestones were planned there at M0; none is dropped. The trade and climate rows (P-TR, P-CL) that list AW or ZHE are owned by M3 to M5 and are listed for completeness.

| ID | Priority | Status at M2 exit | What a reader misses now | Target |
|---|---|---|---|---|
| P-SH-07 | P1 | planned | The map is flat (Equal Earth on the simple map, Web Mercator on the interactive map); no globe view | M5 |
| P-SH-08 | P0 slider, P1 playback | slider done; playback deferred | Periods are stepped with the slider, arrow keys, or the latest button; there is no automatic play through the years | M5 |
| P-SH-09 | P0 | planned (moved from M1) | No free-text search: areas are chosen from grouped lists, and indicators by theme and item | M5, with the catalogue (P-CA-01) |
| P-SH-10 | P0 | in progress | Every M2 screen is bilingual and tested for key parity and French typography; trade, climate, catalogue, and build strings arrive with those modules | M3 to M5 |
| P-SH-11 | P0 | in progress | Every view is a link and survives reload, back, and forward; there is no share button that copies the link with the release pin (`r`), so a shared link follows the current release unless the pin is added by hand | M5 |
| P-SH-13 | P1 | planned | No image export of a chart or map; tables and data exports are available | M5 |
| P-SH-14 | P1 | planned | No print layout for a country brief | M5 |
| P-SH-15 | P0 | in progress | Light and dark follow the system setting; reduced motion is respected by the interactive map; layouts are tested at 360 px. There is no switch for light or dark in the app and no dedicated high-contrast (forced colours) styling | M5 |
| P-SH-19 | P0 | planned | No glossary of indicators and sources; each indicator shows its definition, unit, source, and edition where it is used | M5 |
| P-AG-06 | P0 | in progress, OEA blocked | Census holdings and population are shown; the employment share in agriculture (ILOSTAT modelled estimates via OEA) is not, until the year ILO projections start is verified (owner action 8) | When owner action 8 is answered; M5 at the latest |
| P-AG-09 | P1 | planned | No computed adviser questions | M5 |
| P-AG-10 | P1 | planned | No data stories | M5 |
| P-AG-11 | — | excluded | Decorative texture only; no data lost | — |
| P-FS-11 | P1 | planned | No scenario lab for budget share or affordability gap; the published diet cost and affordability series are shown | M5 |
| P-FS-13 | P1 | planned | No national observatory toolkit | M7 |
| P-PR-01 | P0 | first done | The profile covers agriculture and food security; trade and climate cards say they arrive in M3 and M4 | M5 (full) |
| P-PR-02 | P0 | planned | No profile CSV or print; each card opens its series, whose exports carry provenance | M5 |
| P-CA-01 | P0 | planned | No catalogue page; source codes and editions are shown per indicator and in the release panel | M5 |
| P-BU-01 | P0 | planned | No bulk-download or pipeline recipes in the app; the release files are static JSON with a manifest | M5 |
| P-BU-02 | P1 | planned | No national data adapters | M7 |
| P-PL-08 | P0 | planned (moved from M1) | No automated secret scan of the repository; no secret exists in the project, CI uses a read-only token, and `check:dist` refuses fixtures and uncleared data | M6, with the security gate |
| P-TR-01, P-TR-10 | P0 | planned | No trade view | M3 |
| P-CL-02, P-CL-04 | P0 | planned | No emissions or irrigation view | M4 |
| P-CL-06 | P0 | planned | No scatter of two indicators | M5 |

## M3 exit review (M3-11)

Every P0 Food Trade Navigator (FTN) row (`P-TR-01` to `P-TR-11`, `P-TR-15`) is **done** and verified with unit, fixture e2e, and real-release e2e tests (including dense-flow stress and World-level item checks in M3-11; bilateral flows remain in local releases only while owner action 12 is open). Every FTN row that is not done at M3 exit is listed below with what a reader misses today and the milestone that closes it. None is dropped without a recorded reason.

| ID | Priority | Status at M3 exit | What a reader misses now | Target |
|---|---|---|---|---|
| P-TR-12 | P1 | planned (deferred; core `exposure` ported in M3-05) | No interactive supplier-loss scenario UI (static exposure arithmetic without substitution or price forecast); the underlying concentration, partner shares, and food-balance dependency are shown | M5 (story preset 5) |
| P-TR-13 | P1 | planned (deferred) | No year-by-year animation, top-five grouped column chart, or bar race; the period slider, year selector, trend chart, and rankings table cover every year | M7 |
| P-TR-14 | P1 | planned (deferred) | No browser video export (`MediaRecorder`); CSV and metadata exports cover every partner row and series | M7 |
| P-TR-16 | — | excluded | No Streamlit dashboard entry point; excluded by BUILD_BRIEF because the product is a single static web application | — |
| P-TR-17 | P1 | planned (deferred) | No national CSV trade adapter for user-supplied trade data | M7 (R-PACK) |
| P-SH-09 | P0 | planned (moved from M1) | No free-text search across countries, indicators, and commodities; trade commodities, flows, measures, and reporters are chosen from grouped controls | M5, with the catalogue (P-CA-01) |
| P-SH-10 | P0 | in progress | Every M2 and M3 screen (including all trade panels, notes, and exports) is bilingual and tested for key parity and French typography; climate, catalogue, and build strings arrive with those modules | M4 to M5 |
| P-SH-11 | P0 | in progress | Every trade view (commodity, reporter, period, and selected partner `pt`) round-trips in the hash URL and survives reload and history navigation; there is no one-click share button that adds the release pin (`r`) | M5 |
| P-SH-13 | P1 | planned | No SVG/PNG image export of flow maps or charts; data CSVs and accessible tables are available | M5 |
| P-SH-14 | P1 | planned | No print layout for a country brief (including its new trade section) | M5 |
| P-PR-01 | P0 | trade section done (M3-10) | The country profile now covers agriculture, food security, and trade (cards, balances, FBS ratios, and top-5 suppliers with shares of reported total); climate cards arrive in M4 and the full profile in M5 | M4 (climate), M5 (full) |
| P-BU-01 | P0 | planned | No bulk-download or pipeline recipes page in the app; release files are static JSON with pinned hashes and documented commands | M5 |
| P-PL-06 | P0 | planned | No automated release diff and change-log generator between releases | M6 (`data-release.yml`) |
| P-PL-07 | P0 | planned (moved from M1) | No standalone source approval lock file; every release already records each source archive's catalogue edition, UTC retrieval time, ETag, and SHA-256 in `source-releases.json` | M6 (`data-release.yml`) |
| P-PL-08 | P0 | planned (moved from M1) | No automated secret-scanning script in `scripts/`; no secrets exist in the repository, CI runs with a read-only token, and `check:dist` enforces the production allowlist | M6 (security gate) |

## M4 exit review (M4-08)

Every AgriClimate Explorer (ACE) parity row (`P-CL-01` to `P-CL-10`, plus `P-SH-06`, `P-PR-01`, and the shared rows affecting ACE) has been reviewed at M4 exit against `2026-12-agri-fs-climate-14`. Done in M4: `P-CL-01` (temperature change, baseline 1951–1980, diverging zero-centred scale, absolute °C change, meteorological reporting year), `P-CL-03` (water stress SDG 6.4.2 and water-use efficiency SDG 6.4.1 with AQUASTAT attribution), `P-CL-05` (all eight bilingual presets with "what you can see / cannot tell you" notes; six runnable and two rainfall presets explaining their quarantine), `P-CL-07` (MODIS land cover, labelled experimental across picker, view, profile, Compare, and exports, and enforced by `check:dist`), `P-CL-10` (yield outlier QA warnings, done in M2), `P-SH-06` (synchronised comparison maps with linked/unlinked camera, period, and area, URL round-trip, and M4-02 comparability block), and the climate section of `P-PR-01` (country profile). Every ACE row that is not fully `done` at M4 exit is listed below with what a reader misses today and the milestone that closes it; none is dropped without a recorded reason.

| ID | Priority | Status at M4 exit | What a reader misses now | Target |
|---|---|---|---|---|
| P-CL-02 | P0 | in progress (data, Climate, Profile, Compare, and CSV done; flag F display awaits owner action 4) | All four FAOSTAT GT series (farm-gate, agrifood-system, IPCC agriculture, and enteric fermentation, AR5, source 3050) are shown separately with scope and AR5 metadata and protected by the M4-02 comparability block; FAO's 2030/2050 forecast rows (flag F) remain excluded by the 2024 period limit pending owner confirmation of the flag F display rule (D-111, owner action 4) | When owner action 4 is answered (display rule ready in D-111) |
| P-CL-04 | P0 | in progress (equipped area and share done; actual irrigated area awaits a verified source) | Equipped irrigation area (`faostat.rl.6690.5110`) and share of cropland (`faostat.rl.6690.7252`) are shown in Climate & Resources, Agriculture, Compare, and the country profile with AQUASTAT provenance; area actually irrigated is not yet shown because no verified FAOSTAT/AQUASTAT series for it has been registered | M5 or M7 once a verified source series is registered |
| P-CL-05 | P0 | done for cleared series (6 of 8 runnable; 2 rainfall presets quarantined) | All eight ACE presets appear with bilingual guidance; the millet crop-season rainfall anomaly and sorghum SPI presets explain why they are unavailable until CHIRPS, Crop Calendar, and CROPGRIDS are cleared and published | M7 (with P-CL-08 and P-CL-09) |
| P-CL-06 | P0 | planned | No interactive scatter plot of two indicators with Pearson and Spearman correlations (n ≥ 10, excluded observations listed, non-causal note); Compare currently provides multi-area trends, paired yield–temperature trends, and synchronised split maps | M5 (Compare workspace) |
| P-CL-08 | P1 | planned (deferred; quarantined by `check:dist`) | No CHIRPS precipitation, precipitation anomaly, or SPI series; quarantined by `config/publish-allowlist.json` (`L-09`, `chirps`) until M7 | M7 |
| P-CL-09 | P1 | planned (deferred; quarantined by `check:dist`) | No crop-season rainfall weighted by CROPGRIDS and aligned to the FAO Crop Calendar; quarantined by `config/publish-allowlist.json` (`L-10`, `L-11`, `crop_calendar`, `cropgrids`) until M7 | M7 |
| P-SH-07 | P1 | planned | Flat map projections only (Equal Earth SVG and Web Mercator MapLibre); no globe projection toggle | M5 |
| P-SH-10 | P0 | in progress | Every M2, M3, and M4 screen (including Climate & Resources, presets, split maps, and climate profile cards) is bilingual and tested for key parity and French typography; catalogue and build strings arrive in M5 | M5 |
| P-SH-15 | P0 | in progress | Light and dark follow the system setting, reduced motion is respected, and every module is tested at 360 px; no in-app theme toggle or dedicated forced-colours high-contrast styling yet | M5 |
| P-PR-01 | P0 | agriculture, food security, trade, and climate done (M2-11, M3-10, M4-07) | Country profile now covers all four analytical modules; profile CSV export and print brief (`P-PR-02`, `P-SH-14`) arrive in M5 | M5 (full) |
| P-CA-01 | P0 | planned | No dedicated Data Catalogue / almanac page; source editions, licences, baselines, scopes, and definitions are shown per indicator and in the release panel | M5 |
| P-BU-01 | P0 | planned | No Build with FAOSTAT bulk-download and pipeline recipes page in the app | M5 |
