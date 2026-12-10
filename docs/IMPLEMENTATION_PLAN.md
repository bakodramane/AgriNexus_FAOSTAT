# Implementation plan

Derived from BUILD_BRIEF section 11 and the M0 audit. Each task is one PR. Task IDs are referenced from `docs/PROJECT_STATUS.md`; requirement IDs are cited per task. Parity rows (`P-…`) are in `docs/FEATURE_PARITY.md`.

## Dependencies on the owner

| Needed for | Owner action |
|---|---|
| M1 real slice, terms check, M2 JME | Done: environment `AgriNexus_FAOSTAT` allows the FAO, UNICEF, and boundary hosts (OD-02) |
| CHIRPS, CROPGRIDS, Crop Calendar refresh (M4/M7) | Add `data.chc.ucsb.edu`, `api.figshare.com`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com`, `api-cropcalendar.apps.fao.org` when needed |
| IPC/CH data | IPC API token as a GitHub Actions secret |
| Boundaries | `raw.githubusercontent.com` is already reachable (Natural Earth v5.1.2 tag) |
| Any public release | GitHub Pages and the `github-pages` environment enabled by the owner (rights: OD-01) |

Without the hosts, work continues on fixtures; the real slice is marked `blocked`, never faked.

## M1 — Foundation and vertical slice

| Task | Scope | Requirements | Exit evidence |
|---|---|---|---|
| M1-01 | Scaffold: `package.json` (Vite 8, React 19, TS strict), ESLint with boundary rules, Vitest, Playwright + axe; `pipeline/pyproject.toml` with `uv.lock`; `.gitignore`; `NOTICE` | R-ARCH-02, R-ARCH-07, D-07 | `npm run typecheck && npm run lint`, empty test suites run; boundary rule test fails on a planted bad import |
| M1-02 | JSON Schemas for source release, geography, period, series, observation, trade observation, derived indicator, geometry; matching TS types and Python models; schema tests | R-DATA-05, R-DATA-06 | Schema tests in Vitest and pytest |
| M1-03 | `src/core`: observation model (missing ≠ zero, censored, flags, bounds), statistics (ranks with ties, breaks, change rules), CSV export with injection guard. Port AW `stats.ts`, ZHE `formatters.ts`, ACE `stats.ts`, FTN `csvCell` tests | R-DATA-10, R-CMP-04, R-EXP-02, R-EXP-03; P-SH-04, P-SH-12, P-SH-20 | Ported test vectors pass |
| M1-04 | `src/i18n`: i18next with typed EN/FR dictionaries, locale formatters, parity and French typography tests | R-UX-07; P-SH-10 | Key parity test; `fr` decimal comma and non-breaking spaces |
| M1-05 | `src/app`: shell, hash routing, typed global state (Zustand), URL serialisation with version and release pin, validation of malformed URLs | R-ARCH-04, R-UX-02, R-UX-04; P-SH-11 | URL round-trip and rejection tests |
| M1-06 | `pipeline/`: source registry `config/sources.yaml`, FAOSTAT bulk adapter (conditional download, receipts, safe ZIP, offline mode, quarantine on schema change), flag/period/censor parsing | R-DATA-01, R-DATA-02, R-DATA-03, R-SEC-01; P-PL-01..03 | pytest with recorded fixture archives |
| M1-07 | Fixture release: `agrinexus release --fixtures` builds a synthetic, labelled release (manifest, shards); production allowlist excludes fixtures | R-REL-01, R-REL-05 | Allowlist test fails if a fixture path reaches `dist/` |
| M1-08 | `src/data` + `src/geo`: manifest reader, shard loader (LRU, abort), MapLibre map with SVG and table fallback, Natural Earth v5.1.2 geometry with crosswalk | R-REL-03, R-UX-05, R-STAT-05, D-04; P-SH-01..03, P-SH-17 | Vitest + Playwright/axe smoke on fixture release |
| M1-09 | Real slice: QCL cereal production (item 1717, element 5510) from bulk download to map, country trend, table, CSV + metadata export, with reconciliation sample | R-GOAL-03, R-GATE reconciliation; P-AG-01 | Slice works end to end on a real release; reconciliation sample passes |
| M1-10 | CI (`ci.yml`): typecheck, lint, unit, pipeline tests, fixture build, Playwright + axe smoke, size budget; actions pinned by SHA, least privilege | R-CI, R-SEC-03, R-PERF | Green run on the PR |
| M1-11 | Budgets measured and recorded in `docs/PERFORMANCE.md` | R-PERF | Measured numbers |

## M2 — Agriculture and food security

Goal (BUILD_BRIEF 11): migrate the AgriWorld (AW) and Zero Hunger Explorer (ZHE) series with deduplication and aliases, handle uncertainty, censored values, and multi-year periods, and ship the first country profile. Exit: parity rows for both apps are *done* or documented; R-DATA-08 to R-DATA-12 tests pass; zero duplicate canonical identities.

Scope is set by the parity rows P-AG-01 to P-AG-08, P-FS-01 to P-FS-12, P-PR-01, P-CL-10, and the shared rows that M2 owns: P-SH-04 (remaining chips), P-SH-05, P-SH-08, P-SH-16, P-SH-18, P-SH-20 (UI), and P-SH-21. Series come from `docs/DATA_OVERLAP_MATRIX.csv` (OV-01 to OV-15, OV-18, and OV-21) and from the audit inventories (`docs/audit/agriworld.md` §3, `docs/audit/zero-hunger-explorer.md` §3). Trade (OV-16, OV-17, OV-20) and emissions (OV-08) stay in M3 and M4, even where AW shows them.

### Tasks

Each task is one PR, in this order. A later task may start once the tasks it depends on are merged.

| Task | Scope | Requirements and parity rows | Depends on | Exit evidence |
|---|---|---|---|---|
| M2-01 | **Series registry and identity.** Add one series register under `config/series/` per domain. Each entry has a canonical `series_id`, thematic aliases, the module it belongs to, and the AW or ZHE identifiers it replaces. The registry follows the overlap matrix: each OV row becomes `verified` or carries a recorded exception. A release gate fails on a duplicate canonical identity, an alias pointing at two series, or two series whose fact keys (domain, item, element, unit, dimensions, period type) are the same. This task has no UI. | R-DATA-06, R-DATA-08, R-DATA-09; R-GATE uniqueness | — | pytest gives zero duplicate identities on the fixture and real registries; tests cover an alias and a planted duplicate; `DATA_OVERLAP_MATRIX.csv` statuses are updated with evidence |
| M2-02 | **Multi-domain release.** Build one release from several FAOSTAT domains: QCL (17 crops, livestock stocks and products), RL, FS, CAHD, OA, OEA, RFN, RP, WCAD, and CP. Steps: <ul><li>Inspect each new archive's members and columns before first use. Domains not yet inspected are quarantined, as in M1-06. (Done early, in M2-01: D-32.)</li><li>Merge the area tables across domains. Two domains that disagree on an area code's labels or M49 code are reported and never silently joined.</li><li>Keep one source release per domain and one shard index.</li><li>Extend the reconciliation sample across every domain, stratified by flag, censoring, and period type.</li><li>Done with six domains (QCL, RL, RFN, RP, FS, CAHD); OA, OEA, WCAD, and CP moved to M2-03 and the FIES bounds stay in M2-04. See `docs/PROJECT_STATUS.md`.</li></ul> | R-DATA-01 to R-DATA-03, R-DATA-07, R-REL-01, R-REL-04; P-PL-03, P-PL-05; P-AG-01, P-AG-03 to P-AG-06 | M2-01 | Release `2026-12-agri-fs-1` builds with 0 errors and the reconciliation sample passes in every domain; the crosswalk report lists any conflicts; shard sizes are recorded |
| M2-03 | **Statistical integrity in the pipeline.** <ul><li>Fixtures and tests for zero, missing, suppressed, censored, estimated, provisional, and not applicable values.</li><li>A unit-conversion register: documented, reversible where possible, and applied for display only. The raw unit is kept.</li><li>An aggregation guard: no summing of rates, no country added to its own region, and publisher aggregates preferred.</li><li>Multi-year period identity: three-year windows stay multi-year, and a window is never matched to a single year by its label.</li><li>OA projections excluded by period.</li><li>Brought in from M2-02: the series it left out, which are OA population (projections), OEA employment (sex and source dimensions), WCAD census rounds (`1985/86`, `2004-2008`), and CP monthly prices.</li><li>Done: WCAD, CP, and OA (up to the last UN estimate year, verified against the UN reports) are in release `2026-12-agri-fs-2`. OEA's dimensions are carried, but OEA is held until the year ILO projections start is verified (D-39).</li></ul> | R-DATA-10 to R-DATA-12, R-STAT-01, R-STAT-04; R-GATE statistical integrity | M2-01 | Named pytest and Vitest cases for each value status and rule pass; a planted country-plus-region sum and a rate aggregation are refused |
| M2-04 | **Uncertainty and supplements.** <ul><li>FIES 95 % confidence interval elements (61211/61212, 61321/61322) become bounds on their observation, with the uncertainty type `ci95`.</li><li>The FIES breakdown by sex (items 210091F/M and 210401F/M) and the CAHD food-group costs (items 70070 to 70120) become their own series, not dimensions hidden in one series.</li><li>A bound never appears without its type.</li><li>Done: bounds attach to their value (D-40); censored bounds such as `<0.5` are kept as qualifiers, contracts 1.5.0 (D-41); FAO states no confidence level, so `ci95` is published as `confidence_interval` with a null level (D-42). The CAHD food-group costs were already their own series from M2-02.</li></ul> | R-DATA-05, R-STAT-01; P-FS-02, P-FS-03, P-FS-04 | M2-02 | A bound with no counterpart is an error; the ZHE golden cases for FIES, with their bounds, match |
| M2-05 | **JME through UNICEF SDMX.** <ul><li>Read the current UNICEF SDMX documentation first; no endpoint is invented.</li><li>The adapter keeps receipts, offline mode, and quarantine, as the FAOSTAT one does.</li><li>An OBS_STATUS map in which an empty or unknown status stays unknown, which fixes the ZHE default.</li><li>Modelled stunting and overweight are kept apart from survey wasting.</li><li>Survey periods get one identity per year and month, which fixes ZHE's 102 period ids.</li><li>Model bounds and survey confidence intervals are typed differently.</li><li>FS 210250 (stunting, millions) is labelled FAOSTAT, never JME (OV-18).</li></ul> | R-DATA-01 to R-DATA-03, R-STAT-01; P-FS-05, P-PL-03; L-07 | M2-02 | pytest with recorded SDMX responses; the ZHE JME golden cases match; the release carries the JME source release and attribution |
| M2-06 | **Derived series.** Five derived series, each with a method id and version, formula, inputs, and status, all labelled derived: <ul><li>recomputed yield (OV-04), next to the published yield and never replacing it</li><li>share of world</li><li>per-capita series</li><li>food CPI annual mean (OV-21), published only where every month is present, with the monthly series kept</li><li>the yield outlier QA warning (P-CL-10), which warns and never changes a published value</li></ul> | R-DATA-05 (derived indicator), R-STAT-04, R-BRAND-06; P-AG-02, P-AG-07, P-FS-08, P-CL-10 | M2-02, M2-03 | The ported AW and ACE vectors pass; the derived-indicator contract validates; the Azerbaijan 2024 millet case raises the warning |
| M2-07 | **One indicator view for many series.** Turn the agriculture module into a view for any registered series: <ul><li>an indicator picker grouped by theme and item</li><li>a period slider (P-SH-08)</li><li>legend chips for censored values, diverging scales, and mixed periods (P-SH-04)</li><li>bounds in the table and as an error band on the trend</li><li>units, flags, and period type on every value</li></ul> The shared parts move to `src/ui` so that feature modules do not import each other. The URL keeps the series id and period. | R-UX-02 to R-UX-05, R-STAT-05; P-SH-04, P-SH-08, P-SH-18, P-AG-01, P-AG-03 to P-AG-06 | M2-02 | Unit and e2e tests, with axe, on a three-year series, a censored value, and a series with bounds; share URLs round-trip |
| M2-08 | **Food Security and Nutrition module.** A module covering PoU, FIES, CAHD, JME, women's anaemia, DES, DES adequacy, and protein and fat supply. It shows: <ul><li>"three-year average" on every multi-year value</li><li>different labels for a confidence interval and a model bound</li><li>coverage for each indicator (P-FS-10)</li><li>IPC/CH as status and official links only (P-FS-12), never inferred from PoU or FIES</li></ul> | R-MOD-01, R-STAT-01, R-UX-06, R-UX-07; P-FS-01 to P-FS-06, P-FS-10, P-FS-12 | M2-04, M2-05, M2-07 | e2e tests on the real release with axe; a unit test that IPC is never inferred; EN and FR keys at parity |
| M2-09 | **Rankings, change, and symbols.** <ul><li>A rankings table with competition ranks, with aggregates and censored values excluded and the reason shown (P-SH-20 UI).</li><li>Change maps: percentage points for rates, relative change only where it is valid, and no division by zero, on a zero-centred diverging palette (P-SH-21).</li><li>Proportional symbols scaled by area, with no minimum radius (P-SH-05).</li><li>The SDG 2 tracker as change since the baseline, which refuses a missing baseline rather than falling back (P-FS-07), and makes no attainment claims.</li></ul> | R-CMP-04, R-STAT-01, R-STAT-05; P-SH-05, P-SH-20, P-SH-21, P-FS-07 | M2-07 | The ported ACE change-rule vectors pass; a symbol-area test; a test that a missing baseline is refused |
| M2-10 | **Comparison set and headline cards.** <ul><li>A comparison set of 2 to 5 countries in global state and in the URL, shown as aligned trends and a table (P-AG-08).</li><li>World headline cards, each showing period, unit, flag, and source (P-FS-09).</li><li>Moving between Agriculture and Food Security keeps compatible filters and visibly resets incompatible ones.</li></ul> | R-UX-02, R-UX-03, R-PROF-02; P-AG-08, P-FS-09 | M2-07 | Unit and e2e tests for the set limits, URL round-trip, and the explained reset |
| M2-11 | **First country profile.** One geography across agriculture and food security, with no reselection: production and yield, key crops and livestock, land and inputs, farm structure, PoU, FIES, diet cost, JME, and data coverage. Each card shows value, period, unit, flags, and source. Different periods stay different periods, and there is no composite score. Trade and climate cards show a "coming in M3/M4" status. | R-PROF-01, R-PROF-02, R-UX-06; P-PR-01 (first) | M2-08, M2-10 | e2e tests with axe at 360 px and on desktop; a unit test that cards with different periods are never merged |
| M2-12 | **Budgets, low-bandwidth mode, and M2 exit.** <ul><li>A low-bandwidth mode (`saveData`, or chosen by the user) that uses the simple map and holds older shards (P-SH-16).</li><li>`npm run perf` re-measured on the M2 release, with an ADR if any budget fails. M2-02 measured `2026-12-agri-fs-1` at a cold p95 of 5.27 s (over 5 s); the manifest is on the critical path and lists every shard (587 files, 41 KiB compressed), so the first steps are a smaller first-map path and the steps in `docs/PERFORMANCE.md`.</li><li>Reconciliation counts published.</li><li>Every AW and ZHE parity row marked *done* or documented with its user impact and target milestone.</li><li>The M2 report (BUILD_BRIEF 13).</li></ul> | R-PERF, R-GOAL-04, R-GATE; P-SH-16 | M2-01 to M2-11 | Recorded performance report; parity table updated; CI green |

### Notes and assumptions

- **Release size (assumed):** about 1.37 million source rows across the AW domains (from the AW manifest, which has not been re-derived here) plus about 53 thousand ZHE rows. Shards stay per series and decade, so the first map still loads one series. M2-02 records the real sizes.
- **Owner checkpoints:** none expected.
  - All the datasets are `cleared` (OD-01), and each one's evidence page is read before the release that first publishes it (owner action 1).
  - `sdmx.data.unicef.org` and the FAO hosts are already allowed (OD-02).
  - IPC data stays out of the release; only its status and links are shown.
- **Upstream ports:** each task cites the upstream file and SHA it ports from, using the SHAs pinned in `docs/UPSTREAM_AUDIT.md`. Golden cases come from the audits (§12) and stay pinned to their source releases.
- **Deferred within M2's themes:** Scenario Lab (P-FS-11, M5), adviser questions and stories (P-AG-09, P-AG-10, M5), and the national observatory toolkit (P-FS-13, M7). Their parity rows already record the user impact.

## M3 — Trade

Trade grain and partitions; port FTN `metrics.ts` and tests; add unallocated-partner figure, HHI scale label, self-pair filter; production–trade pathway. TM cleared by owner decision (D-15, OD-01); exports carry the third-party note. Parity rows P-TR-*.

## M4 — Climate and resources

ET, GT, SDGB, RL water and irrigation, synchronised maps with a hard block on different baselines or scopes; CHIRPS and Crop Calendar cleared by owner decision (OD-01) but remain experimental and labelled; the allowlist test still guards anything marked experimental or synthetic. Parity rows P-CL-*.

## M5 — Integrated analysis and FAOSTAT toolkit

Compare workspace, full profile, story presets, catalogue, example gallery, Build with FAOSTAT recipes (Python, R, TypeScript), reproduce-this-view, print and share.

## M6 — Release candidate

Manual accessibility review, performance tuning, security and rights scans, `data-release.yml` and `deploy.yml`, rollback demonstration, final report. Deploy only with owner approval.

## M7 — Optional evolution

Country packs, offline ZIP, animation and video, cleared climate or IPC feeds, AgriCensus integration if authorised.
