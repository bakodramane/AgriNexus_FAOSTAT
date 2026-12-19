# Pre-launch owner checklist (M6-08)

Compiled 17 December 2026 for the local candidate `2026-12-agri-fs-climate-18` (`-18`). **This checklist collects decisions; it makes none.** It closes no owner action, changes no licence label, renames nothing, and changes no app behaviour. The owner answers in the "Owner response" lines (or in the pull request). Acting on an answer is follow-up work, retested and, where it says so, rebuilt.

**State today.** `-18` is a local candidate with no bilateral TM. It has not been approved for publication. Nothing is deployed, no GitHub Release exists, and no workflow has been dispatched. On 17 December 2026 the owner completed the Pages setup (entry 16, setup part) and branch protection (entry 6). Owner actions 1, 4, and 8 to 21 are open (`PROJECT_STATUS.md`, "Owner actions (open)").

**How to read the "Blocks launch" column.** It follows the wording already recorded in the plan, the status file, the register, or the build brief, and the entry quotes it. It is not a new ruling. Where nothing records a blocker, it says "No", and the owner may rule otherwise.

**Legal questions.** Entries 19, 10, 18, 1, and 12 are the rights questions. On 18 December 2026 the owner decided 19, 10, 18, and 1 (D-140); 12 stays open and blocks only a release with bilateral trade.

**Rebuild rule.** The release builder refuses different content under an existing release id (owner action 7). So any answer that changes data, series, citations, licence labels, or catalogue wording needs a **new release id**, not an edit of `-18`. An answer that changes only application copy or code needs a new `dist/` build, and `-18`'s data stays as it is. Every answer that changes anything also needs the checks it names, rerun.

**Evidence dates.** Source pages were read on 16 December 2026 (M6-03) unless an entry says otherwise. The one page read for this checklist is FAO's live domain catalogue, on 17 December 2026 (entry F-1). Evidence labels E1 to E11 are those of the M6-03 review in `LICENCE_REGISTER.md`.

## Summary

| # | Item | Blocks launch | Status |
|---|---|---|---|
| 19 | OA licence label: CC BY 4.0 in the app, CC BY 3.0 IGO in FAO's metadata | Yes | decided 18 December 2026: correct (done from `-19`) |
| 10 | UNICEF and WHO terms for JME (child malnutrition) | Yes | decided 18 December 2026: keep as is |
| 18 | Third-party caveats on FAOSTAT domains CP, FS, GT, QCL, RFN, RP, CAHD | Yes | decided 18 December 2026: publish as is |
| 1 | Evidence still unread for cleared datasets (and image captions) | Yes | decided 18 December 2026: accept as recorded |
| N-1 | Product and repository name: "FAOSTAT" beyond the descriptive subtitle | Yes | decided 18 December 2026: keep as is (D-12) |
| 13 | "Build with FAOSTAT" hub and recipe naming | Yes | decided 18 December 2026: confirm as is |
| 15 | Manual accessibility pass (screen reader, phone) | Yes | decided 18 December 2026: the owner runs it with the script; results awaited |
| 16 | Pages setup and deployment approval | Yes | setup done 17 December 2026; deployment approval awaiting owner |
| 20 | First data-release run (dry run, then a draft) | Yes | dry run done 17 December 2026; drafts `-19` and `-20` created and checked 19 December 2026; publication awaiting owner |
| 12 | TM third-party terms; whether bilateral trade can ship | No for `-18`; yes for any release with bilateral flows | awaiting owner |
| F-1 | SDGB citation reads "FAO. 2027" (M6-07 finding) | No | awaiting owner |
| F-2 | Register status "experimental" on 326 of 334 series (M6-07 finding) | No | awaiting owner |
| 4 | Flag F policy (D-09, D-111) and manual-only refreshes (D-14) | No | awaiting owner |
| 6 | Branch protection on `main` | No | done 17 December 2026 |
| 8 | OEA projection start year | No | decided 18 December 2026: leave OEA out until a later task |
| 9 | FIES confidence level | No | awaiting owner |
| 14 | Preset 5 default: 25 % or 100 % | No | awaiting owner |
| 17 | Local path in git history | No | awaiting owner |
| 21 | Repository "About" text | No | awaiting owner |
| 11 | GPU measurement review | No | awaiting owner |
| 2 | IPC/CH token (P1) | No (later) | awaiting owner |
| 3 | Later hosts (M7) | No (later) | awaiting owner |
| 5 | Toolchain note (optional) | No (later) | awaiting owner |
| 7 | Delete an old local release (if present) | No (later) | awaiting owner |

**Nine launch blockers**, by recorded wording: 19, 10, 18, 1, N-1, 13, 15, 16, 20. "N-1", "F-1", and "F-2" are labels for this checklist, not new owner actions (no action 22 or above was added; the naming question was already an owner checkpoint in `CLAUDE.md`, and both findings are in the M6-07 status section).

Tasks that wait on these: M6-09 (deploy workflow and runbook) depends on M6-08 in the plan; its own STOP is before enabling Pages or creating an environment. M6-10 waits on 16 and on the owner's approval to deploy; its setup step 1 is to review this checklist. M6-11 waits on 15 and on any gate exception the owner accepts (`IMPLEMENTATION_PLAN.md`, rows M6-08 to M6-11 and "Owner Pages setup").

---

# Part A. Launch blockers

## 19. OA licence label

**Question.** The app and its exports label annual population (OA) data CC BY 4.0. FAO's OA metadata says CC BY 3.0 IGO. Should the label be corrected?

**What the candidate does today.** `config/licences.yaml`, row L-03: `licence: CC BY 4.0`, and a citation ending "Licence: CC BY 4.0. Estimates from United Nations, Department of Economic and Social Affairs, Population Division: World Population Prospects 2024 and World Urbanization Prospects 2018." It appears in the catalogue, in exports, and on OA's 2 series and the 20 per-capita derived series that carry it (`LICENCE_REGISTER.md`, M6-03 review, OA row).

