# Decisions log

Short decisions that do not need a full ADR. Architecture decisions live in `docs/adr/`. Each entry: ID, date, decision, basis (requirement IDs and evidence), status (`decided`, `proposed` awaiting owner, `blocked`).

| ID | Date | Decision | Basis | Status |
|---|---|---|---|---|
| D-01 | 2026-12-10 | Stack as in `CLAUDE.md` | ADR 0001; R-ARCH-02 | decided |
| D-02 | 2026-12-10 | Release data stored as GitHub Release assets, not in Git; raw source archives retained per approved release | ADR 0002; R-REL-02; audit finding that no upstream can rebuild its data | decided |
| D-03 | 2026-12-10 | Hash routing with configurable base path | ADR 0003; R-ARCH-04 | decided |
| D-04 | 2026-12-10 | One Natural Earth vintage for all themes: v5.1.2 Admin 0 (1:50m for maps, 1:110m for low bandwidth), with AgriWorld's crosswalk overrides | OV-19; R-STAT-05 | decided |
| D-05 | 2026-12-10 | Pipeline: polars for transforms, DuckDB for reconciliation and ad-hoc QA queries; all four upstream pipelines are rewritten, not copied, with their tests ported | Audit: no two upstreams share a pipeline stack | decided |
| D-06 | 2026-12-10 | Upstream headline counts (180 series, 1,730,311 facts; 53,013 facts) are not reused. AgriNexus reports source, derived, censored, and missing counts separately | R-BRAND-06, R-BRAND-07; `docs/audit/SUMMARY.md` | decided |
| D-07 | 2026-12-10 | AgriNexus code licence stays Apache-2.0 (already committed). A `NOTICE` file lists ported upstream files with their MIT or Apache-2.0 notices | `docs/LICENCE_REGISTER.md` | decided |
| D-08 | 2026-12-10 | Overlapping series are fetched once by one adapter; thematic aliases point to one canonical series id (`docs/DATA_OVERLAP_MATRIX.csv`) | R-DATA-08, R-DATA-09 | decided |
| D-09 | 2026-12-10 | Emissions flag F (excluded by AgriClimate, kept by AgriWorld): keep the observation with its flag and status, exclude from rankings and change maps by default, and show it in tables | R-DATA-10; OV-08 | proposed (statistical review in M4) |
| D-10 | 2026-12-10 | P0 exclusions and deferrals as listed in `docs/FEATURE_PARITY.md` (Streamlit app excluded; Scenario Lab, IPC data, animation, video, CHIRPS, Crop Calendar, MODIS land cover, national toolkits deferred) | R-PAR; audit | proposed (owner may revise) |
| D-11 | 2026-12-10 | Developer credit line: "Dramane (GitHub `bakodramane`)" is a placeholder | R-BRAND-02 | proposed (owner to confirm wording) |
| D-12 | 2026-12-10 | Use of "FAOSTAT" in repository name and subtitle: FAO terms of use and naming guidance not yet read (page unreachable from sandbox). Nothing renamed | R-BRAND-04 | blocked (owner checkpoint) |
| D-13 | 2026-12-10 | Build and CI pin Node 24 LTS and Python 3.12. The M0 sandbox runs Node 22.23 and Python 3.13; all upstream suites pass on Node 22. Local scripts must not depend on Node 24-only features until the sandbox matches CI | ADR 0001 | decided |
| D-14 | 2026-12-10 | Data refreshes are manual dispatch only until the owner enables a schedule | R-CI; `docs/agent/REVIEW_NOTES.md` | proposed (owner) |
| D-15 | 2026-12-10 | Bilateral trade (TM) is built and tested from fixtures in M3, but no TM-derived data enters a public release until L-02 is `cleared` | R-DATA-04; owner checkpoint | decided |
