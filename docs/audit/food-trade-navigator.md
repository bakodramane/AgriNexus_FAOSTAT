# Upstream audit: Food Trade Navigator (M0)

Legend: **verified** = seen in code or observed in a command run during this audit; **assumed** = taken from README/docs or inferred, not confirmed by execution.

## 1. Header

| Field | Value |
|---|---|
| Repository | `bakodramane/Food-Trade-Navigator`, local clone `/home/user/bakodramane/food-trade-navigator` |
| Pinned SHA | `bc39137d9772739cc694b82c419ea639b6d44710` (branch `main`, merge of PR #6, committed 2026-12-08) **verified** (`git rev-parse HEAD`, `git log`) |
| Audit date | 10 December 2026 |
| Working tree | Clean before and after; only ignored `node_modules/` remains (fixture build outputs were removed) **verified** |
| Tracked files | 85 (no data snapshot; `public/data/` is in `.gitignore`) **verified** |
| Audit toolchain | Node 22.23.5, npm 10.9.9, system Python 3.13.18, uv 0.11.32, scratch venv Python 3.12.3 (`/tmp/claude-0/s/225865924910/scratchpad/ftn-venv`), ruff 0.17.6, Google Chrome for Testing 158.0.8127.88 (`/usr/bin/google-chrome`) **verified** |
| Upstream's declared toolchain | Node 24 and Python 3.12 in README and all three workflows; ruff `target-version = "py312"` **verified** |

## 2. Features

| Feature | Files | Status |
|---|---|---|
| Bilateral flow map (directed arcs, top 5/10/20 partners, labels) | `src/map.ts`, `src/main.ts` (`tradeData`, `updateMap`), `src/labels.ts` | Works on synthetic fixture (Playwright 11/11) **verified**; on official data **assumed** (10-test real-data suite not run, no snapshot) |
| National totals choropleth + rankings (TCL), linear/log(1+x) five equal intervals, hatched no-data, separate negative colour | `src/map.ts`, `src/main.ts` | Fixture test "totals map distinguishes missing data" passes **verified** |
| Quantity/value toggle (`iq/eq` t, `iv/ev` 1000 USD) and import/export switch | `src/main.ts` (`keyFor`), `src/data.ts` | **verified** in code; exercised by fixture specs |
| Mirror declarations panel | `src/main.ts` `renderMirror` (~l.1217), `src/metrics.ts` `mirrorDiscrepancy` | Unit-tested **verified**; fixture e2e **assumed** to cover (validation.md) |
| Concentration (conditional HHI, top-three share, coverage) | `src/metrics.ts` `concentration`; used at `src/main.ts` l.960, l.1394, l.1728 | Unit + fixture "partial coverage withholds concentration" **verified** |
| Food-balance import dependency and self-sufficiency (FBS) | `pipeline/food_balances.py`, `src/metrics.ts` `foodRatios` | Unit-tested **verified**; no FBS in fixture, so UI path on real data **assumed** |
| Supplier-loss scenario (static arithmetic) | `src/metrics.ts` `exposure` | Unit-tested **verified** |
| Change map (year-on-year TCL difference, diverging) | `src/main.ts` | **verified** in code |
| Trends, annual table, CAGR with gap count, matched unit value | `src/metrics.ts` `seriesGrowth`, `cagr`, `unitValue`, `growth` | Unit + fixture "compound growth" **verified** |
| Regional (UN M49 five regions) within/outside shares | `pipeline/regions.py` | Pipeline test **verified** |
| Top 5 over time: grouped columns and bar-chart race | `src/topfive.ts`, `src/charts.ts` | Unit (7) + fixture **verified** |
| Year playback animation | `src/main.ts` | **assumed** working (validation.md); not isolated in tests |
| Video export (MP4 where encodable, else WebM; 1.5 s/year) | `src/recorder.ts` (MediaRecorder + canvas) | Unit (3) + fixture "records as a video" passes in Chrome 158 **verified** |
| CSV (formula-injection-safe), metadata JSON, SVG map, country brief, share URL | `src/data.ts` `csvCell`, `src/map.ts` export, `src/main.ts` | **verified** (unit + fixture CSV/SVG test) |
| EN/FR interface | `src/i18n/{en,fr,index}.ts` | 5 unit tests + fixture **verified**; FR terminology review open **assumed** |
| Map pan/zoom | `src/viewport.ts` | Unit (4) + fixture **verified** |
| Streamlit dashboard | `streamlit_app/` (Streamlit 1.67.0, pandas 3.1.1) | 20 tests pass **verified**; brief excludes it as a public entry point |
| National CSV adapter template | `pipeline/national_csv.py`, `docs/examples/national-trade.csv` (synthetic) | Not run; **assumed** validator only |

## 3. Series and domains

Defined in `pipeline/__main__.py` (`ITEMS`, `ELEMENTS`, `DOMAINS`) and `pipeline/food_balances.py` **verified**.

- **TM** (Detailed Trade Matrix, bilateral, reporter × partner) and **TCL** (Crops and livestock products trade, national totals incl. World `5000` and aggregates). `DOMAINS = ("TM","TCL")`, `BULK_DOMAINS` adds `FBS` (optional) **verified**.
- Elements: `5610` import quantity → `iq` (t), `5910` export quantity → `eq` (t), `5622` import value → `iv` (1000 USD), `5922` export value → `ev` (1000 USD). Any other element is counted as an anomaly and dropped; a unit other than the expected one aborts the build **verified**.
- Period: rows with `Year < 2010` are skipped; upper bound is whatever the release holds (2024 in reviewed snapshot per validation.md) **verified** (code) / **assumed** (2024).
- 11 pilot items (code → stage **verified**; English labels **assumed** from FAOSTAT item list, not in repo except Wheat/Maize in fixture): 15 Wheat (primary), 56 Maize (primary), 27 Rice paddy (primary; relabelled "Rice (paddy)" in code), 31 Rice milled (processed), 236 Soya beans (primary), 162 Raw cane or beet sugar (processed), 257 Palm oil (processed), 661 Cocoa beans (primary), 656 Coffee green (primary), 870 Cattle meat boneless (processed), 886 Butter of cow milk (processed).
- FBS mapping (`PRODUCTS`) **verified**: 15→2511, 56→2514, 27 and 31→2807 (reviewed `SHARED_GROUPS`), 236→2555, 162→2542, 257→2577, 661→2633, 656→2630, 870→2731. **886 (butter) has no FBS mapping.** FBS elements: 5511 P, 5611 M, 5911 X, 5301 S (domestic supply), 5072 V (stock variation); unit must be `1000 t`; countries only.
- Values are nominal current 1000 USD; no deflation or PPP **verified** (methodology + code).

## 4. Pipeline

Pure standard-library Python (no polars, pandas or DuckDB) **verified**.

| Step | Entry point | Notes |
|---|---|---|
| Fetch | `python -m pipeline fetch [--previous lock]` | Downloads catalogue `https://bulks-faostat.fao.org/production/datasets_E.json`, then each `FileLocation` zip; refuses URLs/redirects outside `https://bulks-faostat.fao.org/production/`; 3 attempts, 90 s timeout, honours `Retry-After` ≤120 s; writes `raw/retrieval.json` (UTC) **verified** |
| Approve | `python -m pipeline.approval` | Compares catalogue `DateUpdate`, URL and SHA-256 of `raw/*.zip` with `config/approved-sources.json` (TM 2025-12-23, TCL 2026-07-24, FBS 2026-11-23) **verified** |
| Build | `python -m pipeline build [--raw] [--output public/data] [--revision]` | Streams ZIP members (size limits, filename regex), exact header check, unit/flag check, duplicate-grain rejection, staging dir + lock dir + atomic rename with rollback **verified** |
| Validate | `python -m pipeline validate` | `pipeline/validate.py` **verified** (run on fixture) |
| Reconcile / diff / spot-check | `pipeline.reconcile`, `pipeline.release_diff`, `pipeline.spotcheck --raw raw` | Spot-check re-reads 13 fixed rows from the ZIPs with `Decimal` **verified** (code) |
| Geometry | `python pipeline/geometry.py overview.geojson detailed.geojson` | Manual, not in CI; merges NE 110m + absent 50m features, drops ATA, rounds to 3 dp **verified** |
| Fixture | `python -m pipeline.fixture [--browser] --output DIR` | Synthetic, offline **verified** |

- Caching: one `raw/` directory, overwritten on fetch; no versioned raw cache, no ETag; `--previous` skips download when catalogue dates are unchanged **verified**.
- Outputs (schema 1, `docs/data-dictionary.md`): `manifest.json`, `partners/{item}/{reporter}.json`, `totals/{item}/{year}.json`, `history/{item}/{reporter}.json`, `food-balances/{item}/{year}.json`, `regions/{item}/{year}.json`, plus tracked `public/world.json` **verified**. Real snapshot ≈44 MB in 5,393 files **assumed** (validation.md).
- Release strategy: data is **not** in Git. `deploy.yml` (manual, `confirm_publication` input) fetches live from FAO, runs approval against the lock, builds, runs real-data Playwright, publishes to Pages. `data-refresh.yml` (monthly cron) only uploads a review candidate artefact (manifest, reconciliation, diff; 30-day retention) **verified**. No archive of approved raw zips is kept, so once FAO replaces a bulk file at the same URL the locked release cannot be rebuilt **verified** (inference from code: lock pins URL+hash, no mirror).

## 5. Tests (run during this audit, upstream at pinned SHA)

| Command | Result |
|---|---|
| `npm ci` | OK, 118 packages; 1 low-severity advisory (minimatch 11.0.9, GHSA-3924-r96c-gp9w) **verified** |
| `npm audit --audit-level=high` | Exit 0 (only the low finding) **verified** |
| `npx tsc --noEmit -p .` | Pass **verified** |
| `npm run lint` (ESLint 10.16.0) | Pass **verified** |
| `npm run format:check` (Prettier 3.10.1) | Pass **verified** |
| `npm test` (`node --experimental-strip-types --test` on 6 files) | **41/41 pass** on Node 22.23.5 **verified** |
| `python -m unittest discover -s tests` (venv 3.12.3) | **5/5 pass** **verified** |
| `python -m unittest discover -s streamlit_app/tests` (after `uv pip install ruff==0.17.6 -r streamlit_app/requirements.txt`) | **20/20 pass** (bare-mode ScriptRunContext warnings only) **verified** |
| `ruff check --no-cache pipeline tests streamlit_app`; `ruff format --no-cache --check …` | Pass; 22 files formatted **verified** |
| `python -m pipeline.secret_check` | Exit 0 **verified** |
| `python -m pipeline.fixture --output <scratch>` then `python -m pipeline validate --output <scratch>` | OK: `{'TCL': 1, 'TM': 2}` **verified** |
| `npm run build:fixture` then `CHROMIUM_PATH=/usr/bin/google-chrome CI=1 npm run test:fixture -- --trace off` | **11/11 pass** in 28.4 s (incl. axe WCAG 2.2 AA, CSP, video) **verified** |
| `npm run test:e2e` (`tests/explorer.spec.ts`, 10 tests) | **Not run**: needs official snapshot from `bulks-faostat.fao.org` (not downloaded by instruction) |

Suites: `tests/metrics.test.ts` (10), `labels.test.ts` (10), `topfive.test.ts` (7), `i18n.test.ts` (5), `viewport.test.ts` (6, incl. `text.ts` wrap and search), `recorder.test.ts` (3), `tests/test_pipeline.py` (5), `streamlit_app/tests/test_analysis.py` + `test_app.py` (20), `tests/fixture.spec.ts` (11), `tests/explorer.spec.ts` (10) **verified** (counts from runner output). Node 22 works although upstream targets Node 24 **verified**.

## 6. Dependencies

- Runtime: `d3-geo` 3.1.1 (→ `d3-array` 3.2.5, `internmap` 2.0.3) **verified** (installed `package.json`s). No framework.
- Dev (exact pins): `vite` 7.3.8, `typescript` 5.9.3, `eslint` 10.16.0, `@eslint/js` 10.0.1, `typescript-eslint` 8.74.0, `prettier` 3.10.1, `@playwright/test` 1.58.2, `@axe-core/playwright` 4.11.1, `@types/d3-geo` 3.1.0 **verified**.
- Python pipeline: standard library only; Python ≥3.12 (`datetime.UTC`, `hashlib.file_digest`) **verified**. Streamlit app: `streamlit==1.67.0`, `pandas==3.1.1` **verified**. CI pins `ruff==0.17.6` and SHA-pinned actions **verified**.

## 7. Boundaries and flow geometry

- `public/world.json` (225,506 bytes, 239 features, properties `id`, `label`, `point`) tracked in Git **verified**. Source: Natural Earth 5.1.2 Admin 0, 1:110m plus absent 1:50m features, de facto boundaries, public domain, versioned GitHub tag `nvkelso/natural-earth-vector v5.1.2` **assumed** (NOTICE.md; `geometry.py` takes local files and records no URL or checksum). Antarctica removed; ids `ISO_A3_EH` falling back to `ADM0_A3`; FAOSTAT 214 → `TWN`, aggregates never drawn **verified**.
- No geometry metadata (vintage, checksum) in manifest **verified**.
- Flow rendering (`src/map.ts` l.24–175) **verified**: `geoEqualEarth().scale(145).translate([450,255]).precision(0.25)`; for each flow `geoInterpolate(a,b)` with `a,b = importing ? [partner, reporter] : [reporter, partner]`; 25 samples at `t = 0.035 + i·0.93/24` (trims ends to clear dots); drawn as a GeoJSON `LineString` through `geoPath` (projection clips antimeridian); `stroke-width = 0.9 + 3.4·sqrt(value/max)`; arrowhead via per-colour `<marker>` (no `context-stroke`); midpoint `curve(0.5)` hosts the value label. Only positive values in top-N of the ranking, with both endpoints mapped and partner ≠ reporter, are drawn; the legend states the omitted share of identified trade. Python port of the same projection/arc exists in `streamlit_app/dashboard/analysis.py` (`equal_earth`, `great_circle`, `arc`) **verified**.
- Reuse: arc math is MapLibre-portable (compute great-circle coordinates in `src/core`, render as line layer + symbol arrows) and the SVG path directly serves the SVG fallback **assumed**.

## 8. Data rights

- Code: Apache-2.0 (`LICENSE`) **verified**. AgriNexus may be under a different licence; porting Apache-2.0 code requires retaining notices and stating changes **assumed** (needs owner decision).
- FAOSTAT: manifest hard-codes `"licence": "CC BY 4.0"` and FAO DB terms URL **verified**. NOTICE.md cites TM (FAO 2025, catalogue `955a7b61-…`), TCL (FAO 2026) and FBS (catalogue `2f264bb6-…`), all CC BY 4.0, accessed 29 November 2026 **verified** (text) / **assumed** (truth of claims).
- **TM third-party caveat:** NOTICE.md and `docs/IMPLEMENTATION_PLAN.md` state that the TM catalogue points to UNSD and Eurostat terms for underlying tariff-line inputs; the project relies on FAO-disseminated values and asks the publisher to "confirm applicable terms … before dispatching Pages". `docs/deployment.md` step 1 and IMPLEMENTATION_STATUS ("FAO third-party terms need institutional review before publication") leave it **unresolved** **verified** (docs). Needs AgriNexus `LICENCE_REGISTER.md` status `pending` until reviewed.
- Natural Earth: public domain **assumed**; de facto boundaries and Taiwan code mapping need neutral-disclaimer review against FAO/UN practice.
- M49 crosswalk `pipeline/m49.json`, `regions_m49.json` derived from UNSD list **assumed** (NOTICE.md); no licence text in repo.
- Flag for review: TM redistribution (`pending`), boundary treatment, deployed-without-endorsement wording, Streamlit dependencies (not shipped by AgriNexus).

## 9. Reusable logic to port (`src/metrics.ts`, tests `tests/metrics.test.ts`) — all **verified**

- `share(v, T) = 100·v/T`; null if either null, `v < 0`, or `T ≤ 0`. Percent scale (0–100), may exceed 100.
- `concentration(values, total, threshold = 90)`:
  - `numeric` = non-null partner values; `known = Σ numeric`.
  - `coverage = share(known, total)` (official TCL national total as denominator), snapped to 100 if `|coverage − 100| < 1e-9`.
  - valid iff `90 ≤ coverage ≤ 100`, `known > 0`, all values ≥ 0.
  - **HHI = Σ (vᵢ / known)²** — scale **0–1** (test: `[60,40]` → 0.52; UI shows 3 decimals, label "Conditional HHI"); **denominator = observed known-partner sum**, not the official total.
  - **topThree = share(top-3 sum, total)** — percent, **denominator = official national total**. So the two metrics use different denominators by design.
  - Callers pass `identified` = TM partners whose area `kind === 'country'` (current countries and territories); historical and "special" (unspecified) partners are excluded and reported separately as a "special partners" sum (`src/main.ts` l.1036). Self-pairs (partner = reporter) are **not** excluded from `identified` (no filter found); whether TM contains them is **assumed**.
- Mirror: `mirrorDiscrepancy(exports, imports)`: `absolute = |X − M|` (null if either null); `relative = 200·(X − M)/(X + M)` for X, M ≥ 0 and X + M > 0 (signed symmetric %, range −200…200). In `renderMirror`, the counterpart is the partner's own TM file, opposite key (`i↔e`, same measure), partner = current reporter, same year; mirror never replaces the selected observation.
- Direction: keys `i*`/`e*`; import arcs run partner → reporter, export arcs reporter → partner (`src/map.ts` l.144). One reporter perspective per map; no mirror fill.
- Food balances `foodRatios(P, M, X)`: `supply = P + M − X`; valid iff supply > 0 and P, M, X ≥ 0 and non-null; **dependency = 100·M/(P+M−X)**, **self-sufficiency = 100·P/(P+M−X)**; >100 retained. Published S and V shown only for context (stock variation ignored in denominator).
- Others: `balance = X − M`; `growth = 100·(c − p)/p` (p > 0, c ≥ 0); `cagr = 100·((end/start)^(1/n) − 1)` with integer n > 0, positive endpoints; `seriesGrowth` reports first/last observed years and missing intermediate years; `exposure(M, r, T) = {amount: M·r/100, share: share(amount, T)}` with 0 ≤ r ≤ 100; `unitValue = 1000·V/Q` USD/t (Q > 0, V ≥ 0).
- Also portable: `src/topfive.ts` (ranking ties by numeric code, colour slots, race tween; `tests/topfive.test.ts`), `src/labels.ts` collision placement (`tests/labels.test.ts`), `src/data.ts` runtime validators and `csvCell` (quotes all text; prefixes `'` when text starts, after optional whitespace/BOM, with `= + - @`, or with tab/CR/LF), `src/text.ts` `matchChoice`, `pipeline/regions.py`, `pipeline/food_balances.py` `unreviewed_shared_groups`, reconcile/spot-check logic.

## 10. R-STAT-02 guardrails

| Requirement | Status |
|---|---|
| Reported totals ≠ partner sums | Present: coverage = identified TM sum / TCL total, shown with ">100%" warning; reconcile report; World is TCL's own row, not a sum **verified** |
| Show unknown partners and coverage | Partly present: "special partners" sum (historical + special kinds) and coverage shown in profile **verified**; no explicit "unallocated = total − known" figure **verified** (absent) |
| No mirror double counting | Present: one perspective per view, mirror panel descriptive only; regions sum one perspective, exclude self-pairs and non-country areas **verified** |
| HHI scale stated | Partly: 0–1 scale fixed in code, but UI text says "Conditional HHI … calculated among known partners" without stating 0–1 vs 0–10,000 **verified** |
| HHI denominator documented; observed-partner share vs official-total share | Present in methodology/i18n text (HHI known-sum; top-three and partner share use national total) **verified**; AgriNexus must label both explicitly |
| Dependency only from validated FBS definitions | Present: FBS P/M/X same product/area/year, reviewed shared groups, build fails on unreviewed sharing **verified**; product mismatch caveats (e.g. 870 vs Bovine Meat 2731, 162 vs Sugar Raw Equivalent 2542) only in prose **assumed** adequate |
| Reporter perspective preserved in maps, exports, animations | Present in map arcs, CSV/metadata, video (same view) **verified** (code); exports carry source/vintage |
| Concentration withheld on poor coverage | Present: 90–100 % rule, negatives block **verified** |
| Self-pairs in concentration | **Missing** filter (see §9) **verified** |

## 11. Surprises and contradictions with BUILD_BRIEF §2

1. Python pipeline is **standard library only** (no polars, DuckDB, httpx); a full rewrite to AgriNexus's polars/DuckDB adapters is needed, not a port **verified**.
2. Brief says each upstream has `.github/AGENTS.md`, `docs/METHODOLOGY.md`, `docs/DATA_DICTIONARY.md`, screenshots. Here: `.github/prompts/FOOD_TRADE_NAVIGATOR_AGENT_PROMPT.md`, lowercase `docs/methodology.md`, `docs/data-dictionary.md`, no screenshots **verified**.
3. "Data in Git: Small" holds only for geometry (225 kB); trade data is never committed and is rebuilt at deploy time from the live FAO host **verified**.
4. Only host contacted by code is `bulks-faostat.fao.org`; Natural Earth is a manual offline step (an unrelated proxy log during this audit showed `www.naturalearthdata.com` blocked) **verified**.
5. No raw-archive retention: the lock is unreproducible after FAO revises a file (conflicts with R-REL-02 intent) **verified**.
6. Upstream targets Node 24/Python 3.12; all checks also pass on Node 22.23 and Python 3.12.3 **verified**.
7. Release-specific e2e suite cannot run without FAO data; only synthetic fixture covers the UI **verified**.
8. Exclude: Streamlit app (brief), `national_csv` adapter until R-PACK, the D3 SVG UI itself. P1 only: animation, bar race, video export (MediaRecorder; MP4 only in Chromium) **verified**/**assumed**.
9. Rights blocker: TM third-party (UNSD/Eurostat) terms unresolved upstream; public AgriNexus release must keep TM `pending` until reviewed **verified** (docs).
10. 886 butter lacks FBS dependency; TM and TCL vintages differ by seven months (2025-12-23 vs 2026-07-24), so coverage > 100 % is common (14,054 combos) **verified**.

## 12. Golden cases

- Spot-check rows (`pipeline/spotcheck.py` `SAMPLE`, `docs/validation.md`), item 15 Wheat, 2024 **verified** (values as recorded):
  - TM Egypt(59)←Russian Federation(185) `iv` 3,057,344 A; `iq` 9,012,082.58 I.
  - TM USA(231)→Mexico(138) `ev` 1,050,378 A; `eq` 3,796,895.2 A.
  - TM Seychelles(196)←Singapore(200) `iv` 56 A; `iq` 75.09 A. Zimbabwe(181)←South Africa(202) `iv` 52,977 A; Zimbabwe→Mozambique(144) `eq` 30 A.
  - TM Cambodia(115)→Republic of Korea(117) `ev` 0 A (reported zero). France(68)→Belgium(255) `eq` 2,544,408.95 A.
  - TCL 2024 `iv`: Egypt 4,442,761; Seychelles 86; USA 784,096.
- Reconciliation (`docs/reconciliation.json`): 104,378 TCL country rows; 78,439 matched; 61,423 at 90–100 %; 14,054 >100 %; 2,962 <90 %; 18,687 positive TCL without TM; median 100 %. Samples: `2010/15/231/eq` TM 26,946,455 vs TCL 27,629,318 (97.53 %); `2010/15/29/iv` 1,973 vs 1,972 (100.05 %); `2017/15/181/eq` 0.05 vs 16,500.05 **verified** (file).
- FBS Egypt 2024 Wheat and products (validation.md): P 9,437, M 13,430, X 1,749, S 18,571, V 2,547 (1000 t) → supply 21,118, dependency 63.60 %, self-sufficiency 44.69 % **verified** arithmetic (13,430/21,118 = 63.60 %; 9,437/21,118 = 44.69 %), source values **assumed**.
- Africa 2024 wheat imports: intra-regional 187,713 of 7,601,492 kUSD (2.47 %); bilateral coverage 51.98 % of 14,625,160 kUSD **assumed** (validation.md).
- Unit tests (`tests/metrics.test.ts`): `concentration([60,40],100).hhi = 0.52`; `concentration([50,25,10,5],100).topThree = 85`; `foodRatios(120,100,20) = {200, 50, 60}`; `foodRatios(20,100,40) = {80, 125, 25}`; `mirrorDiscrepancy(150,50) = {100, 100}`; `exposure(60,25,100) = {15, 15}`; `unitValue(50,2.5) = 20000`; `seriesGrowth` 2021→2024 100→133.1, 1 missing year, 10 % **verified** (passing).
- Fixture (`pipeline/fixture.py`, `tests/fixture.spec.ts`): Egypt wheat partial coverage 83.33 % → HHI withheld **verified**.