**Options.**
- **Correct the label to the wording FAO's metadata gives.** Edit `config/licences.yaml` (L-03) and rebuild under a **new release id**. Rerun: `pytest pipeline/tests`, `npm run check:dist`, `tests/e2e/attribution.spec.ts` and `real-release` on the new release, the security scan, and `agrinexus release-diff` against `-18`. Search the READMEs, guides, and `LICENCE_REGISTER.md` for the old label; any that name it change in the same pull request.
- **Leave the label as it is,** with the owner accepting the mismatch. `-18` is unchanged; the register keeps the note.
- **Another wording**, which the owner specifies.

**Evidence.** `LICENCE_REGISTER.md`, M6-03 review, OA row and "Wording gaps found, not changed". E2: FAOSTAT OA metadata, read 16 December 2026 (CC BY 3.0 IGO; UN DESA data "might be subject to additional restrictions"). E6: WPP 2024 downloads page (CC BY 3.0 IGO). E3: FAO's catalogue says OA holds estimates and projections; projections are excluded from `-18`.

**Recorded wording.** Owner action 19: "Approve correcting `config/licences.yaml`, which needs a rebuild." (`PROJECT_STATUS.md`). This is the recorded proposal; nothing else is recommended here.

**Blocks.** Launch: yes. Action 19 reads "before public release". Gate: `G-SEC-08` (reviewed, open for the owner). Also M6-10.

**Owner response:** a. Correct the label. Done in `config/licences.yaml` (L-03: CC BY 3.0 IGO) for releases from `-19` on; `-18` is unchanged (D-140).  Date: 18 December 2026

## 10. UNICEF and WHO terms for JME

**Question.** The JME child malnutrition estimates are published under the owner's permission (OD-01), labelled "UNICEF terms of use not yet verified". The terms could not be read, and the two notices that were read may bear on them. Does JME stay in the first release as it is?

**What the candidate does today.** `config/licences.yaml`, row L-07: `licence: Owner permission (OD-01); UNICEF terms of use not yet verified`; the citation is "UNICEF, WHO, and World Bank. Joint Child Malnutrition Estimates (JME). UNICEF SDMX dataflow {dataflow}. Accessed on {accessed}. {url}". `config/releases/2026-12-agri-fs-climate-18.yaml` takes it in with `sdmx_sources: [unicef_jme]`. In `-18`'s catalogue, 3 series have domain NUTRITION.

**Options.**
- **Keep JME as it is.** No change to `-18`. The owner accepts that the data portal's terms stay unread and that E8 and E9 below may or may not apply.
- **Replace the wording after the owner supplies the terms** (a saved copy of the data.unicef.org terms page, which answers 403 to automated reads). Edit `config/licences.yaml` (L-07) and the source citation, and rebuild under a **new release id**, with the same checks as entry 19.
- **Leave JME out of the first release.** Remove `sdmx_sources` and the JME series from the release config, and rebuild under a **new release id**. Search first for what depends on JME: the food-security views, the Story presets that use it, the catalogue's supplementary section, `G-FS-04`'s provenance test, the READMEs' and guides' counts, and the screenshots (all taken from `-18`; `docs/screenshots/`). Rerun `npm test`, the e2e suites, `check:dist`, and regenerate counts and screenshots if the owner wants the documents to match.

**Evidence.** `LICENCE_REGISTER.md`, row L-07 and the M6-03 JME row. E8: https://www.unicef.org/legal, read 16 December 2026: use of "UNICEF Internet material for any purpose" is "prohibited unless prior written permission is obtained"; a general website notice, and whether it covers data from the SDMX API is not established. E9: WHO's data terms, read 16 December 2026: use "for public health purposes" with attribution; alteration beyond style needs written authorisation; whether they cover JME is not established. data.unicef.org terms: HTTP 403 on 10 and 16 December 2026, unread. D-47.

**Recorded wording.** Owner action 10: "Decide whether JME stays in the first release." No recommendation is recorded.

