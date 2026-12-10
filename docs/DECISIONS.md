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
| D-10 | 2026-12-10 | P0 exclusions and deferrals as listed in `docs/FEATURE_PARITY.md` (Streamlit app excluded; Scenario Lab, IPC data, animation, video, CHIRPS, Crop Calendar, MODIS land cover, national toolkits deferred) | R-PAR; audit | decided (owner confirmed 2026-12-10) |
| D-11 | 2026-12-10 | Developer credit line: **Dramane Bako** (GitHub `bakodramane`), in EN/FR disclaimers, About, metadata files, and exports | R-BRAND-02 | decided (owner) |
| D-12 | 2026-12-10 | Keep "FAOSTAT" in the repository name and descriptive subtitle for now (owner decision). FAO Database Terms of Use read on 2026-12-10: they forbid implying FAO participation, sponsorship, approval, or endorsement (clause 4) and require the FAO citation format; no separate naming clause found on that page. Mitigation: bilingual independent-project disclaimer, no FAO logos or colours. Revisit before the first public release if FAO naming guidance is found | R-BRAND-04; `docs/LICENCE_REGISTER.md` L-01 | decided (owner, for now) |
| D-13 | 2026-12-10 | Build and CI pin Node 24 LTS and Python 3.12. The M0 sandbox runs Node 22.23 and Python 3.13; all upstream suites pass on Node 22. Local scripts must not depend on Node 24-only features until the sandbox matches CI | ADR 0001 | decided |
| D-14 | 2026-12-10 | Data refreshes are manual dispatch only until the owner enables a schedule | R-CI; `docs/agent/REVIEW_NOTES.md` | proposed (owner) |
| D-15 | 2026-12-10 | Bilateral trade (TM) may enter public releases (L-02 cleared by OD-01). Exports and metadata carry the FAO citation and a note that TM includes third-party inputs (UNSD, Eurostat) | R-DATA-04; OD-01 | decided |
| D-16 | 2026-12-10 | TypeScript pinned to 6.0.3, not 7.0: typescript-eslint 8.75 supports `typescript <6.1`. Revisit when typescript-eslint supports 7 | ADR 0001 ("TypeScript strict", no major pinned); M1-01 | decided |
| D-17 | 2026-12-10 | `package.json` declares `engines.node >=24` (CI pins 24). The sandbox runs Node 22.23, so `npm` prints an engine warning there; `engine-strict` stays off and every check passes on 22 | D-13 | decided |
| OD-01 | 2026-12-10 | **Owner decision: data rights are granted** for every dataset in `docs/LICENCE_REGISTER.md`. Rows without read evidence are marked "cleared (owner decision)"; their evidence pages are read and recorded before the release that first publishes them. IPC/CH remains token-gated in practice | Owner instruction | decided (owner) |
| OD-02 | 2026-12-10 | Build environment `AgriNexus_FAOSTAT` (personal) created with network access to `bulks-faostat.fao.org`, `www.fao.org`, `data.fao.org`, `sdmx.data.unicef.org`, `www.naturalearthdata.com`, `raw.githubusercontent.com`, GitHub hosts, and `docs.github.com`; all returned HTTP 200 from this session | Owner approval; R-DATA-01; BUILD_BRIEF 10.3 | decided |
