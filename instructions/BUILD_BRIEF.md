# AgriNexus_FAOSTAT — Build brief

**Product:** AgriNexus — Exploring the Power of FAOSTAT Data (FR: Explorer le potentiel des données FAOSTAT)
**Tagline:** Explore. Analyse. Connect. Innovate. (FR: Explorer. Analyser. Connecter. Innover.)
**Repository:** `bakodramane/AgriNexus_FAOSTAT` (exists; public; Apache-2.0 licence and a one-line README already committed)
**Target URL:** `https://bakodramane.github.io/AgriNexus_FAOSTAT/` (after owner approval)
**Brief version:** 2.0, 10 December 2026
**Status:** Independent open-source project by Dramane (GitHub `bakodramane`); confirm the full developer credit line in M0. Not an official FAO or UN product.

Requirement IDs (for example `R-DATA-04`) are stable. Cite them in plans, commits, tests, and `docs/FEATURE_PARITY.md`.

---

## 0. How to use this brief

This brief is written for Claude Code running Opus 5.5 across many sessions. `CLAUDE.md` holds the rules that apply to every session. This file holds the specification. `docs/agent/SESSION_PROMPTS.md` holds the prompts the owner pastes to start each milestone.

Work milestone by milestone (section 11). Each milestone ends with a runnable app, passing checks, an updated `docs/PROJECT_STATUS.md`, and a PR. Each session reads only the sections cited by its task.

When something in this brief is uncertain (a domain code, an API, a licence condition), verify it from the live source or the upstream code, record the evidence, and proceed. When verification is impossible, mark the item `blocked` with the reason and continue with other work.

---

## 1. Outcome and positioning

### 1.1 Outcome (R-GOAL)

- **R-GOAL-01** One URL, one application shell, one search, one indicator catalogue, one geography and period model, one set of analytical components, and one coordinated data release. A specialised trade-flow view may use a different rendering technique inside the same app.
- **R-GOAL-02** Cross-theme exploration works natively: a user moves from food security to trade to production for the same country without reselecting it.
- **R-GOAL-03** Running, tested software with real approved data. Scaffolding, mock-ups, or link collections do not count as progress on a milestone.
- **R-GOAL-04** Free, static, and light: no mandatory account, paid API, analytics tracker, external AI service, runtime server, or admin privileges for users. Usable on low bandwidth and by national statistical offices (NSOs) in developing countries.

### 1.2 Identity and branding (R-BRAND)

