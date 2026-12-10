# Project status

Updated: 10 December 2026, M1-02 session. Read this first in every session (`CLAUDE.md`, session protocol).

## Current milestone

**M1 — Foundation and vertical slice.** M0 documents in PR bakodramane/AgriNexus_FAOSTAT#1 (awaiting merge). M1-01 (scaffold, landing on `main` via PR bakodramane/AgriNexus_FAOSTAT#3) and M1-02 (contracts) done, see below.

## M1-02 contracts (done)

JSON Schemas for the eight R-DATA-05 entities plus shared definitions (`schemas/`, family version 1.0.0, versioning rules in `schemas/README.md`). TypeScript types generated into `src/core/contracts/`; Python `TypedDict`s and a validator in `pipeline/src/agrinexus/contracts.py`. 19 valid and 26 invalid synthetic fixtures in `fixtures/contracts/`, each invalid one a valid base with a single change.

| Check | Result |
|---|---|
| `npm test` | 58/58 (49 contract cases, 6 boundary, 3 shell) |
| `uv run --project pipeline pytest` | 59/59 (45 fixture cases, 8 schema/TypedDict drift checks, format, error, version, CLI) |
| Drift checks are load-bearing | removing a top-level and a nested `TypedDict` field fails both drift tests; editing the generated TS file makes `schemas:check` fail |
| Typecheck, lint, ruff, build, size | pass; shell unchanged at 67.5 KiB gzip |
| `npm audit`, `pip-audit` | 0 vulnerabilities; none known |

Both languages accept and reject the same 45 fixtures. Rules that span records (identity uniqueness, period ordering) are left to pipeline QA (M1-06, M2).

## M1-01 scaffold (done)

| Check | Command | Result (sandbox: Node 22.23.5, Python 3.12.3) |
|---|---|---|
| Typecheck | `npm run typecheck` | pass |
| Lint, incl. module boundaries | `npm run lint` | pass |
| Unit tests | `npm test` | 9/9 pass: 3 shell tests (disclaimer, no-data status, FAOSTAT link), 6 boundary tests |
| Boundary rules are load-bearing | disable `import-x/no-restricted-paths`, rerun boundary test | 3 tests fail as expected; config restored |
| Production build | `npm run build` (also with `AGRINEXUS_BASE=/AgriNexus_FAOSTAT/`) | pass; asset URLs carry the Pages base path |
| Size budget | `npm run size` | 67.5 KiB gzip initial shell, within 500 KiB (R-PERF) |
| E2E + axe (WCAG 2.2 AA tags) | `CI=1 npm run e2e` | 2/2 pass (desktop, 360 px), no violations |
| npm audit | `npm audit` | 0 vulnerabilities |
| Pipeline tests | `uv run --project pipeline pytest` | 2/2 pass |
| Ruff | `ruff check`, `ruff format --check` | pass |
| pip-audit | `uv run --project pipeline pip-audit` | no known vulnerabilities |

Not yet: CI workflow (M1-10), so nothing has run on GitHub Actions.

## Done in M0 (with evidence)

| Item | Evidence | Verified? |
|---|---|---|
| Agent instructions placed: `CLAUDE.md` at root; brief, prompts, and review notes in `docs/agent/` | commit `99f16a4` | verified |
| Upstream SHAs pinned (AgriWorld `ee36c4a`, Zero Hunger `57f67c3`, Food Trade Navigator `bc39137`, AgriClimate `91c7983`) | `docs/UPSTREAM_AUDIT.md` | verified |
| Four read-only audits, each upstream's tests run in this sandbox | `docs/audit/*.md` | verified (per-claim markers inside) |
| Summary of surprises | `docs/audit/SUMMARY.md` | — |
| `docs/UPSTREAM_AUDIT.md`, `docs/FEATURE_PARITY.md` (85 rows), `docs/DATA_OVERLAP_MATRIX.csv` (21 overlaps), `docs/LICENCE_REGISTER.md` (14 entries), `docs/DECISIONS.md` (15 decisions), `docs/IMPLEMENTATION_PLAN.md` | files in this PR | documents only |
| ADRs: stack, release storage, routing | `docs/adr/0001..0003` | — |

## M0 exit criteria (BUILD_BRIEF section 11)

| Criterion | Status |
|---|---|
| Pin SHAs | done |
| Build each upstream and run its tests where feasible | done; tests needing real FAO data not run (sources blocked), listed in `docs/UPSTREAM_AUDIT.md` |
| Capture baseline screenshots and golden outputs | partial: golden values recorded in each audit note, section 12. **No baseline screenshots captured** in AgriNexus (upstream data unavailable for AgriWorld and Food Trade Navigator; not attempted for the other two) |
| Inventory features, series, dependencies, boundaries, fonts, data rights | done (`docs/audit/`) |
| Exit documents and ADRs | done |
| Each claim marked verified or assumed | done in audit notes and register; overlap matrix rows are `assumed` until reconciled against source files |

## Checks not run, and why

- Upstream e2e and statistics tests needing real data (AgriWorld 54 pytest + 19 e2e; Food Trade Navigator 10 e2e): source hosts blocked.
- Zero Hunger `test_real_validated_release_integrity`: needs a git-ignored parquet (also skipped in its CI).
- (M0) No AgriNexus code existed, so the `CLAUDE.md` commands could not run; they run from M1-01, except `agrinexus release --fixtures` (M1-07).

## Owner decisions received (10 December 2026)

| Topic | Decision | Recorded in |
|---|---|---|
| Network | New personal environment `AgriNexus_FAOSTAT` approved and in use; FAO bulk, FAO terms, data.fao.org, UNICEF SDMX, Natural Earth, GitHub docs all return HTTP 200 | OD-02 |
| Data rights | Granted for all registered datasets | OD-01, `docs/LICENCE_REGISTER.md` |
| Naming | Keep "FAOSTAT" in the naming for now | D-12 |
| Credit line | Dramane Bako | D-11 |
| Scope | Exclusions and deferrals confirmed | D-10 |
| AgriClimate live-site note | Acknowledged | — |

FAO Database Terms of Use were read in this session: FAOSTAT is CC BY 4.0 with a no-endorsement clause and a fixed citation format (L-01, verified). This resolves the CC BY 4.0 vs CC BY-NC-SA 3.0 IGO conflict found in the audit.

## Blocked

Nothing blocks M1.

## Owner actions (open)

1. **Evidence follow-up (non-blocking):** rows L-02 to L-13 in the licence register are cleared by owner decision; their evidence pages will be read and recorded before the release that first publishes each dataset.
2. **IPC/CH:** supply an IPC API token as a GitHub Actions secret if IPC data is wanted (P1).
3. **Later hosts:** `data.chc.ucsb.edu`, `api.figshare.com`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com`, `api-cropcalendar.apps.fao.org` when climate rainfall work starts (M4/M7).
4. **Still proposed:** flag F handling for emissions (D-09, M4 statistical review); manual-only data refreshes (D-14).
5. **Toolchain (optional):** the sandbox runs Node 22.23; CI will pin Node 24.

## Next

**M1-03** (`src/core`: observation model, statistics, CSV export, with ported upstream test vectors), then M1-04 (i18n), M1-05 (shell, routing, URL state). M1-09 (real QCL slice) is unblocked.
