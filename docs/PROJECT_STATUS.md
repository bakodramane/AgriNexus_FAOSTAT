# Project status

Updated: 10 December 2026, end of the M0 session. Read this first in every session (`CLAUDE.md`, session protocol).

## Current milestone

**M0 — Audit and decisions: exit documents written; awaiting owner review of the M0 PR.** M1 code has not started.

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

## Blocked

| Item | Reason | Unblocked by |
|---|---|---|
| FAO terms and naming review (R-BRAND-04, D-12) | `www.fao.org` blocked by sandbox network policy | Owner: allow host, or review yourself |
| Every licence register entry (nothing `cleared`) | Evidence pages unreachable | Owner: allow hosts or review |
| M1-09 real QCL slice | `bulks-faostat.fao.org` blocked | Owner: allow host |

## Owner actions

1. **Network:** allow `bulks-faostat.fao.org` (M1), `www.fao.org` and `data.fao.org` (terms and licence evidence), `sdmx.data.unicef.org` (M2) in this environment. Later, only after rights review: `data.chc.ucsb.edu`, `api.figshare.com`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com`, `api-cropcalendar.apps.fao.org`.
2. **Data rights (checkpoint):** review TM (L-02), CHIRPS (L-09), Crop Calendar (L-10), CROPGRIDS (L-11), IPC/CH (L-08). Resolve the CC BY 4.0 vs CC BY-NC-SA 3.0 IGO conflict for FAOSTAT (L-01).
3. **Naming (checkpoint):** decide on "FAOSTAT" in the repository name and subtitle after the terms review (D-12).
4. **Credit line:** confirm developer credit wording (D-11).
5. **Confirm or revise** proposed exclusions and deferrals (D-10), flag F handling (D-09), manual-only refreshes (D-14).
6. **Outside this repository (information only):** AgriClimate Explorer's README says its live site includes the unverified CHIRPS and Crop Calendar series; its STATUS doc says they are not published. You may wish to check the live site.
7. **Toolchain:** the build sandbox has Node 22.23 (CI will pin Node 24). Optional: add Node 24 to the environment setup script.

## Next

**M1-01** (scaffold) from `docs/IMPLEMENTATION_PLAN.md`, then M1-02 to M1-08 on fixtures. M1-09 waits for network access. Proposed first three tasks of M1: M1-01 scaffold and boundaries, M1-02 schemas and types, M1-03 `src/core` with ported test vectors.