- **R-BRAND-01** Brand: **AgriNexus**. FAOSTAT is the primary source and organising backbone, described in the subtitle. The mission is to promote discovery, understanding, responsible reuse, and analytical applications of FAOSTAT. The product complements the official FAOSTAT portal and links to it prominently (https://www.fao.org/faostat/en/).
- **R-BRAND-02** Show a bilingual independent-project disclaimer on the landing page, About page, metadata files, and exports. Name the developer.
- **R-BRAND-03** No FAO or UN logos, colours that imitate them, or wording implying affiliation or endorsement.
- **R-BRAND-04** Before the first public release, check the FAO terms of use and naming guidance and record the result in `docs/DECISIONS.md`. If "FAOSTAT" in the repository name or subtitle could require clearance, raise an owner checkpoint. Do not rename anything yourself. Dataset reuse permission does not by itself grant permission to use an institutional name.
- **R-BRAND-05** Public description (README, About, repository "About"): "An independent open-source analytical atlas showcasing the potential of FAOSTAT data through interactive maps, integrated statistics and reproducible analytical tools."
- **R-BRAND-06** Label every value as FAOSTAT, supplementary source (named), or derived by AgriNexus (with method). Never present supplementary or derived values as published FAOSTAT statistics.
- **R-BRAND-07** Evidence over promotion: show working examples; make no claims about uptake or institutional adoption.

### 1.3 Audiences

Analysts and policy users who need an interactive atlas; statisticians, NSO staff, researchers, educators, and developers who need a reusable reference implementation and reproducible recipes.

---

## 2. Verified starting point (checked 10 December 2026)

The owner's brief described the upstream apps from their READMEs. A read-only inspection of the default branches on 10 December 2026 adds the facts below. Re-verify at the pinned SHAs in milestone M0.

| Upstream | Frontend stack | Pipeline | Data in Git | Code licence | Integration role |
|---|---|---|---|---|---|
| [AgriWorld](https://github.com/bakodramane/AgriWorld) | React 19, ECharts 6, MapLibre 6, Zustand, react-i18next, Vite 8, Vitest 4 | Python 3.13, polars, DuckDB, pyarrow | Small (data built in CI) | MIT | Core general atlas: README reports 1,730,311 facts, 180 series, 11 FAOSTAT domains, 1961–2025 |
| [Zero Hunger Explorer](https://github.com/bakodramane/Zero-Hunger-Explorer) | React 19, ECharts 6, MapLibre 6, lucide-react, Vite 6, Vitest 3 | Python 3.12, pandas, httpx, jsonschema | ~17 MB of versioned releases under `public/data/releases/` | Apache-2.0 | Food security, FIES, PoU, diet cost and affordability, JME, SDG 2 (53,013 facts reported) |
| [Food Trade Navigator](https://github.com/bakodramane/Food-Trade-Navigator) | **Vanilla TypeScript + d3-geo, no React**, Vite 7; optional Streamlit app | Python 3.12, ruff | Small | Apache-2.0 | Bilateral flows, totals, mirrors, concentration, dependency, bar races (11 pilot commodities, 2010–2024) |
| [AgriClimate Explorer](https://github.com/bakodramane/AgriClimate-Explorer) | React 19, ECharts 6, MapLibre 6, Zustand, Vite 8, Vitest 5, TS 6 (in `frontend/`) | Python via `uv` (`pyproject.toml`, `uv.lock`) | ~16 MB in `frontend/public` | MIT | Production, land, water, temperature, emissions; experimental African precipitation (CHIRPS) |

Implications:

- Three of four apps already share React 19, MapLibre 6, and ECharts 6, so the stack in `CLAUDE.md` is a consolidation and carries low risk. Food Trade Navigator's pure TypeScript logic (concentration, mirror comparisons, direction handling) should be ported with its tests; its UI is reimplemented in React. Its d3-geo flow rendering is a reuse candidate for the trade view and the SVG fallback.
- Tooling versions diverge (Vite 6–8, Vitest 3–5, TypeScript 5.8–6.0, ESLint 9–10, Node 22–24, Python 3.12–3.13). Pin one set and port tests to it.
- Upstream release strategies differ (built in CI versus committed to Git). AgriNexus uses one strategy (R-REL).
- Upstream pipelines contact `bulks-faostat.fao.org`, `faostatservices.fao.org`, `www.fao.org`, `sdmx.data.unicef.org`, `www.naturalearthdata.com`, `cropcalendar.apps.fao.org`, `api-cropcalendar.apps.fao.org`, `api.ipcinfo.org`, `api.figshare.com`, and `raw.githubusercontent.com`. The build environment's network allowlist must include the ones you use (see section 10.3).
- Each upstream has `.github/AGENTS.md`, `docs/METHODOLOGY.md`, `docs/DATA_DICTIONARY.md`, validation reports, and screenshots. Use them as evidence and golden cases, after checking them against code.

**Optional fifth project:** [AgriCensus Explorer](https://github.com/bakodramane/AgriCensus-Explorer) is a **private** repository with synthetic demo packs and a local disclosure pipeline. It is outside the four-app release. Design the country-pack contract (R-PACK) so it can plug in later; do not ingest its data or delay the release for it.

---

## 3. Scope

### 3.1 Modules (R-MOD)

- **R-MOD-01** Overview (map-first home), Agriculture, Food Security & Nutrition, Trade & Markets, Climate & Resources, Compare (cross-theme workspace), Country Profile, Data Catalogue, and Build with FAOSTAT.
- **R-MOD-02** National Atlas appears only when approved country packs exist, or in a later milestone as a clearly labelled synthetic demo.

### 3.2 Parity by theme (R-PAR)

Every working upstream feature gets a row in `docs/FEATURE_PARITY.md` with: disposition (reuse, refactor, reimplement, defer, exclude), owner module, priority, acceptance test ID, and rationale. Deferral records user impact and target milestone. Licence-blocked or experimental data never appears as a verified production feature.

| Theme | P0 (release-blocking) | P1 (after P0) |
|---|---|---|
| Agriculture | Approved general-atlas series, maps, country trends, rankings, change, multi-country comparison, units and flags, food balances, livestock, land, inputs, employment and farm structure where verified | Globe (if it needs a heavy dependency), adviser prompts, guided stories |
| Food security & nutrition | PoU and FIES prevalence and counts, sex breakdowns with published uncertainty, diet cost and affordability, JME modelled versus survey distinction, SDG 2 progress, CPI and supply context, proportional symbols, coverage | Scenario lab with explicit hypothetical assumptions, advanced stories, IPC/CH only with verified terms (otherwise status and links) |
| Trade & markets | Bilateral flows with correct direction, national totals, quantity/value toggle, partner rankings, full tables, trends, change, mirror declarations, concentration, food-balance dependency | Animated years, bar races, video export, supplier-loss scenario. The Streamlit app is excluded as a public entry point |
| Climate & resources | Approved crops, area, yield (published versus derived), land and forest, temperature change, emissions, irrigation, water stress and efficiency, synchronised comparison maps | Precipitation and crop-season metrics after rights clearance, raster layers, country packs |
| Shared | Search, map controls, legends, filters, catalogue, source links, EN/FR, comparison, CSV + metadata JSON export, share URLs, accessible fallback, source status | PNG/SVG export, printable briefs, XLSX, offline pack |

### 3.3 FAOSTAT discovery and reuse toolkit (R-FAO)

- **R-FAO-01 Discover:** catalogue grouped by verified FAOSTAT domains and by theme. Each entry shows definition, original area/item/element codes, unit, periods, release date, flags, coverage, link to the official dataset, and one of three states: *in AgriNexus*, *at source, not yet integrated*, *restricted or pending verification*. Never imply complete FAOSTAT coverage.
- **R-FAO-02 Example gallery (EN/FR):** release-pinned, executable examples, each showing the question, source domains, input series, preparation steps, formula, limitations, and a link to the live view. Cover production and yield, food security and diet affordability, bilateral trade and supplier concentration, environmental comparison, and at least two cross-theme examples.
- **R-FAO-03 Build with FAOSTAT:** verified bulk-download workflow, verified API instructions (link to official developer documentation; invent no endpoints), minimal Python and R examples, and a TypeScript example that loads a public AgriNexus shard. Pin source and dependency versions and expected outputs; run them in CI where feasible. Credentials-free by default.
- **R-FAO-04 Reproduce this view:** on representative views, offer the share URL, source references, filtered data and metadata downloads, and a generated recipe (or a link to the equivalent versioned example).
- **R-FAO-05 Coverage roadmap:** inventory of live FAOSTAT domains with prioritisation by demand, coverage, quality, relevance, licence, and bundle size. Fisheries and other FAO databases are not FAOSTAT unless verified.
- **R-FAO-06 Capacity development:** tutorial and templates for building a small national or thematic atlas from FAOSTAT, including the difference between international estimates and national statistics.

---

## 4. Architecture (R-ARCH)

- **R-ARCH-01** Static single-page app plus an offline build-time Python pipeline. No backend until a measured need is recorded in an ADR.
- **R-ARCH-02** Stack and layout as in `CLAUDE.md`. Start as a **single npm package** with module boundaries enforced by ESLint (`src/core` has no React or DOM imports; features never import each other). Split into workspaces only by ADR, when a package needs independent publishing.
- **R-ARCH-03** One chart library (ECharts, tree-shaken through `echarts/core`). A second heavy library needs an ADR with measured size.
- **R-ARCH-04** Hash routing by default (reliable deep links and refresh on GitHub Pages), with a configurable base path for local and `/AgriNexus_FAOSTAT/` deployments.
- **R-ARCH-05** Web Workers only where profiling shows filtering or flow layout blocks the main thread.
- **R-ARCH-06** Deterministic artefacts: use `SOURCE_DATE_EPOCH` for build timestamps; record real retrieval timestamps separately in fetch receipts.
- **R-ARCH-07** Keep raw archives, caches, virtual environments, `node_modules`, and intermediate files out of Git and deployment.

```
 Official sources (bulk files, SDMX)      Upstream repos at pinned SHAs
                 |                                   |
                 v                                   v
      source registry + fetch receipts + raw cache + migration audit
                                 |
                       Python adapters (one per source)
                                 |
                canonical facts + dimensions + provenance
                                 |
                  QA, reconciliation, licence and privacy gates
                                 |
                  immutable versioned release (manifest + shards)
                                 |
                   typed data client (lazy, cached, cancellable)
                                 |
              React shell + shared map + analysis engine + exports
```

---

## 5. Data (R-DATA)

### 5.1 Acquisition

- **R-DATA-01** Official bulk downloads are the default FAOSTAT route. Use the API only after verifying its current documentation and authentication. Credentials, if the owner supplies them, come only from environment variables or GitHub Actions secrets (existing convention: `FAOSTAT_USERNAME`, `FAOSTAT_PASSWORD`). Never ask for credentials in files or comments. On failure fall back to permitted bulk data.
- **R-DATA-02** One cached raw archive per source version. Fetch receipts record URL, retrieval time (UTC), version, ETag, SHA-256, licence, and expected format. Bounded retries, timeouts, rate limits, an offline local-input mode, and quarantine on schema change. No unauthorised scraping.
- **R-DATA-03** Source register (`config/sources.yaml`) covers, after live verification of codes and definitions: QCL production, RL land use, FS food security, CAHD diet cost and affordability, trade (TCL totals, TM matrix), FBS food balances, CP consumer prices, ET temperature change and GT emissions totals, SDGB, LC land cover, other AgriWorld domains; UNICEF/WHO/World Bank JME via UNICEF SDMX; Natural Earth or other permitted boundaries. CHIRPS v3, CROPGRIDS, FAO Crop Calendar, and IPC/CH enter only after an individual rights review. A repository's code licence does not cover its datasets.
- **R-DATA-04** `docs/LICENCE_REGISTER.md` records, per dataset: licence, attribution text, redistribution status (`cleared`, `restricted`, `pending`), evidence link, and reviewer. Only `cleared` datasets enter a public release. The FAOSTAT detailed trade matrix carries a dataset-specific third-party caveat; verify it.

### 5.2 Contracts

- **R-DATA-05** JSON Schemas in `schemas/` with generated or hand-matched TypeScript and Python types, versioned with migration rules:

| Entity | Minimum fields |
|---|---|
| Source release | source_id, publisher, domain, source_url, edition, retrieval_utc, checksum, licence, citation, permission status, methodology link, release_id |
| Geography | geo_id (stable), source code and namespace, ISO3/M49, EN/FR labels, type (country, territory, aggregate, historical, custom), validity dates, parent, boundary id and vintage, mapping status |
| Period | period_id, start, end, frequency, label, reference-year policy, rolling-window length, season and calendar where relevant |
| Series | series_id (stable), domain, element, item and taxonomy, unit, scale, definition, denominator, allowed geographies and periods, dimensions, aggregation rule, map eligibility, comparison rules, uncertainty type, citation, display precision, licence status, provenance class (FAOSTAT, supplementary, derived) |
| Observation | series_id, geo_id, period_id, dimensions, source_release_id, raw_value, numeric_value (nullable), qualifier or censor bound, flags, status, lower and upper bounds, uncertainty type and level, source-row reference, transformation id |
| Trade observation | reporter_geo_id, partner_geo_id, period_id, commodity_id, direction, measure, unit, raw and numeric value, flags, source_release_id, original codes, record type (total or bilateral) |
| Derived indicator | method_id and version, formula, inputs and releases, unit conversions, validity checks, denominator, assumptions, status |
| Geometry | geometry_id, geo_id mapping, boundary vintage, licence, checksum, resolution, attribution, disclaimer |

- **R-DATA-06** Fact identity includes source release and every semantic dimension. Aliases never erase distinct source facts.
- **R-DATA-07** Versioned crosswalks for FAOSTAT areas, ISO/M49, UNICEF geography, product classifications, and food-balance groups. Unknown or ambiguous geographies are reported, never silently mapped. No label-based joins. Aggregates are handled separately from countries; historical entities and non-map observations are explicit.

### 5.3 Deduplication and harmonisation

- **R-DATA-08** One adapter and one cache per shared source. A deterministic source-selection registry gives each identical series one canonical value with optional thematic aliases. Series that differ in definition, unit, reference period, method, bounds, or vintage stay distinct.
- **R-DATA-09** Crosswalk overlapping upstream series by domain, area, item, element, unit, dimensions, and period (never by name alone). Record conflicts, a reviewed precedence table, and an exceptions report in `docs/DATA_OVERLAP_MATRIX.csv`. Never pick the latest year by default or average conflicting values. Report bytes saved; never add overlapping row totals and present them as unique facts.
- **R-DATA-10** Distinguish zero, missing, suppressed, censored, estimated, provisional, and not applicable. Keep censored strings with nullable numbers; exclude censored values from rankings and correlations unless a documented method handles them.
- **R-DATA-11** Unit conversions are documented and reversible where possible. Keep value and quantity, nominal and real/PPP, counts and rates, land area and harvested area, and annual and multi-year periods apart.
- **R-DATA-12** No aggregation of rates or estimates, or over overlapping regions, without a valid method and denominators. Prefer publisher aggregates; never sum countries together with their region totals.

### 5.4 Release (R-REL)

- **R-REL-01** Immutable release directory `releases/<release_id>/` with `manifest.json` (schema version, release id, upstream SHAs, source vintages, licences, build time, row counts, validation reports, hashes, byte sizes, coverage, shard index) and a small `current.json` pointer.
- **R-REL-02** **Storage:** release data is not committed to Git. The `data-release` workflow builds a candidate from cached sources and uploads it as a GitHub Release asset (`data-<release_id>.tar.zst`). The deploy workflow downloads the approved asset into `dist/`. Approved release assets are kept for rollback and reproducibility, since past source vintages may disappear from the publisher.
- **R-REL-03** The app pins all requests to one manifest, shows per-source as-of dates, and fails closed for indicators missing from a release while keeping the last good release.
- **R-REL-04** Shard by domain, series, and time range; partition trade by reporter, commodity, direction, and period with indexes. Compact JSON for the MVP; benchmark Arrow or vector tiles only if budgets fail. Never load the whole dataset for one map. Heavy optional datasets stay outside the default release.
- **R-REL-05** Every downloadable artefact comes from one production allowlist. Hiding data in the UI does not make it publishable.

---

## 6. User experience (R-UX)

- **R-UX-01** Map-first home with persistent navigation, responsive side panels, universal search (country, indicator, commodity), language switch, and methodology and release information. A simple default map (cereal production, latest year with good coverage) and guided discovery cards. Keep the home page uncluttered.
- **R-UX-02** Typed global state: language, module, geography, comparison set (2–5), period or period policy, indicator, commodity, partner, measure, map mode, scale, camera, release id.
- **R-UX-03** Switching modules keeps compatible filters and visibly explains or resets incompatible ones. Commodity scope and period never change silently.
- **R-UX-04** Shareable URLs carry versioned parameters and the release pin; malformed URLs are validated; an unavailable pinned release produces a warning. Back and forward work. No secrets or confidential state in URLs.
- **R-UX-05** Map, charts, and tables stay synchronised; stale requests are aborted on filter change.
- **R-UX-06** Accessibility target WCAG 2.2 AA: keyboard access, visible focus, screen-reader table equivalent for every map and chart, contrast, colour-vision-safe palettes, high-contrast mode, reduced motion, mobile layout at 360 px, and meaningful empty, error, and loading states. Evidence comes from automated axe checks plus a recorded manual review; automated checks alone do not establish conformance.
- **R-UX-07** EN/FR parity is tested: no missing keys, locale-aware number and date formatting, and French typography (non-breaking spaces before `:;?!`, decimal comma).

### 6.1 Country profile (R-PROF)

- **R-PROF-01** One profile spans all themes without reselecting geography: production and yield, key crops and livestock, farm structure, food security and diet, trade balance and main suppliers, land, water, temperature, emissions, and data coverage.
- **R-PROF-02** Each card shows value, period, unit, flags, and source. Different periods are shown as different periods, never merged into one snapshot.
- **R-PROF-03** Crop thread: pick a crop and follow compatible production, trade, and environmental series; document non-equivalent commodities and food-balance groupings.
- **R-PROF-04** Regional comparison and a print-friendly, source-cited brief. No composite scores, invented KPIs, or risk labels.

### 6.2 Cross-theme workspace (R-CMP)

- **R-CMP-01** Two or more indicators from different modules: synchronised split maps with independent legends when units differ, aligned time series or small multiples, scatter plots with sample size and coverage, linked accessible table, change maps, and rank comparison.
- **R-CMP-02** Period alignment is strict by default. Documented alternative rules (for example a matching three-year average for an annual series) are opt-in and shown. No silent interpolation; annual values never match rolling three-year estimates by label alone.
- **R-CMP-03** Optional Pearson or Spearman correlation on eligible matched observations only, showing method, matched period, n, and excluded observations with reasons, plus ecological-inference and selection caveats. No causal or forecasting claims.
- **R-CMP-04** Percentage-point change for rates; relative change only where valid; no division by zero.

### 6.3 Story presets (R-STORY)

Parameterised presets with deterministic rule-based narration from exact facts and links (no LLM). Each statement is checked for denominators, ties, and missing data.

1. Production, trade, and food security (cereal production and yield, import dependence, suppliers, PoU/FIES with correct reference periods)
2. Climate and production (temperature change or cleared rainfall anomaly against yield; common periods; no causal estimate)
3. Diet affordability and markets (food CPI, healthy-diet PPP cost, unaffordability, food supply, with distinct units)
4. Resource use and production (land, irrigation, water stress, yields, emissions, with sector scope)
5. Trade exposure (observed supplier shares and a hypothetical loss of one supplier; no substitution or price forecast)

---

## 7. Statistical and geospatial guardrails (R-STAT)

- **R-STAT-01 Food security:** PoU, FIES, and acute IPC/CH stay distinct. Modelled prevalence is never shown as household records. Three-year estimates remain multi-year periods. JME modelled and survey series stay separate; confidence intervals and model uncertainty are not interchangeable. No SDG attainment claims without method and eligibility.
- **R-STAT-02 Trade:** reported totals differ from sums of partners; show unknown partners and coverage. No double-counting of mirror flows; mirror gaps are descriptive. HHI = sum of squared shares, with its scale stated (0–1 or 0–10,000), its denominator documented, and "share of observed partner imports" distinguished from "share of official total". Dependency and self-sufficiency only from validated food-balance definitions. Reporter perspective is preserved in maps, exports, and animations.
- **R-STAT-03 Climate:** keep source baselines, anomaly units, crop weighting, spatial aggregation, and season definitions. No comparison across different temperature baselines or emissions scopes. Validate raster aggregation against reference samples. Experimental products are isolated and labelled.
- **R-STAT-04 Agriculture:** published and recomputed yields stay separate, with formula and units. Physical and economic indicators, commodities, and holding concepts are distinguished.
- **R-STAT-05 Maps:** licensed, versioned boundaries with attribution and a neutral boundary disclaimer; antimeridian, small islands, disputed or missing boundaries, no-data colour, and aliases handled. Proportional symbols scale by **area**. Fixed scales for like-for-like comparison maps, with a warning when scales differ; diverging zero-centred palettes for change. Aggregates are kept off country polygons and unmapped observations are disclosed. Every map has a table alternative.

---

## 8. Catalogue, export, and country packs

- **R-EXP-01** Catalogue searchable by theme, item, geography, source, coverage, availability, licence, release, and methodology. Each series has a stable link, definition, caveats, unit, denominator, flags, source link, and citation.
- **R-EXP-02** CSV export contains the full filtered observations with codes and labels, flags and qualifiers, period start and end, uncertainty, source release, and provenance. Metadata JSON adds transformations, filters, release id, and licences.
- **R-EXP-03** Guard CSV/XLSX against formula injection (including leading whitespace and control characters) without altering raw numeric values; safe file names; locale-independent numbers in data files.
- **R-EXP-04** Every exported chart or map carries a source and date caption. Video export ships only where tested, with a fallback.
- **R-PACK-01** Country-pack schema for NSO-approved aggregate tables and boundaries: metadata, area codes, dimensions, survey method, estimate, releasable sample size, CV/RSE/SE/CI, suppression status, licence, provenance, and approval. Templates plus isolated synthetic examples only.
- **R-PACK-02** Statistical disclosure control (primary, dominance, and complementary suppression) is kept separate from precision rules. Microdata, contributor shares, GPS, suppressed values, and PSU or stratum ids never enter the web build, CI logs, fixtures, or public storage. No upload endpoint in P0.

---

## 9. Performance, security, and resilience

### 9.1 Budgets (R-PERF), engineering targets to measure

| Metric | Target |
|---|---|
| Initial shell JS + CSS (compressed, excluding lazy map and feature chunks) | ≤ 500 KiB |
| First representative map: data + geometry (compressed) | ≤ 3 MiB |
| Time to usable map, documented mid-tier device and network profile | ≤ 5 s |
| Filter response on cached slices | < 300 ms |
| Deployed artefact | < 750 MB (GitHub Pages limit is 1 GB) |

Measure cold and warm p50/p95, transferred bytes, CPU, and peak memory with repeatable Playwright profiles; record results in `docs/PERFORMANCE.md`. Change a budget only by ADR. Stress-test dense trade flows, large shards, rapid filter changes, and slow or offline connections. Lazy-load modules, cache immutable shards with a bound, virtualise long tables, and cap rendered flows without truncating exports.

### 9.2 Security (R-SEC)

- **R-SEC-01** No untrusted HTML rendering; locally hosted assets and fonts; schema validation before processing; path validation, safe ZIP extraction, and decompression-bomb limits in the pipeline.
- **R-SEC-02** GitHub Pages cannot set response headers, so use a tested `<meta http-equiv="Content-Security-Policy">` policy and document what it cannot cover (for example `frame-ancestors`).
- **R-SEC-03** Dependency pinning, `npm audit` and `pip-audit` (or equivalent), secret scanning, least-privilege workflow permissions, actions pinned by SHA, no secrets exposed to fork PRs, deployment isolated from untrusted builds.
- **R-SEC-04** No runtime calls to external hosts unless allowlisted in config, documented, and resilient to failure.
- **R-SEC-05** Optional offline ZIP (P1) served with a simple Python server; any service worker never mixes releases and has a bounded cache.

---

## 10. Delivery

### 10.1 Workflows (R-CI)

- `ci.yml` (every PR, no credentials): typecheck, lint, unit, pipeline tests on fixtures, fixture build, Playwright + axe smoke, size budget.
- `data-release.yml` (manual dispatch, optional owner-enabled schedule): source discovery, fetch, schema checks, QA, reconciliation, candidate release uploaded as a draft GitHub Release with a change log (row counts, coverage, vintages, added or removed series, revisions, conflicts).
- `deploy.yml` (protected `github-pages` environment, owner approval): build the app with an approved release asset, run the production allowlist, size, privacy, and licence gates, deploy one `dist/` to Pages, then run live smoke tests.
- On refresh failure, keep the last good release. Document rollback (redeploy a previous approved release asset) in `docs/DEPLOYMENT.md`, and demonstrate it once.

### 10.2 Hosting (R-HOST)

One GitHub Pages site deployed via Actions after owner approval. Check current limits (https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) and record measured size and bandwidth assumptions. If limits are exceeded, propose an alternative static data origin with cost, CORS, security, and licensing analysis, and wait for approval. Never publish raw archives or restricted data. After a stable release, propose (without executing) a portfolio update and a deep-link plan for the four old sites; old URLs stay live until the owner approves redirects.

### 10.3 Build environment

For Claude Code on the web or any sandbox, the owner configures:

- **Network allowlist:** `github.com`, `api.github.com`, `objects.githubusercontent.com`, `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org`, plus the source hosts in section 2 that the current milestone needs.
- **Setup script:** install Node 24 and `uv`, then `npm ci && uv sync --project pipeline`; install Playwright Chromium (`npx playwright install --with-deps chromium`).
- **Repositories:** `AgriNexus_FAOSTAT` with push access; the four upstreams read-only.

If a host is blocked, record it in `docs/PROJECT_STATUS.md` under "Owner actions" and work from fixtures or cached inputs.

---

## 11. Milestones

Each milestone is one or more PRs. "Exit" lists what must be true, with evidence, before moving on. Mark incomplete items honestly; never fake data, tests, or screenshots.

**M0 — Audit and decisions** (mostly docs; use one read-only subagent per upstream in parallel)
Pin SHAs; build each upstream and run its tests where feasible; capture baseline screenshots and golden outputs; inventory features, series, dependencies, boundaries, fonts, and data rights.
Exit: `docs/UPSTREAM_AUDIT.md`, `docs/FEATURE_PARITY.md`, `docs/DATA_OVERLAP_MATRIX.csv`, `docs/LICENCE_REGISTER.md`, `docs/DECISIONS.md`, ADRs for stack, release storage, and routing, `docs/IMPLEMENTATION_PLAN.md`, and `docs/PROJECT_STATUS.md`. Each claim is marked *verified* or *assumed*.

**M1 — Foundation and vertical slice**
Shell, routing, URL state, EN/FR, design tokens, schemas, data client, map with SVG/table fallback, CI, fixture release, and one real slice: QCL cereal production from bulk download to map, country trend, table, and CSV + metadata export.
Exit: slice works end to end on a real approved release; CI green; budgets measured; reconciliation sample for QCL passes.

**M2 — Agriculture and food security**
Migrate AgriWorld and Zero Hunger series with deduplication and aliases; uncertainty, censored values, multi-year periods; first country profile.
Exit: parity rows for both apps are *done* or documented; R-DATA-08 to R-DATA-12 tests pass; zero duplicate canonical identities.

**M3 — Trade**
Separate trade grain and partitions; flows, totals, rankings, mirrors, concentration, dependency; port Food Trade Navigator logic and tests; production–trade pathway.
Exit: direction, coverage, HHI, and mirror tests pass; dense-flow performance measured.

**M4 — Climate and resources**
Verified datasets, synchronised maps, crop and yield links; experimental and uncleared assets quarantined with visible status.
Exit: parity rows done or documented; quarantine verified by the production allowlist test.

**M5 — Integrated analysis and FAOSTAT toolkit**
Compare workspace, full country profile, story presets, catalogue, example gallery, Build with FAOSTAT hub with tested Python, R, and TypeScript recipes, reproduce-this-view, print and share.
Exit: all integrated-workflow and showcase gates in section 12 pass.

**M6 — Release candidate**
Accessibility manual review, performance tuning, security and rights scans, documentation, screenshots from real builds, data-release and deploy workflows. Deploy only with owner approval; otherwise deliver exact Pages setup steps.
Exit: all gates pass or carry documented, owner-accepted exceptions; final report (section 13).

**M7 — Optional evolution** (separate from release readiness)
Country-pack onboarding, offline ZIP, animations and video, more commodities and domains, cleared climate or IPC feeds, AgriCensus integration if authorised.

---

## 12. Acceptance gates (R-GATE)

Tests use pytest, Vitest, and Playwright with axe. Reuse upstream golden cases pinned to known source releases; no unpinned live values in tests. The parity matrix maps each feature to test IDs.

| Gate | Evidence |
|---|---|
| Source audit | Pinned SHA and release of each source; code and data inventory; provenance and rights decisions |
| Uniqueness | Zero duplicate canonical identities per release; conflict log; reviewed precedence; alias test |
| Reconciliation | Seeded stratified sample across every migrated domain, including edge flags, censoring, periods, and extremes; every sampled value matches source or a documented transformation; fail on unexplained mismatch; counts and discrepancies published (no "100 % quality" claims from samples) |
| Statistical integrity | Fixtures for missing, zero, suppressed, censored, rolling periods, unit conversions, weighted and unweighted aggregates, ties, valid change, uncertainty, trade direction and concentration, climate baselines, non-comparable periods |
| Integrated workflows | One URL reaches all four themes; country and crop context persist; food security → trade → production path works; incompatible periods are rejected in Compare; share URL reload and back/forward work; exports match the displayed selection with provenance |
| Parity | All P0 features pass; P1, deferred, and blocked items documented; no guardrail lost |
| Accessibility | Keyboard, focus, EN/FR parity, screen-reader tables, contrast, reduced motion, 360 px mobile, axe clean, manual review recorded |
| Performance | Reproducible cold and warm results, shard sizes, dense-flow and memory tests, deployed size within limit |
| Security and licensing | Secret and private-data scans, dependency audit, licence and attribution review, production allowlist, no fixtures or blocked data in `dist/` |
| FAOSTAT showcase | Official links and original codes checked; four thematic and two cross-theme examples work on the approved release; Python and R recipes tested or marked blocked; provenance labels correct; branding review recorded |
| Deployment | Reproducible build, correct base path, no mandatory third-party runtime service, live smoke tests, rollback demonstrated or limitation documented |

No unresolved P0 correctness, privacy, licensing, or security defect passes a gate. If real data is unavailable, the release is marked not ready.

---

## 13. Reporting

At the end of each milestone, and in the final PR, report:

1. Implemented, verified, deferred, and blocked items (with requirement IDs)
2. Source releases with row counts
3. Commands run, environment, test counts, failures, and checks not run with reasons
4. Measured performance against budgets
5. Production URL if deployed (with live verification evidence)
6. Owner actions outstanding
7. Rollback procedure

Prefer evidence over counts of features; report numbers only where they support an acceptance criterion.

---

## 14. References

- FAOSTAT: https://www.fao.org/faostat/en/
- FAO Statistical Database Terms of Use: https://www.fao.org/contact-us/terms/db-terms-of-use/
- FAOSTAT API developer portal announcement: https://www.fao.org/statistics/highlights-archive/highlights-detail/faostat-launches-a-new-api-developer-portal-to-make-data-access-easier/en
- FAOSTAT detailed trade matrix (third-party restriction caveat): https://data.fao.org/catalog/dataset/955a7b61-ce56-4a04-adf5-61a3012eec84
- GitHub Pages limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- GitHub Pages publishing source: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- Upstream methodology, data dictionaries, licences, and validation reports, pinned in M0
