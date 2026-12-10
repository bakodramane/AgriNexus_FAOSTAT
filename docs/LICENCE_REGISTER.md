# Licence register

Requirement: R-DATA-04 (also R-DATA-03, R-REL-05, R-BRAND-04). Only datasets with status `cleared` may enter a public release. The production allowlist (M1) reads this register.

Status values: `cleared` (reviewed, evidence recorded, redistribution permitted with the stated attribution), `pending` (not yet reviewed, or review incomplete), `restricted` (redistribution not permitted or needs approval). A repository's code licence never covers its datasets.

**Current state (M0, 10 December 2026): nothing is `cleared`.** The evidence pages below could not be opened from the build sandbox (network policy blocks `www.fao.org`, `data.fao.org`, `sdmx.data.unicef.org`, `www.naturalearthdata.com`, and `api.figshare.com`). Upstream statements are recorded as *claims*, not evidence. Moving a dataset to `cleared` needs a reviewer to read the cited page and fill in the evidence and reviewer columns.

## Datasets

| ID | Dataset | Publisher | Claimed licence (where claimed) | Attribution text (draft) | Status | Evidence link | Reviewer | Notes |
|---|---|---|---|---|---|---|---|---|
| L-01 | FAOSTAT core domains: QCL, RL, FS, TCL, FBS, CP, ET, GT, RFN, RP, SDGB, WCAD | FAO | CC BY 4.0 (AgriWorld, Food Trade Navigator, AgriClimate configs); **CC BY-NC-SA 3.0 IGO** (Zero Hunger `THIRD_PARTY_NOTICES.md`) | "FAO. [year]. FAOSTAT: [dataset]. Accessed on [date]. [URL]. Licence: CC BY 4.0." (AgriWorld template; confirm) | `pending` | https://www.fao.org/contact-us/terms/db-terms-of-use/ | — | Conflicting upstream claims. Resolve from the live terms page; record its date. The terms also govern use of FAO's name (R-BRAND-04) |
| L-02 | FAOSTAT TM, detailed trade matrix | FAO, with UNSD and Eurostat inputs | CC BY 4.0 (Food Trade Navigator NOTICE) with a dataset-specific third-party caveat | — | `pending` (**owner checkpoint**) | https://data.fao.org/catalog/dataset/955a7b61-ce56-4a04-adf5-61a3012eec84 | — | Upstream left the caveat unresolved. Blocks bilateral flows in a public release (M3) |
| L-03 | FAOSTAT OA, annual population | FAO republishing UN DESA World Population Prospects | as L-01 | — | `pending` | as L-01 | — | Third-party estimates; projections excluded |
| L-04 | FAOSTAT OEA, employment indicators | FAO republishing ILO modelled estimates | as L-01 | — | `pending` | as L-01 | — | Third-party estimates (flag X) |
| L-05 | FAOSTAT CAHD, cost and affordability of a healthy diet | FAO and World Bank (ICP-based) | as L-01 | — | `pending` | as L-01 | — | Confirm co-publisher terms |
| L-06 | FAOSTAT LC, land cover (MODIS-derived) | FAO | as L-01 | — | `pending` | as L-01 | — | Experimental upstream (P1) |
| L-07 | JME stunting, wasting, overweight via UNICEF SDMX | UNICEF, WHO, World Bank | "CC BY 3.0 IGO / UNICEF Open Data Terms" (Zero Hunger, no evidence link) | — | `pending` | https://data.unicef.org/ (terms page to locate) | — | Joint product; check each agency's terms |
| L-08 | IPC/CH acute food insecurity | IPC partners | "IPC Data Reuse Policy" | — | `restricted` (**owner checkpoint**) | https://www.ipcinfo.org/ | — | Token and approval required. P0 shows status and links only |
| L-09 | CHIRPS v3.0 precipitation | UCSB Climate Hazards Center | `licence: unverified` (AgriClimate config) | — | `pending` (**owner checkpoint**) | https://data.chc.ucsb.edu/ | — | Quarantined; never in a public release until cleared |
| L-10 | FAO Crop Calendar | FAO | `licence: unverified` (AgriClimate config) | — | `pending` (**owner checkpoint**) | https://cropcalendar.apps.fao.org/ | — | Quarantined |
| L-11 | CROPGRIDS v1.08 (harvested-area weights) | Tang et al. 2024, figshare | CC BY 4.0 (AgriClimate config) | "Tang, F.H.M. et al. (2024) CROPGRIDS…" (confirm) | `pending` (**owner checkpoint**) | figshare record (link to confirm) | — | Only derived weights would be published |
| L-12 | Natural Earth Admin 0, v5.1.2 (1:50m and 1:110m) | Natural Earth | Public domain (all four upstreams) | "Made with Natural Earth." | `pending` | https://www.naturalearthdata.com/about/terms-of-use/ | — | Low risk; record the evidence page and vintage. Neutral boundary disclaimer required (R-STAT-05) |
| L-13 | UN M49 area codes and regions | UN Statistics Division | not stated upstream | — | `pending` | https://unstats.un.org/unsd/methodology/m49/ | — | Used for crosswalks, not redistributed as a dataset |
| L-14 | Synthetic fixtures (`fixtures/`) | AgriNexus | Apache-2.0 | "Synthetic test data — not real statistics." | `cleared` for tests only | this repository | M0 | Excluded from production builds by the allowlist (R-REL-05) |

## Code reused from upstreams

| Upstream | Licence | Obligation |
|---|---|---|
| AgriWorld | MIT, "Copyright (c) 2026 bakodramane" | Keep the copyright and permission notice with ported files |
| AgriClimate Explorer | MIT | Same |
| Zero Hunger Explorer | Apache-2.0 | Keep notices; state changes in ported files |
| Food Trade Navigator | Apache-2.0 | Same |

Third-party npm and PyPI dependencies are audited in CI from M1 (R-SEC-03).

## Change log

- 2026-12-10: register created from upstream claims (M0). No dataset cleared.
