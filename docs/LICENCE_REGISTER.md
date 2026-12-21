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
| L-03 | FAOSTAT OA, annual population | FAO republishing UN DESA World Population Prospects | CC BY 3.0 IGO (FAO's OA metadata, E2; WPP 2024, E6; corrected 18 December 2026, D-140) | — | `cleared` (owner decision) | as L-01 | Owner OD-01; evidence to record | Third-party estimates; projections excluded |
| L-04 | FAOSTAT OEA, employment indicators | FAO republishing ILO modelled estimates | as L-01 | — | `cleared` (owner decision) | as L-01 | Owner OD-01; evidence to record | Third-party estimates (flag X) |
| L-05 | FAOSTAT CAHD, cost and affordability of a healthy diet | FAO and World Bank (ICP-based) | as L-01 | — | `cleared` (owner decision) | as L-01 | Owner OD-01; evidence to record | Confirm co-publisher terms |
| L-06 | FAOSTAT LC, land cover (MODIS-derived) | FAO | as L-01 | — | `cleared` (owner decision) | as L-01 | Owner OD-01; FAO catalogue entry read in M4-01 (Claude) | Experimental upstream (P1). FAO's bulk catalogue (`datasets_E.json`, read 2026-12-12) describes LC as compiled "from publicly available Global Land Cover (GLC) maps": MODIS, ESA CCI (UCLouvain), and others. M4-01 registers only the MODIS element (5007), labelled experimental; the third-party GLC terms are part of owner action 1 |
| L-07 | JME stunting, wasting, overweight via UNICEF SDMX | UNICEF, WHO, World Bank | "CC BY 3.0 IGO / UNICEF Open Data Terms" (Zero Hunger, no evidence link) | — | `cleared` (owner decision) | https://data.unicef.org/ (terms page to locate) | Owner OD-01. M2-05 (2026-12-10): data.unicef.org returns a bot challenge to automated reads, so the terms page could not be read; published as "Owner permission (OD-01); UNICEF terms of use not yet verified" with the JME citation (D-47). Data read from `sdmx.data.unicef.org` | Joint product; check each agency's terms. First published in `2026-12-agri-fs-4` |
| L-08 | IPC/CH acute food insecurity | IPC partners | "IPC Data Reuse Policy" | — | `cleared` (owner decision) | https://www.ipcinfo.org/ | Owner OD-01; evidence to record | Token and approval required. P0 shows status and links only Token-gated: nothing fetched until an IPC API token is supplied as a secret |
| L-09 | CHIRPS v3.0 precipitation | UCSB Climate Hazards Center | `licence: unverified` (AgriClimate config) | — | `cleared` (owner decision) | https://data.chc.ucsb.edu/ | Owner OD-01; evidence to record | Quarantined; never in a public release until cleared |
| L-10 | FAO Crop Calendar | FAO | `licence: unverified` (AgriClimate config) | — | `cleared` (owner decision) | https://cropcalendar.apps.fao.org/ | Owner OD-01; evidence to record | Quarantined |
| L-11 | CROPGRIDS v1.08 (harvested-area weights) | Tang et al. 2024, figshare | CC BY 4.0 (AgriClimate config) | "Tang, F.H.M. et al. (2024) CROPGRIDS…" (confirm) | `cleared` (owner decision) | figshare record (link to confirm) | Owner OD-01; evidence to record | Only derived weights would be published |
| L-12 | Natural Earth Admin 0, v5.1.2 (1:50m and 1:110m) | Natural Earth | Public domain (all four upstreams) | "Made with Natural Earth." (optional; used in AgriNexus) | `cleared` (evidence) | https://www.naturalearthdata.com/about/terms-of-use/ and https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/LICENSE.md (both read 2026-12-10: "All versions of Natural Earth raster + vector map data found on this website are in the public domain. You may use the maps in any manner, including modifying the content and design"; "No permission is needed to use Natural Earth. Crediting the authors is unnecessary.") | Owner OD-01; evidence recorded in M1-09 | Neither page says anything about boundaries or disputed areas, so AgriNexus adds its own neutral boundary disclaimer (R-STAT-05, `config/geography.yaml`). Files fetched from the v5.1.2 tag on GitHub (`raw.githubusercontent.com`), with SHA-256 in each release's source records. Third-party contributions inside Natural Earth carry a "sole purpose of creating a world base map" grant to Natural Earth; AgriNexus uses the data as a base map |
| L-13 | UN M49 area codes and regions | UN Statistics Division | not stated upstream | — | `cleared` (owner decision) | https://unstats.un.org/unsd/methodology/m49/ | Owner OD-01; evidence to record | Used for crosswalks, not redistributed as a dataset |
| L-14 | Synthetic fixtures (`fixtures/`) | AgriNexus | Apache-2.0 | "Synthetic test data — not real statistics." | `cleared` for tests only | this repository | M0 | Excluded from production builds by the allowlist (R-REL-05) |

## M6-03 publication review (16 December 2026)

Every source that reaches the `dist/` of the M6 candidate, `2026-12-agri-fs-climate-18`, taken from its manifest (`sources`, `licences`) and its series catalogue (`licence_id`, `citation`), not from this register alone. 334 series. This review reads and records; it changes no status above, and decides no owner action. Rows are named by dataset first so that the build's register parser reads only the table above.

**Verdicts.** "Publish": cleared, nothing open. "Publish with recorded caveat": cleared, but evidence or wording is outstanding. "Exclude": not cleared, or an open restriction.

| Dataset (row; status) | Licence as the app shows it | Attribution the app shows | Vintage (edition; retrieved) | Restriction, third party, or co-publisher | Evidence (read 16 December 2026 unless stated) | Verdict |
|---|---|---|---|---|---|---|
| FAOSTAT core: CP, ET, FBS, FS, GT, QCL, RFN, RL, RP, SDGB, TCL, WCAD (L-01; `cleared`) | CC BY 4.0 | "FAO. [year]. FAOSTAT: [dataset]. Accessed on [date]. [URL]. Licence: CC BY 4.0." | CP 2026-10-20, ET 2026-04-01, FBS 2026-11-23, FS 2026-11-23, GT 2026-11-06, QCL 2025-12-31, RFN 2026-07-30, RL 2026-10-02, RP 2026-07-30, SDGB 2027-02-28, TCL 2026-07-24, WCAD 2026-04-27 (editions as FAO states them); retrieved 12 and 13 December 2026 | FAO's metadata says third-party data "might be subject to additional restrictions" for **CP** (IMF, UNSD, OECD, BCEAO, ECCB, UNCTAD, UNdata, and official statistics websites), **FS** (other entities), **GT** (PRIMAP-hist; the four series shipped are FAO Tier 1 only), **QCL** (Eurostat, OIV), **RFN** (UN Comtrade), and **RP** (Eurostat). No such sentence on ET, FBS, RL, SDGB, TCL, or WCAD | FAO Database Terms (E1); FAOSTAT domain metadata (E2) | Publish with recorded caveat |
| Annual population, OA, from UN DESA (L-03; `cleared`) | CC BY 4.0 (corrected to **CC BY 3.0 IGO** on 18 December 2026 for releases from `-19`; D-140) | FAO citation with "Licence: CC BY 4.0" (now "Licence: CC BY 3.0 IGO"), plus "Estimates from United Nations, Department of Economic and Social Affairs, Population Division: World Population Prospects 2024 and World Urbanization Prospects 2018." Also carried into the 20 per-capita derived series | 2026-03-09; 12 December 2026 | **FAO's OA metadata states CC BY 3.0 IGO, not 4.0**, and that UN DESA data "might be subject to additional restrictions". Projections excluded: total population ends 2023, rural 2018 | FAOSTAT OA metadata (E2); WPP 2024 downloads page: CC BY 3.0 IGO (E6). FAO's catalogue says the domain holds estimates and projections (E3). WUP 2018 terms not yet read | Publish with recorded caveat (**licence wording to correct before launch**) |
| Cost and affordability of a healthy diet, CAHD (L-05; `cleared`) | CC BY 4.0 | FAO citation with "Licence: CC BY 4.0." It does not name the World Bank | 2026-07-21; 12 December 2026 | Produced by FAO "in partnership with" the World Bank's Food Prices for Nutrition; FAO obtains ICP-based data from the World Bank under an agreement. Data from other organisations "might be subject to additional restrictions" | FAOSTAT CAHD metadata (E2); World Bank data catalogue default CC BY 4.0 (E7). Terms specific to the ICP and Food Prices for Nutrition data not yet read | Publish with recorded caveat |
| Land cover, MODIS series only, LC (L-06; `cleared`) | "Owner permission (OD-01); MODIS source terms not yet verified" | FAO citation, plus "The selected estimates are compiled from MODIS land-cover maps." Experimental | 2026-07-17; 13 December 2026 | Third-party land-cover products | FAO's LC metadata states all four source datasets "are distributed openly (CC BY 4.0) by the data producers" (E2). NASA's own pages refuse automated reads (HTTP 403): not yet read | Publish with recorded caveat |
| Child malnutrition estimates, JME (L-07; `cleared`) | "Owner permission (OD-01); UNICEF terms of use not yet verified" | "UNICEF, WHO, and World Bank. Joint Child Malnutrition Estimates (JME). UNICEF SDMX dataflow UNICEF,NUTRITION,1.0. Accessed on [date]. [URL]" | Edition not stated by the API; 12 December 2026 | Joint product of three organisations. **UNICEF's website notice restricts reuse of "UNICEF Internet material" without written permission** (E8); whether it covers this data is not established. WHO's data terms limit use to public health purposes and alteration (E9); whether they cover JME is not established | data.unicef.org terms pages: **HTTP 403 to automated reads, not yet read**; unicef.org/legal (E8); WHO (E9); World Bank (E7) | Publish with recorded caveat (**owner to judge E8 before launch**) |
| Natural Earth boundaries (L-12; `cleared`) | Public domain (Natural Earth) | "Made with Natural Earth." in map captions and the release's geometry record, with the AgriNexus boundary disclaimer (EN and FR) | v5.1.2; 12 December 2026 | None: public domain, credit not required | Natural Earth terms (E10) | Publish |
| UN M49 codes and regions (L-13; `cleared`) | No licence shown; not a separate source in the release | None; this register gives no attribution text | As carried in the FAOSTAT files and `config/trade.yaml` | Used for crosswalks. The UN site's copyright notice reserves rights over its web materials | M49 page and UN terms (E11) | Publish with recorded caveat |

**Excluded, and confirmed absent from `-18`** (no source, licence, or series in the manifest or catalogue; `check:dist` passes on the staged release):

| Dataset (row) | Reason | Verdict |
|---|---|---|
| Detailed trade matrix, TM (L-02) | Open restriction, owner action 12. **Not cleared here** | Exclude |
| IPC/CH (L-08), CHIRPS (L-09), Crop Calendar (L-10), CROPGRIDS (L-11) | Quarantined | Exclude |

L-04 (OEA) is not in `-18` either (owner action 8), and L-14 (synthetic fixtures) may never be.

### Evidence read

All on 16 December 2026. Where a page is not listed, it was not read.

- **E1** https://www.fao.org/contact-us/terms/db-terms-of-use/en/: datasets are CC BY 4.0 "Unless specified otherwise in their metadata or webpage"; third-party data may carry other terms, given in the metadata; citation format as used; no endorsement. **So the current FAO position is CC BY 4.0, not Zero Hunger Explorer's CC BY-NC-SA 3.0 IGO.**
- **E2** `https://www.fao.org/faostat/en/#data/<code>/metadata` for CAHD, CP, ET, FBS, FS, GT, LC, OA, QCL, RFN, RL, RP, SDGB, TCL, and WCAD (read in a browser).
- **E3** https://bulks-faostat.fao.org/production/datasets_E.json: OA "consist of both estimates and projections".
- **E4** https://comtradeplus.un.org/LicenseAgreement and https://uncomtrade.org/docs/policy-on-use-and-re-dissemination/: Comtrade data are for internal use and may not be re-disseminated without UNSD's permission, with exceptions. The old address, comtrade.un.org/licenseagreement.html, answers 404. Evidence for owner action 12.
- **E5** https://ec.europa.eu/eurostat/help/copyright-notice: reuse of statistical data is authorised with acknowledgement; listed exceptions bar commercial reuse of some data, including non-EU countries' data and some trade data. Evidence for owner action 12.
- **E6** https://population.un.org/wpp/downloads: "made available under a Creative Commons license CC BY 3.0 IGO".
- **E7** https://datacatalog.worldbank.org/public-licenses: the World Bank licenses datasets under CC BY 4.0; some carry other labelled licences.
- **E8** https://www.unicef.org/legal: use of "UNICEF Internet material for any purpose" is "prohibited unless prior written permission is obtained". A general website notice, not the data portal's terms.
- **E9** https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions: WHO datasets may be used "for public health purposes", with attribution; alteration beyond style needs written authorisation.
- **E10** https://www.naturalearthdata.com/about/terms-of-use/: public domain.
- **E11** https://unstats.un.org/unsd/methodology/m49/, https://www.un.org/en/about-us/terms-of-use, and https://www.un.org/en/about-us/copyright.

Not read: data.unicef.org terms (403), lpdaac.usgs.gov and earthdata.nasa.gov (403), PRIMAP-hist, OIV, IMF, OECD, BCEAO, ECCB, UNCTAD, UNdata, UNSD's terms for CP, WUP 2018, and the ICP's data terms.

### Wording gaps found, not changed

Changing them needs a rebuild of the release, which is a later decision.

- OA is labelled CC BY 4.0; FAO's OA metadata says CC BY 3.0 IGO. **Corrected 18 December 2026** (owner action 19, D-140): `config/licences.yaml` L-03 now says CC BY 3.0 IGO, from release `-19` on; `-18` keeps the old label.
- CAHD's citation does not name the World Bank.
- No citation mentions the third-party caveats recorded above.
- Image captions carry source, edition, and licence, but not the full citation, so the UN DESA and MODIS sentences are not in images.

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
- 2026-12-16: M6-03 publication review of `2026-12-agri-fs-climate-18` (above). No status changed.
- 2026-12-10: owner decision OD-01 (rights granted): all datasets `cleared`. FAO terms read; FAOSTAT licence confirmed as CC BY 4.0 (L-01).
- 2026-12-11: L-02 (TM) evidence page read and recorded (M3-03). FAO licenses TM under CC BY 4.0 and states that data from UNSD and Eurostat "might be subject to additional restrictions"; their terms pages were not readable here (owner action 12). Status unchanged: `cleared` by owner decision.
- 2026-12-12: M4-01 read FAO's bulk catalogue entries (`datasets_E.json`) for ET (updated 2026-04-01, 590,512 rows; "temperature change with respect to a baseline climatology, corresponding to the period 1951–1980", based on NASA GISS GISTEMP), GT (2026-11-06, 2,498,428 rows; IPCC Tier 1 methods), SDGB (2027-02-28, 483,155 rows; FAO as custodian agency of its SDG indicators), and LC (2026-07-17, 213,582 rows; compiled from third-party GLC maps). The row counts match the archives read. The catalogue carries no licence field, so ET, GT, and SDGB rest on the FAO database terms recorded for L-01 (CC BY 4.0); FAO's per-dataset catalogue pages for them were not found here and stay under owner action 1. Statuses unchanged: `cleared`.
- 2026-12-11: L-02 (TM) given a name and citation in `config/licences.yaml` (M3-04, D-95): "CC BY 4.0 (FAO); UNSD and Eurostat terms not yet verified", with the third-party sentence in its citation. Trade rows are in local releases only; owner action 12 is still open before any public release carries them.
- 2026-12-21: release `2026-12-faostat-ne-21` (D-142) excludes the UNICEF SDMX feed (L-07) until UNICEF answers: the release holds FAOSTAT domains (L-01 to L-06) and Natural Earth (L-12) only, and `scripts/check-dist.mjs` refuses any other source. L-07's status is unchanged. The FAOSTAT FS series that FAO compiles from JME (for example `faostat.fs.210250.6132`) stay under L-01 by owner decision: FAO publishes them in FAOSTAT under its own terms, and their citations name FAOSTAT as publisher. Releases `-19` and `-20` carry L-07 data and are withdrawn (set back to draft, D-143).
- 2026-12-21: the FAOSTAT API (`https://faostatservices.fao.org/api/v1/`, with the owner's developer credentials) is an added **retrieval route** for L-01 to L-06, under the same FAO statistical database Terms of Use (https://www.fao.org/contact-us/terms/db-terms-of-use/en/). No status changed; the bulk archives remain the reference input (ADR 0007, D-145).
