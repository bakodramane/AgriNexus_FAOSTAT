# Project status

Updated: 10 December 2026, end of the M0 session. Read this first in every session (`CLAUDE.md`, session protocol).

## Current milestone

**M0 — Audit and decisions: exit documents written, owner decisions recorded, M0 PR opened.** M1 code has not started.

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
- No AgriNexus code exists yet, so the commands in `CLAUDE.md` cannot run. They become true in M1-01.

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

**M1-01** (scaffold) from `docs/IMPLEMENTATION_PLAN.md`, then M1-02 to M1-08 on fixtures. M1-09 (real QCL slice) is now unblocked. Proposed first three tasks of M1: M1-01 scaffold and boundaries, M1-02 schemas and types, M1-03 `src/core` with ported test vectors.