**Blocks.** Launch: yes (the register's M6-03 review says "owner to judge E8 before launch"). Gate `G-SEC-08`.

**Owner response:** a. Keep JME as it is (D-140).  Date: 18 December 2026

## 18. Third-party caveats on FAOSTAT domains

**Question.** FAO's metadata for CP, FS, GT, QCL, RFN, RP, and CAHD says third-party data "might be subject to additional restrictions", the same form of words that holds TM back (entry 12). `-18` carries these domains and no citation mentions the caveat. Do they publish as they are, with an added note, or wait for the third parties' terms?

**What the candidate does today.** All FAOSTAT domains use the L-01 citation template in `config/licences.yaml` ("FAO. {year}. FAOSTAT: {dataset}. Accessed on {accessed}. {url}. Licence: CC BY 4.0."), with no third-party sentence. `-18` has, by the catalogue's domain field: QCL 109 series, FS 17, CAHD 9, RFN 4, CP 3, RP 2, and GT 4 (the four shipped are FAO Tier 1 only, per the register). TCL (94), FBS (63), RL (12), WCAD (6), ET, SDGB, and LC (2) are not in the list: FAO's metadata has no such sentence for ET, FBS, RL, SDGB, TCL, or WCAD.

**Options.**
- **Publish as they are.** No change. The owner accepts the caveat as recorded.
- **Add a note.** Either to the citation templates (`config/licences.yaml`, a **new release id**) or to application copy (EN and FR messages, `src/i18n/messages/`; a new `dist/`, data unchanged). Rerun the i18n parity tests, `tests/e2e/attribution.spec.ts`, `check:dist`; a citation change also needs the entry 19 checks.
- **Hold domains back** until the third parties' terms are read. Remove the domains from the release config and rebuild under a **new release id**. QCL alone is 109 series, and the agriculture module, many derived series, and most examples use it; the change would be large and would need the full test and screenshot pass again.

**Evidence.** `LICENCE_REGISTER.md`, M6-03 review, FAOSTAT core row (third parties named: IMF, UNSD, OECD, BCEAO, ECCB, UNCTAD, UNdata for CP; Eurostat and OIV for QCL; UN Comtrade for RFN; Eurostat for RP; PRIMAP-hist for GT). E1: FAO Database Terms of Use, read 16 December 2026 (CC BY 4.0 unless the metadata says otherwise; third-party data may carry other terms, given in the metadata). E2: FAOSTAT metadata pages, read 16 December 2026. The third parties' own terms (PRIMAP-hist, OIV, IMF, OECD, BCEAO, ECCB, UNCTAD, UNdata, UNSD for CP) were not read.

**Recorded wording.** Owner action 18: "Decide whether they publish as they are, with an added note, or wait for the third parties' terms to be read." No recommendation is recorded.

**Blocks.** Launch: yes ("before public release"). Gate `G-SEC-08`.

**Owner response:** a. Publish as they are (D-140).  Date: 18 December 2026

## 1. Evidence still unread for cleared datasets

**Question.** Rows L-03 to L-11 and L-13 are cleared by the owner's decision (OD-01); their evidence pages were to be read before the release that first publishes each. Which unread evidence does the owner accept, supply, or act on?

**What the candidate does today.** The register keeps every status as it was. The wording the app shows is the config's: L-06 "Owner permission (OD-01); MODIS source terms not yet verified" and L-07 as in entry 10 (`config/licences.yaml`).

**Items still open** (from M6-03; `PROJECT_STATUS.md`, "For the M6-08 launch checklist"; the first three also belong to entries 10, 18, and 19):
1. CAHD's citation does not name the World Bank, and the ICP data terms are unread.
2. MODIS terms on NASA and USGS pages are unread (403). FAO states that the producers distribute the four land-cover sources under CC BY 4.0. The app still says "not yet verified".
3. WUP 2018 terms are unread. The UN site reserves rights over its web materials, including the M49 pages (used for crosswalks, not redistributed as a dataset).
4. FAO's per-dataset catalogue pages for ET, GT, SDGB, and LC are unread.
5. Image captions carry source, edition, and licence but not the full citation, so the UN DESA (OA) and MODIS sentences are not in exported images.

**Options** (per item; the owner may answer per item).
- **Accept as recorded.** No change.
- **Supply evidence.** The owner saves the page (for example the NASA or USGS terms) into the notes folder or the pull request; an agent records it in the register. A register note alone changes no release. A change to a label (for example the MODIS wording) is a config edit and a **new release id**.
- **Change citation wording** (item 1) in `config/licences.yaml`: a **new release id**.
- **Change the image caption** (item 5) in `src/ui/captionMeta.ts` and the `exportImage.caption.*` messages (EN and FR): application change only; rerun the export unit and e2e tests (`share-reproduce-export.spec.ts`, `attribution.spec.ts`).

**Evidence.** `LICENCE_REGISTER.md`, "Evidence read" (E1 to E11) and "Not read"; owner action 1 text in `PROJECT_STATUS.md`; `docs/DECISIONS.md` OD-01.

**Recorded wording.** "Rows L-03 to L-11 and L-13 ... are cleared by owner decision; their evidence pages will be read and recorded before the release that first publishes each dataset." (action 1). No recommendation.

**Blocks.** Launch: yes, by that wording, since `-18` would be the first release to publish them. Gate `G-SEC-08`.

**Owner response:** a. Accept as recorded (D-140).  Date: 18 December 2026

## N-1. Product and repository name

**Question.** Does the name "AgriNexus_FAOSTAT" for the repository, and the use of "FAOSTAT" in the product's title and subtitle, need clearance from FAO? `CLAUDE.md` makes any decision beyond the descriptive subtitle an owner checkpoint. (The hub name is entry 13.)

**What the candidate does today.** Product name: AgriNexus. "FAOSTAT" appears in the repository name `AgriNexus_FAOSTAT` (and so in the Pages path `/AgriNexus_FAOSTAT/`, ADR 0003); in the README title "AgriNexus: Exploring the Power of FAOSTAT Data" (`README.md`, `README.fr.md`); in the page title in `index.html`; in the description in `package.json` and `index.html`; and in `CITATION.cff`. The bilingual independent-project disclaimer, naming the developer, is shown; no FAO or UN logos or colours are used (`BRANDING_REVIEW.md`).

**Options.**
- **Keep as is** (D-12 stands). No change.
- **Change the title or subtitle wording only.** Edit `index.html`, the READMEs, `CITATION.cff`, `package.json`, the EN and FR messages that repeat the title, and `docs/BRANDING_REVIEW.md`. Application and documents only; data is unchanged. Rerun `npm test` (i18n parity), `faostat-showcase.spec.ts`, `check:dist`; retake the screenshots if the title shows in them.
- **Rename the repository.** An owner action on GitHub. It changes the Pages base path (ADR 0003, `AGRINEXUS_BASE`), every link and citation URL that names the repository, `CITATION.cff`, and any workflow or doc that mentions the path; the app and pipeline tests that read the path need rerunning, and old links rely on GitHub's redirect.

**Evidence.** D-12 (10 December 2026): the FAO terms forbid implying FAO participation, sponsorship, approval, or endorsement (clause 4) and require the FAO citation format; no separate naming clause was found on that page; "Revisit before the first public release if FAO naming guidance is found". R-BRAND-04 (`BUILD_BRIEF.md`): "Dataset reuse permission does not by itself grant permission to use an institutional name." E1, FAO Database Terms of Use, read 16 December 2026. No FAO naming-guidance document is recorded as read. `BRANDING_REVIEW.md` records R-BRAND-04 as "Not changed by this task".

**Recorded wording.** D-12: "Keep 'FAOSTAT' in the repository name and descriptive subtitle for now (owner decision)", mitigated by the disclaimer. No other recommendation.

**Blocks.** Launch: yes. R-BRAND-04 asks for the check and its record "before the first public release", and D-12 says "for now". Gate `G-FS-05` (branding review recorded; passed with this open).

**Owner response:** a. Keep as is (D-12) (D-140).  Date: 18 December 2026

## 13. "Build with FAOSTAT" hub and recipe names

**Question.** Is the descriptive use of "FAOSTAT" in the hub name, the navigation label, and the recipe titles, with the non-endorsement wording, acceptable, or should it have another title?

**What the candidate does today.** `src/i18n/messages/en.ts` (`modules.build`): "Build with FAOSTAT"; the French file: "Construire avec FAOSTAT". The same name is the hub heading and appears in the recipe folders' READMEs (`recipes/`). The non-endorsement banners sit beside it (`BRANDING_REVIEW.md` sections 4 and 5).

**Options.**
- **Confirm as is.** No change.
- **Name an alternative title.** Edit the EN and FR messages, the recipe READMEs, the user guides, and `BRANDING_REVIEW.md`. Application and documents only; `-18`'s data is unchanged. Rerun `tests/unit/core/build.test.ts`, the i18n tests, `build.spec.ts`, `faostat-showcase.spec.ts`, and retake any screenshot that shows the label. The route name and URL (`#/build`) are separate from the label; check that the e2e specs that find it by label still pass.

**Evidence.** `BRANDING_REVIEW.md` section 6; D-12; D-122 (4); D-130; R-BRAND-01 and R-BRAND-03.

**Recorded wording.** "Confirm that descriptive use of 'FAOSTAT' in the 'Build with FAOSTAT' hub name ... is acceptable, or specify an alternative title before public release" (action 13).

**Blocks.** Launch: yes, by "non-blocking until M6 public release". Gate `G-FS-05`.

**Owner response:** a. Confirm as is (D-140).  Date: 18 December 2026

## 15. Manual accessibility pass

**Question.** The automated accessibility checks pass; the manual part (screen reader, physical phone) needs the owner. Run it, or accept a documented exception?

**What the candidate does today.** Automated results are recorded in `docs/ACCESSIBILITY_REVIEW.md` (M6-04) and `tests/e2e/a11y-m6.spec.ts`. "Manual results" there reads "Pending (owner action 15)". The script is `docs/a11y/MANUAL_REVIEW_SCRIPT.md` (with `vite.review.config.mjs` for an HTTPS preview on a phone). `ACCEPTANCE_GATES.md` section 6: "automated: pass; manual: pending owner action 15". **The Accessibility gate is not passed** (D-136; M6-04 status).

**Options.**
- **Run the pass** (NVDA with Firefox; VoiceOver if available; a physical phone at 360 px and 200 % text) and record the results in `ACCESSIBILITY_REVIEW.md`. Any failure becomes an app fix, retested (`a11y-m6`, the module e2e suites), with a new `dist/`; data is not rebuilt.
- **Accept an exception**, in writing, for the whole pass or for part of it (for example no VoiceOver). It is recorded with its date and scope; the gate then reads "owner-accepted exception".

**Evidence.** `ACCESSIBILITY_REVIEW.md` (the criteria table marks "Manual pending" on rows 1.1.1, 1.4.4, 2.1.1, 2.5.1, 2.5.7, 3.1.1, 3.1.2, 4.1.3). BUILD_BRIEF section 12, Accessibility gate. M6-04 status in `PROJECT_STATUS.md`.

**Recorded wording.** "Do not mark the Accessibility gate passed without the manual evidence or an explicit owner-accepted exception" (action 15). No other recommendation.

**Blocks.** Launch: yes ("before public release"). Gate: Accessibility. M6-11 (it asks the owner to accept any gate exception).

**Owner response:** a. Run it with the script (`docs/a11y/MANUAL_REVIEW_SCRIPT.md`); results to be recorded in `ACCESSIBILITY_REVIEW.md` (D-140).  Date: 18 December 2026

## 16. Pages setup and deployment approval

**Question.** After the deploy workflow's dry run (M6-09), will the owner complete the Pages setup and approve one exact deployment, and then the rollback exercise?

**What the candidate does today.** Nothing is configured on GitHub. `.github/workflows/deploy.yml` and `docs/DEPLOYMENT.md` exist (M6-09) and have never been run there. `docs/IMPLEMENTATION_PLAN.md`, "Owner Pages setup", lists the steps: review this checklist, the rights register, the candidate checksum, the `check:dist` result, and the open gates, and approve the exact release asset; set the GitHub Actions source; create the protected `github-pages` environment with a named reviewer; confirm the path `/AgriNexus_FAOSTAT/`, the asset id and checksum, and the rollback asset; then approve one `workflow_dispatch` deployment.

**Options.**
- **Do the setup after M6-09 passes**, as planned. M6-10 then deploys, runs the live smoke checks, and demonstrates rollback.
- **Choose other hosting.** Billable infrastructure or a change of hosting is an owner checkpoint (`CLAUDE.md`); BUILD_BRIEF 10.2 asks for an analysis of cost, CORS, security, and licensing first.
- **Defer deployment.** M6-10 then records "not deployed" and keeps the Deployment gate open unless the owner accepts a documented exception.
- **A different repository name** (entry N-1) changes the base path and must be settled before the setup.

**Evidence.** `IMPLEMENTATION_PLAN.md` rows M6-09 to M6-11; BUILD_BRIEF 10.1 and 10.2; ADR 0003; action 16. `docs/PERFORMANCE.md`, "M6-05": 481.66 MB staged for Pages (2,601 files), under the 750 MB and 1 GB figures the plan names.

**Recorded wording.** Action 16 and the plan: the setup is "after the deployment dry run" and needs no agent action until approval. No recommendation.

**Blocks.** Launch: yes. M6-10 and the Deployment gate. Not M6-09's dry run.

**Owner response:** setup done: Pages source GitHub Actions; `github-pages` environment with the owner as required reviewer, `main` only, no administrator bypass, no secrets (owner's report; not readable by an agent). The deployment approval and rollback remain open.  Date: 17 December 2026

## 20. First data-release run

**Question.** Will the owner run the `data-release` workflow once as a dry run, and then approve a first real run, which creates a draft release?

**What the candidate does today.** `.github/workflows/data-release.yml` exists (M6-06) and has never been dispatched; no `data-*` release exists. `docs/RELEASING.md` is the procedure. A local dry run on `-18`'s cached inputs gave a package of 32,101,037 bytes (SHA-256 `bc5acf89b66bdd73f8e9a7e46c95256a27d1a8acf68f39a7780228042980954f`) in 55 minutes, peak memory 7.8 GB (`PROJECT_STATUS.md`, M6-06). Runner assessment from published limits, not run on a runner.

**Options.**
- **Dry run first, then decide on the real run.** The dry run answers what is unknown: whether the publishers' hosts serve the runner, fetch time, and runner speed. The real run needs `main` and creates only a draft.
- **Accept the visibility rule before a real run.** The repository is public, so any signed-in GitHub user can download the data package from the run for up to one day (D-138).
- **Not now.** There is then no approved release asset for M6-09 and M6-10 to fetch.

A run builds from inputs fetched that day. Its output is not shown to be byte-identical to the local `-18` (M6-06 "Not run": a second real-data build to prove it; fixtures only). If the publishers' files have changed, the run yields different data and a release id the owner should choose before approving (the config names the id).

**Evidence.** `RELEASING.md`; D-138; `PROJECT_STATUS.md` M6-06. Action 20.

**Recorded wording.** "Approve the first real run ... only after [the dry run]." Open items that RELEASING.md lists before publishing a draft: actions 8, 10, 12, 18, and 19.

**Blocks.** Launch: yes (no approved asset otherwise). M6-09 live use and M6-10. Not the M6-09 dry run.

**Owner response:** dry run dispatched on `main` for `-19` (run 50174758089): every step passed; 334 series and 2,823,210 observations, as `-18`; package SHA-256 `afa4645d…6f1e` (`PROJECT_STATUS.md`, "First data-release dry run on GitHub"). The real run and publication remain open.  Date: 17 December 2026

**Owner response (D-138 visibility):** accepted: the package may be downloadable by signed-in GitHub users for up to one day during a real run (D-141).  Date: 18 December 2026

**Owner response (real run):** dispatched on `main` for `-19`; run 50498929158 created the draft `data-2026-12-agri-fs-climate-19`, package SHA-256 `2078730143fec078f3c4b401bc73e1eca7bd85e7f6809d47e6a7d18172c86ca4` (`PROJECT_STATUS.md`, "First real data-release run"). Two earlier attempts created nothing (an input typo; a packaging bug fixed by PR 84). Run 50506131007 created the draft `data-2026-12-agri-fs-climate-20`, package SHA-256 `a1dd97bb816e450503d0daa41dffbc5a5c8b2ef423cf2cdd2da5e631f31e08d3`, with the same data as `-19`. Publication of both drafts (`-19` first) remains open.  Date: 19 December 2026

---

# Part B. Pre-launch items that do not block

## 12. TM third-party terms (whether bilateral trade can ever ship)

**Question.** FAO's TM page says data from UNSD and Eurostat "might be subject to additional restrictions". Does the owner's permission (OD-01) cover TM with that caveat, or are the two terms to be read first? Until then bilateral flows stay out of public releases.

**What the candidate does today.** `-18` has no TM. The gate is `config/publish-allowlist.json` (`local_only_licences`, `local_only_domains`, `local_only_paths`) enforced by `scripts/check-dist.mjs` (D-123). `-17` (M5's release of record) carries TM and is local only. Without TM, the app shows "no partner data for this commodity" and the owner-action-12 notice (D-133; `G-FS-02`). `domains.json` shows TM as "Restricted or pending verification".

**Options.**
- **Keep TM out.** `-18` is as it is; bilateral views stay degraded.
- **Confirm OD-01 covers TM with the caveat.** Follow-up (D-123): re-add the two bilateral paths to `files` in `config/publish-allowlist.json`, clear `local_only_licences`, `local_only_domains`, and the JSON entries in `local_only_paths` (partner CSVs stay excluded permanently); build a release with TM under a **new release id**; rerun `check-dist` tests, e2e (`trade`, `real-release`, `gallery`, `stories`), the TM reconciliation, and size and performance budgets; review `LICENCE_REGISTER.md` L-02 wording and `config/licences.yaml` (L-02 label "UNSD and Eurostat terms not yet verified").
- **Allow the two hosts** so the terms can be read and recorded here (they were not allowed in the sandbox).

**Evidence.** `LICENCE_REGISTER.md` L-02; E4: UN Comtrade's licence (https://comtradeplus.un.org/LicenseAgreement) and re-dissemination policy, read 16 December 2026: data for internal use, not to be re-disseminated without UNSD's permission, with exceptions; the old address answers 404. E5: https://ec.europa.eu/eurostat/help/copyright-notice, read 16 December 2026: reuse authorised with acknowledgement, with listed exceptions that bar commercial reuse of some data. The status file records TM as not cleared by the M6-03 read. D-15, D-123.

**Recorded wording.** Action 12: "Either confirm that OD-01 covers TM with this caveat, or allow those two hosts so the terms can be read and recorded." No recommendation.

**Blocks.** `-18`: no (it excludes TM). Any release with bilateral flows: yes. M6-03's STOP is already satisfied by the exclusion.

**Owner response:** ______________________  Date: ____________

## F-1. SDGB citation reads "FAO. 2027" (M6-07 finding)

**Question.** The citation for the three SDGB series says "FAO. 2027. FAOSTAT: SDG Indicators ... Accessed on 13 December 2026". A 2027 year is later than the access date. Is that acceptable, or should the citation year change?

**What the candidate does today.** The citation is built as the L-01 template with `year` taken from the edition's first four characters. **Trace** (nothing was changed to follow it):
1. **Source field.** FAO's domain catalogue `datasets_E.json`, key `DateUpdate`, parsed in `pipeline/src/agrinexus/faostat.py:95` and stored in the receipt as `catalogue_date_update` (`faostat.py:481`).
2. **Value.** For SDGB the catalogue says `2027-02-28T00:00:00`. This was recorded on 12 December 2026 (`docs/registry/2026-12-12-verification-climate.json`, lines 22 to 23, version `2027-02-28_84fd5e0f30cd`; `config/sources.yaml`, the SDGB comment, which also notes the file was last modified 9 December 2026), and **read again live on 17 December 2026** from https://bulks-faostat.fao.org/production/datasets_E.json: `SDGB 2027-02-28T00:00:00`. The same read gave CP 2026-10-20, FBS 2026-11-23, QCL 2025-12-31.
3. **Code path.** `pipeline/src/agrinexus/inputs.py:92` sets `edition = catalogue_date_update[:10]`; line 99 sets `year=edition[:4]` for the template `FAO. {year}. FAOSTAT: {dataset}. Accessed on {accessed}. {url}. Licence: CC BY 4.0.` (`config/licences.yaml:9`). The release's `source-releases.json` carries `edition: 2027-02-28` and `retrieval_utc: 2026-12-13T17:41:55Z`; `catalogue/series.json` carries the citation.

**Finding.** It is not a code fault. The code copies FAO's catalogue date faithfully; FAO's own catalogue dates this edition 28 February 2027, later than the retrieval date, and still did so on 17 December 2026. Whether FAO means a planned edition or an error is not established by anything read. The year in the citation template is the edition's year, as FAO's citation format uses (E1).

**Options.**
- **Keep it.** The publisher's date is shown as published; no change. Optionally record the explanation in `LICENCE_REGISTER.md`.
- **Use a different year for the citation** (for example the retrieval year or the file's last-modified date of 9 December 2026). That is a code and config change in the pipeline (`inputs.py`, possibly a per-domain override in `config/sources.yaml`), tests in `pipeline/tests`, and a **new release id**. It departs from FAO's citation format, which the terms require (E1, D-12), so it should be checked against that.
- **Ask FAO** what the date means, then decide.

**Evidence.** As above. `PROJECT_STATUS.md`, M6-07, "Found, not fixed" 2.

**Recorded wording.** None beyond the finding.

**Blocks.** Nothing recorded. It is a citation-honesty question (priority 2 in `CLAUDE.md`), so it is listed here for the owner to rule on.

**Owner response:** ______________________  Date: ____________

## F-2. Register status "experimental" (M6-07 finding)

**Question.** 326 of `-18`'s 334 series carry the register status "experimental", and the app shows that label widely. Is that the meaning the owner intends?

**What the candidate does today.**
- **Count.** In `-18`'s `catalogue/series.json`: 326 `experimental`, 8 `stable` (ET 1, GT 4, SDGB 3). By domain, `experimental` is QCL 109, TCL 94, FBS 63, FS 17, RL 12, CAHD 9, WCAD 6, RFN 4, CP 3, NUTRITION 3, LC 2, OA 2, RP 2.
- **Where it is set.** `release_defaults: status: experimental` at the head of each series file in `config/series/` (for example `faostat-qcl.yaml:26`); the ET, GT, and SDGB files set `status: stable` there instead (`faostat-et.yaml:30`, `faostat-gt.yaml:30`, `faostat-sdgb.yaml:27`). The schema allows `stable`, `experimental`, `deprecated` (`schemas/series.schema.json`, `pipeline/src/agrinexus/contracts.py:115`) and defines no meaning for them. No decision or requirement found defines it for the series that are not climate or land cover (the M4 decisions D-118 and D-120 name MODIS land cover as experimental; BUILD_BRIEF requires experimental data to be visibly labelled).
- **What it controls.** It does not control rankings: that is `rank_eligible` (`src/ui/indicator/change.ts:170`; `SeriesDetail.tsx:178`), which is false for 9 series (`faostat.cp.23013.6125`, two LC, six WCAD) and true for the other 325, including 317 experimental ones.
- **What readers see labelled "Experimental".** An "Experimental" badge on catalogue cards and series detail (`CatalogueModule.tsx:520`, `SeriesDetail.tsx:76`, text `stories.badges.experimental`); an "Experimental only" catalogue filter (`filter.ts:169`); a "(experimental)" suffix on labels in Climate, Compare, Scatter, and profile pickers (`IndicatorView.tsx:156-159`, `ScatterView.tsx:73`, `ProfileRegional.tsx:133`); notices in the scatter, split map, Climate, and Reproduce panel; and, in exported images, a caption line "Experimental product (not rank-eligible; interpret with caution)" (`captionMeta.ts:107`, `exportImage.caption.experimental`, `en.ts:1542`), shown for any experimental series. The suffix and notices in Climate, Compare, and Split Maps are limited by module to climate in several places; the badge, filter, caption, and Reproduce panel are not. I read this from code; I did not click through each view in the build.
- **Caption fixed.** The export caption now keys its ranking claim on `rank_eligible`, not `status` ([PR 75](https://github.com/bakodramane/AgriNexus_FAOSTAT/pull/75)). "Experimental product: interpret with caution." follows `status`; a separate "Not rank-eligible: excluded from rankings in AgriNexus." appears only for a series with `rank_eligible: false`. The mismatch below was true of the candidate before this fix.
- **A mismatch to know about.** Because the caption keys on `status`, an exported image of a rank-eligible experimental series (for example QCL production) is captioned "not rank-eligible" although it can be ranked in the app. That is from reading `captionMeta.ts` and the register counts; it is not tested.

**Options.**
- **Keep as is.** The label means "not yet reviewed for stable status" or whatever the owner defines; document that meaning in the user guide and the Catalogue glossary (docs and EN/FR copy; no data change).
- **Rename the register field or its values** (for example to a separate review field), keeping "experimental" for series that are really so (LC, and anything the owner names). Config under `config/series/`, schema and contract types (`npm run schemas:types`, a contracts change), pipeline, app copy, and a **new release id**; rerun `pytest`, `schemas:check`, `npm test`, the e2e suites, and `check:dist` (whose rules refuse experimental series without bilingual labels and `rank_eligible: false` in the climate quarantine).
- **Change behaviour only**: for example make the caption follow `rank_eligible` rather than `status`. App change only; data unchanged; tests for `captionMeta` and the export e2e.

**Evidence.** As above; `PROJECT_STATUS.md` M6-07 "Found, not fixed" 1; D-118, D-120, D-125.

**Recorded wording.** "Check that this is the intended meaning" (M6-07 status). No recommendation.

**Blocks.** Nothing recorded. Statistical honesty (priority 2) is the reason it is here.

**Owner response:** ______________________  Date: ____________

## 4. Flag F and manual-only refreshes

**Question.** Confirm the proposal for emissions flag F (D-09, D-111), and the rule that data refreshes are by manual dispatch only (D-14).

**What the candidate does today.** D-09 and D-111 are "proposed (owner confirmation pending)": keep the source value, flag, and status; show flagged observations in tables; exclude them from rankings and change maps by default; keep the enteric period limit at 2024. In code, flag F maps to status "modelled" (`pipeline/src/agrinexus/parse.py:34`); the enteric series cuts the 2030 and 2050 projections with `period_limit` (`config/series/faostat-gt.yaml:84-85`); stories skip flag F observations (`src/core/stories/engine.ts:25-33`). Refreshes: `data-release.yml` is `workflow_dispatch` only, and `RELEASING.md` says nothing is scheduled (D-14, "proposed (owner)").

**Options.**
- **Confirm D-111 and D-14.** The decisions change from "proposed" to "decided"; no code change. Display of admitted forecasts is not implemented because none are admitted today.
- **Change the flag F policy** (admit forecasts, or exclude them entirely). Pipeline and app change, tests (`pytest`, stories and indicator unit tests, e2e), and a **new release id**.
- **Enable a refresh schedule.** A workflow edit by the owner or a task, and a change to the `data-release.yml` guard tests (`pipeline/tests/test_workflows.py`); it is a standing rule, so the owner decides.

**Evidence.** D-09, D-110, D-111, D-14; `FEATURE_PARITY.md` P-CL-02 (flag F pending action 4).

**Recorded wording.** The proposals above are the recorded ones.

**Blocks.** Nothing (`-18` admits no forecasts).

**Owner response:** ______________________  Date: ____________

## 6. Branch protection on `main`

**Question.** Require the CI checks before merging to `main`?

**What the candidate does today.** No protection is set (a repository setting, left to the owner). `.github/workflows/ci.yml` has four jobs: `web`, `pipeline`, `recipes`, and `e2e`. Action 6 names `web`, `pipeline`, and `e2e`; `recipes` (Python, R, TypeScript) is the fourth.

**Options.**
- **Require all four jobs,** or **the three named in action 6**, or **leave unprotected.** No repository files change. The deploy workflow (M6-09) is to be restricted by environment protection (entry 16), not by this.

**Evidence.** `ci.yml`; `pipeline/tests/test_workflows.py`; action 6 ("recommended").

**Recorded wording.** "Branch protection (recommended)". That is the only recorded advice.

**Blocks.** Nothing recorded.

**Owner response:** require all four jobs, through ruleset `agrinexus` (verified through the API: `web`, `pipeline`, `e2e`, `recipes`, not strict).  Date: 17 December 2026

## 8. OEA projection start year

**Question.** ILOSTAT's modelled employment estimates turn into projections in an unverified year. Supply the year and its source, or approve leaving OEA out until a later task?

**What the candidate does today.** OEA is not in `-18` (the domain list in `config/releases/2026-12-agri-fs-climate-18.yaml`, line 9, omits it; `config/sources.yaml:68` registers it). ilostat.ilo.org answers automated reads with a bot challenge, so the year could not be verified. OEA's sex and source dimensions are carried and it is otherwise ready.

**Options.**
- **Supply the year and a source** (a page or PDF from ILO). OEA can then be added to a later release (**new release id**; add to the domain list and series; the L-04 register row still needs its evidence); retest and rerun reconciliation.
- **Approve leaving OEA out** until a later task. `-18` is unchanged; the action is then recorded as deferred.

**Evidence.** Action 8; `LICENCE_REGISTER.md` L-04 ("OEA is not in `-18` either"); `RELEASING.md` lists action 8 among the open data actions.

**Recorded wording.** The two options above, as recorded in action 8. None recommended.

**Blocks.** Nothing for `-18`.

**Owner response:** b. Leave OEA out until a later task (D-141). OEA is not in `-19` or `-20`.  Date: 18 December 2026

## 9. FIES confidence level

**Question.** FAO's FIES bounds are published with `level: null` because no FAO page read states the confidence level (D-42). Is there FAO documentation that does?

**What the candidate does today.** Bounds are typed `confidence_interval` with lower and upper codes and no level (`config/series/faostat-fs.yaml`, `bounds:` at lines 57, 69, 80; the JME file records the same for JME at `config/series/unicef-jme.yaml:9`). The app shows no level.

**Options.**
- **Owner sends a link** (for example the FAOSTAT FS metadata or a SOFI annex). The register's `bounds.level` then carries it; the catalogue and exports change, so a **new release id** and a rerun of the uncertainty tests (`pytest`, `npm test`, the FS e2e).
- **Leave it null.** No change; the app already says no level is stated.

**Evidence.** Action 9; D-42.

**Recorded wording.** "If you know of FAO documentation that does ... send the link."

**Blocks.** Nothing.

**Owner response:** ______________________  Date: ____________

## 14. Preset 5 default: 25 % or full loss

**Question.** Should Story preset 5 (`trade-exposure`) default to a 25 % hypothetical supplier reduction (current) or to a full 100 % loss of one supplier?

**What the candidate does today.** `DEFAULT_STORY_REDUCTION_PCT = 25` at `src/core/state/model.ts:70`. The preset needs bilateral partner data, so without TM (as in `-18`) it degrades with the owner-action-12 notice (D-127, bilateral-absent degradation). The default therefore matters when a release with TM is published.

**Options.**
- **Keep 25 %.** No change.
- **Change to 100 %.** Change the constant, the unit tests (`tests/unit/core/stories.test.ts`), `stories.spec.ts` and `real-release` expectations, the guides' wording if it names the figure, and check share links without the optional `sr` parameter: their meaning follows the default. App only; no data rebuild.

**Evidence.** D-127; action 14; M5-05 and M5-06 in `PROJECT_STATUS.md`.

**Recorded wording.** Current default 25 % (recorded as such); no recommendation.

**Blocks.** Nothing.

**Owner response:** ______________________  Date: ____________

## 17. A local path in git history

**Question.** Past versions of two documentation files hold one Windows home path, with this machine's account name, in 4 added lines. The repository is already public. Accept this, or rewrite history?

**What the candidate does today.** Current files are clean; the security scan reports 0 findings on tracked files and `dist/`. History has not been rewritten. `python scripts/security_scan.py --history --locations` shows where.

**Options.**
- **Accept.** No change; `G-SEC-01` stays "pass" with its note.
- **Rewrite history.** Every later commit hash changes; it needs a force push by the owner; open branches and pull requests must be redone; copies already in forks, clones, or caches remain. Not an agent action without the owner.

**Evidence.** `docs/SECURITY.md` (history section); D-134 (6); action 17. Commit metadata also carries 2 author or committer addresses, as in any Git repository.

**Recorded wording.** "Either accept that, or ask for a history rewrite." No recommendation.

**Blocks.** Nothing recorded.

**Owner response:** ______________________  Date: ____________

## 21. Repository "About" text

**Question.** Paste the public description into the repository settings.

**What the candidate does today.** The text is already in `README.md`, `package.json`, `index.html`, and `CITATION.cff`; the GitHub setting is the owner's.

**Options.** Paste "An independent open-source analytical atlas showcasing the potential of FAOSTAT data through interactive maps, integrated statistics and reproducible analytical tools." (R-BRAND-05); or use other words (see entry N-1 if the name changes). No repository files change.

**Evidence.** R-BRAND-05; action 21.

**Recorded wording.** The text above, as recorded.

**Blocks.** Nothing recorded.

**Owner response:** ______________________  Date: ____________

## 11. GPU measurement review

**Question.** Review and close the M3-11 GPU measurement, or ask for another.

**What the candidate does today.** Measured on this laptop's Intel GPU (`docs/perf/2026-12-12-m3-11-gpu.json`): desktop filter response p50 31 ms, p95 80 ms; under 4× CPU throttling in full Chrome `--headless=new` both maps showed periodic stalls (interactive p95 976 ms), while Playwright's `chromium_headless_shell` passed (187 ms). ADR 0005. M6-05 did not run a new hardware-GPU pass or a physical phone, and all four budgets pass on `-18` (D-137).

**Options.** Close it as reviewed; ask for a new hardware-GPU or phone pass (an agent task, no data change); or keep it open. No file changes unless a pass is requested.

**Evidence.** Action 11; `docs/PERFORMANCE.md`; D-137.

**Recorded wording.** "Left open for the owner to review and close."

**Blocks.** Nothing recorded.

**Owner response:** ______________________  Date: ____________

---

# Part C. Later items

## 2. IPC/CH token

**Question.** Supply an IPC API token as a GitHub Actions secret if IPC data is wanted (P1). **Today:** no IPC data is fetched; the status and links only are shown (`FEATURE_PARITY.md` P-FS-12); IPC/CH is quarantined (L-08). **Options:** supply it (creating a secret is an owner checkpoint) or not. **Blocks:** nothing; a later task.

**Owner response:** ______________________  Date: ____________

## 3. Later hosts

**Question.** Allow `data.chc.ucsb.edu`, `api.figshare.com`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com`, and `api-cropcalendar.apps.fao.org` when climate rainfall work starts (M7). **Today:** the M4 plan does not need them; CHIRPS, Crop Calendar, and CROPGRIDS are quarantined (L-09 to L-11). **Blocks:** nothing.

**Owner response:** ______________________  Date: ____________

## 5. Toolchain

**Question (optional).** The original sandbox ran Node 22.23; CI pins Node 24 (M1-10). **Today:** this laptop runs Node 24.16.0 (read for this checklist). **Blocks:** nothing.

**Owner response:** ______________________  Date: ____________

## 7. Old local release `2026-12-qcl-cereals-1`

**Question.** If an M1-09 local release of that name exists, delete it and rebuild with `agrinexus release --config config/releases/2026-12-qcl-cereals-1.yaml` (the boundaries are now TopoJSON, contracts 1.3.0). **Today:** the config exists; the local release folder holds `2026-12-agri-fs-13`, `-climate-14` to `-climate-18`, and `current.json`, with no folder of that name; the repository's `releases/` holds `fixture-0001` and `current.json`. Other locations were not searched. Nothing was published. **Blocks:** nothing.

**Owner response:** ______________________  Date: ____________

---

## What this checklist did not check

- No source page other than FAO's live domain catalogue (17 December 2026) was read for this task. Everything else cites the M6-03 review and the status file as recorded.
- It did not rebuild `-18` (present locally; not opened). It ran no deployment, no workflow, and no manual accessibility pass.
- The "what readers see" list in F-2 is from code and the release's catalogue counts, not a walk through every view.
