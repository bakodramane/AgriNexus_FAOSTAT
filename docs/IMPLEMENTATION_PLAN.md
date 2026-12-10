# Implementation plan

Derived from BUILD_BRIEF section 11 and the M0 audit. Each task is one PR. Task IDs are referenced from `docs/PROJECT_STATUS.md`; requirement IDs are cited per task. Parity rows (`P-…`) are in `docs/FEATURE_PARITY.md`.

## Dependencies on the owner

| Needed for | Owner action |
|---|---|
| M1 real slice (M1-09 onwards) | Allow `bulks-faostat.fao.org` in the build environment's network policy |
| Terms check (R-BRAND-04), licence evidence (L-01) | Allow `www.fao.org` and `data.fao.org`, or record the terms review yourself |
| M2 JME | Allow `sdmx.data.unicef.org` |
| Boundaries | `raw.githubusercontent.com` is already reachable (Natural Earth v5.1.2 tag) |
| Any public release | Licence register entries `cleared`; GitHub Pages and the `github-pages` environment enabled by the owner |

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
| M1-09 | Real slice: QCL cereal production (item 1717, element 5510) from bulk download to map, country trend, table, CSV + metadata export, with reconciliation sample | R-GOAL-03, R-GATE reconciliation; P-AG-01 | Blocked until `bulks-faostat.fao.org` is allowed |
| M1-10 | CI (`ci.yml`): typecheck, lint, unit, pipeline tests, fixture build, Playwright + axe smoke, size budget; actions pinned by SHA, least privilege | R-CI, R-SEC-03, R-PERF | Green run on the PR |
| M1-11 | Budgets measured and recorded in `docs/PERFORMANCE.md` | R-PERF | Measured numbers |

## M2 — Agriculture and food security

Port AW and ZHE series via one adapter per source with deduplication and aliases (`docs/DATA_OVERLAP_MATRIX.csv`), uncertainty and censored values, multi-year periods, JME via UNICEF SDMX, yield outlier QA warning, first country profile. Parity rows P-AG-*, P-FS-*, P-PR-01. Exit: R-DATA-08..12 tests; zero duplicate canonical identities.

## M3 — Trade

Trade grain and partitions; port FTN `metrics.ts` and tests; add unallocated-partner figure, HHI scale label, self-pair filter; production–trade pathway. TM stays out of public releases until L-02 is cleared (D-15). Parity rows P-TR-*.

## M4 — Climate and resources

ET, GT, SDGB, RL water and irrigation, synchronised maps with a hard block on different baselines or scopes; quarantine test for CHIRPS and Crop Calendar. Parity rows P-CL-*.

## M5 — Integrated analysis and FAOSTAT toolkit

Compare workspace, full profile, story presets, catalogue, example gallery, Build with FAOSTAT recipes (Python, R, TypeScript), reproduce-this-view, print and share.

## M6 — Release candidate

Manual accessibility review, performance tuning, security and rights scans, `data-release.yml` and `deploy.yml`, rollback demonstration, final report. Deploy only with owner approval.

## M7 — Optional evolution

Country packs, offline ZIP, animation and video, cleared climate or IPC feeds, AgriCensus integration if authorised.
