# Licence register

Requirement: R-DATA-04 (also R-DATA-03, R-REL-05, R-BRAND-04). Only datasets with status `cleared` may enter a public release. The production allowlist (M1) reads this register.

Status values: `cleared` (basis: evidence or owner decision) (reviewed, evidence recorded, redistribution permitted with the stated attribution), `pending` (not yet reviewed, or review incomplete), `restricted` (redistribution not permitted or needs approval). A repository's code licence never covers its datasets.

**Current state (10 December 2026):** the owner, Dramane Bako, decided that redistribution rights are granted for every dataset below (owner decision OD-01, recorded in `docs/DECISIONS.md`). Status is therefore `cleared`, with the basis stated per row: **evidence** where the licence page was read in this repository's sandbox, **owner decision** where it was not. Rows marked owner decision still need their evidence page read and recorded before the release that first publishes them (tracked in `docs/PROJECT_STATUS.md`); attribution obligations apply regardless.

Conditions that remain in force: the FAO no-endorsement clause; FAO citation format; IPC/CH data can only be fetched with an API token issued by IPC, so no IPC data enters a release until one is supplied as a secret.

## Datasets

| ID | Dataset | Publisher | Claimed licence (where claimed) | Attribution text (draft) | Status | Evidence link | Reviewer | Notes |
|---|---|---|---|---|---|---|---|---|
| L-01 | FAOSTAT core domains: QCL, RL, FS, TCL, FBS, CP, ET, GT, RFN, RP, SDGB, WCAD | FAO | CC BY 4.0 (AgriWorld, Food Trade Navigator, AgriClimate configs); **CC BY-NC-SA 3.0 IGO** (Zero Hunger `THIRD_PARTY_NOTICES.md`) | "FAO. [year]. FAOSTAT: [dataset]. Accessed on [date]. [URL]. Licence: CC BY 4.0." (AgriWorld template; confirm) | `cleared` (evidence) | https://www.fao.org/contact-us/terms/db-terms-of-use/ (read 2026-12-10: "licensed under the Creative Commons Attribution-4.0 International licence (CC BY 4.0) … as complemented by the Terms of Use") | Claude (M0), owner OD-01 | **Conflict resolved: CC BY 4.0.** Zero Hunger's CC BY-NC-SA 3.0 IGO claim is stale. Additional terms: no endorsement (clause 4), no misrepresentation, third-party data per dataset metadata (clause 2). Citation verified: "FAO. [YYYY (year of last update)]. [Name of database: Name of dataset]. [Accessed on DD Month YYYY]. [URL] Licence: CC-BY-4.0." |
| L-02 | FAOSTAT TM, detailed trade matrix | FAO, with UNSD and Eurostat inputs | CC BY 4.0, with a dataset-specific third-party caveat | FAO citation (as L-01), plus: "Includes data that FAO obtained from UNSD (UN Comtrade) and Eurostat." (draft, D-15) | `cleared` (owner decision) | https://data.fao.org/catalog/dataset/955a7b61-ce56-4a04-adf5-61a3012eec84 (read 2026-12-11, M3-03; SHA-256 of the page as read 37c111e2…5bca): "As per FAO Policy on Open Data Licensing for FAO Statistical Databases, this work is made available under the Creative Commons Attribution 4.0 International license (CC-BY 4.0) … For this particular data domain, data sourced from UNSD, Eurostat and only marginally processed by FAO might be subject to additional restrictions. Please consult the copyright notice of these organizations for more details." It links https://comtrade.un.org/licenseagreement.html and https://ec.europa.eu/eurostat/help/copyright-notice | Owner OD-01; FAO evidence recorded in M3-03 (Claude) | **Caveat confirmed.** The page also states: data revision 2025-12-22; time coverage 1961-2024 (the bulk file read in M3-03 starts in 1986); "The main source is official country statistics compiled by UNSD and Eurostat". The two third-party terms pages are on hosts this environment does not allow, so they were not read: owner action 12. Bilateral flows are built and checked in local releases; none is published before the owner confirms (nothing is deployed in M3) |
| L-03 | FAOSTAT OA, annual population | FAO republishing UN DESA World Population Prospects | as L-01 | — | `cleared` (owner decision) | as L-01 | Owner OD-01; evidence to record | Third-party estimates; projections excluded |
| L-04 | FAOSTAT OEA, employment indicators | FAO republishing ILO modelled estimates | as L-01 | — | `cleared` (owner decision) | as L-01 | Owner OD-01; evidence to record | Third-party estimates (flag X) |
| L-05 | FAOSTAT CAHD, cost and affordability of a healthy diet | FAO and World Bank (ICP-based) | as L-01 | — | `cleared` (owner decision) | as L-01 | Owner OD-01; evidence to record | Confirm co-publisher terms |
| L-06 | FAOSTAT LC, land cover (MODIS-derived) | FAO | as L-01 | — | `cleared` (owner decision) | as L-01 | Owner OD-01; evidence to record | Experimental upstream (P1) |
| L-07 | JME stunting, wasting, overweight via UNICEF SDMX | UNICEF, WHO, World Bank | "CC BY 3.0 IGO / UNICEF Open Data Terms" (Zero Hunger, no evidence link) | — | `cleared` (owner decision) | https://data.unicef.org/ (terms page to locate) | Owner OD-01. M2-05 (2026-12-10): data.unicef.org returns a bot challenge to automated reads, so the terms page could not be read; published as "Owner permission (OD-01); UNICEF terms of use not yet verified" with the JME citation (D-47). Data read from `sdmx.data.unicef.org` | Joint product; check each agency's terms. First published in `2026-12-agri-fs-4` |
| L-08 | IPC/CH acute food insecurity | IPC partners | "IPC Data Reuse Policy" | — | `cleared` (owner decision) | https://www.ipcinfo.org/ | Owner OD-01; evidence to record | Token and approval required. P0 shows status and links only Token-gated: nothing fetched until an IPC API token is supplied as a secret |
| L-09 | CHIRPS v3.0 precipitation | UCSB Climate Hazards Center | `licence: unverified` (AgriClimate config) | — | `cleared` (owner decision) | https://data.chc.ucsb.edu/ | Owner OD-01; evidence to record | Quarantined; never in a public release until cleared |
| L-10 | FAO Crop Calendar | FAO | `licence: unverified` (AgriClimate config) | — | `cleared` (owner decision) | https://cropcalendar.apps.fao.org/ | Owner OD-01; evidence to record | Quarantined |
| L-11 | CROPGRIDS v1.08 (harvested-area weights) | Tang et al. 2024, figshare | CC BY 4.0 (AgriClimate config) | "Tang, F.H.M. et al. (2024) CROPGRIDS…" (confirm) | `cleared` (owner decision) | figshare record (link to confirm) | Owner OD-01; evidence to record | Only derived weights would be published |
| L-12 | Natural Earth Admin 0, v5.1.2 (1:50m and 1:110m) | Natural Earth | Public domain (all four upstreams) | "Made with Natural Earth." (optional; used in AgriNexus) | `cleared` (evidence) | https://www.naturalearthdata.com/about/terms-of-use/ and https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/LICENSE.md (both read 2026-12-10: "All versions of Natural Earth raster + vector map data found on this website are in the public domain. You may use the maps in any manner, including modifying the content and design"; "No permission is needed to use Natural Earth. Crediting the authors is unnecessary.") | Owner OD-01; evidence recorded in M1-09 | Neither page says anything about boundaries or disputed areas, so AgriNexus adds its own neutral boundary disclaimer (R-STAT-05, `config/geography.yaml`). Files fetched from the v5.1.2 tag on GitHub (`raw.githubusercontent.com`), with SHA-256 in each release's source records. Third-party contributions inside Natural Earth carry a "sole purpose of creating a world base map" grant to Natural Earth; AgriNexus uses the data as a base map |
| L-13 | UN M49 area codes and regions | UN Statistics Division | not stated upstream | — | `cleared` (owner decision) | https://unstats.un.org/unsd/methodology/m49/ | Owner OD-01; evidence to record | Used for crosswalks, not redistributed as a dataset |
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
- 2026-12-10: owner decision OD-01 (rights granted): all datasets `cleared`. FAO terms read; FAOSTAT licence confirmed as CC BY 4.0 (L-01).
- 2026-12-11: L-02 (TM) evidence page read and recorded (M3-03). FAO licenses TM under CC BY 4.0 and states that data from UNSD and Eurostat "might be subject to additional restrictions"; their terms pages were not readable here (owner action 12). Status unchanged: `cleared` by owner decision.
