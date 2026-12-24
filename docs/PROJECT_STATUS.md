# Project status

Updated: 24 December 2026, UI/UX packages UX-01 to UX-11 and UX-10b done (the owner decides on a redeploy); 21 December 2026, `-21` published and deployed (live); before that, FAOSTAT and Natural Earth–only edition under way (PR 1: release scope `2026-12-faostat-ne-21`, D-142 and D-143). Before that, 19 December 2026: first real data-release runs, drafts `-19` and `-20` created and checked. Read this first in every session (`CLAUDE.md`, session protocol).

## Current milestone

**M6 — Release candidate (M6-01 to M6-03 done; M6-04 automated part done, manual pending; M6-05 done: all four budgets pass on the candidate; M6-06 done: the manual data-release workflow, not yet run; M6-07 done: user documentation and screenshots; M6-08 done: the pre-launch owner checklist is written and awaiting the owner's responses; M6-09 done: the deployment workflow, runbook, and local dry run, nothing deployed).** M1 to M5 are closed and merged to `main` (M5-12: PR 61, merge `2e393f5`). The M6 task plan is in `docs/IMPLEMENTATION_PLAN.md`. M6-01 selects `2026-12-agri-fs-climate-18` as the local candidate without bilateral TM, regional shares, partner CSVs, or held OEA; it has not been approved for publication. M5's local `2026-12-agri-fs-climate-17` remains its release of record and is not publishable under D-123. Nothing is deployed; Pages, owner decisions, manual accessibility evidence, and live deployment remain open. Owner actions 4, 9, 11, 12, 14, 15 (decided: the owner runs it), 16 (setup done; deployment approval open), 17, 20, and 21 remain open; 1, 10, 13, 18, and 19 were decided on 18 December 2026 (D-140), and 8 the same day (D-141); they are collected in `docs/LAUNCH_CHECKLIST.md`.

**M4 — Climate and resources (closed, merged).** M4-01 to M4-08 are merged to `main` (PRs 41 to 48). M4-08 (quarantine, budgets, and M4 exit) closed M4: `scripts/check-dist.mjs` and `config/publish-allowlist.json` enforce per-series licence clearance, bilingual experimental labels and `rank_eligible: false` on experimental series, and quarantine of M7 climate and IPC inputs (CHIRPS, Crop Calendar, CROPGRIDS, and IPC), verified with 16/16 unit tests and against the full staged `2026-12-agri-fs-climate-14` release (6,317 files, 0 problems); Netherlands Antilles (former) (28 LC rows after 2010) is kept as published with a documented note (D-119); `scripts/perf.mjs` measures Climate & Resources and synchronised comparison split maps, and all four BUILD_BRIEF 9.1 budgets pass over ten mid-tier runs on both Agriculture and Climate & Resources with no budget changes (`docs/PERFORMANCE.md`, `docs/perf/2026-12-13-m4-08-*.json`, D-121); the AgriClimate Explorer parity exit review is recorded in `docs/FEATURE_PARITY.md`; and the M4 report is in `docs/reports/M4.md`.

M4 exit (BUILD_BRIEF 11 and 13): the report is `docs/reports/M4.md`. Every cleared AgriClimate Explorer parity row (`P-CL-01`, `P-CL-03`, `P-CL-05` for cleared series, `P-CL-07`, `P-CL-10`, `P-SH-06`, and the climate profile section of `P-PR-01`) is done and verified on `2026-12-agri-fs-climate-14`, and every partial or deferred row (`P-CL-02` flag F pending owner action 4, `P-CL-04` actual irrigated area, `P-CL-06` scatter, `P-CL-08`/`P-CL-09` quarantined rainfall/SPI) is documented with its user impact and target milestone (`docs/FEATURE_PARITY.md`, "M4 exit review"). Quarantine is verified by `check:dist` refusal tests and on the real release. All four performance budgets pass over ten mid-tier runs; no budget was changed. Nothing is deployed, and bilateral trade remains local-only while owner action 12 stays open.

**M3 — Trade (closed, merged).** M3-11 (dense flows, budgets, and M3 exit) is merged (PR 39): stress tests for a reporter with every partner (200 synthetic + 108 real Belgium coffee), World-level items (`1882`, `1944`, `fao:5000`), rapid filter changes, bounded caches, and post-stress memory; `scripts/perf.mjs` extended with dense-flow (`trade-dense`), World-level (`trade-world`), trade stress pass, and WebGL renderer reporting; local rebuild of real release `2026-12-agri-fs-13` (0 errors, 4 warnings, 0 mismatches across all three reconciliation checks); 44/44 real-release e2e tests passing; ten-run laptop benchmarks passing all four BUILD_BRIEF 9.1 budgets on Playwright Chromium, plus Intel Graphics D3D11 hardware GPU figures recorded against owner action 11; Food Trade Navigator parity exit review in `docs/FEATURE_PARITY.md`; and the M3 report in `docs/reports/M3.md`. M3-01 to M3-10 are merged to `main` (PRs 29 to 38).

M3 exit (BUILD_BRIEF 11 and 13): the report is `docs/reports/M3.md`. Every P0 Food Trade Navigator parity row (`P-TR-01` to `P-TR-11`, `P-TR-15`) is done and verified on `2026-12-agri-fs-13`, and every deferred or excluded FTN row is documented with its user impact and target milestone (`docs/FEATURE_PARITY.md`, "M3 exit review"). Direction, coverage, HHI, mirror, food-balance dependency, profile trade, crop-thread, dense-flow, and World-item tests pass. All four performance budgets pass on ten mid-tier runs; no budget was changed. Nothing is deployed, and bilateral trade remains local-only while owner action 12 stays open.

M2 exit (BUILD_BRIEF 11 and 13): the report is `docs/reports/M2.md`. Every AgriWorld and Zero Hunger Explorer parity row is done or listed with its user impact and target milestone (`docs/FEATURE_PARITY.md`, "M2 exit review"). Reconciliation counts are published in the release and shown to readers. Budgets are measured: two mid-tier budgets miss by small margins and are kept, by ADR 0005. The manual accessibility review is recorded in `docs/ACCESSIBILITY_REVIEW.md`.

M1 exit (BUILD_BRIEF 11): the slice works end to end on a real release (M1-09); CI is green (M1-10); budgets are measured and met (M1-11, `docs/PERFORMANCE.md`); the QCL reconciliation sample passes (M1-09, and again on the M1-11 rebuild).

## UI/UX improvement: brief, owner decisions, and UX-01 in part (22 December 2026)

Brief: `docs/agent/UI_UX_IMPROVEMENT_PROMPT.md` (twelve findings, the approved colour system, packages UX-01 to UX-11).

- **Owner decisions (22 December 2026):** palette approved (D-146), one blue map ramp for every theme (D-147), self-drawn wordmark approved (D-148), nine flat navigation items (D-149), map-first home as the landing route (D-150). `docs/BRANDING_REVIEW.md` section 4 updated.
- **UX-01 partly done:** `src/ui/tokens.css` (approved colours and the type, spacing, radius, and shadow scales); every stylesheet now uses tokens for colours, font sizes, and radii; `tests/unit/ui/tokens.test.ts` checks contrast for every token pair in both themes and refuses raw values outside `tokens.css` and print rules. Brand and theme tokens are defined, not yet applied, so the interface looks as before.
- **Verified in this session:** `npm run typecheck`, `npm run lint`: clean. `npx vitest run tests/unit/ui/tokens.test.ts`: 83 passed; `npx vitest run tests/unit`: 916 passed in 83 files. `npm run e2e` on the fixture release: 450 passed, 146 skipped, 0 failed. `npm run build`, `npm run size` (initial shell 175.8 KiB gzip, budget 500), `npm run check:dist` (62 files), `security_scan.py --dist dist` (0 findings): passed.
- **Not run:** no visual check in a browser of light, dark, and forced colours after the migration (the e2e axe and forced-colours specs passed); no real-release e2e.
- **Next:** UX-02 (shared components). UX-01 is finished below.

## Tab icon (D-155) and the live smoke test in CI (D-156, ADR 0009), 24 December 2026

Two owner decisions, one pull request. Both are recorded in `docs/DECISIONS.md`; ADR 0009 records D-156.

- **D-155, the tab icon.** `public/favicon.svg` is the wordmark's "A" on the brand rounded square, one local SVG with the paths of `src/app/Wordmark.tsx` and the colours `#1a5c38` and `#ffffff`. One version: the tile is opaque, so it reads on light and dark tab strips and a dark variant adds nothing. `index.html` has one `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`; Vite writes it as `/AgriNexus_FAOSTAT/favicon.svg` in the Pages build and `/favicon.svg` at the root. The CSP is unchanged: `img-src` already allows `'self'`, and the live-smoke run reported no policy violation. `config/publish-allowlist.json` admits `favicon.svg`; `scripts/check-dist.mjs` refuses an `index.html` whose icon link is doubled or names anything else; `tests/unit/branding-marks.test.ts` allows exactly this one file and link, requires it to match the wordmark's path and the token colours, and still forbids FAO and UN marks and colours; `docs/BRANDING_REVIEW.md` 9.1 is updated. No third-party notice applies. The `/favicon.ico` request to the host root (the console 404 that failed 15 of 16 live-smoke tests in this container's full Chromium on the live site) is gone: the spec now asserts that the page links one icon under the site path, that the file serves as `image/svg+xml`, and that no request leaves the site path.
- **D-156, the live smoke test in CI.** `npm run e2e:live:preview` (`scripts/live-smoke-preview.mjs`) builds the Pages-base fixture build into `node_modules/.cache/agrinexus-e2e/live-preview`, serves it on `127.0.0.1:4175`, runs `npm run e2e:live` with `AGRINEXUS_EXPECT_RELEASE` unset, and stops the preview. `ci.yml` runs it in the `e2e` job after `npm run e2e`; the token stays read-only, the actions stay pinned by SHA, and there is no new secret or host. With the variable unset the spec skips, with a visible annotation, only what needs a real release: no synthetic warning, a dated release id and the expected id, `current.json` `synthetic: false`, the withheld-trade wording (the fixture holds bilateral trade), and a table longer than five rows (one row is enough on the fixture). Everything else runs, including the origin, console, CSP, deep-link, language, icon, and axe checks. The deploy workflow is unchanged and strict. `pipeline/tests/test_workflows.py` asserts the CI step, its order, that it carries no secret and no expected release, and that the deploy smoke still sets the release and does not use the preview script; `CLAUDE.md` lists the command.
- **Defect found in review, fixed (orchestrator review of PR 109).** The first `favicon.svg` was not well-formed XML: its comment contained `--brand` and `--on-brand`, and XML forbids two hyphens in a comment, so a browser showed a parse error or a broken image. Every test passed because they checked the link, the MIME type, and the paths, not that the file parses or draws. Fixed (the comment now says "brand" and "on-brand" and warns about the rule). New guards: `branding-marks.test.ts` parses every committed `.svg` (`git ls-files '*.svg'`; there is one) as XML and fails on a parse error; the live-smoke icon test loads the served icon into an image, requires `naturalWidth > 0`, and reads pixels (the corner transparent, the tile below the A opaque `#1a5c38`, a pixel on the A's left stroke opaque white). I put the old comment back to confirm both guards fail on it (the unit test with "does not parse as XML", the e2e step with "The source image cannot be decoded"), then restored the fix. I looked at the icon at 16 and 32 px on a white and on a dark grey (`#202124`) background: the A and the rounded tile read clearly on both.
- **Checks run (this container):** `npm run typecheck`, `npm run lint` clean; `npx vitest run tests/unit` 1,146 passed; full `npm run e2e` 634 passed, 190 skipped, 0 failed, no flaky tests (the 190 are the real-release and live-site specs; two more than before because the spec gained one test per project); `npm run e2e:live:preview` 17 passed with this container's full Chromium and 17 passed with the headless shell the deploy runner uses; `npm run build`, `npm run size` 183.5 KiB gzip, `npm run check:dist` 67 files (the icon is the one new file), `python3 scripts/security_scan.py --dist dist` 0 findings; `uv run --project pipeline pytest pipeline/tests/test_workflows.py` 76 passed.
- **Not run:** `recipes:test` and the rest of the pipeline tests (nothing there changed); a live-site run (the icon reaches the live site only when the owner redeploys; the strict spec then checks it there); the deploy workflow (not dispatched).
- **Extra CI time (first CI run of the change, commit `9ddc070`, `e2e` job):** the new step took **11 s** (13:32:29 to 13:32:40; the build, the copy of the fixture data, the preview, and 17 tests). The job took 11 min 41 s in total. The same job took 11 min 42 s on the head of PR 108 and 9 min 3 s on `main` after its merge, so the job's own run-to-run spread (about 2.5 min) is far larger than the step. (The `pipeline` job failed in that run on three over-long lines in my new test; fixed in the next commit.)

## Deploy of `main` `ee62af8` with `-21`, and the stale live-smoke step (24 December 2026)

- **Deploy (workflow run 51583917989, `workflow_dispatch`).** The orchestrator session dispatched the run on the owner's instruction, and the owner approved the `github-pages` deployment. This session did not dispatch or approve it. Build and check: success. Package `data-2026-12-faostat-ne-21.tar.zst` matched the approved SHA-256 `d354da2ae6e8a082af940c24ba38830fd6651f0be6db5145d459178c58667b11`. Two builds gave the same `dist/` checksum `701429b0…0430` (2,604 files, 481,900,379 bytes); every gate passed (production allowlist, shell 183.5 KiB, Pages artefact, site size 481.90 MB of 750, security scan 0 findings, no external runtime). Deploy to GitHub Pages: success. The first live smoke test **failed 1 of 16**.
- **Cause: the spec, not the site.** `tests/e2e/live-smoke.spec.ts` clicked the "Français" and "English" buttons directly, and since UX-03 they sit in the Settings menu. The live site switches language through Settings and writes `lang=fr` in the link (checked by hand by the orchestrator).
- **Fix (this PR).** The test opens Settings (`openSettings` from `tests/e2e/shell.ts`) before each language click. Every assertion is kept. I read the other 15 tests for steps that predate UX-03 to UX-10: none are stale (headings, `release-panel`, `values-table`, `reproduce-toggle`, the disclaimers, and axe on the home and Agriculture all still match, and all pass).
- **Run against the live site, three times** (`AGRINEXUS_LIVE_URL=https://bakodramane.github.io/AgriNexus_FAOSTAT/ AGRINEXUS_EXPECT_RELEASE=2026-12-faostat-ne-21 npm run e2e:live`): **16 passed, 0 failed** each time. These runs used Playwright's headless shell (`PW_CHROMIUM_PATH` set to the one installed here), the browser kind the deploy workflow installs. With this container's default full Chromium, 15 of the 16 fail on a console error, "Failed to load resource: 404", for `https://bakodramane.github.io/favicon.ico`: that browser asks for a favicon at the host root, which a project site does not serve and `index.html` does not name. The deploy runner's browser does not ask, so the deploy's smoke run is unaffected. I did not change the app or the spec for it. If a full-Chromium run should pass, the options are a `<link rel="icon" href="data:,">` in `index.html` (an app change, and `branding-marks.test.ts` currently asserts that `index.html` loads no icon) or ignoring that one URL in the spec; both are the owner's call.
- **Why CI did not catch it.** `npm run e2e` skips `live-smoke.spec.ts` unless `AGRINEXUS_LIVE_URL` is set, and CI does not set it. **A change to the header, navigation, language switch, or any control that spec touches must be checked by running `npm run e2e:live` against `vite preview` of a Pages build** (`docs/DEPLOYMENT.md`) before it merges.
- **Proposal, not added:** in the `e2e` job of `.github/workflows/ci.yml` (it runs `npm run e2e` and `npm run perf` on the fixture release), add a step that builds with `AGRINEXUS_BASE=/AgriNexus_FAOSTAT/`, starts `vite preview` on port 4175 as `docs/DEPLOYMENT.md` describes, and runs `npm run e2e:live` against it. Cost: a second build and about 20 s of tests. Catch: stale steps like this one. Limit: the synthetic fixture release fails the spec's `synthetic === false` check and its release-id check, so the job needs either a real release (not in CI) or a variant of the spec that accepts a synthetic build behind an environment flag. That makes it more than a one-line fix, so it needs an owner decision.

## UX-11 evidence and documentation (24 December 2026)

Closes the UI/UX brief (`docs/agent/UI_UX_IMPROVEMENT_PROMPT.md`, UX-01 to UX-11). Documentation, tests, and one small copy change. No statistic, label, flag, period, or source changed.

- **Manual review script, re-run honestly (`docs/ACCESSIBILITY_REVIEW.md`, "UX-11 review").** The steps a machine can check run as Playwright assertions and are recorded as **automated**: new `tests/e2e/manual-script-automated.spec.ts` (landmarks and headings, skip link, table caption and headers, period slider text, Compare names and chart table, catalogue count, alert and Retry, accessible names), plus the existing `a11y-m6`, `reflow`, `theme-playback-globe` (forced colours, reduced motion, zoom and reflow), and the new `summary-targets`. Every step that needs a person (NVDA, VoiceOver, TalkBack, a real phone, reading order by ear, the French voice, touch) is marked **not run: needs a person** and stays under owner action 15. **Nothing is recorded as passed that a person has not done.** The accessibility gate stays open.
- **Contrast table.** 46 pairs in both themes with their ratios, in `docs/ACCESSIBILITY_REVIEW.md`. Its source is `tests/unit/ui/tokens.test.ts` ("design tokens: contrast"), which now also fails if the table in the doc stops matching the tokens.
- **Screenshots.** `npm run screenshots -- --release releases/2026-12-faostat-ne-21`, from a Pages build of `-21` (the script refuses synthetic data; `check:dist` passed on its build: 2,604 files). **19 images, 2.75 MiB** (the 15 old images, 1.42 MiB, are deleted: net +1.33 MiB in the tree; the 15 old files stay in history). Under the 3 MB line, so not held for the orchestrator. The script gained two optional steps (`fill`, `click`) and a new shot list: the map-first home, the open Settings menu, the filtered table, the phone home, and the phone Filters panel. The old "overview" image is now "home". I looked at 8 of the 19 images (listed in `docs/BRANDING_REVIEW.md`, 9.1). New `tests/unit/docs-screenshots.test.ts`: every image a document links to exists, every image is linked from a README or a guide (both languages' READMEs show all 19), all come from the release the index names, none is a fixture, and each is under 1 MiB.
- **Docs.** `docs/user/GUIDE.md` and `GUIDE.fr.md`: the home page, navigation and Settings, the table filter and "Show all", the phone Filters panel, chart labels and the tooltip, and the withheld trade message, in the reader's words. `README.md` and `README.fr.md`: the status paragraph said "not deployed" and named `-18`. It now says the site is deployed with `-21` from a build that predates the interface work, and that the changes go live when the owner redeploys; the French README also still described UNICEF JME data and old counts, and now matches the English one (334 series, 369 geographies, 2,825,374 observations). `docs/FEATURE_PARITY.md`: a table of the rows whose presentation changed, with evidence, and a list of what is not built. `docs/BRANDING_REVIEW.md` section 9: the wordmark check (R-BRAND-03, D-148), the palette (D-146, D-147), and the statement that there are no FAO or UN marks, backed by the new `tests/unit/branding-marks.test.ts`.
- **Repeated disclaimer removed.** The API section's last line repeated the footer's bilingual disclaimer on the same page. It is gone (`ApiSection.tsx`, `api-section.css`); `api-section.test.tsx` and `smoke.spec.ts` now assert the footer carries both disclaimers on that page.
- **Watch list: `a11y-m6.spec.ts:198` taken off.** It flaked once, in CI for PR 101 (UX-06), on commit `8335af9` ([mobile-360], Compare keyboard path; passed on retry; `trade.spec.ts:191` flaked in the same run and has its own entry above). I read the e2e job logs of every commit of PRs 101 to 106 (12 runs) and of the six pushes to `main` since that merge. After PR 101 it neither failed nor flaked in any of the 16 later runs (job logs read through `gh api`: no failed or flaky line in any). The one failed run of PR 101 (`fbd217f`) died in the `npm run perf` step with a 120 s timeout in the script, not in a test. The one flaky test in PR 105 was my own `filter-sheet` check, fixed in that PR. One flake in 17 runs is a record, not a cause; it is off the watch list and would go back on at the next flake.
- **Performance (`docs/PERFORMANCE.md`, "UX-11"; `docs/perf/2026-12-24-ux-11-mid-tier-21.json`).** `npm run perf` on `-21`, mid-tier, 3 runs, in this container (not the reference laptop). Medians: Agriculture cold usable map **4,401 ms** (p95 4,549), warm **1,094 ms**; Home (`#/overview`) cold **4,785 ms** (p95 4,878), warm 1,567 ms. ADR 0008 had Agriculture 4,634 ms and Home 4,897 ms (p95 5,029). **All four budgets pass** (cold p95 4,549 of 5,000; filter p95 95 of 300; first map 491.2 KiB of 3,072; shell 184.6 KiB of 500). No regression, and a spread of about 300 ms between sessions makes the gain unreadable. The 10-run measurement on the reference laptop (ADR 0008, follow-up 1) is still the owner's.
- **Checks run (this container):** `npm run typecheck` and `npm run lint` clean; `npx vitest run tests/unit` **1,144 passed** (100 files); `npm run e2e` on fixtures **634 passed, 188 skipped, 0 failed, no flaky tests** (the 188 skips are the real-release and live-site specs, which need `AGRINEXUS_E2E_RELEASE` or `AGRINEXUS_LIVE_URL`); the real-release and integrated-workflows specs with `a11y-m6`, `manual-script-automated`, `summary-targets`, `theme-playback-globe`, and `reflow` on `-21`, once: **284 passed, 16 skipped (the existing bilateral-data skips), 0 failed, no flaky tests**; `npm run build`, `npm run size` 183.5 KiB gzip, `npm run check:dist` 66 files, `python3 scripts/security_scan.py --dist dist` 0 findings (and 0 findings on tracked files). **Markdown links:** the repository has no link checker, so I ran a one-off script over `README.md`, `README.fr.md`, `CLAUDE.md`, and `docs/**/*.md`: 197 relative links and anchors in 46 files, 0 broken (external links not checked).
- **Not run:** a screen reader, a real phone, or any step marked "not run: needs a person"; `recipes:test` and pipeline pytest (no pipeline or recipe file changed); a 10-run performance measurement on the reference laptop; a check of external links.

### UI/UX close-out

- **Status table:** `docs/agent/UI_UX_IMPROVEMENT_PROMPT.md` lists UX-01 to UX-11 and UX-10b, each with its pull request.
- **Open owner actions:**
  1. **Owner action 15:** the manual accessibility pass (NVDA with Firefox, VoiceOver, a real phone at 200 % text), using `docs/a11y/MANUAL_REVIEW_SCRIPT.md`. The "not run: needs a person" rows in `docs/ACCESSIBILITY_REVIEW.md` are its checklist.
  2. **Release-carried owner and decision ids.** Catalogue text in the release (`config/catalogue.yaml` reasons and roadmap cells) still names owner actions and decisions, and licence badges show register ids. Both live in the data release, so removing them needs a new data release.
  3. **Rollback demonstration (M6-10).** It needs a second FAOSTAT-only release; `-19` and `-20` carry UNICEF JME data and stay drafts (D-143).
  4. **UNICEF JME.** Held until redistribution terms are confirmed (owner action 10 and D-140).
- **Next: the owner decides on a redeploy. Nothing is deployed from this session.** `https://bakodramane.github.io/AgriNexus_FAOSTAT/` still serves the build of 21 December 2026 (before the UI/UX work) with `-21`. The interface changes are not live until the owner runs the `deploy` workflow. The README and both guides say so.

## UX-10b real-release suite passes on -21 (24 December 2026)

- **Result:** `real-release.spec.ts` and `integrated-workflows.spec.ts` with `AGRINEXUS_E2E_RELEASE` set to `-21`, run three times in full (both projects): **102 passed, 14 skipped, 0 failed, 0 flaky each time**. The 14 skips are the existing `test.skip`s for specs that need bilateral trade data, which `-21` does not hold. No retry, timeout, or skip was added.
- **Stale assertions (the app and the data were right):** the specs reached rows the way a reader does not. They now type the area in the UX-08 "Filter by name" field (`filterTable` in `tests/e2e/data.ts`): IW-03-REAL and IW-06-REAL (Egypt, rank 59 of 203), Germany temperature (rank 101; 1.32, Estimated, E kept), and the change tables of the presets spec. The PoU spec clicks "Show all" (the `<2.5` rows start at row 103) and still asserts the published text `<2.5` verbatim, now also with no bar in its row. The headline-cards spec asserts that "More headlines" is closed by default (D-154), opens it, and then asserts the stunting heading and source. All original value assertions are kept.
- **Presets values checked against the shards, not adjusted:** Germany (`m49:276`) cropland `faostat.rl.6620.5110` 12,020 (2000) to 11,860 (2021) is -1.33 %, shown as -1.3; forest land `faostat.rl.6646.5110` 11,354 to 11,462.2 (status imputed) is +0.95 %, shown as +1. Both match the spec; nothing changed.
- **The "real defect" in split maps was not one.** The axe `target-size` finding on `Keyboard help` was measured with the page scrolled to 1,072 px, where the summary's box was at y = -9.7 (partly above the viewport), and axe reports a control cut by the viewport edge as "partially obscured" (15.7 px of 63). The element is 63 px tall (min 44 px, UX-05), and axe passes at scroll 0, with the same maps and the same left table open. The same cause explains the Profile regional comparison finding (the header links "partially obscured" at a scrolled position). Fix: `expectNoAxeViolations` scrolls to the top first, as the home and the other pages are always measured. This is the documented axe gotcha; it can hide an overlap that exists only while scrolled (a sticky header over content), which the screenshot checks of each UX package would show.
- **Summary targets (asked for anyway):** `ui.css` gives every `summary` `min-block-size: 1.5rem` (no padding, so no layout change; the ones among other controls keep their 44 px). New `tests/e2e/summary-targets.spec.ts` measures every visible `summary` on the home, Agriculture, split maps, and the profile, at 1280 and 360 px, closed and opened, on the fixture and (when set) `-21`, and asserts at least 24 px; it also asserts that each page has disclosures to measure. All were already at least 24 px before the rule. CLS is unchanged (`states.spec.ts`, home, Agriculture, both widths, fixture: passed); `layout`, `value-card`, and `home` specs pass on `-21`.
- **Playback (item 9) was stale, not order-dependent:** since UX-04 the theme buttons are in the Settings menu, and the page snapshot at the failure shows only the "Settings · EN" button. The spec now opens Settings before `theme-dark` and `theme-system`. I had seen this spec pass once in a combined run and cannot explain that; the Settings menu closes when focus leaves it, so the old spec depended on timing. It is deterministic now.
- **Other checks run:** `npm run typecheck` and `npm run lint` clean; `npx vitest run tests/unit` 1,133 passed; full fixture `npm run e2e` 618 passed, 188 skipped (the four extra skips are the real-release summary tests), 0 failed, no flaky tests; `states`, `layout`, `value-card`, and `home` specs with `-21`: 109 passed; `npm run build`, `npm run size` 183.5 KiB gzip (main 183.5), `check:dist` 66 files, `python3 scripts/security_scan.py --dist dist` 0 findings.
- **Not run:** `npm run perf`, `recipes:test`, pipeline pytest. No app behaviour changed.
- **Next:** UX-11.

## UX-10 mobile filter sheet and chart labels (24 December 2026)

- **Filter sheet:** `src/ui/FilterSheet.tsx` (with `useNarrow.ts`) wraps the indicator view's filter form (`theme-select`, `series-select`, `show-control`, `change-from`, the scale radios, `map-mode`; Agriculture, Food Security, Trade, and Climate share it). From 48 rem the form renders in place, unchanged. Below it, a secondary `Button` (`filters-button`) reads "Filters" or "Filters (2)" / "Filtres" or "Filtres (2)" and opens a native modal `<dialog>` (`showModal()`; `filters-sheet`) named by its visible heading. It opens on the first control (`autofocus` is set for the browser's own focusing step, then focus is set), Tab and Shift+Tab wrap inside (`trapTab`, as the browser would otherwise leave for its own controls), the page behind is inert, Escape, "Close", "Done", and a tap on the backdrop all close it, and focus returns to the Filters button. `html.sheet-open` locks body scroll and is removed on close and on unmount. The sheet scrolls when taller than the viewport (`max-height: 90dvh`), its footer is sticky, it has a 2 px border (`CanvasText` under forced colours), slides up only under `prefers-reduced-motion: no-preference`, and is hidden in print.
- **Behaviour unchanged:** the controls still change the view as they are used (the same URL parameters at the same moment as on desktop), so "Done" only closes the sheet; `filter-sheet.spec.ts` drives the same steps at 1280 and 360 px and compares the links. Choosing a theme or series rebuilds the keyed `SeriesView`, so the sheet's open state and last-focused control are kept above it (`IndicatorView` holds `sheetOpen`; `FilterSheet` re-opens and refocuses the control), and the sheet stays open for the next choice. Resizing past 48 rem closes it.
- **Count rule (`src/ui/indicator/filters.ts`, `activeFilterCount`):** one for each of: the series shown is not the module's default (`chooseSeries(null, …)`, so a link naming the default counts 0); the change view is on (`changeFrom` set); the scale is set and differs from the page's default (`effectiveScale`); the map mode is not shading. The period slider is not a filter. Unit tests: zero, one, several, and the no-default case.
- **Not in the sheet:** the period slider, playback, and "Latest" stay on the page (they move along the data, they do not filter it). The Trade module's own partner, commodity, and measure controls are not part of the shared indicator form and are unchanged; the Compare picker and the table filter field (UX-08) stay inline.
- **End-of-line labels (`CompareChartView.tsx`, `src/ui/chartLabels.ts`):** one to four areas, each labelled with the name the legend uses (no value is shown), at its **last observed point** (`lastObserved`: the last period holding a number, so an area whose last period is missing is labelled there, never at the axis end and never at an extended point). `placeLabels` is the collision rule: labels never overlap (2 px gap, same horizontal space only); a colliding label moves to the nearest free vertical position inside the plot with a leader line; if any label has no free position, or the longest name would take more than 35 % of the width, none are drawn and the legend works as before. Five areas: none. Colour: the label text is the `--fg` ink (4.5:1 on the chart surface, both themes, unit-tested) beside a swatch in the area's palette colour (D-147 unchanged; each swatch keeps 3:1, unit-tested). The Compare chart is the only multi-series line chart; the trend chart has one line and no legend, and the scatter chart has points, so neither gets labels.
- **Exports:** PNG and SVG exports clone the chart's SVG, so the labels, swatches, and leader lines are **included exactly as on screen** (`chart-labels.spec.ts` checks the label text in the exported SVG, in French). A dark chart exported on the light page maps the label ink `#ecefea` to `#1b1f1d` with the other dark tokens (`normaliseChartSvgForLightExport`). CSV is unchanged.
- **Tooltip:** lists every area at the hovered period in legend order, each with a series swatch (an inline SVG, as the production CSP forbids `style` attributes) and the cell text the data table writes: value or published censored text (`<2.5`), unit, flags in brackets, and the status when it is not plain observed data; a period with no observation or a missing one reads "No data" / "Pas de données", never 0 (`tooltipCell`, `tooltipRows`; new key `compare.noData`). **Keyboard:** the chart is `aria-hidden` and has no keyboard focus (as before); the data table next to it (`compare-table`, one row per period, every area and status) remains the accessible equivalent, and Escape still puts the tooltip away.
- **Spec edits (each because a control now sits in the sheet below 48 rem):** `data.ts` gains `inFilters(page, fn)` (opens the sheet below 768 px, runs `fn`, presses Done; on wider pages only runs `fn`). `agriculture.spec.ts` (theme and series selects ×3, the derived series reselect, the period-only radio, the Change radio, the Circles radio), `climate.spec.ts` (Change radio), `lite.spec.ts` (the "Same in every period" radio, found by role, which hides while the sheet is closed), `real-release.spec.ts:759` (theme and series selects). No assertion changed. New: `filter-sheet.spec.ts`, `chart-labels.spec.ts`, `tests/unit/ui/filters.test.ts`, `tests/unit/ui/chart-labels.test.ts`; `messages.test.ts` lists the new `filterSheet` namespace.
- **Found by the suite and fixed:** the first tooltip swatch used a `style` attribute and failed the T-SEC-02 CSP check (style-src 'self') in `security.spec.ts`; it is an inline SVG now.
- **Checks run (this container):** `npm run typecheck` and `npm run lint` clean; `npx vitest run tests/unit` 1,133 passed; `npm run e2e` with `AGRINEXUS_E2E_RELEASE` set to `-21`: 740 passed, 55 skipped, 25 failed before the two fixes above. 16 of the 25 were the nine real-release specs that already fail on main (checked in a separate worktree at 82a90f9 in UX-09: `IW-03-REAL`, `IW-06-REAL`, PoU, headline cards, Germany temperature, split maps, presets, Profile regional comparison, playback; seven of them also on 360 px), 8 were the CSP failures in `security.spec.ts` (the tooltip swatch), and 1 was the Egypt water-stress spec at 360 px (series select in the sheet). After the fixes `security.spec.ts`, `chart-labels.spec.ts`, and `real-release.spec.ts:759` pass (62 tests). `npm run build`, `npm run size` 183.5 KiB gzip (main 183.0), `check:dist` 66 files, `python3 scripts/security_scan.py --dist dist` 0 findings. Viewed (not committed): the open sheet on Agriculture and Food Security, and Compare charts with two and four areas, in light, dark, and forced colours, EN and FR, at 360 px (and the four-area chart at 1280 px).
- **Not run:** `npm run perf` (the orchestrator moved the three-run median of cold time to a usable map, home and Agriculture, mid-tier, into the UX-11 checks), `recipes:test`, pipeline pytest.
- **Next:** UX-11 (evidence and documentation).

## UX-09 empty, withheld, loading, and error states (24 December 2026)

- **Done:** `StateMessage` is the frame for the standalone state messages: errors (series, boundaries, partners, regions, mirror, coverage, food balance, SDG tracker, cards, Compare, split maps, scatter, trends, release panel), empties (no values, empty trend, item not in the release, no common indicator or period, unavailable preset), and withheld (trade partners, profile suppliers, gallery and Reproduce notes for the detailed trade matrix, concentration and coefficient rules, quarantined presets). `docs/reports/UX-09.md` audits every "unavailable", "not included", "held back", and "withheld" message by kind and maps each old string to its new EN and FR text with the licence-register row behind it.
- **Merged withheld parts:** `partners-bilateral-absent` is one withheld `StateMessage` with a title, a list of the four parts (`partners-flow-map-absent`, `partners-table-absent`, `partners-regions-absent`, `partners-csv-absent`, each on its list item), the reason, and a catalogue link. Nothing was dropped.
- **Reasons stay true, ids go:** the TM reason now reads "FAO notes that the detailed trade matrix (TM) includes data from UNSD (UN Comtrade) and Eurostat, which may carry extra redistribution terms. Those third-party terms are not yet confirmed, so public releases leave partner-level trade out." (L-02 in `docs/LICENCE_REGISTER.md`: caveat confirmed from FAO's page; the two third-party terms pages are unread). The link goes to the catalogue's Domains tab filtered to TM (`#/catalogue?cv=domains&cd=TM`), where the domain's availability, reason, and licence are shown; no new page. `src/ui/LicenceLink.tsx` holds `TradeMatrixReason` and `licenceHref`. 48 strings lost their owner-action, decision, and requirement ids (the `ownerActions` key was removed with its annotation); each keeps its rule in words (the flag F forecast rule, the year pairing, separate emission scopes). `tests/unit/i18n/reader-copy.test.ts` scans both message files with an empty allowlist. The catalogue no longer appends "(Owner action(s): 12) [Decision(s): D-123]" to a domain's reason.
- **Ids that stay, with reasons:** code comments, docs, tests, and key names (`bilateralOwnerAction12`); and **text the release carries**, which is not in the message files: a domain's `reason`, the roadmap cells in `config/catalogue.yaml`, and the licence badges that show register ids ("L-01"). Changing them changes `catalogue/domains.json`, so it takes a new release. Left for the owner (below).
- **Skeletons:** `Skeleton` takes a shape (`map`, `chart`, `card`, `legend`, `area`, `table`, `page`), `LoadingRegion` adds one `role="status"` message inside the box (it adds no height). The indicator view holds the map stage, the legend and area card in the panel, the trend canvas, and the table while its values load; module Suspense fallbacks hold a page; a loading value card keeps `min-height: 13.44rem`. Skeletons are `aria-hidden`, stop shimmering under reduced motion, and draw as dashed outlines under forced colours. Heights are checked against the loaded boxes within 4 px on `-21` at 1280 and 360 px (`states.spec.ts`). The map's chrome (heading, coverage note, controls, credits) is 18.3rem wide and 26.1rem narrow; a release with longer notes has a taller map.
- **Layout shift (PerformanceObserver, `-21`, three loads, median; main at 82a90f9 against this branch):** Agriculture 1280 px **0.160 to 0.001**, 360 px **0.439 to 0.006**; home 1280 px 0.042 to 0.042, 360 px 0.067 to 0.067. The Agriculture shifts were the footer riding up while the module's code loaded (the Suspense fallback was one line) and the panel dropping 344 px when the legend and area card arrived. `states.spec.ts` asserts a median under 0.1 on the fixture for Agriculture and the home, both widths.
- **Errors:** the existing behaviour (reload text, the retry on the catalogue), now in the error frame, with the text naming what failed (a data file, the data, the boundaries, a value). No new network logic. No path, URL, or stack appears in any message (`states.spec.ts` checks the series error text).
- **Spec edits (each because its text assertion changed):** `gallery.spec.ts`, `faostat-showcase.spec.ts` (two), `share-reproduce-export.spec.ts`, `stories.spec.ts`, `real-release.spec.ts` (five, one a loop that now checks the merged message and each part's visibility), `live-smoke.spec.ts`: "owner action 12", "D-123", "D-111", and "not available in this release" became "third-party terms" (EN), "conditions tierces" (FR), "until the rule for using forecasts is confirmed", and "withheld in this release". The catalogue specs still read "owner action 12" and "D-111" because they assert the release's own domain reasons, which this PR does not change. `messages.test.ts` lists the new `withheld` namespace; `components.test.tsx` checks the new skeleton rules.
- **New tests:** `reader-copy.test.ts` (id scan), `states.test.tsx` (one test per kind on a real call site: withheld and empty on the trade partners section, error on a value card; loading regions), `states.spec.ts` (skeleton against loaded heights, CLS, axe on a withheld, an empty, and an error state in both themes).
- **Checks run (this container):** typecheck and lint clean; `npx vitest run tests/unit` 1,111 passed; `npm run e2e` with `AGRINEXUS_E2E_RELEASE` set to `-21`: 723 passed, 55 skipped, 18 failed, all in real-release specs; the nine distinct failures (PoU censored values, World headline stunting card, IW-03-REAL and IW-06-REAL, Germany temperature, split maps emissions scopes, two-year and Africa presets, Profile regional comparison, playback) fail the same way on main at 82a90f9 in a separate worktree, and the one that was mine (FS-04-REAL, a text assertion) is fixed and passes; build, `npm run size` 183.0 KiB gzip (main 182.6), `check:dist` 64 files, `security_scan.py --dist` 0 findings. Viewed in light, dark, and forced colours at 1280 and 360 px, EN and FR, for withheld, empty, error, and loading (not committed).
- **Perf (`npm run perf`, mid-tier, `-21`, one run each, this branch against main at 82a90f9):** usable map cold 4,809 ms against 4,460 ms; warm 1,211 against 1,087; overview cold 5,029 against 5,111; Agriculture lite cold 4,563 against 4,401; profile 3,750 against 3,592. The map budget (5,000 ms) passes on both. One run each in a shared container cannot separate a real cost from noise (the two runs differ by up to 350 ms in both directions), so a small cost is **not excluded**; no code that runs before the map changed except the skeleton markup.
- **Not run:** `recipes:test`, pipeline pytest (no pipeline or recipe file changed).
- **Owner actions:** the release-carried text above still names owner actions and decisions (`config/catalogue.yaml` reasons and roadmap cells) and shows register ids on licence badges; both need a new data release to change, so they are the owner's call.
- **Next:** UX-10 (mobile filter sheet and chart labels) when the orchestrator starts it.

## UX-08 tables (24 December 2026)

- **Done:** `src/ui/TableTools.tsx` (`useTableWindow`, `TableTools`, `TableEmpty`, `TableBar`), `barShares` in `src/core/statistics/bars.ts`, `--zebra` in `tokens.css`, and the table rules in `ui.css`. Applied to the area ranking table (`values-table`), the change table (`change-table`), and the trade partners table (`partner-table`). Every other `.table-scroll` table (SDG tracker, profile, compare, trade analysis) gets the sticky header, zebra, and numerals from the stylesheet alone.
- **Ranks and order are never rewritten:** the window hides rows only. `values-table` ranks come from `rankInfo` over the full table and are looked up per row, so row 37 shows 37 after filtering. Sorting is `tableRows`, unchanged. Tests: `table-tools.test.tsx` (ranks after filtering and "Show all"), `tables.spec.ts` on `-21` (Côte d'Ivoire keeps its rank; the row list is identical after clearing the filter).
- **Filter:** visible label "Filter by name" / "Filtrer par nom"; matching is `normaliseSearchText` from `src/core` (case, accents, apostrophes, hyphens); a polite status line "Showing 25 of 60 rows" / "25 lignes affichées sur 60" (singular forms too); the UX-02 `StateMessage` (empty) when nothing matches; no URL parameter. The filter reads the whole table, not the first 25.
- **"Show all":** "Show all N rows" / "Afficher les N lignes" (N is the matches), toggling to "Show first 25"; the button stays mounted so focus stays on it (unit and e2e). It appears only when more than 25 rows match.
- **Trade partners table:** its own top/all button (`partners-show-all`) is unchanged; it is the row limit there, because the top is the analysis's top-N with an "other partners" row. The filter reads every partner row; while a filter is active the table lists the matches in the all-partners layout (role column, no "other" row, `data-filtered="true"`). No 25-row limit is added there.
- **Bars:** drawn in the ranking table (`values-table` when ranks are shown) and in the partners table, over the whole table's largest value. None when any number is negative, when units are mixed (one series is one unit, so this guards a future caller), or in a table that is not ranked (the change table has negatives by design, so it has none). A row without a number (missing or censored) has no bar and keeps its text. The bar is `aria-hidden`, a neutral `--border-strong` border (D-147: no accent, no map colour), `CanvasText` under forced colours, and prints (borders print). Tests: `bars.test.ts` (one per rule) and `table-tools.test.tsx`.
- **Sticky header:** `.table-scroll` scrolls inside itself (`max-height: min(36rem, 75vh)`), and its header row is `position: sticky; top: 0` in that region, so it never meets the page header. Print removes the limit and the stickiness. `tables.spec.ts` scrolls 20 rows and checks the header cells inside the visible width sit at the region's top and are the element at their centre. Narrow screens still scroll sideways; the 320 px reflow specs pass.
- **Zebra and selection:** `--zebra` on even rows; text contrast is at least 4.5:1 on both stripes in both themes (`tokens.test.ts`: `--fg`, `--muted`, `--link` on `--zebra`, `--surface-subtle`, `--brand-tint`). The selected row uses `--brand-tint`, bold text, and an inset bar (`aria-current="true"`, which the ranking rows now carry). `.link-button` is unchanged.
- **Exports unaffected:** the area CSV (`download-year`, `download-series`) on `-21` and the partner CSV on the fixture release are byte-identical to main's (sha256 `f9996876…`, `84980152…`, `e79b8e71…`). A filter and a cut table show "Downloads include all N rows, whatever the filter and the rows shown." `tables.spec.ts` downloads with a filter active and compares the text with the unfiltered download.
- **Controls unified (orchestrator review):** the filter field is 44 px tall with token padding, the `--border-strong` border, and the `--focus` ring, up to 20 rem wide and stacked under its label below 30 rem; "Show all" is the UX-02 secondary `Button`, and so is the partner table's top/all button (test ids kept). `tables.spec.ts` asserts the 44 px height of the filter and of "Show all" at 1280 and 360 px. Viewed again in light, dark, and forced colours at both widths.
- **Not changed, with reasons:** the compare table's rows are periods, not names, so it has no filter (it gets the sticky header and zebra); the Data catalogue has no `<table>`, only lists and disclosures, so nothing applies there; the trade partners table is not on `-21` (the release holds no bilateral trade files), so its checks run on the fixture release.
- **Spec edits:** none needed to existing specs. New: `tests/e2e/tables.spec.ts`, `tests/unit/ui/table-tools.test.tsx`, `tests/unit/core/bars.test.ts`; `tokens.test.ts` pairs added; `messages.test.ts` lists the new `tableTools` namespace.
- **Checks run (this container):** typecheck and lint clean; `npx vitest run tests/unit` 1,099 passed; `npm run e2e` 570 passed, 178 skipped (real-release and live-site specs), 0 failed, no flaky tests seen; the real-release specs in `tables.spec.ts` passed against `-21`; `npm run build` then `npm run size` 182.6 KiB initial shell gzip (main 4e2c1b6: 182.1 KiB); `check:dist` 64 files; security scan 0 findings. Viewed on `-21` (ranking table, filter active) and the fixture release (partners table) in light, dark, and forced colours, at 1280 and 360 px, EN and FR; nothing committed. Not run: `npm run perf`, recipes, pipeline tests (no pipeline change).
- **Next:** UX-09 (states) when the orchestrator starts it.

## UX-07 value cards and status badges (23 December 2026)

- **Done:** `src/ui/ValueCard.tsx` redesigned. Value and unit read as one line (`card-value` stays on the number, `card-unit` is new); the period and the UX-02 `Badge` (status word and flag letters, `card-flag`) share a line; a short source line (`card-source`, "FAO FS, edition 2026-11-23"); and a native `<details>` (`card-details`, works without JavaScript) with area, period, unit, status, flags with their meanings, full source, release, licence, and citation. Heading levels and test ids (`card-status`, `card-value`, `card-period`, `card-flag`, `card-source`, `headline-*`, `headline-open`) are unchanged. A missing value stays empty text; a censored value keeps its comparator (`<3`).
- **Flags:** each known letter has a visually hidden expansion beside the badge ("E: Estimated value published by FAO.") and the same text in the disclosure, from the existing `catalogue.glossary.flags.*` dictionary, EN and FR. An unknown letter shows as the letter alone; no meaning is invented. `FLAG_CODES` moved from the glossary section into `src/core/values.ts` so both use one list.
- **Print:** the disclosure opens for print (`beforeprint` and the print media query), and `::details-content` shows it where the browser supports that. `value-card.spec.ts` emulates print on a profile and checks period, full source, release, licence, and citation on every card, plus the brief's header, citations, and boundary.
- **Change indicator:** built from the existing core rule (`changeBetween` with `seriesChangeRule`, the rule behind ChangeSection), no new arithmetic. It shows only when a caller passes `earlier`, an observation of the same series and area from an earlier period of the same kind with a number on both sides (censored and missing excluded; percent needs a positive base). **No caller passes one yet:** the profile and headline loaders fetch the latest value only (`useLatestValues`), and a comparable earlier period would need a second shard read per card. So no card shows a change today. `value-card.test.tsx` covers absence (no earlier, censored, missing, same or later period, other area or series, zero base) and one presence case on the fake release.
- **Exports unchanged:** the profile CSV for Burkina Faso on the fixture release is byte-identical to main's (sha256 `32a4188d…15f0`). The printed brief and card export paths do not read ValueCard.
- **D-154 (owner, 23 December 2026; option 1 below):** three headline cards in full (cereals first, then undernourishment, then food insecurity); the diet and stunting cards in a native `<details>` "More headlines (2)" / "Autres chiffres clés (2)" that print opens, cards complete. Measured at 1280 × 720 on `-21` with the disclosure closed: map column 729 px, panel 1,350 px, headlines group 912 px, one card 215 px. The limit of map column + one card (944 px) is **still not met** (406 px over): the legend, coverage line, and area card take about 360 px before the first headline, and three full cards about 670 px. Further steps, if wanted: drop the headlines intro paragraph, or let the area card collapse to one line when nothing is selected. The real-release check guards 1,400 px and records the numbers. **Superseded by the left-column fill below.**
- **Left column filled (owner, via the orchestrator, 23 December 2026):** from 64 rem the home workspace is a grid; the panel spans two rows in column 2 (`grid-row: 1 / span 2`), and the map notes, boundary credits, and the four "Where to start" cards, which follow the panel in the DOM, auto-place under the map in column 1 (cards in a 2 × 2 grid). No CSS `order`, no DOM reordering: reading order is map, panel, notes, cards. Below 64 rem it is one column with the legend directly under the map. Measured on `-21`, disclosure closed: at 1280 px the gaps between left-column boxes are 16 and 16 px and the left column ends at 1,628 px against the panel's 1,561 px (67 px apart); at 1024 px the left column ends at 1,725 px against 1,561 px (164 px apart, reported, not enforced). Checked in `value-card.spec.ts` (gaps ≤ 120 px, bottoms within 220 px at 1280 px), with print and axe at 1024 px in both themes; the home axe checks at 1280 and 360 px in both themes pass in `home.spec.ts`. The headlines intro paragraph is kept (it says the periods differ).
- **Home panel height before D-154 (UX-07 5a):** at 1280 × 720 on `-21`: map column 729 px, panel 1,816 px (main: 2,559 px), one card 215 px (main: 281 px). The target of map column + one card (944 px) is **not reached**: five cards of about 215 px, the legend, the area card, and the headings fill the panel. Options for the orchestrator that keep D-150 (headlines in the panel): (1) show only the cereals headline and the first two food-security headlines in the panel, with the other two behind "More headlines" disclosure; (2) a two-column card grid in the panel by widening it to 30 rem above 80 rem; (3) a one-line card variant on the home (value, unit, period, badge, no module tag, disclosure below). `value-card.spec.ts` guards what cards control (one card ≤ 230 px, panel < 2,000 px) and annotates the measured heights; it runs on a real release and skips without one.
- **Coverage note (5b):** `overview.home.mapNote` now reads "Shown: the latest year in which at least 90 % as many areas have a value as in the best-covered year loaded." (EN) and "Année affichée : la dernière où le nombre de zones ayant une valeur atteint au moins 90 % de celui de l’année la mieux couverte parmi celles chargées." (FR, narrow no-break space before the colon and the percent sign). Same meaning as D-153.
- **Two flaky CI tests (asked in the UX-06 review):** `trade.spec.ts:191` (desktop, partners in French): on main it passed 8 of 8 repeated alone and in a 172-test run at 4 workers (trade, a11y-m6, compare), so it does not flake on main in this container; the failure seen here and in CI is axe `target-size` after the click on a partner row scrolled a control under the sticky header (the known UX-05 cause). It now scrolls to the top before axe, as the other specs do. `a11y-m6.spec.ts:198` (360 px keyboard, overview): 6 repeated runs on main did not finish in the 110 s allowed here, so **not established**; it passed in the 172-test main run and in this branch's full run. No failure of it was seen in this PR; it stays on the watch list.
- **A real failure found and fixed in this PR:** `a11y-m6.spec.ts:174` (profile reflow with text spacing) failed on both projects because the nowrap badge widened the card by 33 px; badges in cards now wrap.
- **English-only disclaimer line:** the API section's last line renders `disclaimer.text` in the reader's language (`ApiSection.tsx`), so it is not English-only, but it repeats the footer's bilingual disclaimer on the same page. Listed for UX-11; not changed here.
- **UX-09 row** names layout shift 0.341 at 360 px on Agriculture (checked in the Status table).
- **Checks run (this container):** `npm run typecheck` and `npm run lint` clean; `npx vitest run tests/unit` 1,067 passed (92 files, 16 new in `value-card.test.tsx`); `npm run e2e` 566 passed, 156 skipped (real-release and live-site specs, which need `AGRINEXUS_E2E_RELEASE` or `AGRINEXUS_LIVE_URL`), 0 failed; the new real-release specs (`value-card.spec.ts`, 3 runs) also passed against `-21`; `npm run build` then `npm run size` 182.1 KiB initial shell gzip (main 181.8 KiB); `npm run check:dist` 64 files; `security_scan.py --dist dist` 0 findings. Viewed on `-21` in light, dark, and forced colours, EN and FR, 1280 and 360 px, on the home and the Burkina Faso profile, with a disclosure open (not committed). Not run: `npm run perf`, `recipes:test`, pipeline pytest (no pipeline change).
- **Next:** UX-08 (tables) when the orchestrator starts it.

## UX-06 map-first home (23 December 2026)

- **Done:** the Overview route (`#/`, `#/overview`) is the map-first home (D-150). The first screen is the release's cereal production map for the latest well covered period, with a 22 rem panel beside it above 64 rem (legend first, selected-area card, the five World headlines in a labelled group, then the map notes and boundary credits) and stacked under the map below 64 rem. Four guided cards (one per theme; ordinary links with the theme icon, name, and accent per D-152; short EN and FR text, no numbers) and the FAOSTAT API section (visible, no disclosure) follow, with the bilingual disclaimer in the footer as before. One `h1` (the module title).
- **The series and the year (D-153, for the owner to see):** the series is `faostat.qcl.1717.5510` (Cereals, primary: production), named once as the cereals headline's series; it exists in `2026-12-faostat-ne-21` (checked in its catalogue). The period is `latestWellCoveredPeriod` (`src/core/statistics/home-period.ts`): the latest period whose count of areas with a number is at least **90 %** of the largest count in the periods held. The release indexes hold no per-period counts, so the counts come from the series' newest shard (the one the map needs anyway; older shards are never fetched on the home), and the page says "years loaded". On `-21` it opens on **2024: 178 of 182 areas**. No hard-coded year. A release without the series, or without a qualifying period, shows an empty state (`StateMessage`), never another series.
- **Headlines unchanged in substance:** same five series, values, periods, units, status, flags, and sources. `tests/unit/features/home.test.tsx` compares the panel's headline text with the Overview's own output on main for the same synthetic release (captured by running main's module). Real-release check on `-21`: the five cards' text is byte-identical between main's build and this branch, in EN and FR.
- **Old links:** `#/`, `#/overview`, `?v=1`, `lang=fr`, `lite=0|1` each open the home (`home.spec.ts`, 7 links, desktop and 360 px). Selecting an area writes `#/overview/<area>?v=1` (the usual parameter) and that link opens in a new tab (real-release test).
- **Performance:** MapLibre stays lazy (the shell grew 0.8 KiB gzip, 181.8 against 181.0 KiB on main: strings and one core function); in low-bandwidth mode the simple map is drawn and no MapLibre request is made (real-release e2e from network requests). `npm run perf` on `-21`, mid-tier, 3 runs, cold and warm: home cold p50 4,897 ms, p95 5,029 ms (29 ms over the 5,000 ms line the Agriculture route is measured against; Agriculture itself 4,664 ms against 4,775 ms on main); warm p95 1,638 ms. The filter budget fails in this container on main too (379 ms) and on the branch (426 ms); the change does not touch it. Recorded in **ADR 0008**; no budget loosened. `scripts/perf.mjs` now waits for the home's map (or its empty state, which the fixture shows) and profiles `overview-lite`; CI's fixture perf step first failed on the fixture because the map never drew there, and passes with the empty state counted as ready (CI's own command run locally).
- **Layout shift (PerformanceObserver, real release, 3 runs):** home **0.007 at 1280 px and 0.067 at 360 px, against 0.810 and 0.896 for main's Overview**. Held space while the page's code loads (`.shell__reserve`) and while the map's data loads (`.home__stage` height, `.home__panel-reserve`).
- **Tests added:** `tests/unit/core/home-period.test.ts` (7), `tests/unit/features/home.test.tsx` (7), `tests/e2e/home.spec.ts` (old links, empty state on the fixture, cards as links, axe in both themes and both languages at 1280 and 360 px; on a real release: first screen, low-bandwidth network assertion, area link in a new tab). Existing specs needed no edit.
- **Fixture limit:** the synthetic fixture release has no cereals series (the compare spec depends on that), so the map is exercised in unit tests (an in-memory release) and on `-21` by the real-release tests above; on the fixture the e2e checks the empty state.
- **For UX-09:** layout shift at 360 px on Agriculture is **0.341** (UX-05 measurement, same on main), above the 0.25 poor line; skeletons sized to maps, charts, and cards (UX-09) should close it. The home is at 0.067 there.

**Verified (commands run in this session)**

- `npm run typecheck`, `npm run lint`: clean. `npx vitest run tests/unit`: 1051 passed in 91 files.
- `npm run e2e` (fixtures, desktop and 360 px, axe): **558 passed, 152 skipped, 0 failed** (9.4 min). The skip count is 146 plus the 6 new real-release runs in `home.spec.ts`, which skip without `AGRINEXUS_E2E_RELEASE` (so CI will show 152). `home.spec.ts` real-release tests also run on `-21` locally: 6 passed.
- `npm run build && npm run size`: initial shell **181.8 KiB gzip against 181.0 KiB on main**. `npm run check:dist`: 62 files. `security_scan.py --dist dist`: 0 findings. `npm run perf` as above.
- **Looked at (screenshots, not committed), on `-21`:** the first screen at 1280 × 720 in light (EN), dark (FR), and forced colours (EN); the full page at 360 px in light (EN), dark (FR), and forced colours (EN). Not looked at by eye: the 1280 px full page, light FR, and the fixture's empty state (covered by tests).
- **Not run:** a screen-reader pass; the other real-release specs on `-21` (only `home.spec.ts` real-release tests, 6 runs).
- **Next:** UX-07, not started.

## UX-05 page layout and map panel (23 December 2026)

- **Done:** page column 80 rem (header and page left edges now line up; checked at 1440 px in `layout.spec.ts`). `.indicator__workspace` is one column below 64 rem and map plus a 22 rem panel from 64 rem. The panel holds the theme and indicator pickers, period, legend, selected-area card (`indicator.areaCard.heading`), Download menu, and credits. The legend is the first block in the panel, so below 64 rem it sits directly under the map. The DOM is the visual order (map, then panel); no CSS `order` or `-reverse` anywhere (unit test `layout-css.test.ts`, e2e DOM-order check). Keyboard help is a `<details>` disclosure (`map-keys-help`), closed by default. New `src/ui/DownloadMenu.tsx` (built on the UX-02 `Menu`) named "Download map data" / "Télécharger les données de la carte"; period CSV, series CSV, metadata JSON, map SVG, and map PNG sit in it with their existing test ids. The Change view (`ChangeSection`) uses the same menu (`download-change`, `export-change-map-svg|png`). The panel is a persistent element with portals into two slots, so the controls stay mounted (focus and the period slider survive loading and map states).
- **Exports:** CSV, JSON, and map SVG/PNG content unchanged. Byte comparison against main's build on the fixture release (same page, period, language): period CSV, series CSV, and map SVG are **identical (same SHA-256)** for Agriculture EN, Agriculture FR, Agriculture at 360 px, and Trade EN (12 files). Map image exports are composed from data and do not read the DOM. Chart image exports do read the drawn width, and the wider column would have changed the trend export from 1008 to 1296 px; `.trend-chart__canvas` and `.scatter-chart__canvas` now stop at 60 rem, so the trend SVG header is `width="1008"` as on main.
- **Map resizing:** MapLibre follows its container by ResizeObserver; `layout.spec.ts` resizes the window across 64 rem with an interactive map (skips where WebGL is unavailable). The SVG map in low-bandwidth mode (`lite=1`) uses the same workspace and is tested. **Split maps** keep their own auto-fit grid (two 24 rem maps side by side when they fit, stacked otherwise), own legend, and own export bars; tested at 1280, 1024, 768, and 360 px. They are not moved into the panel, because two maps each need their own indicator and period controls.
- **Layout shift:** the stage reserves `clamp(16rem, 55vw, 30rem)` until the map mounts. `npm run perf --release fixture-0001 --profile mid-tier --runs 1 --route '/#/agriculture/m49:854?v=1&i=faostat.qcl.56.5510'` runs on the fixture and passes its budgets (shell 182.1 KiB, usable map p95 2,358 ms). Page-level CLS from a PerformanceObserver on Agriculture, three runs each: 1280 px **0.149 on this branch against 0.201 on main**; 360 px **0.341 against 0.321 to 0.335**. At 360 px the shifts come from the footer and the controls form before the data loads (the footer moves out of view as content arrives), not from the map; main's were the same kind. Not closed: that is a pre-existing figure to address in UX-06 or later.
- **Print:** panel prints under the map, legend, credits, and area card keep together; the Download menu is hidden (`layout.spec.ts` print test).
- **Colours:** panel borders neutral; no new accents (D-146, D-147, D-152).
- **Spec edits (all because the files now live in the Download menu):** `tests/e2e/shell.ts` gains `openDownloads(page)`; `await openDownloads(page)` was added before download or export steps in `agriculture`, `attribution`, `climate`, `integrated-workflows`, `real-release`, `share-reproduce-export`, `theme-playback-globe`, and the `download()` helper in `security`. The axe calls in the Period playback test (3), the Compare and Profile share test, and the two layout tests that open a disclosure now scroll to the top first, because a control scrolled under the sticky header reads as cramped to axe's target-size rule; this is a test-state fix, no markup was weakened. The unit tests in `agriculture.test.tsx` open the menu first.
- **Tests added:** `tests/e2e/layout.spec.ts` (legend adjacency at 1280, 1024, 768, and 360 px: beside or directly below within one gap, nothing between; no sideways scroll; DOM order; Download menu name EN/FR, test ids, axe open, Escape returns focus; keyboard-help axe open; area card; interactive resize; lite; split maps; print), `tests/unit/layout-css.test.ts`, `tests/unit/ui/download-menu.test.tsx`.

**Verified (commands run in this session)**

- `npm run typecheck`, `npm run lint`: clean. `npx vitest run tests/unit`: 1029 passed in 88 files before the last doc edit; `layout-css.test.ts` adds 5.
- `npm run e2e` (fixtures, desktop and 360 px, axe): **532 passed, 146 skipped, 0 failed** (9.6 min); the skip count equals main's 146.
- `npm run build && npm run size`: initial shell **181.0 KiB gzip against 180.8 KiB on main** (+0.2 KiB; budget 500). `npm run check:dist`: 62 files. `security_scan.py --dist dist`: 0 findings.
- **Looked at (screenshots, not committed):** Agriculture, Food security, Trade, Climate & Resources at 1280 px (light EN, dark FR), 1024 px (light FR, forced colours EN), and 360 px (light EN, dark FR, forced colours EN); split maps at 1280, 1024, and 360 px (light EN, dark FR).
- **Not viewed or run:** forced colours in FR; 1024 px dark; a screen-reader pass; a real release (`real-release` specs edited but not run, they need a local real release).
- **Next:** UX-06, finished in the section above.

## UX-04 theme identity (22 December 2026)

- **Done:** `data-module` on `main`, on the current nav item, and on cards that name their module; `--module-accent` in `tokens.css` resolves to the D-146 accent (Agriculture, Food security, Trade, Climate & Resources) or `--brand` (the other five). The accent is used for the current nav marker (bar and icon), the page-title rule and icon, and the card top border and icon, nowhere else (a unit test lists the selectors). Nine icons in `src/ui/icons/module.tsx` (the state icons moved to `src/ui/icons/state.tsx`); `ValueCard` takes `module` and shows `ModuleTag` (icon and name); Overview headline cards and the country profile pass it.
- **Navigation widths (D-152, decided, reversible):** probe measured in the fixture font at 1280 px (band 1,248 px). Icon on the current item only (shipped): English 993 px, French 1,205 px, both flat. Icon on all nine items (measured by padding every probe item): English 1,201 px (flat), French 1,413 px (would be the Menu at every width up to 1,440 px). So the flat row has the icon on the current item only and the Menu has one on every item. The probe counts the current item's icon (`shell__nav-probe-current`). Labels are never dropped.
- **Tests:** `tests/unit/theme-identity.test.tsx` (each module resolves to its accent or brand; nine icons decorative, currentColor, no text, all different; title, current nav item, and every `[data-module]` element hold their icon and name; the only selectors that read `--module-accent`; no `--theme-*` or `--module-accent` in `src/geo`, comparison colours, chart and legend files, or indicator code), `tokens.test.ts` (four accents on `--brand-tint`, both themes), `tests/e2e/theme-identity.spec.ts` (axe on all nine pages in light and dark; forced colours). One existing spec edited, for a reason: `shell.spec.ts` "the nine items share one row at 1280 px" (EN and FR) assumed French is flat at 1280 px in every font. In a DejaVu-like font (the CI runner's; reproduced locally) French needs 1,270 px with the current item's icon against a 1,248 px band, so D-151 correctly shows the Menu; before icons it needed about 1,244 px and fitted by 4 px. The test now reads the page's own probe measurement and expects the flat row when it fits and the Menu when it does not.

**Verified (commands run in this session)**

- `npm run typecheck`, `npm run lint`: clean. `npx vitest run tests/unit`: 1027 passed in 87 files (32 new in `theme-identity.test.tsx`, 4 new token pairs).
- `npm run e2e` (fixtures, desktop and 360 px, axe): **500 passed, 146 skipped, 0 failed** before the spec edit above (CI's first run failed only that test, 2 runs); `shell.spec.ts` re-run after it: 34 passed. New `theme-identity.spec.ts` (3 tests, 6 runs). Skip count 146 locally; CI to confirm.
- `npm run build && npm run size`: initial shell **180.8 KiB gzip against 180.0 KiB on main** (UX-03 merge; +0.8 KiB; budget 500). `npm run check:dist`: 62 files. `security_scan.py --dist dist`: 0 findings.
- **Looked at (screenshots, not committed):** Overview, Agriculture, Food security, Trade, and Climate & Resources at 1280 px (light and dark, EN) and 360 px (light, dark, forced colours, EN); the Overview cards in FR (light, dark, forced colours); the nine icons, light and dark.
- **Not viewed or run:** the FR 1280 sheets by eye; 360 px FR; a screen-reader pass; a real release; layout-shift measurement.
- **Next:** UX-05 (page layout and map panel), finished in the section above.

## UX-03 app shell and navigation (22 December 2026)

Branch `claude/ux-03-shell`; one pull request. Presentation and structure of the header only: no statistic, flag, period, unit, source, or label changed; every nav label is as it was in EN and FR ("Build with FAOSTAT" included); every `data-testid`, landmark (banner, navigation "Modules", main), heading level, and URL parameter is kept. No new dependency or icon font.

- **Header:** `src/app/App.tsx`, `Wordmark.tsx`, `app.css`. One row of about 57 px (56 plus the border) holding the wordmark and subtitle, search, Share, and Settings. From 56rem it is sticky (`z-index` above the page, the search list, and the Settings panel); below that it wraps (brand, search, then Share and Settings) and scrolls away, so a 360 px screen keeps its height. **Chosen: not sticky under 56rem** (the brief said under 48rem; between 48 and 56rem the single row does not fit). `html { scroll-padding-top: 4.5rem }` from 56rem keeps a focused control clear of it (WCAG 2.4.11); the e2e check fails without it.
- **Settings:** the UX-02 `Menu` (disclosure, `aria-expanded`, `aria-controls`, Escape returns focus) with a new `closeOnOutside` option (pointer or focus outside closes it; the food-balance Menu does not use it). The trigger reads "Settings · EN" or "Paramètres · FR". The language buttons keep `lang`; the theme group keeps `theme-switch`; the low-bandwidth button keeps `lite-toggle`; the note it points to is just under the header. The bilingual disclaimer is in the footer on every page, not behind a menu.
- **Navigation:** nine flat items, no "Tools" group, labels only (icons are UX-04). **Option B, owner decision, recorded as D-151 (amends D-149):** the row is flat when the nine items fit on one row and collapses into the "Menu" disclosure (`nav-toggle`) only when they do not, in the same order, with choosing an item closing it. `src/app/useNavFit.ts` measures a hidden copy of the row (the probe, `shell__nav-probe`, labels drawn from `data-label` so the page holds no second copy of the text) against the nav band with a `ResizeObserver`, before first paint, again when the language or the current page changes, and after `document.fonts.ready` and font loading. `src/app/navFit.ts` (unit-tested) adds 8 px of hysteresis: a collapsed row returns only when it fits with 8 px to spare. Below 48rem it is always the Menu; without `ResizeObserver` the earlier 80rem rule applies. The band keeps one height (52 px) in both states, so a change moves nothing below it (e2e checks equal heights). Measured in the fixture build's font, at `--text-sm` with the current item bold: French ends at 1,197 px, English at 985 px; so at 1024 px English is flat and French is the Menu, at 1280 px both are flat (French with 67 px spare), at 360 px both are the Menu. The labels are never truncated, abbreviated, or shrunk. A wider font on a reader's machine collapses earlier, by design.
- **Current page:** `aria-current="page"`, `--brand-tint` fill, a 3 px `--brand` bar, and bold (not colour alone). Under forced colours the bar is Highlight and the unused bars are painted as the page (a transparent border is drawn in forced colours).
- **Focus order** (e2e): skip link, brand, search, Share, Settings, the nine items, then the page. The skip link is fixed above the header while focused.
- **Wordmark:** approved by the owner as drawn, 22 December 2026 (`docs/BRANDING_REVIEW.md` section 4). Light and dark images at 1280 and 360 px were sent in the session chat, not committed.
- **Print:** the header is static, shows the brand and subtitle, and hides search, Settings, and the navigation (`.shell__nav` stays the class the print specs look for). Forced colours: a 1 px `CanvasText` bottom border. Reduced motion: no transition.
- **Layout:** the header and navigation use a band up to 80rem wide; the page column stays 60rem (`.shell__column`), so the header is wider than the page at 1280 px.
- **For UX-05:** the 80rem header band and the 60rem page column misalign at 1280 px (the header's left edge is at 16 px, the page's at 160 px). That was accepted until UX-05 widened the content column to 80rem, which should line them up; check the left edges then.
- **Also changed:** `src/features/overview/api-section.css` lets the long field name "AuthenticationResult.AccessToken" break (`overflow-wrap: anywhere` on the steps, not on the code blocks). It overflowed a 360 px screen by 10 px with wide letter spacing; the reflow check (`a11y-m6`) sees it once the header changes the timing, and it also reproduced on main when polled after half a second.
- **CI font finding:** the first CI run failed all 24 reflow runs (`a11y-m6`, "text spacing, sideways", 9 px): CI's system font is wider than the one here, and the brand block (`flex: 0 0 auto`) could not shrink at 360 px with wide letter spacing. It now shrinks and wraps (`flex: 0 1 auto`, `overflow-wrap: anywhere`). Reproduced here by forcing DejaVu Sans into the text-spacing step (9 px before, 12 of 12 reflow tests passing after); that check used a throwaway copy of the spec and is not committed.
- **Spec edits** (header behaviour really changed; each opens the Settings menu or the nav disclosure first, with the same test ids and the same assertions; helpers in `tests/e2e/shell.ts`): `climate.spec.ts` (language switch, two places), `lite.spec.ts` (low-bandwidth switch), `theme-playback-globe.spec.ts` (theme and language, six places), `smoke.spec.ts` (language, nav link), `compare.spec.ts` and `profile.spec.ts` and `trade.spec.ts` and `integrated-workflows.spec.ts` and `a11y-m6.spec.ts` (nav links at 360 px, where the nav is the disclosure); `compare.spec.ts` and `profile.spec.ts` also scroll to the top before one axe run, because the sticky header covers a button that a click had scrolled to the top edge (axe's target-size rule). Unit specs `app-shell.test.tsx` and `features/agriculture.test.tsx` open Settings first. New: `tests/e2e/shell.spec.ts` (12 tests) and `tests/unit/app-header.test.tsx` (11).

**Verified (commands run in this session)**

- `npm run typecheck`, `npm run lint`: clean. `npx vitest run tests/unit`: 987 passed in 86 files (4 new in `tests/unit/app-nav-fit.test.ts`, including the hysteresis walk).
- `npm run e2e` (fixtures, desktop and 360 px, axe), after the measured-fit change: 489 passed, 146 skipped, 1 failed (`integrated-workflows` IW-01b on desktop: a lazy chunk was missing because I rebuilt `dist/` while the run was going; the test passes alone, 2 of 2). `shell.spec.ts` now has 17 tests (34 runs), none font-dependent for D-151: they read the width the page itself measures (the probe) for English and French, size the window so that the band is that width plus or minus 24 px, and check flat and Menu for each language with axe; one more picks a window between the two widths and checks English flat, then French Menu after switching in Settings with no reload (a page marker survives; equal band height), then English flat again. It skips only if French is less than 48 px wider than English, with the numbers. Also 360 px (Menu in both languages, axe open and shut).
- `npm run build`, `npm run size`: initial shell **180.0 KiB gzip against 178.2 KiB on main** (+1.8 KiB; budget 500). `npm run check:dist`: 62 files. `security_scan.py --dist dist`: 0 findings.
- **Looked at (screenshots for review, not committed):** header, light and dark, 1280 and 360 px, EN and FR (two contact sheets); Settings open (dark 1280 EN; light 1280 FR, forced colours); the nav disclosure at 360 px (light EN forced colours; dark FR). Taken before the measured-fit change, whose visible result at 1280 and 360 px is the same; the 1024 px layouts are checked by e2e, not by eye. **Not viewed:** the other generated combinations.
- **CLS:** not measured with a layout-shift observer. The row is chosen in a layout effect before first paint, and e2e asserts the band has the same height flat and collapsed.
- **Not run:** a screen-reader pass; a real release.
- **Next:** UX-04 (theme identity), not started.

## UX-02 shared components (22 December 2026)

Branch `claude/ux-02-components`; one pull request; presentation only (no statistic, flag, period, unit, source, or label changed; every `data-testid`, landmark, heading, live-region role, and URL parameter kept; no e2e spec edited; no new dependency or icon font).

- **Components (`src/ui`, exported from `index.ts`, styled in `ui.css` with tokens only):** `Button` (primary on `--brand` and `--on-brand`, secondary, quiet; `pressed` sets `aria-pressed` and takes the UX-01 pressed look), `Select` (a native select, so keyboard and assistive behaviour stay), `Menu` (the WAI-ARIA disclosure pattern; Enter and Space toggle it, Escape closes it and returns focus to the trigger; the panel element is always present so `aria-controls` resolves), `Notice` (info, success, warning, danger: inline icon plus a visible word, EN and FR, `notice.*` keys; the caller sets the live-region role), `StateMessage` (empty, withheld, error: icon and frame; no heading, so the outline is unchanged), `Badge` (neutral outline, no state colour, text verbatim), `Skeleton` (`aria-hidden`; shimmer off under `prefers-reduced-motion`; hidden in print; dashed outline under forced colours). Icons are drawn inline in `icons.tsx`.
- **Styles load with the shell:** `src/app/main.tsx` imports `ui/ui.css`, so the Share button is styled on the catalogue route and every other route (the UX-01 finding). Cost: the initial shell is 178.2 KiB gzip against 175.9 KiB (+2.3 KiB: the stylesheet 1.7, the components 0.6); budget 500.
- **Pilots (one place each; text, test ids, roles, and headings unchanged, except the Notice's required visible word):** Share button (`ShareButton.tsx`); theme and series pickers (`IndicatorView.tsx`, `Select`); food-balance disclosure (`FoodBalancePanel.tsx`, `Menu`: same label, `food-balance-open` on the trigger, same panel id); link and pin notices (`App.tsx`, `Notice kind="warning"` with `role="alert"` and the same test ids; the Dismiss button is a `Button`; the one addition is the word "Warning" or "Attention"); `period-unavailable` and `change-unavailable` (`StateMessage`, `role="status"` kept); flags cell of the ranking table (`Badge`: the flag letters verbatim, the missing value still a plain dash); headline cards' loading state (`ValueCard.tsx`, `Skeleton` beside the unchanged loading message).
- **Review changes:** `change-unavailable` is `kind="empty"` (a data gap, not values held back; `withheld` is for values the release holds and chooses not to show, and the component's comment says so). A new e2e spec, `tests/e2e/ui-components.spec.ts` (5 tests, desktop and 360 px), checks in a real browser: the food-balance Menu (Enter opens, Escape closes and focus returns to the trigger, Space opens again, axe passes while open), the Share button at least 44 px tall on trade and the catalogue, and the link notice starting with "Warning" or "Attention" with `role="alert"`.
- **Tests:** `tests/unit/ui/components.test.tsx` (23): accessible name and role, Enter and Space, `aria-pressed`, `aria-expanded` and `aria-controls`, Escape returning focus, a Notice's word in EN and FR with its icon hidden, StateMessage and Badge text and roles, Skeleton hidden with its reduced-motion rule, the 44 px minimum (`min-height: 2.75rem` on `.btn` and `.select`, asserted on the stylesheet), and the shell import of `ui.css`. `tokens.test.ts` already scans `ui.css` for raw colours, sizes, radii, and spacing; its allowlist lost `0.3rem` and `0.7rem`, which the old share rule used. `notice.info` joined the identical-in-both-languages list ("Information").

**Verified (commands run in this session)**

- `npm run typecheck`, `npm run lint`: clean. `npx vitest run tests/unit`: 972 passed in 84 files.
- `npm run e2e` on the fixture release (desktop and 360 px, axe included): 450 passed, 146 skipped, 0 failed.
- `npm run build`, `npm run size` (178.2 KiB), `npm run check:dist` (62 files); `security_scan.py --dist dist` is in the PR's checks.
- **Screenshots (for review, not committed; Chromium emulation of the fixture release):** 64 of the Share button on the catalogue, the link and pin notices on the overview, and the indicator page with its pickers (light and dark, 1280 and 360 px, EN and FR, forced colours off and on), 6 of `period-unavailable`, `change-unavailable`, and the open food-balance Menu (light and dark, 1280 px EN), and 3 of the Skeleton and the flags Badge. **Viewed:** catalogue Share button light 1280 EN; notices dark 360 FR and forced-colours light 1280 EN; indicator page light 1280 EN and dark 360 FR forced colours; `period-unavailable` light 1280 EN; food-balance Menu open dark 1280 EN; the ranking table's flags Badge; the Skeleton under forced colours; after review, `change-unavailable` and the Skeleton in dark at 360 px in French.
- **Not run or not seen:** a screen-reader pass; every screenshot not listed as viewed (among them the light Menu and the light 360 px Skeleton). The dark 360 px Skeleton bars are faint (decorative, `aria-hidden`), which is intended.
- **Next:** UX-03 (app shell and navigation), not started.

## UX-01 finished (22 December 2026)

Branch `claude/ux-01-tokens`; one pull request; presentation only (no statistic, flag, period, unit, source, or label changed; every `data-testid`, landmark, heading, live region, and URL parameter kept).

- **Pressed toggles (D-146).** One rule in `src/app/app.css` covers every `button[aria-pressed='true']` except the stories tabs and `.link-button` (the selection links in the ranking and partner tables keep their link look; table selection is UX-08): `--on-brand` on `--brand`, a check mark before the label (`content` with an empty alternative text, so a screen reader does not read it), and weight 600; the playback toggle (`period-play`) takes the fill without the check mark, since a check suggests a completed choice and not an action in progress. The old per-stylesheet rules that painted pressed toggles in `--fg` were removed. Under forced colours the same selector maps to Highlight and HighlightText with a 2 px border.
- **Focus.** All focus rings were already `--focus`; the anchor ring used `currentColor` and now uses `--focus`. Rings are 3 px with a 2 px offset, so they sit on the page and never touch a brand fill; a focused pressed toggle also gets an inner 2 px ring in `--on-brand`. `--focus` against `--brand` is about 1:1, so the offset is what keeps it distinguishable: the test checks the offset and the inner ring instead of that pair.
- **Spacing.** Padding, margin, and gap values of 4, 8, 12, 16, 24, 32, and 48 px (0.25 to 3 rem) now use `--space-1` to `--space-12` in every stylesheet outside `tokens.css` and print rules. Left raw, with a reason each in the `OFF_SCALE_ALLOWED` list of `tests/unit/ui/tokens.test.ts`: 0.05, 0.1, 0.125, 0.15, 0.2, 0.3, 0.35, 0.375, 0.4, 0.45, 0.55, 0.6, 0.65, 0.7, 0.85, 0.9, 1.2, 1.25, and 1.35 rem, and a `-1px` overlap.
- **Tests.** `tests/unit/ui/tokens.test.ts` (116 tests) adds: `--focus` against `--surface-subtle` and `--brand-tint`; no raw on-scale spacing and no unlisted off-scale spacing in any stylesheet; every allowlisted value still used; every focus ring is `--focus` or Highlight and at least 2 px; the pressed rule, its check mark, its forced-colours mapping, and the inner ring exist; no pressed toggle is still painted in `--fg`.

**Verified (commands run in this session)**

- `npm run typecheck`, `npm run lint`: clean. `npx vitest run tests/unit`: 949 passed in 83 files.
- `npm run e2e` on the fixture release (desktop and 360 px, axe included): 450 passed, 146 skipped, 0 failed; no e2e spec was edited.
- `npm run build`, `npm run size` (initial shell 175.9 KiB gzip, against 175.8 KiB before this change and a budget of 500), `npm run check:dist` (62 files), `security_scan.py --dist dist` (0 findings).
- **Looked at (screenshots for review only, not committed):** the overview, trade, and catalogue pages of the synthetic fixture release, light and dark, at 1280 and 360 px, in English and French, with and without forced colours (Chromium emulation): 48 images, of which I viewed light 1280 EN, dark 360 FR, forced-colours light 1280 EN, dark 1280 FR (catalogue), and forced-colours light 360 EN. The pressed toggles show brand green with a check mark in light and a light green with dark text in dark, indigo (Highlight) under forced colours, and the focus ring and inner ring show on a focused pressed toggle. At 360 px the toggles wrap onto three rows without overflow.
- **Second look after review:** trade and the agriculture indicator page, light, 1280 px (playback running: "Pause playback" on brand without a check mark; the two selection toggles beside it with check marks); the geo-frame projection switch in dark at 360 px in French and under forced colours at 360 px (pressed "Carte plane" with its check mark, focused "Globe" with its ring); the ranking table with a link button forced to `aria-pressed="true"`, with forced colours off and on (computed style: transparent background, link colour, no check mark, as before). The fixture has no bilateral partners and no selected area on the ranking, so no real pressed `.link-button` renders there; I set the attribute by script to check the CSS.
- **Seen and not changed:** on the catalogue route the Share button is unstyled (it looks like a small grey box in dark mode), because `ui.css` loads only with the chart components; this predates this change (no share rule was touched). Fix with the shared Button in UX-02. The forced-colours search placeholder is maroon: no stylesheet sets a placeholder colour, so it is the browser's own forced-colours rendering (left as is).
- **Not run:** a screen-reader pass of the check-mark cue; a real-release e2e; the 20 px section rhythm (1.25 rem) is not migrated because it is not a step of the token scale.
- **Next:** UX-02 (shared components), not started here.

## FAOSTAT and Natural Earth–only edition (21 December 2026; PR 1 of 3)

Brief: `docs/agent/FAOSTAT_ONLY_EDITION_PROMPT.md`. UNICEF has not confirmed that the JME estimates may be redistributed (L-07), so the next release holds FAOSTAT and Natural Earth only. Nothing is deployed, published, or dispatched by this work.

**Live state read through `gh api` on 21 December 2026**

- `repos/bakodramane/AgriNexus_FAOSTAT/pages` and `…/environments`: refused by the proxy (HTTP 403, "Access to this GitHub API path is not permitted"). Not guessed.
- Releases: `data-2026-12-agri-fs-climate-19` and `-20` both list `draft: false`, `prerelease: true`, five assets each, updated 2026-12-21 10:25 UTC. **This disagrees with the owner's report that both are back to draft:** they were marked pre-releases instead (see action 22).
- **Pages is off (verified):** after the owner allowed `bakodramane.github.io` and `faostatservices.fao.org` in this session's network policy, `https://bakodramane.github.io/AgriNexus_FAOSTAT/` and `…/data/current.json` both return HTTP 404. `GET https://faostatservices.fao.org/api/v1/ping` returns HTTP 200 without credentials (status only; no sign-in was attempted).
- **Releases still list as non-draft pre-releases** (re-read after the site check, same result): their assets are public.
- The attached PDF is the Developer Portal's **Welcome** tab (captured 21 April 2026), not the "API documentation" tab. It shows an access token and the owner's e-mail: neither is copied into any file.

**Done in PR 1 (`claude/faostat-ne-21-scope`)**

- `config/releases/2026-12-faostat-ne-21.yaml`: `-20`'s config without `sdmx_sources` and the three `unicef_jme.*` series; the new EN/FR title. Test: `test_release_21_is_the_20_config_without_the_unicef_feed` (domains and every other series identical; every FS series kept).
- App: `headlines.ts`, `sdg.ts` (item series lists, resolved against the release's own series), `profile/model.ts`, `catalogue/filter.ts`. No `unicef_jme` id remains in `src/`. Mappings: D-144 (owner decision: SDG 2.2.1 and 2.2.2 use FAOSTAT's FS 21025 and 21041, and the profile's wasting row FS 21026, added to the register and `-21`, verified against the FS archive).
- Catalogue: `config/catalogue.yaml` `if_absent`, read by `catalogue.py`: the UNICEF feed is "Not included in this release" (restricted or pending) when no series of it is in the release. Test: `test_a_source_the_release_leaves_out_is_marked_not_included_in_this_release`.
- Gate: `source_scope` in `config/publish-allowlist.json` and `scripts/check-dist.mjs`; five new tests in `tests/unit/check-dist.test.ts`, including a planted `unicef_jme` shard.
- e2e: the fixture `food-security` spec expects the held-back reason; `real-release.spec.ts` skips its JME tests on a release without the series and checks the FAOSTAT count; `faostat-showcase.spec.ts` checks the catalogue's "Not included" entry on a real release.
- Docs: D-142, D-143, `docs/DEPLOYMENT.md` (rollback demonstration suspended), `docs/LICENCE_REGISTER.md` change log, `docs/release-notes/2026-12-faostat-ne-21.md`.

**Verified (commands run in this session)**

- `npm run typecheck`, `npm run lint`: clean. `npm test`: 823 passed, 2 skipped.
- `npx vitest run tests/unit/check-dist.test.ts`: 26 passed.
- `uv run --project pipeline pytest`: 857 passed, 12 skipped (the FS archive is now cached, so more tests run); `agrinexus series --verify --domain FS`: 0 problems, 229 series. `ruff check` and `ruff format --check` on `pipeline`: clean. `npm run schemas:check`: up to date.
- `agrinexus release --fixtures`, `npm run build`, `npm run size` (initial shell 174.3 KiB gzip, budget 500), `npm run check:dist` (app-only build: 61 files), `security_scan.py --dist dist` (0 findings): passed. `scripts/data_release.py --dry-run --fixtures` stopped at `check:dist` on the synthetic release, as it must.
- `npm run e2e` (all specs, fixture release, desktop and 360 px, axe included): 448 passed, 0 failed, 146 skipped (live smoke needs a site address; real-release specs need `AGRINEXUS_E2E_RELEASE`), run before D-144; after D-144 the `food-security`, `smoke`, `profile`, and `catalogue` specs: 38 passed, 32 skipped.

**Real local build of `-21` (21 December 2026; nothing published or uploaded)**

- `agrinexus release --config config/releases/2026-12-faostat-ne-21.yaml` from freshly fetched bulk inputs (15 FAOSTAT archives, FR code lists, catalogue of 69 datasets, Natural Earth v5.1.2; about 65 minutes): **334 series** (223 FAOSTAT, 111 derived), 369 geographies, 612 periods, **2,825,374 observations**; QA **0 errors**, 1,628 warnings of the five expected kinds (yield_identity 1,426, label_from_data_file 119, area_label_differs 37, historical_area_after_last_year 28, yield_outlier 18). Source reconciliation: **0 mismatches** in 1,392 sampled rows (58 strata; population 1,898,379). Derived check: 111 series, 926,995 values, 0 mismatches. Sources in the manifest: FAOSTAT and Natural Earth only.
- `release-diff` against `-20` (package downloaded through the REST asset API; SHA-256 `a1dd97bb…08d3` equals its `.sha256` asset and the checksum recorded above): **removed** the three `unicef_jme.*` series and the source `unicef_jme:NUTRITION:2026-12-19`; **added** `faostat.fs.21025.6121`, `faostat.fs.21041.6121`, `faostat.fs.21026.6121`. **One other difference, explained:** FAOSTAT republished FBS on 2026-12-21 (`-20` used 2026-11-23), so FBS values changed (110 values, 148 keys removed) and the FBS-derived ratios lose a few observations (for example `derived.import_dependency.fbs.2511`: 1,888 to 1,813 observations, 141 to 131 geographies). No other domain changed.
- A Pages build (`AGRINEXUS_BASE=/AgriNexus_FAOSTAT/`) with the release: `npm run check:dist` 2,599 files, all on the allowlist; `security_scan.py --dist`: 0 findings. The only file that names the UNICEF feed is `catalogue/domains.json` (the "not included in this release" entry); no `unicef_jme.` id and no `sdmx.data.unicef.org` URL elsewhere.
- `AGRINEXUS_E2E_RELEASE=releases/2026-12-faostat-ne-21 npm run e2e -- attribution real-release security`: **202 passed, 18 skipped, 0 failed** (re-run after the intro-text fix, 21 December 2026; desktop and 360 px; the skips are the bilateral-trade tests, which this release does not carry by design). This includes the FAOSTAT stunting card, SDG 2.2.1 and 2.2.2 changes (-3.2 pp, +0.2 pp), and the profile nutrition card.
- **Found by the real build and fixed:** the Food security intro and the README still named the UNICEF estimates as a source; both now say FAOSTAT only, and `tests/unit/i18n/faostat-only.test.ts` holds it. The e2e above ran before that text fix; the unit tests after it pass (825 plus the new test), and no spec asserts those strings (checked by search).

**Not run**

- Nothing from the brief's list remains unrun for PR 1: the real-release e2e was re-run after the text edits (202 passed).

**Owner actions added**

22. **Part 0 is complete (D-143).** Pages is unpublished (404, verified). Releases `-19` (id 489190891) and `-20` (id 489266187) are both `draft: true` with five assets each, read through `gh api` on 21 December 2026 after the owner ran the change from their own machine (GitHub's web form cannot return a published release to draft; sessions are refused with 403). A stray empty draft was deleted by the owner. Nothing remains open.
23. **`faostat-api` environment** (for PR 2): reported done by the owner; this session cannot read environments, so it is not verified.
24. **Allow `faostatservices.fao.org`** in the agent's network policy: **done** (approved on the session's card, 21 December 2026, together with `bakodramane.github.io`).
25. **API documentation tab:** the attached PDF is the Welcome tab. An export of the "API documentation" tab is still needed for the PR 2 ADR; remove the token and e-mail from any export before sharing.
26. **Closed:** PR 90 (the API-resilience change) merged, so `-21` can be dispatched as a dry run without a failed API sign-in stopping the build.

## `-21` published and deployed (21 December 2026; owner action 20 for `-21`, M6-10 first deployment)

**Done (by the owner, read back here).** The owner published the draft `data-2026-12-faostat-ne-21` at 20:06 UTC (release list read through `gh api`: published, not a pre-release; the `-19` and `-20` releases remain drafts). The `deploy` workflow ran as a dry run (50888924916) and for real (50889597736), both on `main` at `4845b80` (PR 92 merged): the dry run's build job succeeded and the later jobs were skipped; the real run's build, deploy, and live smoke jobs succeeded.

**Verified here.** `https://bakodramane.github.io/AgriNexus_FAOSTAT/` returns 200; `data/current.json` names `2026-12-faostat-ne-21` with `synthetic: false` and manifest SHA-256 `6894b6ec30e30de245a45119b4cd60d0eaccca034507aa82cb300df254cb5383`; the live `manifest.json` (957,278 bytes as served) contains no `unicef_jme` and no `sdmx.data.unicef.org` text.

**Reported by the orchestrator session from the run logs (not re-run here).** `check:dist` 2,600 files, initial shell 175.5 KiB gzip, site 481.59 MB, security scan 0 findings, both builds with `dist/` SHA-256 `e423a8f9…9052`.

**Source-lock check.** The bulk dates of the 15 domains in `docs/registry/2026-12-21-edition-dates.json` were checked against the `vintage` of the 15 `kind: data` entries in the published `-21` source lock (`source-lock-2026-12-faostat-ne-21.json`, release 491698941) by the orchestrator session on 21 December 2026: all 15 are identical, SDGB 2027-02-28 included. This session did not read the lock.

**Still open**
- **Rollback demonstration (M6-10).** It needs a second FAOSTAT-only release; `-19` and `-20` carry UNICEF JME data and stay drafts (D-143). The Deployment gate stays open until one is deployed and rolled back to `-21`, or the owner accepts a documented exception.
- **Owner action 15:** the manual screen-reader and phone accessibility pass on the live site.
- The API code mapping is `partial` (17 of 27 element candidates verified; owner action 27 for the rest).

## FAOSTAT API data samples compared with the bulk archives (21 December 2026; follow-up to PR 92)

**Input.** The second `faostat-api-inputs` artefact (185 files, supplied by the owner; checked for tokens before use) holds 21 data samples: Italy, one candidate series each, up to two per domain.

**Result.** `scripts/api_vs_bulk.py` compared every row of every sample with the same series in the fetched bulk archives (value, flag, unit, and period, including month, census round, and source where a domain has one): **2,103 API rows in 21 samples across QCL, TCL, FBS, RL, RP, RFN, GT, LC, OA, ET, and WCAD, 0 mismatches** (`docs/registry/2026-12-21-api-vs-bulk.json`). Bulk archives used: the versions cached in this environment, which for FBS is the 2026-12-21 edition the release uses.

**Findings that change the code**
- The API's rows carry the *bulk* element codes (a query for element 2510 returns rows labelled 5510); only the query and the code lists use the API's own codes.
- The bulk files write fixed decimals (`13933400.000000`); the API drops trailing zeros (`13933400`). `reconcile.same_value` now compares plain numbers by value and any other string, such as a censored `<2.5` or an empty value, exactly. Without it every row looked like a mismatch.

**Mapping status.** `config/faostat_api.yaml` is now `partial`: 17 of 27 element candidates and the sampled items are marked `verified` with their sample file, SHA-256, and row count; `fetch faostat --api --domain D` queries only verified entries. Still candidates: 10 elements (for example QCL 5412 and TCL 5910, 5922). Still unmapped: 15 elements (shared labels such as FS "Value", FBS 5511, WCAD 62020) and 7 items. They need a different probe (for example the `year3` dimension of FS) and the API documentation tab (owner action 25).

**Wired in.** The `data-release` build now runs `scripts/api_vs_bulk.py` after the bulk fetch and writes the result to the job summary. It is report-only: a mismatch is listed for the owner as a QA error and stops nothing (`pipeline/tests/test_workflows.py`).

**Not done.** The API is not yet the source of any release value: the build still reads the bulk archives only. Verifying the remaining 10 candidates needs more samples in the next artefact; the probe takes up to two series per domain, in register order, so extending `SAMPLES_PER_DOMAIN` or choosing series per unverified element is the next step.

**Checks run.** `uv run --project pipeline pytest` 921 passed and 12 skipped (with `GITHUB_ACTIONS=true`); ruff check and format clean on `pipeline` and the two scripts; security scan below.

## FAOSTAT API code mapping and the `-21` dry run (21 December 2026; follow-up to PR 2)

**Dry run `data-release`, run 50812255617** (`main` at `1b3485e`, `DRY_RUN` true, nothing published): the jobs "Fetch FAOSTAT inputs (API)" and "build and check (read-only)" completed with success and "create the draft release" was skipped, as a dry run requires (read through `gh api` on 21 December 2026). Figures below are the orchestrator session's reading of the run and match my local `-21` build: 334 series, 2,825,374 observations, QA 0 errors and 1,628 warnings, `check:dist` 2,599 files, package `data-2026-12-faostat-ne-21.tar.zst` (31,980,674 bytes, SHA-256 `86ac5092…2574`, `compared: false` because no data release is published). The build took the API artefact and its digest matched. The first live sign-in worked, `ping` returned 200, and the catalogue and probe came back; the orchestrator found no token, Bearer value, or e-mail address in either job log. The real run (50862497855) was still building when I last looked, and its draft is for the owner to review.

**Real run `data-release` 50862497855 (`main` at `cf6e290`, PR 91 merged; reported by the orchestrator session, 21 December 2026).** Every job passed and the run created the draft release `data-2026-12-faostat-ne-21` (id 491698941, prerelease false). Package `data-2026-12-faostat-ne-21.tar.zst`: 31,980,632 bytes, SHA-256 `d354da2ae6e8a082af940c24ba38830fd6651f0be6db5145d459178c58667b11`, equal to the `.sha256` asset, GitHub's asset digest, and the source lock; this is the checksum the owner approves for owner action 20 (`-21`). Counts equal the dry run and my local build (334 series, 2,825,374 observations, QA 0 errors). The source lock names commit `cf6e290`, lists 15 FAOSTAT data archives, 60 French label files, and 2 Natural Earth files, nothing from UNICEF, and records `api_status: available` with 162 API inputs. No token, Bearer value, or e-mail address appears in the logs, the lock, or the change log. The change log compares with nothing, because no data release is published.

**`check:dist` counted 2,600 files in the real run against 2,599 in the dry run.** Explained: the dry run built the app from `1b3485e` and the real run from `cf6e290`, which includes PR 91. I built the app at both commits and compared the file lists (hash suffixes ignored): the only added file is `assets/overview.css`, the stylesheet of the new Overview API section (`src/features/overview/api-section.css`, split into its own chunk). It is static CSS with the `.api-promo` rules and nothing else. It is on the production allowlist (`npm run check:dist` passes on that build, 62 files on fixtures) and `security_scan.py --dist dist` finds 0 issues. The other differences are renamed hashed chunks. Not re-run: `check:dist` on the real package itself, which needs the published release; the CI run recorded the 2,600.

**Done in this PR**
- The adapter reads `AuthenticationResult.AccessToken` explicitly and takes the refresh time from `AuthenticationResult.ExpiresIn` (ADR 0007, "Read live").
- `scripts/api_code_mapping.py` compares the 164 probe files (artefact `faostat-api-inputs`, supplied by the owner; checked for tokens and e-mail addresses before use: only FAO's public FAOSTAT contact address, inside the domain catalogue, appears) with the bulk code lists and writes `config/faostat_api.yaml` (version 2, per domain, each entry with its basis and both labels).
- Result for the `-21` config: 27 element codes mapped as candidates and 15 left unmapped with a reason (shared labels such as FS "Value"; FBS 5511 and WCAD 62020 have no unique match); 13 item codes mapped where the API's code differs (CAHD, FS) and 7 unmapped (FS 210091F/M and 210401F/M; SDGB 24027-_T, 24028-A, 24028-_T); areas equal in every domain except the label for Nauru (148, "Naoero") and WCAD's missing aggregates.
- The probe also saves up to two data samples per domain (`probe_data_*.json`, area 106) for candidate series, so the next dry run shows the data route's shape; a refused sample is reported and does not stop the job.
- README, README.fr, and the Overview example now say where the token is in the sign-in reply.

**Not done, and why**
- **The mapping is still `unverified`**, and `fetch faostat --api --domain D` still refuses. Equal labels are not equal values; verification needs the data route, which has not been read. Not done: `reconcile_api` is not wired into the build, because its input (the data response shape) is unknown until the samples above are in an artefact. Nothing here was inferred from code offsets.
- The API documentation tab has not been exported (owner action 25), so paging and rate limits remain unknown.

**Owner action 27.** After the next dry run (or the real run's artefact), attach the new `faostat-api-inputs` artefact so the data samples can be read and the mapping verified against the bulk values.

## FAOSTAT API section on the landing page and in the README (21 December 2026; PR 3 of 3)

Brief: `docs/agent/FAOSTAT_ONLY_EDITION_PROMPT.md`, Part C. Branch `claude/faostat-api-landing`.

**Done**
- Overview: `src/features/overview/ApiSection.tsx` (with `api-links.ts` and `api-section.css`), keys `overview.api.*` in `src/i18n/messages/{en,fr}.ts`. It links the FAOSTAT API Developer Portal and the FAO statistical database Terms of Use (in the interface language), shows the sign-in and Italy wheat production requests with `<YOUR_ACCOUNT_EMAIL>`, `<YOUR_PASSWORD>`, and `<YOUR_ACCESS_TOKEN>` placeholders and the 60-minute note, names the three community libraries as community-driven, and repeats the independence disclaimer inside the section.
- `README.md` and `README.fr.md`: a section "Get the data yourself: the FAOSTAT API" / « Accéder vous-même aux données : l’API FAOSTAT », with the same content.
- `docs/BRANDING_REVIEW.md` section 8 records the R-BRAND-01 to 07 checks on the new copy.

**Wording choice for the owner.** The brief says this release's data were retrieved through the bulk downloads and the API. That is not yet true of values: the element-code mapping is unverified, so no value comes through the API. The copy says that releases are built from the bulk downloads and that the API is also used, with developer credentials, for the domain catalogue and code lists. Revise it when the mapping is verified and `reconcile_api` is wired in.

**Verified**
- `npm test`: 833 passed (new: `tests/unit/features/api-section.test.tsx`, 5 tests; the dictionary parity and French typography tests cover the new keys).
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run size` (initial shell 175.4 KiB gzip, within 500 KiB): pass.
- `npm run e2e` (fixtures, desktop and 360 px): 450 passed, 146 skipped, 0 failed. `npm run e2e -- smoke`: 10 passed, axe clean in English and French at desktop and 360 px (new test in `tests/e2e/smoke.spec.ts`).
- Links: English portal page, both Terms of Use pages, and PyPI answer HTTP 200 (21 December 2026).

**Not verified**
- `github.com/berba-q/faostat-mcp` (HTTP 403 through this environment's proxy) and `cran.r-project.org` (outside the network policy) could not be fetched. Both links are as FAO lists them, per the brief, and are unverified.
- The French portal URL `https://www.fao.org/faostat/fr/#developer-portal` follows the English pattern; only the English page was fetched.

## FAOSTAT API adapter (21 December 2026; PR 2 of 3)

Brief: `docs/agent/FAOSTAT_ONLY_EDITION_PROMPT.md`, Part B. ADR `docs/adr/0007-faostat-api.md`, D-145.

**Done**

- `pipeline/src/agrinexus/faostat_api.py`: sign-in, in-memory token, re-sign-in 5 minutes before the 60-minute expiry and once on a 401, backoff, redaction, no request logging; `agrinexus fetch faostat --api --ping | --catalogue | --domain D [--series ID]` (`CLAUDE.md` Commands). Without credentials it exits 3 with a message.
- `config/faostat_api.yaml`: the element-code mapping, **unverified and empty**; the per-series query route refuses until it is verified.
- `reconcile.reconcile_api`: the API-versus-bulk stratum (seeded, by element; values, flags, units, periods; every mismatch listed). **Not wired into the release build** (the API's response shape is unknown).
- Source lock: `api_inputs` (endpoint, query, time, size, SHA-256), `api_status` (`available`, or `unavailable` with the reason; required), and `retrieval: bulk` on bulk files (`schemas/pipeline/source-lock.schema.json`).
- **A failed API fetch never blocks a release** (orchestrator review, 21 December 2026): `build` runs with `if: ${{ !cancelled() }}`, the artefact download may find nothing, and the absence is visible in the lock and the job summary. `test_workflows.py` checks it.
- **Probe** (`fetch faostat --api --probe <release config>`): signs in, logs the sign-in response's key names, and saves each domain's `groups`, `dimensions`, and `codes` responses, EN and FR, as `probe_*.json` in the seven-day artefact. The endpoints and the nested token path `AuthenticationResult.AccessToken` come from the community Python package `faostat` 2.0.1 (ADR 0007; community code, not FAO documentation). The R package was not read (`cran.r-project.org` is outside the network policy). `--domain` still refuses until the owner's first dry run supplies the evidence for `config/faostat_api.yaml`.
- `data-release.yml`: job `fetch-api` ("Fetch FAOSTAT inputs (API)", `faostat-api` environment, `contents: read`, no `url:`), ping and the EN and FR domain catalogue, artefact `faostat-api-inputs` to `build`. `pipeline/tests/test_workflows.py` holds the credential rules.
- `scripts/security_scan.py`: literal values after the secret names (JWTs and bearer values were already caught; tests added with fake credentials and a fake token).
- Docs: `SECURITY.md`, `RELEASING.md`, `LICENCE_REGISTER.md` change log, `docs/FAOSTAT_API_EXAMPLE.md` (optional example; `recipes/` stays credential-free).

**Verified**

- `uv run --project pipeline pytest`: see the PR description for the final count; `ruff check` and `ruff format --check`: clean.
- The API's `ping` returns HTTP 200 without credentials (21 December 2026). Sign-in and data calls were **not** made from this session (no credentials), so the sign-in response, the data responses, paging, and rate limits remain unread.

**Blocked**

- The "API documentation" tab export (owner action 25): needed for the sign-in response fields, data response shape, paging, rate limits, errors, and the code-list endpoints.
- The element-code mapping (2510 against 5510): must come from the API's code lists; refused until then.
- The live check: the owner dispatches `data-release` for `-21` as a dry run from `main` after merging; the log must show the ping and the catalogue fetch passing, with no secret. The `faostat-api` environment is reported done by the owner and is unverifiable from this session.

## Owner decisions on the launch blockers (18 December 2026)

The owner answered seven `LAUNCH_CHECKLIST.md` entries; their words are recorded there and in D-140.

| Entry | Decision | What changed |
|---|---|---|
| 19 OA licence label | a. Correct the label | `config/licences.yaml` L-03: `licence: CC BY 3.0 IGO` and the citation's "Licence: CC BY 3.0 IGO." (FAO's OA metadata, E2; WPP 2024, E6). `pipeline/tests/test_licences.py` holds it. The register's L-03 row and M6-03 review note the correction. Applies to releases built from now on (`-19`, `-20`); `-18` and the `-19` dry-run package keep CC BY 4.0. The 20 per-capita derived series carry the OA citation in theirs, so they change with it; their `licence_id` stays the first input's (L-01), as before |
| 10 JME terms | a. Keep JME as it is | Nothing |
| 18 Third-party caveats | a. Publish as they are | Nothing |
| 1 Unread evidence | a. Accept as recorded | Nothing |
| N-1 Name | a. Keep as is (D-12) | Nothing |
| 13 Hub and recipe names | a. Confirm as is | Nothing |
| 15 Manual accessibility pass | a. The owner runs it with `docs/a11y/MANUAL_REVIEW_SCRIPT.md` | Nothing yet; the Accessibility gate stays open until the results are in `ACCESSIBILITY_REVIEW.md` |

`G-SEC-08` (licence and attribution review) now has the owner's answers to 19, 10, 18, and 1; it can be marked passed only after a release carrying the corrected label is built and its attribution tests pass (the `-19` real run). Entry 12 (TM) stays open and blocks only a release with bilateral trade.

**Launch blockers left:** 15 (the owner's manual pass), 16 (deployment approvals, M6-10), and 20 (publication of the `-19` draft, then of the `-20` draft).

## First data-release dry run on GitHub (17 December 2026; nothing published)

The owner dispatched `data-release` as a dry run: run 50174758089 (https://github.com/bakodramane/AgriNexus_FAOSTAT/actions/runs/50174758089), `main` at `e733976`, `release_id=2026-12-agri-fs-climate-19`, `config=config/releases/2026-12-agri-fs-climate-19.yaml`. Read through the GitHub API (job and step results) and from the `review-2026-12-agri-fs-climate-19` artefact files the owner supplied (change log in Markdown and JSON, source lock, `.sha256`); this session cannot download artefacts itself.

- **Result:** every step of `build` passed; the draft job and the hand-over of the package were skipped, as a dry run requires. 40 min 42 s in all: fetch 4 min 34 s, register checks 19 s, build with QA and reconciliation 35 min 9 s, app build 8 s, `check:dist` on the staged site 7 s, package and change log 6 s.
- **The publishers serve the runner:** all 15 FAOSTAT bulk archives and their French code lists from `bulks-faostat.fao.org`, the FAOSTAT catalogue, the UNICEF SDMX query and structure from `sdmx.data.unicef.org`, and Natural Earth v5.1.2 from `raw.githubusercontent.com`. Each file's URL, size, SHA-256, and retrieval time is in the source lock.
- **Same content as the local `-18` by every count recorded:** 334 series, 2,823,210 observations, with the same counts per domain; QA 0 errors and 1,628 warnings of the five expected kinds, with the counts recorded for `-18`; source reconciliation 0 mismatches in 1,610 sampled rows; derived check 0 mismatches in 927,211 values. No bilateral trade. Source editions: QCL 2025-12-31, FBS and FS 2026-11-23, GT 2026-11-06, CP 2026-10-20, RL 2026-10-02, and the others as in the change log; SDGB carries FAO's date 2027-02-28 (finding F-1); UNICEF states no edition, so the retrieval date 2026-12-17 stands for it.
- **Lock and package:** the lock records commit `e733976` and the config's SHA-256 `ddc5d603…1b15`, which matches the file on `main` (checked). Package `data-2026-12-agri-fs-climate-19.tar.zst`: 32,101,203 bytes, 2,540 files, SHA-256 `afa4645d4bd32dd65b76344eecbfeae83544579c4aef25f0ac5fc9fdc8d86f1e`; the `.sha256` file, the change log, and the lock agree. The change log compares with nothing, since no `data-*` release is published.
- **Not the approval checksum.** The real run fetches again, so its package can differ (at least the UNICEF retrieval date). The owner approves the checksum of the draft that the real run creates.
- **Small finding (labels only):** the lock names the Natural Earth source `natural_earth:ne-admin0-50m-v5-1-2` for both files, while the change log lists `natural_earth:admin0-countries:v5.1.2` and `natural_earth:admin0-disputed:v5.1.2`. Same files and checksums; no data is affected. **Fixed 18 December 2026** (see "Boundary source id in the lock" below).
- **Still open for action 20:** the real run (a draft); then review and publication of the draft. Decisions 19, 10, and 1 were taken (D-140), and the one-day artefact visibility (D-138) was accepted on 18 December 2026 (D-141).

## First real data-release run: draft `-19` (19 December 2026; not yet published)

The owner dispatched `data-release` on `main` with `release_id=2026-12-agri-fs-climate-19`, `config=config/releases/2026-12-agri-fs-climate-19.yaml`, and dry run off. Three attempts:

- **Run 50405950145** (`main` at `ffde4ba`): stopped at "Check the inputs" after 6 s. The `config` input lacked the slash after `releases` (`config/releases2026-…`), and the check refused it as designed. Nothing was fetched or created.
- **Run 50406752634** (`ffde4ba`): fetch, build, QA, reconciliation, app build, and `check:dist` passed; "Package, source lock, and change log" stopped with `KeyError: 'source_url'`. PR 81's boundary lock read a field the manifest does not carry (the manifest records each source's id and bare SHA-256 only; `schemas/release-manifest.schema.json`). Its test used a synthetic manifest with the field, so CI did not catch it. No draft was created. PR 84 (merge `d16cb2c`) matches each boundary file by its source id and compares the bare digests; see the section below.
- **Run 50498929158** (https://github.com/bakodramane/AgriNexus_FAOSTAT/actions/runs/50498929158, `main` at `d16cb2c`): every step passed in 47 min (fetch 4 min 33 s; build with QA and reconciliation 41 min 12 s). The draft job created the draft release `data-2026-12-agri-fs-climate-19` (target `d16cb2c`, not marked latest) with five assets: the package, its `.sha256`, the source lock, and the change log in Markdown and JSON.

**Checked by an agent** (read through the GitHub API, the run's job logs, and every draft asset, the package included, downloaded and unpacked outside the repository):

- **Package:** `data-2026-12-agri-fs-climate-19.tar.zst`, 32,100,868 bytes, 2,540 files, SHA-256 `2078730143fec078f3c4b401bc73e1eca7bd85e7f6809d47e6a7d18172c86ca4`. The download, the `.sha256` asset, the source lock, and GitHub's asset digest agree. **This is the checksum the owner approves** when publishing and when deploying (M6-10).
- **Content:** `synthetic: false`; 334 series, 2,823,210 observations, as the dry run and `-18`; 18 sources, all `cleared`; no bilateral trade, no OEA. QA 0 errors and 1,628 warnings of the five expected kinds with the dry run's counts (yield_identity 1,426, label_from_data_file 119, area_label_differs 37, historical_area_after_last_year 28, yield_outlier 18). Source reconciliation 0 mismatches in 1,610 sampled rows; derived check 0 mismatches in 927,211 values. `check:dist` on the staged site: 2,601 files, all on the allowlist.
- **OA licence (D-140, entry 19):** the manifest's L-03 reads `CC BY 3.0 IGO`. 23 citations carry "Licence: CC BY 3.0 IGO." (the OA series and the 20 per-capita series); no citation naming the UN DESA estimates lacks it. The CC BY 4.0 citations are the L-01 FAOSTAT domains, as registered.
- **Source lock:** commit `d16cb2c`; config SHA-256 `ddc5d603…1b15`, which matches the file on `main`; 79 entries; the boundary files carry the manifest's ids (`natural_earth:admin0-countries:v5.1.2`, `natural_earth:admin0-disputed:v5.1.2`), the same as the change log. FAOSTAT editions as in the dry run; UNICEF retrieved 2026-12-19 (the API states no edition).
- **Change log:** compares with nothing, as no `data-*` release is published yet.
- **Real-release e2e on the downloaded package:** `AGRINEXUS_E2E_RELEASE=<unpacked -19> npm run e2e -- attribution real-release security`: 212 passed, 8 skipped, desktop and 360 px. The 8 skipped are four tests on two viewports that need bilateral trade (the Egypt wheat flow map, FTN's regional goldens, the dense-flow stress pass, and the Story preset TM goldens), which `-19` does not carry by design (D-123). A second run of `attribution` and `real-release` alone gave 150 passed and the same 8 skipped.

**Second draft, `-20`** (run 50506131007, https://github.com/bakodramane/AgriNexus_FAOSTAT/actions/runs/50506131007, `main` at `d16cb2c`, `config/releases/2026-12-agri-fs-climate-20.yaml`): every step passed in 73 min. Draft `data-2026-12-agri-fs-climate-20`, checked the same way:

- **Package:** 32,100,836 bytes, 2,540 files, SHA-256 `a1dd97bb816e450503d0daa41dffbc5a5c8b2ef423cf2cdd2da5e631f31e08d3`; the download, the `.sha256` asset, the lock, and GitHub's digest agree. Lock: commit `d16cb2c`, config SHA-256 `a9a5a842…4a61`, which matches `main`.
- **Same data as `-19`:** 334 series, 2,823,210 observations, 18 cleared sources with the same ids and checksums (the publishers' files had not changed between the runs), QA 0 errors and the same 1,628 warnings, reconciliation 0 of 1,610, derived check 0 of 927,211, L-03 CC BY 3.0 IGO. All 1,846 shard files are byte-identical to `-19`'s once the release id is replaced; the 338 files that differ are the manifest, the entry, and indexes that carry the id or the shards' checksums.
- **Change log:** the run compared with nothing, because `-19` was still a draft when it ran (the workflow compares with the latest published `data-*` release). Run locally, `agrinexus release-diff <-20> --previous <-19>` reports 0 series added, removed, or changed and 0 values revised in 334 shared series.

**Still open for action 20:** the owner publishes `-19` first, then `-20`, so that `-20` is the later published release; the deploy for M6-10 starts from `-19` (Path A).

## First `-19` draft run stopped in packaging (19 December 2026)

The data build and production allowlist passed. `Package, source lock, and change log` stopped with `KeyError: 'source_url'` because the manifest lists a source id and a SHA-256 digest for each boundary file. Packaging now finds the receipt entry by that id, takes the URL from the receipt, and checks its digest against the manifest. The regression test builds a synthetic release, checks that the lock and change log agree, and verifies that the lock refuses a cached file whose digest has changed. Owner action 20 still needs a new run from `main` after merging the fix.

## Boundary source id in the lock (18 December 2026)

The two ids came from two places: the manifest's `sources` (written by `inputs.boundary_sources`, one entry per file: `natural_earth:admin0-countries:v5.1.2`, `natural_earth:admin0-disputed:v5.1.2`), which `release_diff` reads; and `data_release.lock_sources`, which labelled both files with the geometry id from the fetch receipt (`natural_earth:ne-admin0-50m-v5-1-2`). The manifest id is canonical: it is part of the release contract and the app reads it. `lock_sources` now writes each boundary file under its manifest entry's id, matching the receipt file by URL and refusing a checksum that differs from the manifest. No schema or contract changed, so no contract version moved. `pipeline/tests/test_data_release.py::test_the_lock_and_the_change_log_name_each_boundary_file_by_the_same_source_id` fails on the old code and passes now. The fixture manifest has no boundary source, so the test gives it the two entries from a synthetic receipt. Checks run: `pytest pipeline/tests` (847 passed, 20 skipped for unfetched data), `ruff check` and `ruff format --check` on `pipeline`, and the fixture dry run (after `npm run build`; it stops at `check:dist`, as synthetic data must). Not run: any real run, workflow dispatch, or release. Locks written before this change (run 50174758089) keep the old label.

## Config for the second data-release run and the rollback path (17 December 2026)

The owner chose **Path A** for M6-10: rollback is demonstrated between two published releases (deploy `-19`, deploy `-20`, roll back to `-19`, restore `-20`). `config/releases/2026-12-agri-fs-climate-20.yaml` is the `-18` config under the next id; the same test covers `-19` and `-20`. Nothing was built, fetched, or dispatched. Both runs and both publications are owner steps (action 20 and M6-10).

## Config for the first data-release run (17 December 2026)

`config/releases/2026-12-agri-fs-climate-19.yaml` is the `-18` config under a new id, for owner action 20 (`docs/RELEASING.md`). `pipeline/tests/test_data_release.py` checks that it passes the workflow's config checks and equals `-18` apart from `release_id`. Nothing was built, fetched, or dispatched; the runner's build may differ from the local `-18` because it fetches what the publishers serve on the day.

## Owner Pages setup (17 December 2026; nothing deployed)

The owner reports doing steps 2 to 4 of "Owner Pages setup" in `docs/IMPLEMENTATION_PLAN.md`: the `github-pages` environment with the owner as required reviewer, deployments from `main` only, no administrator bypass, and no secrets; Pages source **GitHub Actions**; and the four CI checks required on `main`.

- **Verified through the GitHub API:** ruleset `agrinexus` (active on the default branch) requires the status checks `web (types, lint, unit, build, budgets)`, `pipeline (lint, tests, audit, fixture release)`, `e2e (Playwright and axe, desktop and 360 px)`, and `recipes (Python, R, TypeScript on fixtures)` from GitHub Actions, not strict; it also blocks deletion and force-pushes and requires a pull request with resolved conversations. The repository reports Pages as enabled. No deployment exists, and no GitHub Release exists.
- **Not verified by an agent:** the Pages source, the environment's reviewer and branch rule, and the default workflow token permission. The agent's access refuses those API paths; they rest on the owner's report.
- **Still open:** step 1 (the launch blockers and the approval of one release asset), step 5 (path, asset, checksum, reviewer, rollback asset), action 20 (first data-release run), and the deployment itself (M6-10). The first deploy dry run should be followed by a look at the environment's protection, which answers whether a skipped job changes it (`docs/DEPLOYMENT.md`).

## M6-09 Deployment workflow and runbook (done; nothing deployed)

Requirements R-CI, R-HOST, R-SEC-03, R-SEC-04, R-ARCH-04, R-ARCH-07; gate Deployment (not passed). **STOP: the owner's Pages setup comes next; no workflow was dispatched, no Pages setting, environment, or secret was touched, and nothing is live.**

**Done**

- `.github/workflows/deploy.yml` (D-139): dispatch only, dry by default. `build` (`contents: read`) checks the inputs, refuses anything but a published, non-draft release, downloads the package and its `.sha256`, runs `scripts/deploy_build.py` and uploads the Pages artefact (not in a dry run). `deploy` (`pages: write`, `id-token: write`; `environment: github-pages`; `main` only; no checkout, no repository code) calls `actions/deploy-pages`. `smoke` (read-only) runs `npm run e2e:live` against the deployed address and prints the rollback command if it fails. One deployment at a time, no cancel; every action pinned by SHA; no secrets.
- `scripts/deploy_build.py`: both checksums, unpack, `current.json` written from the manifest, a clean Pages build (twice), the gates, and the `dist/` tree checksum. It uploads and deploys nothing and makes no network request.
- `tests/e2e/live-smoke.spec.ts` with `playwright.live.config.ts` and `npm run e2e:live`: 16 checks, skipped unless `AGRINEXUS_LIVE_URL` is set.
- `docs/DEPLOYMENT.md`: owner setup, dry and real runs, smoke, rollback, limits, and what is not done. `pipeline/tests/test_workflows.py` gained `("deploy.yml", "deploy", "pages")` and `("deploy.yml", "deploy", "id-token")` in `WRITE_SCOPES`, each with its reason, and deploy rules; no existing rule was weakened. `docs/ACCEPTANCE_GATES.md` Deployment row, `docs/IMPLEMENTATION_PLAN.md`, `docs/DECISIONS.md` (D-139), and the `docs/LAUNCH_CHECKLIST.md` entry 16 sentence about what exists were updated. No owner action was closed.
- **GitHub's documentation, read 17 December 2026:** a workflow that references a missing environment creates it, unprotected (Managing environments; Configuring a publishing source). Not stated: whether a *skipped* job does. So the runbook has the owner create and protect `github-pages` before any dispatch. Pages limits: 1 GB site, 10 minute deployment timeout, 100 GB a month soft bandwidth; `upload-pages-artifact` takes no links and leaves hidden files out; `deploy-pages` needs `pages: write` and `id-token: write`. Actions pinned: `actions/upload-pages-artifact` v5.0.1 and `actions/deploy-pages` v5.0.1 (latest releases, read with the GitHub API).

**Evidence (local, on this laptop; not on GitHub)**

- Package: `data-2026-12-agri-fs-climate-18.tar.zst`, 32,103,752 bytes, 2,540 files, SHA-256 `948ed32d07379cefb3516e3fbae4825b063ab413281e1e64d3eec3cd7c9023e9`. **No M6-06 dry-run package was left on this laptop**, so it was made from the local `-18` folder with the same `write_package` the data-release script uses (`current.json` and the release, mtime from the manifest). It is therefore a repackaging of the local build, not the M6-06 package (whose recorded size and checksum differ), and not an approved or published asset.
- `scripts/deploy_build.py --builds 2` on it: passed, 167.2 s for two builds and the gates. `dist/` tree SHA-256 `abcba89e3ed5f6f1be7bab61153d39919656631fc6b5bac071dd59056f8320a2` for both builds, 2,601 files, 481,670,937 bytes (481.67 MB: 48 % of the 1 GB Pages limit, 64 % of the 750 MB budget). **The build is reproducible** here: same machine, same toolchain, clean `dist/` each time; a build on another machine was not compared.
- Gates: `check:dist` (2,601 files on the allowlist), `npm run size` (initial shell 174.1 KiB gzip of 500), no links or hidden files, site size, security scan (0 findings, 2,601 built files), no external runtime (84 plain URLs in text such as the MapLibre logo link and XML namespaces; none loaded). Two script faults surfaced and were fixed on the way: a link assignment flagged as a load, and `size` needing the base path.
- Live smoke: **16 of 16 passed in 14.6 s against `vite preview` of that staged build at `http://localhost:4175/AgriNexus_FAOSTAT/`. This was a local preview, not a live site.** Control: with a wrong expected release id the landing-page check failed; with no `AGRINEXUS_LIVE_URL` all 16 skip.
- Refusal tests (`pipeline/tests/test_deploy_build.py`, `test_workflows.py`): checksum mismatch (input and asset, malformed or wrong-name asset), synthetic package, `current.json` for another release id, a package of another name or with an extra file, a file `check:dist` refuses (the run fails with `passed: false`), a wrong checksum stops before any build, a draft, a pre-release, no release, an ambiguous or failing listing, and bad inputs. The checks of the two workflow steps that need bash skip on Windows Python; their logic was run by hand under Git Bash with the same cases and agreed.
- Checks: `pytest` 824 passed, 40 skipped; `ruff check` and `ruff format --check` on `pipeline`; typecheck, lint, 817 unit tests passed (3 skipped); `npm run e2e` 448 passed, 146 skipped (the live spec among them), default workers; build, size, `check:dist` (fixture-free default build), security scan with `--dist dist`, `schemas:check`.
- `npm ci` failed in the shared checkout with the known file-lock error on the rolldown binding and left `node_modules` incomplete there (`.bin` gone). The work was done in a separate worktree with a clean install; the shared checkout needs `npm ci` once nothing holds the file.

**Not run:** any workflow on GitHub (dry or real); Pages, the environment, branch protection; the live smoke test on a deployed site; a rollback; `actionlint` (not installed, and installing it was not permitted in this session); the bash-only workflow tests under Linux CI before the PR's CI run; a reproducibility check across machines; the data-release workflow's own package.

**Next:** the owner's setup in `docs/DEPLOYMENT.md` (entry 16), a published, approved release and its checksum (entry 20), then M6-10: deploy, live smoke, one rollback and restore.

## M6-08 Pre-launch owner checklist (done; awaiting owner responses)

Requirements R-BRAND, R-DATA-04, R-CI, R-GATE. **STOP: nothing is decided here; the owner answers in `docs/LAUNCH_CHECKLIST.md`.**

**Done**

- `docs/LAUNCH_CHECKLIST.md`: one entry for every open owner action (1, 4, 6, 8 to 21), the product and repository naming question (label N-1) and the two M6-07 findings (F-1, F-2). Each entry has the question, what the candidate does today, the options with their effect (files, rebuild or new release id, tests to rerun), evidence, what it blocks, and a blank owner response. A summary table sits at the top.
- **Nine launch blockers**, by wording already recorded: 19, 10, 18, 1, N-1, 13, 15, 16, 20. Action 12 does not block `-18` (no TM) but gates any release with bilateral flows. Actions 8, 9, and 11 are listed as open, with what closes them; none was closed or downgraded.
- **SDGB "FAO. 2027":** not a code fault. FAO's catalogue dates the edition `2027-02-28`, read live on 17 December 2026; the code copies it (`pipeline/src/agrinexus/inputs.py:92, 99`). Options are in F-1.
- **"Experimental":** 326 of 334 series; it does not control rankings (`rank_eligible` does); the image caption keys on it and says "not rank-eligible". Options are in F-2.
- `docs/ACCEPTANCE_GATES.md` section 7: what each gate waits on. No gate status changed.

**Not changed:** no app code, config, release data, or licence wording; no owner action closed or renumbered; no new owner action (N-1, F-1, and F-2 are labels).

**Not run:** the manual accessibility pass, any deployment or workflow, a rebuild of `-18` (present locally; not opened), and any read of a source page other than FAO's live catalogue (17 December 2026).

**Next:** the owner's responses in the checklist. Acting on them is follow-up work, retested and, where the entry says so, rebuilt under a new release id.

## M6-07 User documentation, citation, and screenshots

Requirements R-BRAND-01 to R-BRAND-07, R-UX-07, and the "FAOSTAT showcase" gate (not marked passed here).

**Done**

- `README.md` and `README.fr.md`; `docs/user/GUIDE.md` and `GUIDE.fr.md`; `CITATION.cff` (no DOI, no version).
- 15 PNG screenshots, 1.42 MiB, in `docs/screenshots/`, with an index giving route, viewport, language, theme, release, app commit, and date. Repeat with `npm run screenshots -- --release <dir>` (`scripts/screenshots.mjs`).

**Evidence**

- Screenshots come from a Pages build of `2026-12-agri-fs-climate-18` that passed `check:dist` (2,601 files). Every image was viewed; see the M6-07 note in `docs/BRANDING_REVIEW.md`.
- Counts in the READMEs come from the `-18` manifest and catalogue.
- Guide steps were exercised on that build with Playwright.
- The French copy item carried from PR 69 needed no change: `shell.moduleError` already holds U+202F before ";".
- `cffconvert --validate` passes.

**Found, not fixed (app behaviour was out of scope)**

1. 326 of 334 series have the register status "experimental", so the app shows that label widely; nine series are unranked. Check that this is the intended meaning.
2. The SDGB citation reads "FAO. 2027", from a source edition dated 2027-02-28, after the retrieval date.

**Not run:** a live deployment (none exists); the manual accessibility pass (action 15); a check of the Markdown rendering on GitHub before the PR was opened.

**Next:** M6-08.

## M6-06 Manual data-release workflow (built; never dispatched)

Requirements R-REL-01 to R-REL-05 and R-DATA-02 to R-DATA-04; decision D-138. How to use it: `docs/RELEASING.md`.

- **Workflow** `data-release.yml`: `workflow_dispatch` only, `dry_run` true by default. Job `build` (`contents: read`) fetches, checks, builds, gates with `check:dist`, packages, and writes the source lock and change log. Job `draft` (`contents: write`; not in a dry run, `main` only, no checkout) verifies the package and only creates a draft.
- **Pipeline:** `scripts/data_release.py` (the workflow's steps), `agrinexus release-diff`, `schemas/pipeline/source-lock.schema.json`.
- **Refusals tested:** a config with `trade: {matrix: TM}`, TM or OEA domains, a synthetic config, a dataset not `cleared`; a staged fixture release is refused by `check:dist` and never packaged.

**Local dry run on `-18`'s cached inputs** (16 December, Windows 11 laptop, nothing fetched or uploaded; `check:dist` passed 2,601 files):

- Package `data-2026-12-agri-fs-climate-18.tar.zst`: 32,101,037 bytes, SHA-256 `bc5acf89b66bdd73f8e9a7e46c95256a27d1a8acf68f39a7780228042980954f`.
- Lock: 79 files read (439,045,144 bytes), catalogue 2026-12-14, two without a vintage (UNICEF JME).
- Change log against the local `-18`: 0 series added or removed, 0 coverage changes; 0 values, annotations, or keys changed in 334 series (2,823,210 observations); QA errors 0; 0 reconciliation mismatches in 1,610 sampled rows; 0 derived mismatches in 927,211 values.
- Four files differ from `-18` (`entry.json` and three in `catalogue/`): the narrow no-break spaces added to French text after `-18` was built (`f779274`). `entry.json` differs only in the sizes and hashes of catalogue files. The change log compares data, not catalogue wording.
- Time 55 minutes (build 53.7). Peak memory 7.8 GB, reached in the series check. Work folder 952 MB.

**Runner assessment** (from those figures and GitHub's published limits for public repositories; **not verified on a runner**):

- `ubuntu-24.04` has 16 GB memory, about 14 GB free disk, and a 6 h job limit (`timeout-minutes: 350`). The build should fit with about 440 MB of inputs, under 1 GB of work files, and the toolchain.
- The package is far below the 2 GiB per-asset limit.
- A first run with no published release has no `previous` download; later runs unpack one, adding under 1 GB.
- Unknown: whether the publishers' hosts serve the runner, the fetch time, and the runner's speed. The first dry run answers these.

**Checks run here:** `pytest` 801 passed, 18 skipped (12 of them, the JME and climate goldens, then passed with the cached data); `ruff`; `typecheck`; `lint`; `npm test` 809 passed, 1 skipped; `check:dist`; `schemas:check`; security scan 0 findings; `pip-audit` and `npm audit` clean; `actionlint` 1.7.12 clean.

**Not run:** any `workflow_dispatch` (dry or real); a draft release; the fetch and discovery steps of the script; downloading and comparing with a published release on GitHub; `e2e` (no app code changed); the R and other recipes; a second real-data build to prove the package is byte-identical (tested on fixtures only).

**Next:** the owner runs a dry run, then decides on the first real run (owner action 20).

## M6-05 Performance and size

Requirements `R-PERF` and the Performance gate; decision D-137. Figures and conditions: `docs/PERFORMANCE.md`, "M6-05". Raw reports: `docs/perf/2026-12-16-m6-05-*`.

- **Budgets** (mid-tier, ten runs, `-18`): shell 174.9 KiB; first map 494.8 KiB; cold usable map p95 4,265 ms; cached filter p95 164 ms (playback 125 ms). All pass; none changed; no ADR.
- **Size:** 481.66 MB staged for Pages (2,601 files), under 750 MB and 1 GB.
- **Fixed:** MapLibre was requested about 0.85 s later than at M5 on slow 4G; offline, opening an unvisited section left the whole page blank; a missing shard was reported as no release at all.
- **Two messages for a failed section:** only a failed download of code (`ModuleLoadError`, `src/ui/lazyModule.ts`, all 15 lazy imports) tells the reader to check the connection; any other error says the fault is in the application. Initial shell 174.1 KiB (`npm run size`).
- **Script:** `perf.mjs` reports the measures that need TM as not applicable, and has `--dense-only` and `--memory-only`.
- **Not run:** a new hardware-GPU pass, a physical phone, the deployed site, R recipes (not installed; CI runs them), and `pytest` (no pipeline code changed). The M5 build could not run the full page list on `-18`.
- **Owner action 11** stays open.

## M6-04 Accessibility review (automated part done; manual pending)

Requirements `R-UX-06`, `R-UX-07`, and the Accessibility gate; decision D-136. Criteria, methods, and results: `docs/ACCESSIBILITY_REVIEW.md`, "M6-04 review". **The gate is not passed:** the screen-reader and phone parts need owner action 15.

- **Flaky keyboard test, cause:** two faults together. The test's helper asked for the "Simple map" button before the map existed, so the interactive map stayed chosen; the test then used the simple map that stands in while the interactive map's code loads, and the app replaced it under the focus. The second is an app defect that a reader on a slow device would meet.
- **Fix and counts** (`--repeat-each=60`, both projects, 14-core laptop, default workers): before, 109 of 120 failed; with the app fix alone, 1 of 120; with the helper also waiting for the map, 0 of 120, and 0 of 120 at 4× CPU throttling. No assertion or timeout changed.
- **Other fixes:** light comparison colours, selected-area halo, zoom icons in forced colours, buttons to move the map, Escape for tooltips, focus on indicator pages, and the catalogue's result count.
- **For the owner:** `docs/a11y/MANUAL_REVIEW_SCRIPT.md` (with `vite.review.config.mjs` for an HTTPS preview on a phone).

| Check (16 December 2026, Windows 11, 14 cores) | Result |
|---|---|
| `typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 805 passed, 1 skipped; one earlier run failed on a probe-file race between two tests, unrelated to this task |
| `recipes:test` | Python and TypeScript pass; R skipped (not installed; CI runs it) |
| `pytest`, `ruff check`, `ruff format --check` | 770 passed, 13 skipped; pass |
| `build`, `size`, `check:dist` | pass; 173.6 KiB; 61 files |
| `npm audit --audit-level=moderate`; security scan | 0 vulnerabilities; 0 findings |
| `e2e`, default workers (7) | 438 passed, 114 skipped, 2 failed: `[FS-06]` over its 30 s limit under load, in both layouts; `main` fails it too (desktop) |
| `e2e --workers=2` | 440 passed, 114 skipped |
| `a11y-m6` and `real-release` on `-18`, `--workers=2` | 214 passed, 10 skipped |
| `real-release` on `-18`, default workers (before the last two fixes) | 5 failed on the 30 s limit; all pass with fewer workers |

**Not run here:** the R recipe, the manual screen-reader and phone pass (owner action 15), real-data goldens (no pipeline code changed), M6-05 performance, and any deployment.

## M6-03 Published-data rights and notices (done)

Requirements `R-DATA-04`, `R-REL-05`, `R-BRAND-02` to `R-BRAND-04`, and D-07; decision D-135. This task read and recorded. It cleared nothing, excluded nothing that `-18` holds, and closed no owner action.

- **Rights review:** `docs/LICENCE_REGISTER.md`, "M6-03 publication review", with what was read, when, and what was not.

| Dataset in `-18` | Verdict |
|---|---|
| FAOSTAT core (L-01) | Publish with recorded caveat (action 18) |
| Annual population, OA (L-03) | Publish with recorded caveat; **licence label to correct before launch** (action 19) |
| Cost and affordability of a healthy diet (L-05) | Publish with recorded caveat (actions 1 and 18) |
| Land cover, MODIS (L-06) | Publish with recorded caveat (action 1) |
| Child malnutrition estimates (L-07) | Publish with recorded caveat; **owner to judge UNICEF's website notice** (action 10) |
| Natural Earth (L-12) | Publish |
| UN M49 (L-13) | Publish with recorded caveat (action 1) |
| TM (L-02), L-08 to L-11 | Exclude; absent from `-18` |

- **Third-party code:** the build writes `dist/THIRD_PARTY_NOTICES.txt` for 37 production packages and the bundler; all are under MIT, ISC, BSD, Apache-2.0, or 0BSD. No copyleft or unknown licence. `NOTICE` gained the partly ported files it did not name.
- **Disclaimer and citations:** `tests/e2e/attribution.spec.ts` checks one series of every domain in EN and FR: catalogue detail, metadata download, and the exported map image. The existing tests cover every module's footer and the Build hub. Citation text itself is English in both languages. `dist/` with `-18` holds no image file, so no logo.
- **Found, not changed here:** for the monthly consumer price index series, which no map shows, the catalogue's "Open in" link opened another indicator. Fixed separately (see the next section).

| Check | Result |
|---|---|
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 802 passed, 1 skipped |
| `npm run recipes:test` | pass; R skipped (not installed) |
| `pytest pipeline/tests` | 770 passed, 13 skipped |
| `ruff check` and `format --check` (pipeline) | pass |
| `build`, `size`, `check:dist` | pass; initial shell 173.4 KiB gzip; 61 files |
| `check:dist` (with the notice check) on `dist/` with `-18` staged | pass, 2,601 files |
| Secret and private-data scan | tracked files 0, `dist/` 0, `dist/` with `-18` staged 0 |
| `npm run e2e -- --workers=2` | 304 passed, 110 skipped |
| `attribution.spec.ts` on `-18` | 70 passed |
| `npm audit`, `pip-audit` | no vulnerabilities |

### For the M6-08 launch checklist

Each needs the owner to accept it, or act, before launch.

1. UNICEF's data portal terms are unread (403). unicef.org/legal restricts reuse of UNICEF web material without written permission (action 10).
2. WHO's data terms limit use to public health purposes; whether they cover JME is not established (action 10).
3. FAO flags third-party restrictions for CP, FS, GT, QCL, RFN, RP, and CAHD; those third parties' terms are largely unread (action 18).
4. OA is labelled CC BY 4.0; FAO's OA metadata says CC BY 3.0 IGO (action 19).
5. CAHD's citation does not name the World Bank, and the ICP data terms are unread (action 1).
6. MODIS terms on NASA's pages are unread (403); FAO states the producers distribute under CC BY 4.0, while the app still says "not yet verified" (action 1).
7. WUP 2018 terms are unread; the UN site reserves rights over its web materials, including the M49 pages (action 1).
8. FAO's per-dataset catalogue pages are still unread (action 1).
9. Image captions do not carry the full citation.

**Not run here:** the R recipe (R is not installed; the CI `recipes` job runs it), the M6-04 manual accessibility pass, the M6-05 performance runs, a rebuild of `-18`, and deployment.

## Fix: export captions called rank-eligible series not rank-eligible (17 December 2026)

- **Fault (found by the M6-08 checklist session, entry F-2):** the image caption keyed one line on `status` alone: "Experimental product (not rank-eligible; …)". On `-18`, 326 of 334 series are `experimental` but only 9 have `rank_eligible: false`, so exports of 317 series (for example QCL wheat production) said "not rank-eligible" although the app ranks them.
- **Fix:** two independent caption facts. `exportImage.caption.experimental` follows `status` and no longer mentions ranking ("Experimental product: interpret with caution." / « Produit expérimental : à interpréter avec prudence. »). New `exportImage.caption.notRankEligible` ("Not rank-eligible: excluded from rankings in AgriNexus." / « Non classable : exclue des classements dans AgriNexus. ») is set from `rank_eligible === false` through a new `notRankEligible` field of the caption spec (`captionMeta.ts`, `core/export/image.ts`).
- **Other ranking claims audited:** none found that depend on `status`. The climate and story copy that MODIS land cover is experimental and excluded from rankings is true (LC has `rank_eligible: false`) and is unchanged. Badges, suffixes, notices, filters, and the `status` field are unchanged; what "experimental" should mean stays open (F-2).
- **Verified:** the new `tests/unit/ui/caption-meta.test.ts` (four status and ranking combinations, EN and FR) failed 6 of 8 before the fix and passes after it. E2E checks updated in `share-reproduce-export` (QCL and French exports have the experimental line and no ranking claim; LC has both) and `real-release` (QCL export on `-18` has no "rank-eligible" text). `npm test` 819 passed, 1 skipped; typecheck and lint clean; `share-reproduce-export` 8 passed; full `npm run e2e` at default workers 448 passed, 114 skipped; `real-release` on `-18` 80 passed, 8 skipped with `--workers=2` (at default workers 4 gallery tests timed out at 30 s inside axe, the known load effect, and passed with fewer workers); build and size budget pass (174.1 KiB); `check:dist` and the security scan clean.
- **Not run:** a rebuild of `-18` (no data change); other real-release behaviour beyond the spec.

## Fix: map legend class swatches drawn hatched (17 December 2026)

- **Fault (found while capturing the M6-07 screenshots):** `Legend` passed a `patternId` to each class swatch for its forced-colours pattern, and outside forced colours `Swatch` took that id to mean a hatch, so every class was drawn hatched grey instead of in its map colour (R-STAT-05). On-screen legend only; image export draws its own.
- **Fix (`src/geo/Legend.tsx`):** a swatch is hatched only when it passes an angle (reported and disputed). Class swatches fill with their colour; forced-colours patterns keep one id per class and legend.
- **Verified:** the new legend-colour unit test and Playwright check failed before the fix and pass after it. `npm test` 811 passed, 1 skipped; typecheck and lint clean; agriculture, climate, compare, split-maps, food-security, theme-playback-globe, a11y-m6 and share-reproduce-export specs 222 passed, 2 skipped; build and size budget pass (174.1 KiB). Real-release specs not run; `-18` not rebuilt.
- **Docs and screenshots:** PR 71 (M6-07) retook the screenshots with the legend in frame and removed the legend-fault notes (commit 4ff6a7c).

## Fix: catalogue links for the monthly food price index (16 December 2026)

The catalogue entry for the monthly food consumer price index linked to Food security and Compare, which cannot show a monthly series and opened with another indicator. The links now open the annual means derived from it, and the entry says so in English and French. Checked: typecheck, lint, unit tests, `e2e -- catalogue` on fixtures, and the new `real-release` test on `-18` (the fixture release has no monthly series).

## M6-02 Security controls (done)

Requirements `R-SEC-01` to `R-SEC-04`, `R-PACK-02`, and `P-PL-08`; decision D-134. The controls, measurements, and limits are in `docs/SECURITY.md`.

- **Content Security Policy:** added to the production page at build time; everything same-origin, the theme script allowed by hash, no `'unsafe-inline'`, and no external host. 0 violations and 0 external requests under both base paths, both themes, desktop and 360 px, on fixtures and on `-18`. A meta policy cannot stop framing on GitHub Pages; that risk is recorded and not mitigated.
- **Secret and private-data scan:** `scripts/security_scan.py` runs in CI on tracked files and `dist/`: 0 findings, and 0 on `dist/` with `-18` staged. Git history holds 16 findings in removed lines, none a secret (owner action 17).
- **Workflow rules** now cover every workflow and local action, present and future.
- **French typography (PR 63 review):** four reviewed trade notes, and 57 strings in `config/catalogue.yaml` and `config/derived.yaml`, now have the narrow no-break space. A pytest checks `config/*.yaml` and `src/core/`. **`-18` was not rebuilt:** the next real rebuild picks up the text. `config/series/` still has `: ` in release labels and definitions and is not yet checked; decide with that rebuild.

| Check | Result |
|---|---|
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 781 passed, 1 skipped |
| `npm run recipes:test` | Python and TypeScript pass; R skipped (not installed) |
| `pytest pipeline/tests` | 769 passed, 13 skipped; 776 passed, 6 skipped with the local data directory; climate goldens on `-18` 5 passed |
| `ruff check` and `format --check` (pipeline, recipes) | pass |
| `build`, `size`, `check:dist` | pass; initial shell 173.4 KiB gzip |
| `npm run e2e -- --workers=2` | 258 passed, 86 skipped |
| `npm run e2e` (7 workers on this laptop) | 257 passed, 1 failed (simple-map keyboard test, both runs; see below) |
| `security.spec.ts` on `-18` | 52 passed |
| Secret and private-data scan | tracked files 0, `dist/` 0, `dist/` with `-18` staged 0; history 16 (owner action 17) |
| `npm audit`, `pip-audit` | no vulnerabilities |

**Intermittent test, not caused by this task:** `agriculture.spec.ts`, "the simple map can be used from the keyboard alone", fails under load: the map's focus message stays empty. It failed 5 times in 60 with the policy disabled and 2 in 30 with it, and passed 60 times in 60 with two workers, as CI runs. No test was changed, skipped, or given more time.

**Not run here:** the R recipe (R is not installed; the CI `recipes` job runs it), the M6-04 manual accessibility pass, the M6-05 performance runs, and deployment.

## M6-01 Publishable release candidate (done, local candidate)

Requirements `R-REL-01`, `R-REL-05`, `R-DATA-04`, `R-HOST`, `R-GATE`, D-123, D-133, and owner actions 8 and 12. `2026-12-agri-fs-climate-18` is the M6 candidate: local, and **not yet approved for publication**. Its config differs from `-17` only in its comment, release id, bilingual title, and omission of `trade: {matrix: TM}`. No derived series was dropped: all 111 in the method register use only CP, FBS, OA, QCL, or TCL inputs.

- **Build:** about 1 h 20 min on the Windows laptop (from `build.built_at` to the manifest write). QA: 0 errors and 1,628 warnings, the same as `-17` (`yield_identity` 1,426, `label_from_data_file` 119, `area_label_differs` 37, `historical_area_after_last_year` 28, `yield_outlier` 18). Source reconciliation: 0 mismatches on 1,610 sampled rows of 1,895,999. Derived check: 927,211 observations in 111 series, 0 mismatches. Bilateral trade reconciliation is not applicable, and is not recorded as a pass.
- **What the app does without TM:** national TCL totals, balances, food-balance panels, profile cards, and Compare stories work; partner views show explicit owner action 12 notices in English and French. The first `-18` browser run showed that `manifest.trade` also carried the crop thread (production and trade links) and the reason butter has no food-balance group, neither of which needs TM. The app now applies the same reviewed `config/trade.yaml` entries itself when a release has no `trade[]` (D-133), and the two aggregate items keep the no-partner-data message.
- **Tests:** the M5-05 story test is split, so the preset 1 goldens and the preset 5 official total run on `-18`; only the supplier and exposure goldens need TM. The M3-10 profile, M3-10 crop thread, and M3-11 World-level tests likewise keep their non-TM goldens. No golden value or timeout changed.

| Measure | M5 `-17` | M6 `-18` |
|---|---:|---:|
| Series | 334 | 334 |
| Series shards | 1,846 | 1,846 |
| Series observations | 2,823,210 | 2,823,210 |
| Bilateral trade rows | 1,157,284 | none |
| Files listed in the manifest | 6,280 | 2,538 |

Every series has the same row count as `-17`, and every series shard is identical once the release id is normalised. The other differences come from omitting TM: 3,720 bilateral shards and 22 trade indexes (including regional sums), the TM source release, L-02, the manifest `trade` block, trade coverage, and trade reconciliation.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed |
| `npm test` | 774 passed, 1 skipped |
| `npm run recipes:test` | Python and TypeScript passed; R skipped locally because `Rscript` is absent (required by the CI recipes job) |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (Windows symlink privilege, and 12 real-data goldens whose paths were unset) |
| The climate and JME goldens, with `AGRINEXUS_DATA_DIR` and `AGRINEXUS_CLIMATE_RELEASE` set to `-18` | 12 passed |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed |
| `npm run build`, `npm run size`, `npm run check:dist` without release data | Passed; 173.3 KiB gzip initial shell, 60 files on the allowlist |
| `npm run check:dist` on built `dist/` with `-18` copied into `dist/data/` | Passed; 2,600 files, with no change to the gate or the allowlist |
| Full fixture Playwright and axe (`npm run e2e -- --workers=2`) | 206 passed, 86 real-release cases skipped, 0 failed; desktop and 360 px |
| Real-release Playwright and axe on `-18` (`real-release`, `integrated-workflows`, `faostat-showcase` with `--workers=3`) | 126 passed, 8 skipped, 0 failed; desktop and 360 px |
| `npm audit --audit-level=moderate` | Passed; 0 vulnerabilities |
| CI (`web`, `pipeline`, `e2e`, and `recipes`) | Run on PR 63; see its checks |

The 8 skips are four tests at both widths, each because the manifest has no bilateral trade: the M3-07 flow map and partner table; the M3-08 coverage, concentration, mirror, regional, and partner CSV cases; the M3-11 dense-flow stress test; and the M5-05 supplier and exposure goldens.

The staged site is 481.56 MB, within the < 750 MB project budget and the GitHub Pages 1 GB limit; details are in `docs/PERFORMANCE.md` (M6-01).

**Not run here:** the M6-05 ten-run performance pass, the M6-04 manual accessibility pass, and deployment. The R recipe was skipped locally; the CI recipes job covers it.

## M5-12 Budgets, parity exit review, and M5 exit (done)

Requirements `R-PERF`, `R-GATE`, `R-UX-07`, `BUILD_BRIEF` sections 9.1, 11, 12, and 13; all M5 parity rows; owner action 11 kept open (ADR 0005).

- **Step 0 carry-overs from PR 60 review:** (1) removed stale unverified `https://data.unicef.org/resources/jme-report-2023/` and `data.unicef.org` from `tests/e2e/faostat-showcase.spec.ts` allowlist; (2) tightened `[IW-06]` in `tests/e2e/integrated-workflows.spec.ts` with structural RFC 4180 CSV column assertions (`series_id`, `period_id`, `geo_id`, provenance), exact displayed period verification from `period-value` (including Climate `met-YYYY`), and documented that `ImageExportButtons` exposes no separate PNG caption DOM hook (PNG rasterises the same `composeCaptionedSvg` output); (3) split `[IW-01]` into `[IW-01a]` and `[IW-01b]` running `expectNoAxeViolations` on every single one of the 9 stops without raising timeouts; (4) fixed French first-of-month ordinal `"1er"` in `formatDate` (`src/i18n/format.ts`, `tests/unit/i18n/format.test.ts`: `1er février 2026`, `2 février 2026`; exports/captions use locale-independent ISO dates `isoAccessDate`).
- **Local `-17` rebuild (`config/releases/2026-12-agri-fs-climate-17.yaml`):** rebuilt `2026-12-agri-fs-climate-17` locally from the same fetched inputs as `-16` to pick up the corrected JME URL in `config/catalogue.yaml` (PR 55 / `4a2c03e`). Verified identical counts across all 334 series (2,823,210 observations, 1,157,284 bilateral trade rows, all 1,846 shards, 0 reconciliation mismatches, 0 errors); only `catalogue/domains.json` changed semantically alongside `release_id` substitution and rehashed child pointers. Every `BUILD_BRIEF` section 12 gate now passes on both fixtures and `-17` (124/124 real-release E2E, 0 failures).
- **Deferred catalogue error handling (`src/data/{client,react,release,index}.ts`, `src/features/catalogue/CatalogueModule.tsx`, `src/app/UniversalSearch.tsx`, `src/i18n/messages/{en,fr}.ts`, `tests/unit/data/client.test.ts`, `tests/e2e/catalogue.spec.ts`):** tracked `CatalogueExtrasState` (`idle` | `loading` | `ready` | `failed` with `DataErrorCode`) in `DataClient` and exposed it through `useCatalogueExtras()`; Catalogue, Example Gallery, and series detail now render a `role="alert"` verification/network error with a Retry button (which bypasses stale HTTP cache via `cache: 'reload'`), while Universal Search continues searching `series.json` and `geographies.json` and displays an alert noting domain results are unavailable.
- **Performance suite extension and cold-path deferral (`scripts/perf.mjs`, `src/data/{release,client,react,index}.ts`, `src/features/catalogue/CatalogueModule.tsx`, `src/app/UniversalSearch.tsx`, `src/ui/{ReproducePanel,ReproducePanelBody}.tsx`, `docs/PERFORMANCE.md`, `docs/perf/2026-12-15-m5-12-*-17.json`):** added `catalogue` (domains tab + universal search), `gallery`, `build`, `compare-stories`, and `compare-scatter` warm + interaction measurements to the standard `PAGES` suite in `scripts/perf.mjs` (verified on `fixture-0001`). Initial ten-run mid-tier measurement on `-16` missed cold usable map by 134 ms (`5,134 ms` p95). Deferring `catalogue/domains.json` (`16.4 KiB` gzip) and `catalogue/derived-indicators.json` (`6.6 KiB` gzip) to on-demand `DataClient.ensureCatalogueExtras()`, deferring `UniversalSearch` indexing until first focus/input, and lazily splitting `ReproducePanelBody.tsx` (`examples.ts` `4.6 KiB` gzip off cold map path) brought `-17` mid-tier cold usable map down to **p50 4,211 ms / p95 4,284 ms** and first-map bytes down to **497.8 KiB** — passing all four `BUILD_BRIEF` 9.1 budgets over ten mid-tier and ten desktop runs (`-16` before and after reports kept as history), zero budget changes, and no new ADR required. Compare scatter cached filter p95 improved from 296 ms (M5-03) to **196 ms** (desktop 29 ms).
- **Parity exit review and M5 report (`docs/FEATURE_PARITY.md`, `docs/reports/M5.md`, `docs/ACCEPTANCE_GATES.md`):** recorded the M5 parity exit review (before M5: 53 done, 6 in progress, 24 planned, 2 excluded; after M5: **69 done, 3 in progress, 11 planned, 2 excluded** across 85 rows; every M5 row mapped to test IDs or perf evidence; `P-FS-11` deferral to M7 documented with user impact under D-122) and wrote the seven-section M5 milestone report (`docs/reports/M5.md`) with `-17` manifest-sourced row counts and M6 handoff notes.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contracts `1.16.0` up to date) |
| `npm test` | 73 test files passed: 768 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including `format.test.ts` (15/15 with `1er février 2026` and `2 février 2026`) and `client.test.ts` (62/62 with deferred catalogue integrity/retry/reset tests) |
| `npm run recipes:test` (local Windows) | Python PASS, TypeScript PASS; R SKIP locally (`Rscript` absent on Windows; required and tested in Ubuntu CI `recipes` job via `AGRINEXUS_REQUIRE_R=1`) |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset) |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 67 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 172.8 KiB gzip initial shell (within 500 KiB budget); `dist/` 11.29 MiB, 58 files all on the production allowlist |
| `npm audit --audit-level=moderate` | Passed (0 vulnerabilities) |
| `uv run --project pipeline pip-audit --skip-editable` | Passed (no known vulnerabilities found) |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 206 passed, 76 real-release skipped, 0 failed (including all Step 0 fixes and tampered `catalogue/domains.json` alert + retry + axe test) |
| Playwright and axe on real release (`real-release`, `integrated-workflows`, `faostat-showcase` with `--workers=3` on `2026-12-agri-fs-climate-17`, desktop and 360 px) | **124 passed, 0 failed** (every section 12 gate including `[FS-01-REAL]` passes) |
| `node scripts/perf.mjs` on `fixture-0001` (desktop, 1 run) | Passed (all page keys resolve cleanly) |
| `node scripts/perf.mjs` on `2026-12-agri-fs-climate-17` (`mid-tier` and `desktop`, 10 runs each; `-16` before/after kept as history) | `-16` before: mid-tier cold map p95 5,134 ms (fail by 134 ms). `-17` after: **all 4 budgets pass** — shell 173.9 KiB (`172.8 KiB`), first map 497.8 KiB, cold usable map p50 4,211 / **p95 4,284 ms** (desktop 306 / 385 ms), cached filter p95 **135 ms** int. / **129 ms** simple (desktop 35 / 28 ms), playback step p95 **149 ms**, Compare scatter filter p95 **196 ms** |

**Not run here**

- **R recipe locally (`recipes/r/faostat_summary.R`):** `Rscript` is not installed on this Windows host, so `npm run recipes:test` skipped R locally; GitHub Actions CI `recipes` job installs R `4.4.3` and enforces R with `AGRINEXUS_REQUIRE_R=1`.
- **Two Windows symlink-privilege unit tests** (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`): skipped locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- **Pipeline real-archive golden tests** (`test_goldens_climate.py` and `test_goldens_jme.py`): skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; no `pipeline/` code changed in M5-12.
- **Second hardware GPU `perf.mjs` run:** Intel Graphics D3D11 measurements were recorded in M3-11 against owner action 11 (left open for owner review).
- **Physical screen-reader and mobile-device pass (200 % text size) and live Pages smoke tests:** scheduled for M6 (`docs/ACCESSIBILITY_REVIEW.md`, "Open items"). Nothing is deployed, and `2026-12-agri-fs-climate-17` stays local-only under owner action 12 (D-123).

## M5-11 Integrated-workflow and FAOSTAT showcase acceptance gates (done)

Requirements `R-GATE` (`BUILD_BRIEF` §12), `R-UX-03`, `R-UX-04`, `R-UX-07`, `R-BRAND-01` to `R-BRAND-07`, `R-FAO-01` to `R-FAO-06`; parity row `P-SH-10` (closed) and stable test IDs linked on all M5 parity rows; owner actions 12 and 13 (kept open).

- **Gate matrix and branding review (`docs/ACCEPTANCE_GATES.md`, `docs/BRANDING_REVIEW.md`, `docs/ACCESSIBILITY_REVIEW.md`, `docs/FEATURE_PARITY.md`):** recorded all 17 `BUILD_BRIEF` section 12 "Integrated workflows", "FAOSTAT showcase", EN/FR parity, and M5-11 accessibility gate rows with stable test IDs (`T-IW-01` to `T-IW-06`, `T-FS-01` to `T-FS-06`, `T-I18N-01`, `T-I18N-02`, `T-A11Y-03`), proving test names, release coverage (`fixture-0001`, `-16`, or both), and observed **pass** status. Audited every `"FAOSTAT"` occurrence across `index.html`, `src/i18n/messages/{en,fr}.ts`, `src/`, and `recipes/`, verified bilingual EN/FR non-endorsement disclaimers across all nine modules, confirmed zero FAO/UN logos, imitating colours, or institutional adoption claims (`R-BRAND-01` to `R-BRAND-07`), and kept owner action 13 open.
- **Integrated-workflow and FAOSTAT showcase acceptance suites (`tests/e2e/data.ts`, `tests/e2e/integrated-workflows.spec.ts`, `tests/e2e/faostat-showcase.spec.ts`):** exported shared `serveRealRelease` helper in `tests/e2e/data.ts` and added dual-target Playwright + axe specs running on both `fixture-0001` (always in CI) and `2026-12-agri-fs-climate-16` (under `AGRINEXUS_E2E_RELEASE`) at desktop and 360 px:
  - `integrated-workflows.spec.ts` (`[IW-01]` to `[IW-06]` + `-REAL`): single-URL access to all four themes + Compare, Profile, Catalogue, and Build with `current.json` = 1 and `entry.json` = 1 per session; cross-module context persistence with explicit `switch-notice` resets; keyboard-only Food Security → Trade → Production path; Compare rejection of annual vs 3-year rolling, calendar vs meteorological without D-117, and incompatible climate scope/baseline/GWP pairs drawing nothing; release-pinned Share URL surviving a fresh page, 3× Back/Forward history restoration, and foreign-release `pin-notice`; and CSV + metadata JSON + captioned SVG/PNG parity across Agriculture, Food Security, Trade, and Climate.
  - `faostat-showcase.spec.ts` (`[FS-01]` to `[FS-06]` + `-REAL` + `[FS-02-NO-TM]`): Catalogue and Build official link host/pattern checks with zero live CI fetches (manual HTTP 200 verification on `2026-12-15` for all FAO URLs and UNICEF SDMX), raw-archive original code checks on `-16` (`QCL`, `FS`, `TCL`, `ET`, `GT` with DuckDB queries documented in comment), TM `restricted_or_pending` in EN and FR, all six gallery examples + bilateral-absent owner-action-12 notice, `R-BRAND-06` provenance labels (`FAOSTAT`, `Supplementary` UNICEF JME, `Derived`, and `story.*` derived formulas with `Hypothetical` badge), bilingual disclaimers on all nine modules in EN and FR, and a desktop + 360 px French-interface pass checking zero untranslated English UI phrases and zero axe violations.
- **EN/FR parity, French typography, and small Build carry-over (`src/i18n/messages/{en,fr}.ts`, `src/features/catalogue/CatalogueModule.tsx`, `src/core/build/recipes.ts`, `src/features/build/BuildModule.tsx`, `tests/unit/i18n/{messages,format}.test.ts`, `tests/unit/core/build.test.ts`, `tests/unit/data/app-release.test.tsx`):** fixed two plain-space guillemet strings (`climate.presets.open`, `climate.presets.seriesPeriod`), removed a hardcoded JSX colon in `CatalogueModule.tsx` (`groupByLabel`), standardised all 1,253 French strings in `fr.ts` to narrow no-break space (`\u202f`) before `: ; ? !` and inside `« »`, extended unit parity tests to assert all 31 top-level namespaces with an explicit cognate/code allowlist and documented typography exceptions, and added the verified `https://www.fao.org/faostat/en/#developer-portal/sign-in` link (HTTP 200 on `2026-12-15`) to the Build hub.

| Gate group (`docs/ACCEPTANCE_GATES.md`) | Gate IDs | Release | Status |
|---|---|---|---|
| Integrated workflows | `G-IW-01` to `G-IW-06` | `fixture-0001` and `2026-12-agri-fs-climate-16` | **6 / 6 pass** |
| FAOSTAT showcase | `G-FS-01a`, `G-FS-01b`, `G-FS-01c`, `G-FS-02`, `G-FS-03`, `G-FS-04`, `G-FS-05` | `fixture-0001`, `2026-12-agri-fs-climate-16`, and CI `recipes` job | **7 / 7 pass** |
| EN/FR parity, French typography, and M5-11 accessibility | `G-I18N-01`, `G-I18N-02`, `G-I18N-03`, `G-A11Y-M5-11` | Unit + `fixture-0001` + `2026-12-agri-fs-climate-16` | **4 / 4 pass** |

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date for `1.16.0`) |
| `npm test` | 73 test files passed: 767 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including `messages.test.ts` (8/8), `format.test.ts` (15/15), `build.test.ts` (5/5), `app-release.test.tsx` (13/13) |
| `npm run recipes:test` (local Windows) | Python PASS, TypeScript PASS; R SKIP locally (`Rscript` not installed on this Windows host; required and tested in Ubuntu CI via `AGRINEXUS_REQUIRE_R=1`) |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset) |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 67 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 172.1 KiB gzip initial shell (within 500 KiB budget; 0.0 KiB delta vs M5-10); 54 files all on the production allowlist |
| `npm audit --audit-level=moderate` | Passed (0 vulnerabilities) |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 202 passed, 76 real-release skipped, 0 failed (including 12/12 `integrated-workflows.spec.ts` and 12/12 `faostat-showcase.spec.ts`) |
| Playwright and axe on real release (`real-release`, `integrated-workflows`, `faostat-showcase` with `--workers=3` on `2026-12-agri-fs-climate-16`, desktop and 360 px) | 120 passed, 0 skipped, 0 failed (76 `real-release`, 24 `integrated-workflows`, 20 `faostat-showcase`) |

**Not run here**

- **R recipe locally (`recipes/r/faostat_summary.R`):** `Rscript` is not installed on this Windows host, so `npm run recipes:test` skipped R locally with an explicit notice; the GitHub Actions `recipes` job installs R `4.4.3` and enforces R with `AGRINEXUS_REQUIRE_R=1`.
- **Performance benchmarks (`npm run perf`):** M5-11 adds acceptance tests and a 1-link Build carry-over with `0.0 KiB` shell delta (`172.1 KiB` gzip); full ten-run mid-tier and desktop performance benchmarks across all M5 routes belong to `M5-12`.
- **Physical screen-reader and mobile-device pass:** no NVDA, JAWS, VoiceOver, or TalkBack pass or physical phone test at 200 % text size was run here; tracked in `docs/ACCESSIBILITY_REVIEW.md` under "Open items".
- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Pipeline real-archive golden tests (`test_goldens_climate.py` and `test_goldens_jme.py`) skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; no files under `pipeline/` changed in M5-11.
- Two supplementary documentation web pages (`https://data.unicef.org/resources/jme-report-2023/` and `https://www.ipcinfo.org/`) return HTTP 403 to non-browser automated requests (Cloudflare bot challenge); all FAO official URLs (`www.fao.org` and `bulks-faostat.fao.org`) and the UNICEF SDMX API URL (`sdmx.data.unicef.org`) returned HTTP 200 on `2026-12-15`.
- No real release was rebuilt (contracts remain `1.16.0`), no deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-16` stays local-only under owner action 12 (D-123).

## M5-10 Theme switch, high contrast, globe toggle, and period playback (done)

Requirements R-UX-02, R-UX-05, R-UX-06, R-STAT-05, R-EXP-04, and R-PERF; parity rows P-SH-15 (P0), P-SH-08 (P1), and P-SH-07 (P1). Decision D-132.

- **Theme switch, designed dark mode, forced colours, and light-theme exports (`index.html`, `src/core/theme/`, `src/geo/scheme.ts`, `src/app/{App.tsx,app.css}`, `src/ui/ui.css`, `src/geo/{geo.css,SvgMap.tsx,Legend.tsx}`, `src/ui/{TrendChartView,CompareChartView,ScatterChartView,exportImage}.ts`, feature CSS):** added a keyboard-operable bilingual three-way theme control (`System` / `Light` / `Dark`, default `System`) persisted strictly in `localStorage` (`agrinexus.theme`, falling back to `system` on corrupted values and rejected from share URLs), applied before first paint via a minimal synchronous `<script>` in `index.html`. Defined complete light and dark design tokens (`--bg`, `--surface`, `--surface-subtle`, `--fg`, `--muted`, `--link`, `--accent`, `--border`, `--border-strong`), dark ECharts tooltip tokens, and dark MapLibre zoom controls; verified WCAG 2.x luminance contrast ratios (all text ≥ 7.3:1, all UI borders ≥ 4.4:1, dark map hatches 6.13:1, dark flow arcs ≥ 4.29:1) in `docs/ACCESSIBILITY_REVIEW.md`. Added `@media (forced-colors: active)` styling with system colours, 3 px `Highlight` focus rings, visible SVG strokes, and monochrome-safe SVG `<pattern>` class overlays rendered on `SvgMap` and `Legend` only when forced colours is active. Standardised all SVG and 2× PNG chart and map exports on the print-friendly light theme regardless of screen theme (`normaliseChartSvgForLightExport` + `PALETTES.light`). Imported the shell theme hook directly from `@/geo/scheme` to keep `d3-geo` and `geo.css` out of the initial shell (`172.1 KiB` gzip).
- **Period playback (`src/core/playback/index.ts`, `src/ui/indicator/{PlaybackEngine.tsx,IndicatorView.tsx,indicator.css}`, `src/i18n/messages/{en,fr}.ts`):** added a pure native-period reducer stepping strictly through annual, multi-year, meteorological, and census periods in chronological order (never inventing or interpolating periods), stopping at the last period by default, pausing on user interaction, focus leaving the period bar, or tab hide, waiting for the current period's data before advancing, and guarding stale slice requests with monotonic `requestSeq` tokens and per-step `AbortController` cancellation. Mounted `PlaybackEngine` lazily only when Play is activated (`2.27 kB` raw / `0.91 kB` gzip standalone chunk; zero cold-path cost), added keyboard-operable Previous / Play–Pause / Next controls with polite once-per-step `aria-live` announcements and synchronised table updates, disabled auto-advance under `prefers-reduced-motion: reduce` (showing step controls only with an EN/FR note), and respected low-bandwidth held shards (D-74) with an explicit notice and `"Load earlier years"` action.
- **Globe toggle (`src/core/state/{model,url}.ts`, `src/geo/{projection.ts,GeoMap.tsx,MapLibreMap.tsx,types.ts}`, `IndicatorView.tsx`, `ChangeSection.tsx`, `SplitMaps.tsx`, `src/i18n/messages/{en,fr}.ts`):** added a `Flat` / `Globe` projection switch on interactive MapLibre maps using MapLibre GL JS `6.21.0`'s native `setProjection({ type: 'globe' })` (zero extra dependencies, zero animated transition under `prefers-reduced-motion: reduce`), persisted additively in the URL codec as `proj=globe` (`URL_VERSION = 1`), preserving identical choropleth classes, no-data, hatches, area-scaled proportional symbols, small islands, disputed areas, and boundary attribution/disclaimer. Also removed WebGL context teardown/recreation when switching language in `MapLibreMap.tsx` by updating zoom-control labels in place. SVG fallback and image exports stay Equal Earth; bilateral trade flow maps stay flat with the Globe button disabled and an EN/FR note explaining antimeridian arc and label fidelity.
- **Tests and perf (`tests/unit/{core/theme,core/playback,geo/theme-store,geo/projection,state/url}.test.*`, `tests/e2e/theme-playback-globe.spec.ts`, `tests/e2e/real-release.spec.ts`, `scripts/perf.mjs`, `docs/perf/2026-12-15-m5-10-map.json`):** unit tests cover theme resolution/persistence/corrupted fallback/URL isolation/light export normalisation, playback reducer native order/multi-year/meteorological steps/end stop/pause events/reduced-motion guard/stale-request abort, and projection state/URL round-trip/reduced-motion jump; Playwright + axe verify light, dark, and forced-colours across Overview, Agriculture, Trade, and Profile, theme persistence, light-theme export in dark mode, keyboard-only playback and reduced motion, and globe toggle + flow-map rule at desktop and 360 px in EN and FR on fixtures and `-16`; ten-run before/after mid-tier perf passes all four BUILD_BRIEF 9.1 budgets with no budget changes and cached playback step response p95 **133 ms**.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date for `1.16.0`) |
| `npm test` | 73 test files passed: 766 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including `theme.test.ts` (4/4), `theme-store.test.tsx` (3/3), `playback.test.ts` (6/6), `projection.test.ts` (2/2), `url.test.ts` (35/35), `messages.test.ts` (7/7), and `module-boundaries.test.ts` (6/6) |
| `npm run recipes:test` (local Windows) | Python PASS, TypeScript PASS; R SKIP locally (`Rscript` not installed on this Windows host; required and tested in Ubuntu CI via `AGRINEXUS_REQUIRE_R=1`) |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset) |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 67 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 172.1 KiB gzip initial shell (within 500 KiB budget; +2.0 KiB vs M5-09); `PlaybackEngine` standalone lazy chunk `0.91 kB` gzip JS; 54 files all on the production allowlist |
| `npm audit --audit-level=moderate` | Passed (0 vulnerabilities) |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 178 passed, 76 real-release skipped, 0 failed (including 12/12 `theme-playback-globe.spec.ts` covering light/dark/forced-colours on Overview, Agriculture, Trade, and Profile, persistence, light exports in dark mode, keyboard playback, reduced motion, and globe + flow-map rule) |
| Playwright and axe on real release (`real-release.spec.ts --workers=3` on `2026-12-agri-fs-climate-16`, desktop and 360 px) | 76 passed, 0 skipped, 0 failed (including real-release playback across ≥ 4 native periods, dark mode + axe, forced-colours + patterns + axe, and globe toggle + axe) |
| `npm run perf -- --release 2026-12-agri-fs-climate-16 --profile mid-tier --runs 10` (before `53663f3` vs after M5-10) | All 4 BUILD_BRIEF 9.1 budgets **pass**: shell 171.2 → **173.1 KiB** (≤ 500 KiB), first map 520.8 → **520.8 KiB** (≤ 3,072 KiB), cold usable map p50 4,402 → **4,374 ms** / p95 4,532 → **4,538 ms** (≤ 5,000 ms), cached filter p95 191 → **164 ms** interactive / 114 → **125 ms** simple (`< 300 ms`), cached playback step p50 99 ms / p95 **133 ms** (`< 300 ms`) |

**Not run here**

- **R recipe locally (`recipes/r/faostat_summary.R`):** `Rscript` is not installed on this Windows host, so `npm run recipes:test` skipped R locally with an explicit notice; the GitHub Actions `recipes` job installs R `4.4.3` and enforces R with `AGRINEXUS_REQUIRE_R=1`.
- **Desktop perf profile on `-16`:** M5-10 ran ten-run before and after `mid-tier` profiles (the pass/fail verdict profile across Agriculture, playback steps, secondary pages, and dense-flow Trade stress); `M5-12` re-runs both ten-run mid-tier and desktop profiles across all M5 routes.
- **Physical screen-reader and mobile-device pass:** no NVDA, JAWS, VoiceOver, or TalkBack pass or physical phone test at 200 % text size was run here; tracked in `docs/ACCESSIBILITY_REVIEW.md` under "Open items".
- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Pipeline real-archive golden tests (`test_goldens_climate.py` and `test_goldens_jme.py`) skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; no files under `pipeline/` changed in M5-10.
- No real release was rebuilt (contracts remain `1.16.0`), no deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-16` stays local-only under owner action 12 (D-123).

## M5-09 Reproduce this view, release-pinned share, and SVG/PNG export (done)

Requirements R-UX-04, R-FAO-04, R-EXP-02 to R-EXP-04, R-STAT-05, R-BRAND-01 to R-BRAND-06, and R-PERF; parity rows P-SH-11, P-SH-12, and P-SH-13; owner actions 1, 12, and 13 (kept open). Decision D-131.

- **Pure share URL, reproduce metadata, recipe command, and captioned SVG core (`src/core/state/url.ts`, `src/core/export/reproduce.ts`, `src/core/export/image.ts`):** added `pinnedShareHash` and `buildShareUrl` so every shared URL carries `r=<active release id>` through `serialiseHash`, stripping unknown query parameters and transient UI state; added `reproduceSeriesRefs`, `buildTypeScriptRecipeCommand`, and `buildViewMetadataJson` using strictly validated release and URL state values; added `buildImageCaptionLines`, `composeCaptionedSvg`, and `exportImageFileName` embedding complete legends (class swatches, no-data, reported/censored hatch, disputed hatch, proportional circle scale, or compare swatches) and bilingual captions (series label and unit, period(s), source and release, AgriNexus release id, licence, ISO export date, independent-project disclaimer, map boundary attribution/disclaimer, experimental label, derived method note, and TM L-02 third-party note) with `safeFileName` and `_SYNTHETIC` on fixture releases.
- **Shared Share control, lazy `ReproducePanel`, and lazy SVG/PNG export (`src/ui/ShareButton.tsx`, `src/ui/ReproducePanel.tsx`, `src/ui/ImageExportButtons.tsx`, `src/ui/exportImage.ts`, `src/geo/exportMap.ts`, `src/ui/captionMeta.ts`, `src/i18n/messages/{en,fr}.ts`):** wired `ShareButton` (clipboard copy with EN/FR `aria-live="polite"` confirmation and read-only `<input readonly>` fallback when clipboard is unavailable) into the persistent shell and `ReproducePanel`; wired `ReproducePanel` (mounting body lazily when expanded) across all six data views — Agriculture, Food Security, Trade (with the EN/FR bilateral-absent notice when TM shards are omitted under owner action 12 / D-123, partner CSVs kept local-only), Climate (carrying experimental MODIS LC badges), Compare (trends, split maps, scatter, and stories), and Profile — reusing each view's CSV export and adding `R-EXP-02` metadata JSON to Compare and Profile; added lazy-loaded SVG and 2× PNG chart (ECharts SVG DOM) and map (d3-geo Equal Earth projection without enabling WebGL `preserveDrawingBuffer`) downloads (`exportImage` standalone chunk `5.38 kB` raw / `2.26 kB` gzip JS; zero bytes on initial load); marked pure `src/core/` modules side-effect-free in `vite.config.ts`, reducing the initial compressed shell to `170.1 KiB` gzip.
- **Tests and perf (`tests/unit/core/reproduce-export.test.ts`, `tests/e2e/share-reproduce-export.spec.ts`, `tests/e2e/real-release.spec.ts`, `docs/perf/2026-12-14-m5-09-map.json`):** unit tests verify share URL pinning/stripping/round-trip, caption fields for chart/map/derived/experimental/bilateral cases in EN and FR, SVG caption and legend composition, deterministic recipe commands, and file naming; desktop and 360 px EN/FR Playwright + axe cover all six views, clipboard + fallback field, Reproduce references and CSV/JSON downloads, non-empty captioned SVG and 2× PNG downloads (`> 10 KB`, PNG signature + dimensions), and the bilateral-absent Trade notice on fixtures, plus Trade and Climate Share/Reproduce/captioned PNG (`>= 1500 px`, `> 15 KB`) on `2026-12-agri-fs-climate-16`; ten-run mid-tier Agriculture map perf passes all four BUILD_BRIEF 9.1 budgets without any budget change (shell `171.2 KiB`, first map `520.8 KiB`, cold usable map p95 `4,940 ms`, cached filter response p95 `138 ms` simple / `114 ms` interactive).

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date for `1.16.0`) |
| `npm test` | 69 test files passed: 749 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 8/8 `reproduce-export.test.ts`, 33/33 `url.test.ts`, 7/7 `messages.test.ts`, and 6/6 `module-boundaries.test.ts` |
| `npm run recipes:test` (local Windows) | Python PASS, TypeScript PASS; R SKIP locally (`Rscript` not installed on this Windows host; required and tested in Ubuntu CI via `AGRINEXUS_REQUIRE_R=1`) |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset) |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 67 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 170.1 KiB gzip initial shell (within 500 KiB budget; −13.0 KiB vs M5-08); `exportImage` standalone lazy chunk `2.26 kB` gzip JS; 52 files all on the production allowlist |
| `npm audit --audit-level=moderate` | Passed (0 vulnerabilities) |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 166 passed, 74 real-release skipped, 0 failed (including 8/8 `share-reproduce-export.spec.ts` covering all 6 views, clipboard + fallback, Reproduce CSV/JSON, SVG/PNG downloads, and bilateral-absent Trade notice) |
| Playwright and axe on real release (`real-release.spec.ts --workers=3` on `2026-12-agri-fs-climate-16`, desktop and 360 px) | 74 passed, 0 skipped, 0 failed (including Trade and Climate Share, Reproduce, and captioned 2× PNG export) |
| `npm run perf -- --release 2026-12-agri-fs-climate-16 --profile mid-tier --runs 10` (Agriculture map with export controls) | All 4 BUILD_BRIEF 9.1 budgets **pass**: shell 171.2 KiB (≤ 500 KiB), first map 520.8 KiB (≤ 3,072 KiB), cold usable map p50 4,506 ms / p95 **4,940 ms** (≤ 5,000 ms), cached filter response p95 **114 ms** interactive / **138 ms** simple (`< 300 ms`); Trade dense rapid filters p95 127 ms |

**Not run here**

- **R recipe locally (`recipes/r/faostat_summary.R`):** `Rscript` is not installed on this Windows host, so `npm run recipes:test` skipped R locally with an explicit notice; the GitHub Actions `recipes` job installs R `4.4.3` and enforces R with `AGRINEXUS_REQUIRE_R=1`.
- **Desktop perf profile on `-16`:** M5-09 ran the 10-run `mid-tier` profile (the pass/fail verdict profile across Agriculture, secondary pages, and dense-flow Trade stress); `M5-12` re-runs both ten-run mid-tier and desktop profiles across all M5 routes.
- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Pipeline real-archive golden tests (`test_goldens_climate.py` and `test_goldens_jme.py`) skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; no files under `pipeline/` changed in M5-09.
- No real release was rebuilt (contracts remain `1.16.0`), no deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-16` stays local-only under owner action 12 (D-123).

## M5-08 Build with FAOSTAT hub and tested recipes (done)

Requirements R-MOD-01, R-FAO-03, R-FAO-06, R-BRAND-01 to R-BRAND-07, R-SEC-03, and R-PERF; parity row P-BU-01; owner action 13 (kept open). Decision D-130.

- **Standalone recipes and offline runner (`recipes/{python,r,typescript}/`, `scripts/test-recipes.mjs`, `package.json`):** added three credentials-free, standalone recipes that import zero AgriNexus code, each with EN and FR READMEs (`README.md`, `README.fr.md`), pinned toolchains, and synthetic `expected/*.json` outputs (`synthetic: true`):
  - **Python** (`recipes/python/faostat_bulk_check.py`, `pyproject.toml`, `uv.lock`, Python 3.12 stdlib only): reads `datasets_E.json`, validates the bulk ZIP host, records byte size and SHA-256, parses the normalised CSV keeping flags and missing-as-`null`, strips the leading apostrophe from M49 codes, and counts rows by flag.
  - **R** (`recipes/r/faostat_summary.R`, `DESCRIPTION`, base R `>= 4.4.0` with zero CRAN dependencies): mirrors the bulk-catalogue, ZIP SHA-256/size, M49 apostrophe-stripping, missing-versus-zero, and flag-count summary checks. **CI status: tested in CI (not blocked)** via SHA-pinned `r-lib/actions/setup-r@1e03434f9fdf4224c0fdecbfa86c12cc9505979a` (`v2.14.1`, R `4.4.3`, zero secrets, `AGRINEXUS_REQUIRE_R=1`). Live-network bulk downloads remain manual commands documented in each README.
  - **TypeScript** (`recipes/typescript/read_release_shard.ts`, `package.json`, Node 24 native TypeScript, zero dependencies): reads `current.json` → `entry.json` (or `manifest.json`) → `index/series/faostat.fs.210041.6121.json` → `shards/faostat.fs.210041.6121/2020-2029.json`, verifies SHA-256 and byte sizes at every step, and prints observations keeping missing as `null` and censored `<2.5` as verbatim text.
  - **Local real-release TypeScript check (`2026-12-agri-fs-climate-16`, recorded here only — never in `expected/`):** running `node recipes/typescript/read_release_shard.ts --releases-dir <local releases dir> --series faostat.fs.210041.6121 --limit 5` verified `release_id = 2026-12-agri-fs-climate-16` (`schema_family_version = 1.16.0`, `synthetic = false`, `root_verified = true`), `index/series/faostat.fs.210041.6121.json` (`679` bytes, `sha256: 57190417cbf569b869b9138ec25958addf7896bbdd53e2887fdb7330a5914b22`), and `shards/faostat.fs.210041.6121/2020-2029.json` (`154,834` bytes, `984` rows, `sha256: 84bb3834a496a24fcaebd60aa03362c1b2baf120e0f35d19a7ca63ec6f1a4c5f`), returning censored `<2.5` observations (`fao:351`, `2020-2022` to `2023-2025`, `numeric_value: null`, `status: censored`, flag `E`, `faostat:FS:2026-11-23_dc5b604debef`) and numeric `21.3` (`fao:420`, `2020-2022`, `status: estimated`, flag `E`).
- **CI `recipes` job and workflow guards (`.github/workflows/ci.yml`, `pipeline/tests/test_workflows.py`, `CLAUDE.md`):** added a read-only, secrets-free `recipes` job pinning `actions/checkout`, `actions/setup-node`, `astral-sh/setup-uv`, and `r-lib/actions/setup-r` by commit SHA, running `ruff check` and `ruff format --check` on `recipes/python`, building `fixture-0001` into `$RUNNER_TEMP`, and executing `AGRINEXUS_REQUIRE_R=1 npm run recipes:test`. Updated `pipeline/tests/test_workflows.py` and `CLAUDE.md` layout and commands in the same commit.
- **Lazy `"Build with FAOSTAT"` hub (`src/core/build/`, `src/features/build/`, `src/app/App.tsx`, `src/features/catalogue/{SeriesDetail,ExampleGallery}.tsx`, `src/i18n/messages/{en,fr}.ts`):** added route `#/build` lazily chunked at `8.93 kB` raw / `2.15 kB` gzip JS (`2.64 kB` raw / `0.82 kB` gzip CSS) with descriptive non-endorsement banner and official `www.fao.org` links (verified HTTP 200 on `2026-12-14`, owner action 13 open), verified bulk-download workflow, official `www.fao.org` FAOSTAT API developer-portal link noting sign-in is required and inventing zero endpoints, all three recipe cards with accessible copy buttons and matching gallery links, `R-FAO-06` capacity-development section contrasting international estimates with national statistics plus data-free YAML/CSV skeleton templates, and bidirectional links from Data Catalogue series entries and Example Gallery (zero cross-feature imports).
- **Tests and perf (`tests/unit/core/build.test.ts`, `tests/unit/data/build-recipes.test.ts`, `tests/e2e/build.spec.ts`, `tests/e2e/real-release.spec.ts`, `scripts/perf.mjs`, `docs/perf/2026-12-14-m5-08-build.json`):** unit tests verify allowed FAO hosts, zero invented endpoints, data-free templates, and 1-to-1 filesystem parity between `BUILD_RECIPES` and `recipes/`; Playwright + axe verify EN and FR at desktop and 360 px on fixtures (all sections, copy buttons, keyboard focus on scrollable code blocks, cross-links) and on `-16`; ten-run perf passes shell (`184.4 KiB` ≤ 500 KiB) and copy interaction response (`mid-tier p95 70 ms`, desktop `34 ms`).

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date for `1.16.0`) |
| `npm test` | 68 test files passed: 741 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 5/5 `build.test.ts`, 3/3 `build-recipes.test.ts`, 7/7 `messages.test.ts`, and 6/6 `module-boundaries.test.ts` |
| `npm run recipes:test` (local Windows) | Python PASS (`expected/qcl-fixture-summary.json`), TypeScript PASS (`expected/fs-fixture-observations.json` over loopback HTTP); R SKIP locally (`Rscript` not installed on this Windows host; required and verified in Ubuntu CI via `AGRINEXUS_REQUIRE_R=1`) |
| TypeScript recipe on local `2026-12-agri-fs-climate-16` | Passed (`root_verified: true`, verified `faostat.fs.210041.6121` index + `2020-2029` shard 984 rows, `<2.5` kept censored with `numeric_value: null`) |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset), including 10/10 `test_workflows.py` |
| `uv run --project pipeline ruff check` / `ruff format --check` (`pipeline` and `recipes/python`) | Passed (0 errors; 67 files in `pipeline`, 3 files in `recipes/python`) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 183.1 KiB gzip initial shell (within 500 KiB budget); `build` standalone lazy chunk `2.15 kB` gzip JS; 45 files all on the production allowlist |
| `npm audit --audit-level=moderate` | Passed (0 vulnerabilities) |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 158 passed, 72 real-release skipped, 0 failed (including 4/4 `build.spec.ts`) |
| Playwright and axe on real release (`real-release.spec.ts` on `2026-12-agri-fs-climate-16`, desktop and 360 px) | 72 passed, 0 skipped, 0 failed (including Build hub verified links, recipes, axe, and release-pinned gallery cross-link) |
| `npm run perf -- --route '/#/build?v=1' --runs 10` on `-16` | Initial shell 184.4 KiB (pass, limit ≤ 500 KiB); lazy code 3.4 KiB; mid-tier copy interaction response p50 33 ms, p95 70 ms (pass, limit `< 300 ms`); mid-tier cold p50 1,953 ms / p95 2,213 ms; desktop cold p50 208 ms / p95 231 ms, interaction p95 34 ms |

**Not run here**

- **R recipe locally (`recipes/r/faostat_summary.R`):** `Rscript` is not installed on this Windows host, so `npm run recipes:test` skipped R locally with an explicit notice; the GitHub Actions `recipes` job installs R `4.4.3` via SHA-pinned `r-lib/actions/setup-r` and enforces R with `AGRINEXUS_REQUIRE_R=1`.
- **Live-network FAOSTAT bulk downloads (`--domain QCL`):** never run in automated CI; documented as manual commands in `recipes/python/README*.md` and `recipes/r/README*.md`.
- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Pipeline real-archive golden tests (`test_goldens_climate.py` and `test_goldens_jme.py`) skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; no files under `pipeline/src/` changed in M5-08.
- Full Agriculture, Climate, and Trade map `npm run perf` suites were not re-run in M5-08 (`M5-12` re-runs full perf across all M5 routes).
- No real release was rebuilt (contracts remain `1.16.0`), no deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-16` stays local-only under owner action 12 (D-123).

## M5-07 Example gallery (done)

Requirements R-FAO-02, R-FAO-04, R-BRAND-01 to R-BRAND-06, R-UX-04, R-STAT-01 to R-STAT-04, and R-PERF; owner actions 1, 4, 9, 12, and 13. Decision D-129.

- **Synthetic CAHD fixture (`fixtures/faostat/CAHD/`, `fixtures/release/`, `fixtures/faostat/{README.md,catalogue.json}`):** added 4 hand-written synthetic Cost and Affordability of a Healthy Diet rows (`70040` PPP cost per person per day and `7005` unaffordability share % for Burkina Faso and Côte d'Ivoire, 2024, flag `E`, L-14) so Example 2 exercises both `FS` and `CAHD` natively on `fixture-0001` (`34` series, `12` geographies, `9` periods, `110` observations, `13` catalogue domains: `10` in AgriNexus, `1` at source, `2` restricted/pending; updated golden counts in `test_release.py`, `test_cli.py`, `test_catalogue.py`, `test_faostat.py`, and fixture e2e specs).
- **Pure gallery registry and `#/catalogue/examples` route (`src/core/catalogue/examples.ts`, `src/core/state/{model,url}.ts`):** defined all six release-pinned examples (four thematic: production and yield, food security and diet affordability, bilateral trade and supplier concentration, environmental comparison; two cross-theme: cereal production, trade exposure, and food security, and temperature anomaly and crop yield under D-117) with zero hardcoded numbers or country-specific claims, storing all EN/FR prose in `src/i18n/messages/{en,fr}.ts`. `evaluateGalleryExample` checks every input series ID against `series.json`, resolves `R-BRAND-06` provenance labels (FAOSTAT, named supplementary source, or derived with method), reads every domain's availability state from `catalogue/domains.json`, verifies D-117 strict calendar-vs-meteorological rejection (`calendar_vs_meteorological`), refuses broken links when required inputs are missing or restricted, and pins every executable target link with `r=<release_id>` via `serialiseHash`. Added `examplesForSeries` for bidirectional series-detail cross-links.
- **Lazy Example Gallery UI, cross-links, and bilateral-absent degradation (`src/features/catalogue/{ExampleGallery.tsx,CatalogueModule.tsx,SeriesDetail.tsx,catalogue.css}`):** added `"Examples"` as a Data Catalogue tab at canonical URL `#/catalogue/examples?v=1`, lazy-loaded as its own Vite chunk (`ExampleGallery`, `4.62 kB` gzip). Each card displays the analytical question, source domains with official links and availability states, input series with `R-BRAND-06` and experimental badges, preparation steps, formula text, limitations, live figures computed from the loaded release via core functions (`latestObservation`, `partnerBreakdown`, `tradeConcentration` on `0–1` scale naming both denominators, `compareSeries`, `buildProductionTradeFoodSecurityStory`, `buildScatter`), and a release-pinned live-view link. When bilateral TM shards are absent, Example 3 displays an explicit EN/FR availability notice citing owner action 12, D-123, and TM's `"restricted or pending verification"` state while preserving TCL national totals and FBS import dependency.
- **Tests and perf (`tests/unit/core/gallery.test.ts`, `tests/unit/state/url.test.ts`, `tests/e2e/gallery.spec.ts`, `tests/e2e/real-release.spec.ts`, `scripts/perf.mjs`, `docs/perf/2026-12-14-m5-07-gallery.json`):** unit tests verify all six release-pinned links, `R-BRAND-06` provenance (FAOSTAT, derived, supplementary), missing/restricted blocking, bilateral-absent degradation, D-117 strict rejection, and `#/catalogue/examples` URL round-trip; desktop and 360 px EN/FR Playwright + axe cover the gallery, all six target links, series cross-links, and bilateral-absent route on fixtures, plus all six target links and DuckDB-verified Burkina Faso QCL (`1,682`, `2024`, flag `X`) and CAHD (`3.92`, `2025`, flag `E`) live goldens on `2026-12-agri-fs-climate-16`; ten-run gallery perf passes initial shell (`177.5 KiB`) and cached filter response (`mid-tier p95 84 ms`, desktop `34 ms`).

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date for `1.16.0`) |
| `npm test` | 66 test files passed: 733 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 6/6 `gallery.test.ts`, 33/33 `url.test.ts`, 7/7 `messages.test.ts`, and 6/6 `module-boundaries.test.ts` |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset) |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 67 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 176.2 KiB gzip initial shell (within 500 KiB budget); `ExampleGallery` standalone lazy chunk `4.62 kB` gzip; 42 files all on the production allowlist |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 154 passed, 70 real-release skipped, 0 failed (including 6/6 `gallery.spec.ts` covering all 6 release-pinned links, series cross-links, EN/FR axe, and bilateral-absent route) |
| Playwright and axe on real release (`real-release.spec.ts` on `2026-12-agri-fs-climate-16`, desktop and 360 px) | 70 passed, 0 skipped, 0 failed (all six release-pinned examples open cleanly on `-16`; Burkina Faso live QCL Maize yield `1,682` 2024 flag `X` and CAHD diet cost `3.92` 2025 flag `E` verified against DuckDB queries on raw FAOSTAT archives) |
| `npm run perf -- --route '/#/catalogue/examples?v=1' --runs 10` on `-16` | Initial shell 177.5 KiB (pass, limit ≤ 500 KiB); lazy code 13.5 KiB (`ExampleGallery` 4.62 kB gzip); mid-tier cached filter response p50 51 ms, p95 84 ms (pass, limit `< 300 ms`); mid-tier cold p50 4,292 ms / p95 4,500 ms; desktop cold p50 633 ms / p95 726 ms, filter p95 34 ms |

**Not run here**

- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Pipeline real-archive golden tests (`test_goldens_climate.py` and `test_goldens_jme.py`) skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; no files under `pipeline/src/` changed in M5-07.
- Full Agriculture, Climate, and Trade map `npm run perf` suites were not re-run in M5-07 because M5-07 targeted the Example Gallery route (`M5-12` re-runs full perf across all M5 routes).
- No real release was rebuilt (contracts remain `1.16.0`), no deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-16` stays local-only under owner action 12 (D-123).

## M5-06 Data Catalogue and universal search (done)

Requirements R-GOAL-01, R-MOD-01, R-FAO-01, R-FAO-05, R-EXP-01, R-UX-01, R-BRAND-01 to R-BRAND-06, R-REL-05, and R-PERF; parity rows P-CA-01, P-SH-09, and P-SH-19; owner actions 1, 4, 8, 9, 10, and 12. Decisions D-127 (amended) and D-128.

- **M5-05 review carry-overs (Step 0):** (1) added `latestNonForecastObservation` in `src/core/stories/engine.ts` and selective shard fallback in `src/features/compare/StoriesView.tsx` so when `index/latest` carries a flag `F` forecast row, stories display the newest non-F observation with its own period rather than hiding it behind `excluded_forecast`, verified on a new synthetic GT fixture `faostat.gt.5058.723113.source-3050` (`2024` flag `E` `4,321` vs `2030` flag `F` `5,000`) in unit and Playwright tests; (2) renamed story-only computed fact IDs from `derived.*` to `story.*`; (3) moved EN/FR story labels out of `src/core/stories/` into `src/i18n/messages/{en,fr}.ts` (`stories.labels.*`); (4) kept Preset 5's 25 % default reduction and recorded it as non-blocking owner action 14.
- **Contracts `1.16.0`, domain inventory pipeline, and `check:dist` TM gate (`schemas/`, `config/catalogue.yaml`, `pipeline/src/agrinexus/catalogue.py`, `scripts/check-dist.mjs`):** bumped the contract family to `1.16.0` (`schemas/domain-inventory.schema.json`, `schemas/CHANGELOG.md`, generated TS types). Added `agrinexus fetch faostat --catalogue` to fetch and cache `datasets_E.json` (`2026-12-14`, 69 live FAOSTAT datasets), and `catalogue/domains.json` to every release (`manifest.json` and `entry.json`). Availability states (`in_agrinexus`, `at_source_not_integrated`, `restricted_or_pending`), owner-action reasons (actions 1, 4, 8, 9, 10, 12), proposed owner-editable `R-FAO-05` roadmap priorities, supplementary sources (`unicef_jme`, `ipc`), and the explicit non-FAOSTAT fisheries disclaimer live in `config/catalogue.yaml`. `scripts/check-dist.mjs` refuses any `domains.json` listing `TM` as `in_agrinexus` while owner action 12 is open (`tests/unit/check-dist.test.ts` 20/20). Rebuilt `fixture-0001` (32 series, 9 periods, 106 observations, 12 catalogue domains: 9 in AgriNexus, 1 at source, 2 restricted/pending; fixture golden counts updated in `test_release.py`, `test_cli.py`, and `release.spec.ts`).
- **Data Catalogue module and persistent universal search (`src/core/catalogue/`, `src/features/catalogue/`, `src/app/UniversalSearch.tsx`, `src/i18n/`):** added pure 9-facet `R-EXP-01` filtering (theme, item, geography, source, coverage, availability, licence, release, methodology), domain/theme grouping, exact domain counts ("15 of 69 live FAOSTAT domains in AgriNexus" on `-16`, never implying complete FAOSTAT coverage), URL codec (`#/catalogue/<series_id>` and filter params `cv`/`cg`/`cq`/`ct`/`cd`/`ci`/`cgeo`/`cs`/`cc`/`ca`/`cl`/`cr`/`cm`), stable series detail pages (original FAOSTAT codes, fixed dimensions, periods, flags, release coverage counts, official link, `R-BRAND-06` provenance badge, experimental badge, links to views), domain inventory with proposed `R-FAO-05` roadmap table, and folded-in EN/FR glossary/almanac (`P-SH-19`: flags, value statuses, period kinds, climate baselines, emissions scopes, and derived methods from `catalogue/derived-indicators.json`). Added the persistent WAI-ARIA 1.2 keyboard-operable universal search combobox (`src/app/UniversalSearch.tsx`) indexing areas, indicators, commodities, and live FAOSTAT domains strictly from loaded release catalogues, accent-insensitive and case-insensitive in EN and FR (`cote d'ivoire` → Côte d'Ivoire, `ble` → blé).
- **Real release `2026-12-agri-fs-climate-16` and perf (`config/releases/2026-12-agri-fs-climate-16.yaml`, `scripts/perf.mjs`, `docs/PERFORMANCE.md`):** built local-only `-16` (6,556 s, 568.68 MiB, 6,281 files, 0 errors, 5 expected warnings, 0 reconciliation mismatches across 1,610 source rows, 927,211 derived values, and 703 bilateral trade rows; `69` live FAOSTAT domains matching `datasets_E.json`: 15 in AgriNexus, 52 at source, 2 restricted/pending). Ten-run perf on `/#/catalogue?v=1` (`docs/perf/2026-12-14-m5-06-catalogue.json`) passes initial shell (`167.9 KiB` ≤ 500 KiB) and universal search response (`mid-tier p95 45 ms`, desktop `18 ms`, limit `< 300 ms`); `buildSearchIndex` builds all `815` entries in **p50 2.74 ms / p95 5.91 ms**.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date for `1.16.0`) |
| `npm test` | 65 test files passed: 726 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 6/6 `catalogue.test.ts`, 32/32 `url.test.ts`, 20/20 `check-dist.test.ts`, 118/118 `contracts.test.ts`, 10/10 `stories.test.ts`, and 7/7 `messages.test.ts` |
| `npx vitest run tests/unit/data/release-latest.test.ts` on `2026-12-agri-fs-climate-16` | Passed (1/1: every area and series including fixed-dimension GT matches shards bit for bit) |
| `uv run --project pipeline pytest pipeline/tests` | 700 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset), including 3/3 `test_catalogue.py` and 140/140 `test_contracts.py` |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 67 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 166.6 KiB gzip initial shell (within 500 KiB budget); `catalogue` chunk 6.94 KiB gzip; 40 files all on the production allowlist |
| Local build of `2026-12-agri-fs-climate-16` (outside the repository) | Written with 0 errors, 5 expected warnings, 0 reconciliation mismatches (1,610 source, 927,211 derived, 703 trade), 568.68 MiB across 6,281 files; `catalogue/domains.json` lists 69 live FAOSTAT domains (15 in AgriNexus, 52 at source, 2 restricted/pending) |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 148 passed, 68 real-release skipped, 0 failed (including 4/4 `catalogue.spec.ts`, 4/4 `stories.spec.ts` with flag F non-F fallback, and 320 px reflow on `#/catalogue?v=1`) |
| Playwright and axe on real release (`real-release.spec.ts` on `2026-12-agri-fs-climate-16`, desktop and 360 px) | 68 passed, 0 skipped, 0 failed (including live `datasets_E.json` 69-domain count verification, `TM` and `OEA` restricted/pending, `PP` at source, and `faostat.gt.6518.723113.source-3050` original codes matching source) |
| `npm run perf -- --route '/#/catalogue?v=1' --runs 10` on `-16` | Initial shell 167.9 KiB (pass, limit ≤ 500 KiB); mid-tier universal search response p50 22 ms, p95 45 ms (pass, limit `< 300 ms`); mid-tier cold p50 3,096 ms / p95 3,260 ms; desktop cold p50 228 ms / p95 264 ms, search p95 18 ms; `buildSearchIndex` 815 entries in p50 2.74 ms / p95 5.91 ms |

**Not run here**

- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Pipeline real-archive golden tests (`test_goldens_climate.py` and `test_goldens_jme.py`) skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; the `-16` real release itself passed full reconciliation (0 mismatches across 1,610 source, 927,211 derived, and 703 trade rows) and 68/68 `real-release.spec.ts` e2e goldens.
- Full Agriculture, Climate, and Trade map `npm run perf` suites were not re-run in M5-06 because M5-06 targeted the Data Catalogue and universal search (`M5-12` re-runs full perf across all M5 routes).
- No deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-16` stays local-only under owner action 12 (D-123).

## M5-05 Story presets (R-STORY 1 to 5) (done)

Requirements R-STORY 1 to 5, R-STAT-01 to R-STAT-04, R-BRAND-06, R-DATA-10, R-DATA-12, R-EXP-02, R-EXP-03, R-UX-04, R-UX-06, R-UX-07, and R-PERF; parity rows P-AG-09, P-AG-10, and P-TR-12; owner actions 4 and 12. Decision D-127.

- **Pure story engine, URL state, and provenance CSV (`src/core/stories/`, `src/core/export/story.ts`, `src/core/state/`):** added `STORY_PRESETS`, `story`, and `storyReduction` (`sr`) URL parameters inside Compare (reusing path `geography`, `c`, and `pt`) with strict validation and `switchModule` cleanup. Built the pure deterministic engine (`types.ts`, `engine.ts`, `presetsTrade.ts`, `presetsClimateDiet.ts`) generating typed statements and traceable `StoryFact` objects (never hardcoding figures or country names, no LLM) across all five presets: (1) production, trade, and food security (cereal production & yield, validated FBS `M / (P + M − X)` dependency, top suppliers with exact tie handling and both denominators, PoU and FIES kept distinct with their native multi-year periods); (2) climate and production (D-117 calendar yield year `N` paired with meteorological temperature `met-N`, plus M5-03 scatter correlation gated at `n >= 10` with ecological-inference, selection, and non-causal caveats); (3) diet affordability and markets (food CPI, food price inflation, healthy-diet PPP cost, unaffordability, and food supply in distinct native units with zero conversion); (4) resource use and production (land, experimental MODIS land cover, irrigation, water stress, yield, and farm-gate vs agrifood-system emissions kept strictly separate via `compareSeries`, excluding flag F forecasts per D-111 / owner action 4); and (5) trade exposure (official TCL total, FBS dependency, observed supplier shares with both denominators, conditional HHI 0–1, and static hypothetical supplier reduction via `exposure` from `src/core/trade/metrics.ts`, labelled "Hypothetical" / "Hypothétique" on statements and CSV, with no substitution or price forecast). Both Presets 1 and 5 degrade cleanly with an explicit EN/FR availability notice when bilateral TM shards are absent under owner action 12 (D-123). Added `storyCsv` with `toCsv` formula-injection protection, M5-04 load states (`missing` vs `not_loaded_held` vs `not_loaded_error`), `hypothetical` flag, formula, inputs, and denominators.
- **Interface, EN/FR copy, and perf hook (`src/features/compare/StoriesView.tsx`, `stories.css`, `CompareModule.tsx`, `src/i18n/messages/{en,fr}.ts`, `scripts/perf.mjs`):** added the accessible Compare Story Presets view (preset tabs, country/commodity/partner/reduction controls, statement cards with provenance/hypothetical/experimental badges and links to matching views, traceable facts table, caveats block, and Story CSV download with `aria-describedby` error note), full EN/FR parity and French typography, and `IS_STORY_ROUTE` measurement in `scripts/perf.mjs`.
- **Tests and perf (`tests/unit/core/stories.test.ts`, `tests/unit/state/url.test.ts`, `tests/e2e/stories.spec.ts`, `tests/e2e/real-release.spec.ts`, `docs/perf/2026-12-14-m5-05-story.json`):** hand-worked unit tests for all five presets covering ties, denominators, missing/censored/held/error load states, differing periods, flag F exclusion, blocked climate pairs, hypothetical exposure, bilateral-absent degradation, and CSV escaping; desktop and 360 px EN/FR Playwright + axe on fixtures (all 5 presets + bilateral-absent hash-verified route) and on `2026-12-agri-fs-climate-15` (DuckDB-verified Egypt QCL/TCL/FBS/FS/TM goldens); ten-run perf on `/#/compare/m49:818?v=1&c=15&story=trade-exposure` passing shell (`157.8 KiB`) and cached filter response (`mid-tier p95 66 ms`, desktop `18 ms`).

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date) |
| `npm test` | 64 test files passed: 715 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 9/9 `stories.test.ts`, 31/31 `url.test.ts`, and 7/7 `messages.test.ts` |
| `uv run --project pipeline pytest pipeline/tests` | 694 passed, 13 skipped (1 Windows symlink in `test_faostat.py`, 5 `AGRINEXUS_CLIMATE_RELEASE` unset, 7 JME fetch path unset) |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 65 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 156.5 KiB gzip initial shell (within 500 KiB budget); 37 files all on the production allowlist |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px, EN and FR) | 144 passed, 66 real-release skipped, 0 failed (including 4/4 `stories.spec.ts` covering all 5 presets and the bilateral-absent route) |
| Playwright and axe on real release (`real-release.spec.ts` on `2026-12-agri-fs-climate-15`, desktop and 360 px) | 66 passed, 0 skipped, 0 failed (including DuckDB-verified Egypt Presets 1 and 5 goldens) |
| `npm run perf -- --route '/#/compare/m49:818?v=1&c=15&story=trade-exposure' --runs 10` on `-15` | Initial shell 157.8 KiB (pass, limit ≤ 500 KiB); mid-tier cached filter response p50 36 ms, p95 66 ms (pass, limit `< 300 ms`); mid-tier cold p50 4,153 ms / p95 4,550 ms; desktop cold p50 272 ms / p95 303 ms, filter p95 18 ms |

**Not run here**

- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Pipeline real-archive golden tests (`test_goldens_climate.py` and `test_goldens_jme.py`) skipped during local `pytest` because `AGRINEXUS_CLIMATE_RELEASE` and the default JME fetch directory were unset; no files under `pipeline/` changed in M5-05.
- Full Agriculture, Climate, and Trade map `npm run perf` suites were not re-run in M5-05 because M5-05 targeted the new Story Presets route (`M5-12` re-runs full perf across all M5 routes).
- No real release was rebuilt, no deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-15` stays local-only under owner action 12 (D-123).

## M5-04 Full country profile: regional comparison, CSV export, and print-friendly brief (done)

Requirements R-PROF-01, R-PROF-02, R-PROF-04, R-DATA-12, R-EXP-02, and R-EXP-03; parity rows P-PR-01, P-PR-02, and P-SH-14. Decision D-126.

- **Regional comparison (`src/features/profile/ProfileRegional.tsx`, `model.ts`):** compares the selected area side by side against one published regional or global aggregate (`geo_type === 'aggregate'`, excluding trade-only `(excluding intra-trade)` variants, with World first and quick suggestion of published `parent_geo_ids` → Africa `fao:5100` for UN M49 Africa countries → World `fao:5000`). Loaded on demand from `index/latest/<area>.json` (zero extra initial profile requests, zero shard requests on `1.15.0`+ releases), keeping each column's own native reporting period, unit, status, flags, and source, with an explicit `R-DATA-12` note that AgriNexus never averages country rates or sums countries into a region, and a short "Different periods" / "Périodes différentes" row note (plus `periods_differ` in the CSV) whenever the country and aggregate sit on different native periods without shifting either value.
- **Full profile CSV export (`src/core/export/profile.ts`, `ProfileModule.tsx`, `ProfileTrade.tsx`):** exports all loaded profile theme sections (agriculture, key crops, livestock, land, farms, food security, diet, nutrition, active trade commodity, and climate and resources) plus any active regional comparison rows (labelled `role = regional_aggregate` distinct from `subject`, with `periods_differ`) with original codes, units, multipliers, native periods, raw and numeric values (missing stays `missing` only when `loadState === 'ready'` and absent; held values write `not_loaded_held` and failed loads write `not_loaded_error`, with an accessible EN/FR note linked via `aria-describedby`; censored keeps `<2.5` without a numeric value), statuses, qualifiers, flags, uncertainty bounds/type/level, dimensions, source release, source edition, citation, licence, climate baseline/scope/GWP/experimental status, and spreadsheet formula-injection protection via `toCsv`.
- **Print-friendly, source-cited country brief (`ProfileModule.tsx`, `src/features/profile/profile.css`, `src/app/app.css`, EN/FR messages):** adds a print action (`window.print()`), a brief metadata header (area codes, release id, independent-project disclaimer in print), a source-cited brief footer (deduplicated source releases with editions and licences, release boundary disclaimer, and explicit no-composite-scores/no-risk-labels note), and a `@media print` stylesheet hiding navigation, pickers, action buttons, and card link buttons while keeping every card's own period, status, flags, regional table, and citations clean on paper.
- **M5-03 review carry-over (`src/core/statistics/scatter.ts`):** deduplicated scatter period matching between `matchScatterPeriods` and `prepareScatter` via a shared `matchPeriodLists` helper with zero behaviour change (`tests/unit/core/scatter.test.ts` passes unchanged).
- **Tests:** unit tests for `profileCsv` provenance, `missing` vs `not_loaded_held` vs `not_loaded_error`, `periods_differ`, censored `<2.5`, and formula-injection escaping (`tests/unit/core/profile-csv.test.ts`), regional aggregate selection (`tests/unit/features/profile.test.ts`), EN/FR differing-periods rendering (`tests/unit/features/profile-lite.test.tsx`), and EN/FR parity/typography; Playwright and axe at desktop, 360 px, and print media emulation on fixtures (`tests/e2e/profile.spec.ts`, including HTTP 500 latest-index interception asserting `not_loaded_error` and the `aria-describedby` note) and on `2026-12-agri-fs-climate-15` (`tests/e2e/real-release.spec.ts`, verifying published Africa aggregate `fao:5100` against DuckDB-verified raw FAOSTAT FS PoU and ET temperature goldens with zero shard requests).

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date) |
| `npm test` | 63 test files passed: 705 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 3/3 `profile-csv.test.ts`, 15/15 `profile.test.ts`, 9/9 `profile-lite.test.tsx`, and 7/7 unchanged `scatter.test.ts` |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 142.4 KiB gzip initial shell (within 500 KiB budget); 39 files all on the production allowlist |
| Playwright and axe on fixtures (`npm run e2e`, desktop, 360 px, and print emulation) | 140 passed, 64 real-release skipped, 0 failed (including 14/14 `profile.spec.ts` with HTTP 500 `not_loaded_error` check) |
| Playwright and axe on real release (`real-release.spec.ts` on `2026-12-agri-fs-climate-15`, desktop, 360 px, and print emulation) | 64 passed, 0 skipped, 0 failed (Burkina Faso beside published Africa `fao:5100` verified against DuckDB-queried FAOSTAT FS PoU `20.1%` 2023–2025 flag E and ET temperature `1.318000 °C` 2025 flag E, zero shard requests, full profile CSV, and print brief) |

**Not run here**

- Pipeline `pytest` and `ruff` were not re-run locally because M5-04 touched no files under `pipeline/`; the `pipeline` CI job runs them on the PR.
- One Windows symlink-privilege unit test (`tests/unit/dev-data.test.ts`) skips locally on non-elevated Windows; it runs on Ubuntu in GitHub Actions CI.
- `npm run perf` was not re-run in M5-04 because the regional comparison loads on demand (preserving the initial profile load's single area-file request verified by `profile-lite.test.tsx` and `profile.spec.ts`); `M5-12` re-runs full perf across all M5 routes.
- No deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-15` stays local-only under owner action 12 (D-123).

## M5-03 Compare scatter plot with Pearson and Spearman correlation (done)

Requirements R-CMP-01, R-CMP-02, R-CMP-03, R-STAT-03, R-DATA-10, and R-EXP-02; parity rows P-CL-06 and P-AG-08. Decision D-125.

- **M5-02 review carry-overs:** made `series` a required parameter of `latest_rows` and `build_indexes` in `pipeline/src/agrinexus/indexes.py` (updating callers in `pipeline/tests/test_indexes.py`) so callers cannot silently drop fixed-dimension series; extracted `isFixedDimensionLatestVersion` in `src/core/contracts/constants.ts` and shared it across `src/data/indexes.ts`, `tests/unit/data/release-latest.test.ts`, and `tests/e2e/real-release.spec.ts`.
- **Core scatter pairing, exclusions, period rules, URL state, and CSV (`src/core/`):** extended `ExclusionReason` in `src/core/statistics/correlation.ts` while keeping `correlate` backwards-compatible; added `src/core/statistics/scatter.ts` (`prepareScatter`, `buildScatterForPeriod`, `buildScatter`, `checkScatterPeriodPair`, `matchScatterPeriods`) pairing countries only (`geo_type === 'country'`) over one matched period, applying `compareSeries` climate blocks before pairing, enforcing strict native-period alignment (rejecting annual against three-year rolling averages, calendar against meteorological years, and incompatible frequencies) with the sole documented D-117 opt-in for annual crop yield year N against December–November temperature ending in N, computing Pearson `r` and Spearman `ρ` only when `n >= 10` (withholding below 10 or on constant series), and drawing no trend line. Added Compare scatter URL state (`sx`, `sy`, optional `sa=yt`, shared `p`) with validation in `src/core/state/{model,url,catalogue,compare}.ts` and provenance CSV export (`SCATTER_CSV_COLUMNS`, `scatterCsv`) in `src/core/export/scatter.ts`. Verified with hand-worked Pearson ($135 / \sqrt{18975}$) and Spearman ($81 / \sqrt{6765}$) vectors, every exclusion reason, `n = 9` versus `n = 10`, period rejection, D-117 opt-in, climate blocking, URL round-trip, and CSV tests in `tests/unit/core/scatter.test.ts` and `tests/unit/state/{url,catalogue}.test.ts`.
- **Compare scatter UI, chart, and EN/FR copy (`src/ui/`, `src/features/compare/`, `src/i18n/`):** added lazy tree-shaken ECharts `ScatterChart` / `ScatterChartView` (10 px points, unit-labelled axes with experimental suffix where applicable, HTML-escaped hover tooltips, in-place instance updates, no trend line), `ScatterView.tsx` (X/Y pickers, matched-period selector, explicit D-117 opt-in control, climate method and experimental banners, correlation summary with ecological-inference, selection, and non-causal/non-forecasting caveats, accessible matched-points and excluded-areas tables, and provenance CSV download), and mode buttons in `CompareModule.tsx`, with full EN/FR key parity and French typography.
- **Synthetic fixtures and browser coverage (`fixtures/`, `tests/e2e/`):** added 9 synthetic countries to `fixtures/release/geographies.yaml` and 19 synthetic rows to `fixtures/faostat/SDGB/` (9 countries plus World) and `fixtures/faostat/RL/` (9 countries, keeping Côte d'Ivoire absent so missing-is-not-zero stays exercised) so `SDGB × RL` pairs 10 countries on `fixture-0001` (12 geographies, 104 observations; updated fixture golden counts in `test_release.py`, `test_cli.py`, and `release.spec.ts`). Added desktop and 360 px Playwright and axe coverage in `tests/e2e/compare.spec.ts` (coefficients at `n = 10`, withheld at `n < 10`, tables, CSV, annual-vs-rolling rejection, calendar-vs-meteorological rejection and D-117 opt-in, emissions-scope block, experimental MODIS, and French) and in `tests/e2e/real-release.spec.ts` on `2026-12-agri-fs-climate-15`.
- **Performance (`scripts/perf.mjs`, `docs/PERFORMANCE.md`):** extended `scripts/perf.mjs` for Compare scatter routes and ran ten mid-tier and ten desktop runs on `2026-12-agri-fs-climate-15` (`/#/compare?v=1&p=2021&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110`, `docs/perf/2026-12-14-m5-03-scatter.json`). Reusing the ECharts instance, pre-indexing periods in `prepareScatter`, memoising series options, and deferring the below-the-fold tables brought mid-tier cached filter response from p50 370 ms / p95 716 ms down to **p50 118 ms / p95 296 ms** (passing the `< 300 ms` budget; desktop p50 25 ms / p95 45 ms; initial shell 142.4 KiB within 500 KiB). No budget was changed.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date) |
| `npm test` | 62 test files passed: 697 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 7/7 `scatter.test.ts` and 30/30 `url.test.ts` |
| `npx vitest run tests/unit/data/release-latest.test.ts` on `2026-12-agri-fs-climate-15` | Passed (1/1) |
| `uv run --project pipeline pytest pipeline/tests` (with local archives and `-15` climate goldens) | 706 passed, 1 skipped (Windows symlink privilege in `test_faostat.py`; runs on Linux CI) |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 65 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 141.1 KiB gzip initial shell (within 500 KiB budget); 38 files all on the production allowlist |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px) | 136 passed, 62 real-release skipped, 0 failed |
| Playwright and axe on real release (`real-release.spec.ts` on `2026-12-agri-fs-climate-15`, desktop and 360 px) | 62 passed, 0 skipped, 0 failed (including real-release scatter structure, `n >= 10`, exclusions, CSV, and axe) |
| `npm run perf -- --route '/#/compare?v=1&p=2021&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110' --runs 10` on `-15` | Initial shell 142.4 KiB (pass); mid-tier cached filter response p50 118 ms, p95 296 ms (pass, limit `< 300 ms`); desktop p50 25 ms, p95 45 ms |

**Not run here**

- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Full Agriculture, Climate, and Trade map `npm run perf` suites were not re-run in M5-03 because M5-03 targeted Compare scatter mode (`docs/PERFORMANCE.md` records M4-08's full map benchmarks; M5-12 re-runs full perf across all M5 routes).
- No real release was rebuilt (M5-03 does not change release output format or content; `2026-12-agri-fs-climate-15` stays local-only under owner action 12, D-123) and no deployment or GitHub Pages change was performed.

## M5-02 Fixed-dimension latest index and climate fixtures (done)

Requirements R-REL-01, R-REL-04, R-PERF, and R-STAT-03; parity rows P-PR-01 and P-CL-01 to P-CL-04, P-CL-07; M4 review carry-overs. Decision D-124.

- **Contracts 1.15.0 and pipeline (`schemas/`, `pipeline/src/agrinexus/contracts.py`, `indexes.py`, `release.py`):** bumped the contract family to `1.15.0` (`schemas/CHANGELOG.md`, `schemas/common.schema.json`, `schemas/shard.schema.json`, `schemas/README.md`, `src/core/contracts/constants.ts`, generated types). Added `fixed_dimensions` to `indexes.py` matching `src/core/statistics/latest.ts` (`fixedDimensions` / `matchesFixedDimensions`): rows belong in `index/latest/<area>.json` when every series dimension has one value and the row carries those exact keys and values; multi-valued dimension series and mismatched rows are excluded. Verified with new pipeline unit tests in `pipeline/tests/test_indexes.py`.
- **App reader and pre-1.15.0 compatibility (`src/data/indexes.ts`, `src/data/react.tsx`, `src/features/profile/ProfileClimate.tsx`):** `loadAreaLatest` accepts rows matching the series' single-valued fixed dimensions and refuses mismatched or multi-valued dimensions. `useLatestValues` removes the M4-07 GT shard fallback on `1.15.0`+ releases (zero shard requests, absent series shown as missing) while keeping the fallback behind `hasFixedDimensionLatestIndex(release)` solely for pre-1.15.0 local releases such as `-14` (D-124). Added `aria-busy` to `ProfileClimate` so readiness and perf timing reflect climate cards accurately.
- **Synthetic climate fixtures and retired overlay (`fixtures/faostat/{GT,SDGB,RL,LC,ET}/`, `fixtures/release/`, `tests/e2e/`):** added CRLF UTF-8 synthetic bulk fixtures for GT (including `Source Code` `3050` FAO TIER 1 and `3051` UNFCCC to test fixed-dimension filtering), SDGB, RL, and LC, plus two fixture-only comparability variants declared solely in `fixtures/release/series.yaml` (`faostat.et.7020.7272` `1991-2020` baseline and `faostat.gt.6996.723114.source-3050` `AR6` GWP basis). Rebuilt `fixture-0001` (31 series, 85 observations, 0 errors, 0 warnings; updated fixture golden counts in `test_release.py`, `test_cli.py`, `release.spec.ts`, and `agriculture.spec.ts`). Deleted `tests/e2e/climate-overlay.ts` and added zero-GT-shard assertions to `tests/e2e/profile.spec.ts` and `tests/e2e/real-release.spec.ts`.
- **Real release `2026-12-agri-fs-climate-15` and profile perf (`config/releases/2026-12-agri-fs-climate-15.yaml`, `scripts/perf.mjs`, `docs/PERFORMANCE.md`):** built local-only `-15` (5,870.3 s, 568.55 MiB, 6,280 files, 0 errors, 5 expected warnings, 0 mismatches across 1,610 source rows, 927,211 derived values, and 703 trade rows). Profile perf on `/#/profile/m49:854?v=1` (10 runs) improved from 20 cold requests (2 GT shards, 199.7 KiB cold data, mid-tier cold p50 3,819 ms / p95 3,949 ms) on `-14` to **16 cold requests (0 shards, 0 GT shards, 157.0 KiB cold data, mid-tier cold p50 3,408 ms / p95 3,690 ms)** on `-15`.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date for `1.15.0`) |
| `npm test` (including `release-latest.test.ts` on `fixture-0001`) | 61 test files passed: 688 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI) |
| `npx vitest run tests/unit/data/release-latest.test.ts` on `2026-12-agri-fs-climate-15` | Passed (1/1: every area and series including fixed-dimension GT `source: '3050'` matches shards bit for bit) |
| `uv run --project pipeline pytest pipeline/tests` (with local archives and `-15` climate goldens) | 706 passed, 1 skipped (Windows symlink privilege in `test_faostat.py`; runs on Linux CI), including 5/5 `test_goldens_climate.py` and 8/8 `test_indexes.py` |
| `uv run --project pipeline ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 65 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 135.7 KiB gzip initial shell (within 500 KiB budget); 36 files all on the production allowlist |
| Local build of `2026-12-agri-fs-climate-15` (outside the repository) | Written with 0 errors, 5 expected warnings, 0 reconciliation mismatches (1,610 source, 927,211 derived, 703 trade), 568.55 MiB across 6,280 files |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px) | 134 passed, 60 real-release skipped, 0 failed (`climate-overlay.ts` deleted; zero GT shard requests verified) |
| Playwright and axe on real release (`real-release.spec.ts` on `2026-12-agri-fs-climate-15`, desktop and 360 px) | 60 passed, 0 skipped, 0 failed (Germany 2021 `1.319 °C` flag E, Egypt 2021 `112.93 %` flag E, Brazil 2022 `2,306,998.6217 kt` flag E, and zero GT shard requests on Germany, Egypt, and Brazil profiles) |
| `npm run perf -- --route '/#/profile/m49:854?v=1' --runs 10` on `-14` vs `-15` | Cold requests 20 → 16 (2 → 0 GT shards); cold data 199.7 → 157.0 KiB; mid-tier cold p50 3,819 → 3,408 ms (p95 3,949 → 3,690 ms); desktop cold p50 301 → 267 ms (p95 391 → 329 ms) |

**Not run here**

- Two Windows symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Full Agriculture and Climate map `npm run perf` suites were not re-run in M5-02 because M5-02 targeted the profile route (`docs/PERFORMANCE.md` records M4-08's full map benchmarks; M5-12 re-runs full perf across all M5 routes).
- No deployment or GitHub Pages change was performed, and `2026-12-agri-fs-climate-15` remains local-only because it carries TM (owner action 12, D-123).

## M5-01 Bilateral trade publication gate (done)

Requirements R-REL-05 and R-DATA-04; owner action 12; M4 review carry-over. Decision D-123.

- **Allowlist and publication gate (`config/publish-allowlist.json`, `scripts/check-dist.mjs`):** removed `data/*/index/trade/*.json` and `data/*/trade/*/*/*.json` from `files`, and added `local_only_licences` (`L-02`), `local_only_domains` (`TM`), and `local_only_paths` (bilateral flow shards, trade indexes, regional shares, and trade/partner CSVs). `check-dist.mjs` refuses bilateral trade shards, regional-share indexes, partner CSVs, `L-02` / `TM` source and series entries, and `manifest.json` / `entry.json` bilateral trade metadata (`counts.trade_observations`, `trade[].index/regions/rows`, and `trade-*` file entries) while owner action 12 is open, even though `L-02` is recorded as `cleared` (owner decision) in `docs/LICENCE_REGISTER.md`. Non-bilateral `TCL` and `FBS` trade series under `L-01` remain publishable.
- **Reversibility:** documented in `config/publish-allowlist.json` and D-123. Once owner action 12 is closed by the owner, the single reversible change is to re-add `data/*/index/trade/*.json` and `data/*/trade/*/*/*.json` to `files` and clear `local_only_licences`, `local_only_domains`, and the JSON entries in `local_only_paths` (partner CSVs stay excluded permanently).
- **Tests (`tests/unit/check-dist.test.ts`):** 19/19 tests pass, covering refusal of bilateral shards, trade indexes, regional shares, `L-02`/`TM` metadata, and partner CSVs; acceptance of `TCL` and `FBS` under `L-01`; and reversibility via `--allowlist`.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date) |
| `npx vitest run tests/unit/check-dist.test.ts` | Passed (19/19) |
| `npm test` | 61 test files passed: 683 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 135.6 KiB gzip initial shell (within 500 KiB budget); 36 files all on the production allowlist |
| `node scripts/check-dist.mjs` on a temporary staged copy of `dist/` + `2026-12-agri-fs-climate-14` | Refused as required (exit 1, 11,260 bilateral trade violations reported; temporary staging directory removed afterwards) |

**Not run here**

- Pipeline pytest/ruff and Playwright e2e were not run locally because M5-01 changes only `config/publish-allowlist.json`, `scripts/check-dist.mjs`, and `tests/unit/check-dist.test.ts`; all three CI jobs (`web`, `pipeline`, and `e2e`) run on the PR.
- One Windows symlink-privilege unit test (`dev-data.test.ts`) skips locally on non-elevated Windows; it runs on Ubuntu in GitHub Actions CI.
- No deployment or GitHub Pages change was performed (owner checkpoints).

## M4-08 Quarantine, budgets, and M4 exit (done)

Requirements R-PERF, R-GATE, R-DATA-04, and R-REL-05. Parity rows P-CL-* and P-SH-06. Decisions D-119, D-120, and D-121. Report: `docs/reports/M4.md`.

- **Quarantine and production allowlist (`config/publish-allowlist.json`, `scripts/check-dist.mjs`, `tests/unit/check-dist.test.ts`):** `check-dist.mjs` now checks every series and source record in `catalogue/series.json` and `catalogue/source-releases.json` as well as `manifest.json`. It refuses: (1) any series or source whose licence is missing, unknown, tests-only (`L-14`), or not `cleared` in `docs/LICENCE_REGISTER.md`; (2) any quarantined M7 climate or IPC input (`L-08` IPC, `L-09` CHIRPS, `L-10` Crop Calendar, `L-11` CROPGRIDS, or matching source/path names); and (3) any experimental domain/licence (`LC`, `L-06`) or climate-only experimental series missing `status: 'experimental'`, `rank_eligible: false`, or bilingual `(experimental)` / `(expérimental)` labels. Verified with 16/16 unit tests and against the full staged `dist/` + `2026-12-agri-fs-climate-14` release (6,317 files, 0 problems).
- **Netherlands Antilles (former) (`config/geography.yaml`, D-119):** inspected the 28 rows for `151` (`m49:530`) in `faostat.lc.6974.5007` and `faostat.lc.6971.5007` (2011–2024); FAOSTAT LC publishes zero rows for its successors (`278`, `279`, `280`). Kept as published with `geo_type: 'historical'` (unmapped and unranked) and an inline note on code `151` while retaining `last_year: 2010` so the validation warning remains visible.
- **Performance (`scripts/perf.mjs`, `docs/PERFORMANCE.md`, `docs/perf/2026-12-13-m4-08-*.json`, D-121):** extended `scripts/perf.mjs` to measure Climate & Resources (`climate-temperature`, `climate-emissions`) and synchronised comparison split maps (`compare-split-maps`, `compare-split-maps-interactive`, `compare-split-maps-lite`). Over ten mid-tier runs of `2026-12-agri-fs-climate-14` on Playwright bundled Chromium `159.0.8154.6`, all four BUILD_BRIEF 9.1 budgets pass on both Agriculture and Climate & Resources with no budget changes and no ADR required.
- **M4 parity exit review and report:** added "M4 exit review (M4-08)" to `docs/FEATURE_PARITY.md` and wrote `docs/reports/M4.md` (BUILD_BRIEF 13).

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date) |
| `npm test` | 61 test files passed: 680 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI), including 16/16 `check-dist.test.ts` |
| `uv run --project pipeline pytest pipeline/tests` (real archives + `2026-12-agri-fs-climate-14`) | 705 passed, 1 skipped (Windows symlink privilege in `test_faostat.py`; runs on Linux CI), including 5/5 `test_goldens_climate.py` |
| `ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 65 files formatted) |
| `npm audit --audit-level=moderate` and `pip-audit --skip-editable` | 0 vulnerabilities; no known vulnerabilities |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 135.6 KiB gzip initial shell (within 500 KiB budget); 36 files all on the production allowlist |
| `node scripts/check-dist.mjs` on staged `dist/` + `2026-12-agri-fs-climate-14` | Passed (`6,317 files, all on the production allowlist`, 0 problems) |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px) | 134 passed, 60 real-release skipped, 0 failed |
| `node scripts/perf.mjs` on `fixture-0001` (desktop, 1 run) | Passed |
| `node scripts/perf.mjs` on `2026-12-agri-fs-climate-14` (10 runs mid-tier, 10 runs desktop, 10 runs Climate & Resources mid-tier) | All BUILD_BRIEF 9.1 budgets pass: Agriculture shell 136.8 KiB, first map 497.7 KiB, cold usable map p95 4,394 ms, filter response p95 129 ms interactive / 97 ms simple; Climate & Resources first map 527.7 KiB, cold usable map p95 4,265 ms, filter response p95 220 ms interactive / 163 ms simple; deployed artefact 578.35 MiB / 606.45 MB (< 750 MB) |

**Not run here**

- Two Windows symlink-privilege unit tests (`dev-data.test.ts` and `test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- `real-release.spec.ts` was not re-run in M4-08 because M4-08 made no changes to `src/` application code; it passed 60/60 on identical `src/` code in M4-07, and all three 10-run `perf.mjs` passes exercised `2026-12-agri-fs-climate-14` live in Chromium.
- A second hardware GPU `perf.mjs` run; Intel Graphics D3D11 measurements were recorded in M3-11 against owner action 11.
- No deployment, GitHub Pages change, or public release was performed (owner checkpoints).

## M4-07 Climate in the profile and Compare (done)

Requirements R-PROF-01, R-PROF-02, R-CMP-01, and R-STAT-03. Parity rows P-PR-01 and P-CL-01 to P-CL-04, P-CL-07. Decisions D-117 and D-118.

- **Carry-over fix (`NOTICE`):** added the two missing AgriClimate Explorer (MIT) entries under "Ported in part" (`src/geo/sync.ts` from M4-05 and `src/core/state/presets.ts` from M4-06) as the first commit of the PR.
- **Profile climate section (`src/features/profile/ProfileClimate.tsx`):** replaced the `coming-climate` card with cards for temperature change (`faostat.et.7020.7271`), farm-gate and agrifood-system emissions as separate cards (`faostat.gt.6996.723113.source-3050` and `faostat.gt.6518.723113.source-3050`, never added, with the overlapping-scopes note), water stress (`faostat.sdgb.24027-_T.6121`), irrigation (`faostat.rl.6690.5110`), forest land (`faostat.rl.6646.5110`), and MODIS land cover (`faostat.lc.6974.5007` and `faostat.lc.6971.5007`). Each card shows its own period (December–November meteorological periods by their November end year, D-113), status and flags, baseline/scope/GWP basis where present, and the experimental label for experimental series including MODIS land cover. Areas without data state so explicitly (missing is not zero). Left outside the agriculture and food-security coverage count, following M3-10 trade.
- **Fixed-dimension series in latest values and Compare:** inspecting `2026-12-agri-fs-climate-14` showed that FAOSTAT GT observations carry the fixed dimension `{ source: '3050' }`, which previously caused `latestObservation` and `compareGrid` to exclude GT rows as breakdowns and caused the 1.9.0 per-area latest index to omit GT series. `fixedDimensions` and `matchesFixedDimensions` in `src/core/statistics/latest.ts` now match single-valued fixed series dimensions while still rejecting unfixed breakdowns; `useLatestValues` falls back to the newest shard only for fixed-dimension series absent from `index/latest/<area>.json`, keeping zero shard requests for all zero-dimension series.
- **Compare:** renamed `compareSeries` in `src/features/compare/model.ts` to `compareGroups`, imported `compareSeries` from `src/core` directly, and added climate series to Compare trends (displaying baseline, scope, GWP basis, overlapping-scopes note, and experimental status) alongside M4-02 comparability enforcement in split maps (shared scale only on a match, independent legends for different units, and blocked pairs displaying their reason).
- **Follow-ups:** recorded D-117 (yield year N paired with the December–November temperature year ending in N); noted the UNSD M49 Africa list duplication between `src/core/state/presets.ts` and `config/trade.yaml` `regions` and guarded it with a unit test (`tests/unit/state/presets.test.ts`); left Netherlands Antilles (former) (28 LC rows after its configured 2010 end) for M4-08 to decide between quarantine and a note.

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed (0 errors, 0 warnings; contract types up to date) |
| `npm test` | 61 test files passed: 677 passed, 1 skipped (Windows symlink privilege in `dev-data.test.ts`; runs on Linux CI) |
| `release-latest.test.ts` against `2026-12-agri-fs-climate-14` | 1 passed (per-area latest index matches shards for every area and series) |
| `uv run --project pipeline pytest pipeline/tests` (with real archives and `2026-12-agri-fs-climate-14`) | 705 passed, 1 skipped (Windows symlink privilege in `test_faostat.py`; runs on Linux CI), including 5/5 `test_goldens_climate.py` (Germany 2021 temperature 1.319 °C flag E, Egypt 2021 water stress 112.93 % flag E, Malta 2012 water-use efficiency 199.41 USD/m³ flag A, Brazil 2022 agrifood emissions 2,306,998.6217 kt flag E) |
| `ruff check pipeline` and `ruff format --check pipeline` | Passed (0 errors; 65 files formatted) |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed; 135.6 KiB gzip initial shell (within 500 KiB budget); 36 files all on the production allowlist |
| Local build of `2026-12-agri-fs-climate-14` (outside the repository) | Written with 0 errors, 5 expected warnings (including 28 LC rows for Netherlands Antilles (former)), 334 series, 369 geographies, 699 periods, 2,823,210 observations, and 1,157,284 local-only bilateral trade observations |
| Playwright and axe on fixtures (`npm run e2e`, desktop and 360 px) | 134 passed, 60 real-release skipped, 0 failed; includes Profile climate cards (with fixed-dimension GT overlay, experimental MODIS, missing values, EN/FR) and Compare climate trends and split-map M4-02 rules (shared scale, independent legends, scope/baseline/GWP blocks) |
| Playwright and axe on real release (`real-release.spec.ts` against `2026-12-agri-fs-climate-14`, desktop and 360 px) | 60 passed, 0 skipped, 0 failed; verifies Germany, Egypt, and Brazil profile climate cards (latest values, separate scopes, experimental MODIS) and Compare trends/CSV against the Germany 2021 (`1.319` °C, flag E), Egypt 2021 (`112.93` %, flag E), and Brazil 2022 (`2,306,998.6217` kt, flag E) goldens |

**Not run here**

- Two symlink-privilege unit tests (`tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`) skip locally on non-elevated Windows; both run on Ubuntu in GitHub Actions CI.
- Full-release performance profiling (`npm run perf` with the climate module and comparison maps) is scheduled for M4-08.
- Rainfall and SPI observations remain quarantined (P-CL-08 and P-CL-09, M7).
- No deployment, GitHub Pages change, or public release was performed (owner checkpoints).

## M4-06 Presets and the climate–production path (done)

Requirements R-STAT-03 and R-GOAL-02. Parity row P-CL-05. Decision D-116.

- Climate & Resources carries English and French guidance for all eight AgriClimate Explorer presets. The integrated release supports six. The rainfall and SPI presets display their availability reason while their inputs are quarantined.
- Crop links preserve the selected commodity, area, and period when opening paired trends for published yield and temperature change. Both native periods and units remain visible, and the temperature reporting year comes from its November end. Tables retain the original value or missing status, flag, and source release.
- The paired trends describe the two series without a causal estimate. The cropland and forest preset retains 2000 as its change baseline, and the two-year preset leaves its periods unlinked and shares a fixed scale. The Sahel millet preset limits its areas to UNSD M49 Africa.

| Check | Result |
|---|---|
| Type checking, ESLint, and schema freshness | Passed |
| Frontend unit tests | 675 passed, including the preset parameters, URL validation, and the distinction between calendar-year and meteorological-year observations |
| Pipeline tests and Ruff | 706 passed with the real input archives and release. Ruff lint and format passed |
| Playwright and axe, desktop and 360 px | Preset navigation, bilingual notes, and the synthetic missing-value case passed. The integrated release paired Germany’s 2021 published maize yield with its meteorological-year temperature anomaly at the release’s display precision |
| Production build, size, and allowlist | 135.3 KiB gzip initial shell against a 500 KiB budget. All 36 files passed the allowlist |

**Not run here**

- A new full release build. M4-06 uses the existing real inputs and series, and the synthetic release adds one yield observation for the paired-period test.
- Rainfall and SPI observations. The underlying inputs stay quarantined. The availability notice is covered in the tests.
- Full-release performance profiling. M4-08 covers the M4 timing checks.

## M4-05 Synchronised comparison maps (done)

Requirements R-STAT-03, R-STAT-05, R-CMP-01, and R-UX-03. Parity row P-SH-06. Decision D-115.

- Compare links both cameras, the reporting period, and the selected area. Readers can unlink the panes and share a URL that restores each view. Re-linking follows the left pane.
- A single canonical series shares one fixed legend. Other permitted pairs show independent fixed legends. The M4-02 rule blocks incompatible climate metadata with a reason before requesting the observations.
- Periods link by canonical ID. Pairs with no common reporting period have an explicit notice and can be viewed independently. The tables retain source-qualified observations and their statuses.
- Both MapLibre and SVG support keyboard controls, and both panes offer the values as a table.

| Check | Result |
|---|---|
| Type checking, ESLint, and schema freshness | Passed |
| Frontend unit tests | 670 passed, including the camera feedback lock, registration and re-linking, shared legend rules, and URL round trips |
| Playwright and axe, desktop and 360 px | 12 focused checks passed: split maps, both renderers, the climate regression checks, and the real-release emissions scope block and recovery |
| Production build, size, and allowlist | 132.5 KiB gzip initial shell against a 500 KiB budget. All 34 files passed the allowlist |

**Not run here**

- A fresh full release build. M4-05 uses the existing release content, and the comparison cases ran against `2026-12-agri-fs-climate-14`.
- Real-release timing for split maps. The comparison-map performance run is part of M4-08.

## M4-04 Climate & Resources module (done)

Requirements R-MOD-01, R-STAT-03, R-STAT-05, and R-UX-03. Parity rows P-CL-01 to P-CL-04 and P-CL-07. Decision D-114.

- The climate route reuses the shared picker, map, trend, table, and export controls. It offers temperature, emissions, water, land and irrigation, and crops from the published themes.
- Temperature anomalies use symmetric colours around zero for both scales, even when all observations have one sign. Change is an absolute difference in °C. Meteorological-period labels use the reporting year, which ends in November.
- The views show the available baseline, emissions scope, and GWP basis. Water indicators cite AQUASTAT via FAOSTAT, and the irrigation view identifies AQUASTAT as the primary source. The water stress note explains values above 100%. The two emissions totals are displayed separately.
- Experimental status appears in the picker, the view, and exports. The CSV keeps observation status and also carries the series lifecycle and climate methodology fields.
- Crop links use the same canonical commodity, area, and selected period to open published production or yield in Agriculture.

| Check | Result |
|---|---|
| Type checking, ESLint, and schema freshness | Passed |
| Frontend unit tests | 663 passed |
| Pipeline tests and Ruff | 706 passed using the real input archives. Ruff lint and format passed |
| npm and Python dependency audits | No known vulnerabilities reported |
| Fixed legend classes and latest values | Both parity checks passed on the real release, including the diverging temperature classes |
| Playwright and axe, desktop and 360 px | Climate checks passed on the synthetic and integrated releases. The real cases covered Germany’s reporting year and baseline, Brazil’s scope and AR5 basis, and Egypt’s water stress and experimental land cover |
| Production size and distribution allowlist | Initial shell within its 500 KiB gzip budget. All 33 files passed the allowlist |

**Not run here**

- Climate reader performance profiling is scheduled for M4-08.
- A second real release build. The M4-03 ET series already has the fixed diverging classes verified above, and the synthetic build exercises the positive-only case.

## M4-03 Climate release (done)

Requirements R-DATA-01 to R-DATA-03, R-REL-01, and R-REL-04. Parity rows P-CL-01 to P-CL-04 and P-CL-07. Decision D-113.

- The candidate `2026-12-agri-fs-climate-14` selects all ten climate series and preserves the M3 release's existing series, derived methods, and trade scope. The land and irrigation and crops themes reuse 63 RL and QCL series through their canonical ids. Recomputed yields appear in both Agriculture and Climate & Resources. MODIS remains experimental and excluded from ranks.
- ET item 7020 uses the publisher's December–November reporting year, with a separate period id such as `met-2021`. The English item label is gathered from the archive data, and the independent reconciliation reader uses the published item, element, and year codes. Synthetic validation includes an estimated temperature value and a missing value with their original flags.
- After source access was enabled, all required FAOSTAT archives, French labels, UNICEF JME, and Natural Earth boundaries were available. All ten climate series were re-verified against the four source archives with zero problems.
- The first full-candidate build exposed a missing L-06 citation. The template now cites FAOSTAT’s MODIS-derived land-cover data under the existing owner decision OD-01, with the third-party terms still marked unverified under owner action 1.
- A separate local build containing only ET, GT, SDGB, and LC wrote 94,375 observations with zero errors. Reconciliation sampled 726 observations across all four domains with zero mismatches. The full release retains the M2 and M3 content, including local-only bilateral trade under owner action 12.

| ACE audit case | Value preserved from the current archive |
|---|---|
| Germany 2021 meteorological year | 1.319 °C, flag E |
| Egypt 2021 water stress | 112.93%, flag E |
| Malta 2012 water-use efficiency | 199.41 USD/m³, flag A |
| Brazil 2022 agrifood-system emissions | 2,306,998.6217 kt CO₂eq, flag E |

All four values match the ACE audit at the reported precision.

| Check | Result |
|---|---|
| `agrinexus series` | 226 canonical series, 293 aliases, 73 series tagged for climate |
| Pipeline tests and Ruff | 706 passed, 0 skipped with the real input archives and the full release. Ruff lint and format passed |
| `agrinexus release --fixtures` | Built with zero errors and zero warnings. The separate ET fixture also passed source-row reconciliation |
| Frontend type checking, lint, schema freshness, and unit tests | Passed, including 662 unit tests. The profile test now waits for calculated coverage and the loaded value |

### Full-release results

| Check | Result |
|---|---|
| Full build from `config/releases/2026-12-agri-fs-climate-14.yaml` | 64 min 42.658 s on Linux. 334 series, 369 geographies, 699 periods, 2,823,210 observations, and 1,157,284 bilateral trade observations |
| Release files | 595,920,886 bytes (568.31 MiB) across 6,280 files. Manifest and file checksums passed |
| Source reconciliation | 1,610 of 1,895,999 observations sampled across 67 strata, with 0 mismatches. Climate samples included ET 57, GT 39, SDGB 39, and LC 29 |
| Derived reconciliation | All 927,211 observations checked across 111 derived series, with 0 mismatches |
| Trade reconciliation | 703 of 1,157,284 bilateral rows sampled across 30 strata, with 0 mismatches |
| Climate goldens and domain coverage | 5 passed, 0 skipped against the integrated release. All four archive values match the ACE audit |
| Real-release Playwright (desktop and 360 px) | 44 passed, 0 skipped |
| Register-driven reconciliation follow-up | Source reader now uses the domain's configured item column. The revised reader reconciled 476 sampled rows from the full release's 17,368 ET observations with 0 mismatches |

The release reported zero errors and five warning types. The manifest records commit `4738086`. The build also included the L-06 citation subsequently committed as `f57e3ba`.

| Warning | Count |
|---|---:|
| `label_from_data_file` | 119 |
| `area_label_differs` | 37 |
| `yield_identity` | 1,426 |
| `yield_outlier` | 18 |
| `historical_area_after_last_year` | 28 |

**Not run here**

- A second full build after the item-column follow-up. The completed release was retained, and the revised reader was tested against its actual ET rows and source archive.
- Reader performance benchmarks. The climate module and comparison maps are measured at M4-08. Build time and disk size are recorded in `docs/PERFORMANCE.md`.

## M4-02 Baselines, scopes, and the comparability block (done)

Requirements R-STAT-03, R-CMP-01, and R-DATA-10. Parity rows P-CL-01 and P-CL-02. Decisions D-111 and D-112.

- Contracts 1.14.0 carry the ET reference period and provider (NASA GISS GISTEMP, 1951–1980), AR5 for all four registered GT series, and the two documented GT total scopes. The scope field is absent for the IPCC agriculture and enteric series. Existing releases with text or null baselines remain readable.
- TypeScript and Python use the same synthetic vectors to check the comparison result in both directions. The rules require matching metadata for a shared scale, allow independent legends for different units, and block conflicting metadata for the same quantity with a reason code.
- D-111 records the proposed handling of emissions flag F for owner confirmation. The enteric series keeps its 2024 period limit under D-110. The forecast display rule is pending owner action 4.

| Check (Linux, Node 24, Python 3.12) | Result |
|---|---|
| `npm ci` and `uv sync --project pipeline` | Passed |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | Passed |
| `npm test -- --maxWorkers=2` | 660 passed. Two fixture-release index checks initially skipped, then both passed in a targeted run on the generated fixture |
| `uv run --project pipeline pytest pipeline/tests` | 683 passed, 15 skipped because the real FAOSTAT FS and UNICEF JME inputs were absent |
| `ruff check pipeline` and `ruff format --check pipeline` | Passed |
| `agrinexus series` | 226 series, including 10 climate series |
| `agrinexus release --fixtures` | Built `fixture-0001` with contracts 1.14.0, 0 errors, and 0 warnings |
| `npm run build`, `npm run size`, `npm run check:dist` | Passed. Initial shell 129.1 KiB gzip, with 31 files on the production allowlist |
| `npm run e2e -- --workers=2` (system Chromium) | 116 passed on desktop and at 360 px, with 44 real-release tests skipped |
| `npm audit --audit-level=moderate` and `pip-audit --skip-editable` | No known dependency vulnerabilities reported |

**Not run here**

- Real-release build and browser checks, climate archive re-verification, and real-release performance profiling. M4-02 uses the archive evidence recorded in M4-01, and the first climate release is M4-03.

## M4-01 Climate sources and series register (done)

Requirements R-DATA-01 to R-DATA-03, R-DATA-07; P-CL-01 to P-CL-03, P-CL-07; L-01, L-06. Decisions D-108 to D-110.

- **Archives inspected and accepted (`config/sources.yaml`, inspected 2026-12-12):**
  - *ET* (`2026-04-01`): 590,512 rows, 1961–2025, 288 areas, °C. No item list: `Months Code` (7001–7012, 7016–7019, 7020) is the item (`item_column`, D-108). Elements 7271 (temperature change) and 6078 (standard deviation); flags E, O, L.
  - *GT* (`2026-11-06`): 2,498,428 rows, 1961–2050, kt, 45 items, 9 elements; sources 3050 (FAO TIER 1) and 3051 (UNFCCC). Flag F ("Forecast value") only on 2030 and 2050 rows of ten sub-sector items (D-110).
  - *SDGB* (`2027-02-28` in FAO's catalogue): 483,155 rows. FAO Major Fishing Areas use pseudo-M49 codes 99018 to 99032, now kept verbatim as aggregates (D-108).
  - *LC* (`2026-07-17`): 213,582 rows, 1000 ha; elements 5007 (MODIS), 5008, 5006, and 5013 (other GLC products).
- **French labels:** fetched for all four. ET's month and season labels come from the French data file (`Code Mois`, `Mois`) by range requests (`labels.py`), since its French archive has no item list either.
- **Series register (`config/series/faostat-{et,gt,sdgb,lc}.yaml`, D-109):** ten series, codes and units from the archives: ET 7020/7271; GT 6996, 6518, 1711, and 5058 on element 723113 ("Emissions (CO2eq) (AR5)"), source 3050; SDGB 24027-_T/6121, 24028-_T/6178, and 24028-A/6178; LC 6974/5007 and 6971/5007 (experimental, not ranked). The enteric series has a verified period limit at 2024. Units kt, °C, and USD/m3 and four climate themes added.
- **Verification (`docs/registry/2026-12-12-verification-climate.json`):** 10 series verified against the fetched archives, 0 problems. Rows: ET 17,368; GT 9,320, 9,355, 16,019, and 15,287; SDGB 5,064, 4,776, and 4,872; LC 6,392 each.
- **Licence evidence (`docs/LICENCE_REGISTER.md`):** FAO's bulk catalogue entries for ET, GT, SDGB, and LC read and recorded; their row counts match the archives. The catalogue has no licence field, so ET, GT, and SDGB rest on the FAO terms recorded for L-01; LC's third-party GLC sources are noted under L-06. Owner action 1 narrowed, still open.
- **Tests:** a synthetic ET fixture (`fixtures/faostat/ET/`); verify with `item_column`; French items from a data file over HTTP ranges; conflicting labels refused; pseudo-M49 codes; register counts (226).

| Check (Linux container, Node 24, Python 3.12) | Result |
|---|---|
| `agrinexus fetch faostat --domain ET/GT/SDGB/LC` and `--labels fr` | accepted after inspection; French labels written for all four |
| `agrinexus series` | ok: 226 series, 230 aliases, 247 upstream identifiers; climate 10 |
| `agrinexus series --verify --domain ET GT SDGB LC` | 10 verified, 0 problems |
| `uv run --project pipeline pytest pipeline/tests` | 671 passed |
| `ruff check pipeline`, `ruff format --check pipeline` | pass |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `npm test` | 58 files, 640 passed |
| `agrinexus release --fixtures` | written, 0 errors, 0 warnings (fixture release unchanged in content) |

Not run here:

- e2e, build, size, perf, and a real release: M4-01 changes the pipeline's register and label fetch only; nothing reaches the app or a release until M4-03. CI runs the full list.
- FAO's per-dataset catalogue pages for ET, GT, SDGB, and LC: not found from this environment (owner action 1).

## M3-11 Dense flows, budgets, and M3 exit (done, merged)

Requirements R-PERF, R-GATE; P-TR-*. Decisions D-106 and D-107. Release `2026-12-agri-fs-13` rebuilt locally in a release directory outside the repository from freshly fetched inputs, also kept outside it; no release content changed, so the release id stays `-13`.

- **Stress tests (`tests/unit/features/trade-stress.test.ts`, `tests/e2e/trade.spec.ts`, `tests/e2e/real-release.spec.ts`):**
  - *Reporter with every partner:* 206 synthetic identified partners (+ missing, self-pair, historical, aggregate = 220 rows) in unit tests and 200 synthetic partners (+ self-pair and aggregate) in fixture e2e, plus the real release's densest bilateral flow (Belgium green coffee exports, 108 partners in 2024, 1,864 rows in `trade/656/m49-056/2020-2029.json`) in real-release e2e. Drawn flows stay capped at 5, 10, or 20 with exact omitted counts/shares; expanding "Show all partners" renders every row; CSV export writes every row without truncation, keeping citations and the TM third-party note.
  - *World-level items:* multi-product aggregate items `1882` (Agricultural Products) and `1944` (Cereals) keep derived balance, unit value, bilateral flows, food balance, and crop threads disabled/absent; selecting `fao:5000` (World) on a traded item shows no bilateral flows and no derived FBS ratios.
  - *Rapid filter changes and bounded memory:* 24-reporter LRU eviction test confirms `DataClient`'s 16-shard trade cache bound and abort safety; browser stress tests and `scripts/perf.mjs` run rapid top-N, year, and measure switches with 0 page errors and bounded JS heap after GC.
- **Cross-platform Windows fixes (D-106):** renamed `src/features/trade/FoodBalance.tsx` → `FoodBalancePanel.tsx` and `Partners.tsx` → `PartnersSection.tsx` (resolving case-insensitive filename collisions with `foodBalance.ts`/`partners.ts`), normalised CRLF in `scripts/gen-contract-types.mjs --check`, and guarded Windows symlink-privilege `EPERM`/`WinError 1314` in `tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`.
- **Performance (`docs/PERFORMANCE.md`, `docs/perf/2026-12-12-m3-11-*.json`):** measured on this Windows 11 laptop (Intel Core Ultra 5 125U x14, 32 GiB RAM, Intel Graphics GPU — a different host from earlier Xeon runs, not compared run-for-run). Ten mid-tier runs on Playwright Chromium (`159.0.8154.6`, SwiftShader) pass every budget: shell 130.4 KiB, first map 490.5 KiB, cold usable map p95 4,073 ms, filter p95 187 ms interactive / 107 ms simple; deployed artefact ~561 MiB within 750 MB. Trade pages cold mid-tier p50: Egypt wheat 8,646 ms, Belgium coffee (`trade-dense`) 8,488 ms, Agricultural Products (`trade-world`) 3,955 ms. Dense-flow stress pass (mid-tier): top-N p50 31 ms / p95 47 ms, show-all 68 ms, rapid filters p50 149 ms / p95 265 ms, heap 27.4 → 63.9 → 19.2 MiB after GC. Hardware GPU pass (local Chrome `159.0.8154.58`, Intel Graphics D3D11): desktop interactive filter p50 31 ms / p95 80 ms (simple SVG p50 30 ms / p95 90 ms); mid-tier Chrome `--headless=new` stalls recorded transparently against owner action 11 (left open for the owner).
- **Parity and M3 report:** every P0 FTN row is verified done; deferred/excluded rows are documented in `docs/FEATURE_PARITY.md` ("M3 exit review"); milestone report written in `docs/reports/M3.md`.

| Check (Windows 11 laptop, Node 24.16, Python 3.12.16) | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `npm test` | 58 files, 639 passed, 1 skipped (Windows symlink check in `dev-data.test.ts`; runs on Linux CI), including 6 new M3-11 stress tests |
| `uv run --project pipeline ruff check pipeline` & `ruff format --check pipeline` | pass |
| `uv run --project pipeline pytest pipeline` (with `AGRINEXUS_DATA_DIR`) | 666 passed, 1 skipped (Windows symlink check in `test_faostat.py`; runs on Linux CI), including all 15 FIES and JME goldens |
| `uv run --project pipeline agrinexus series` | 216 series, ok |
| `npm audit --audit-level=moderate`, `pip-audit --skip-editable` | 0 vulnerabilities; no known vulnerabilities |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 129.1 KiB gzip; `dist/` 9.88 MiB, 31 files all on allowlist |
| `PW_USE_BUNDLED=1 npx playwright test --workers=2` (fixture) | 116 passed, 44 skipped (real-release specs), desktop and 360 px with axe, including 200-partner dense-flow stress and World-area tests |
| `npx vitest run tests/unit/data/release-breaks.test.ts tests/unit/data/release-latest.test.ts` | 2 passed |
| `agrinexus release --config config/releases/2026-12-agri-fs-13.yaml` | written, 0 errors, 4 warning types (`label_from_data_file` 6, `area_label_differs` 27, `yield_identity` 1,426, `yield_outlier` 18); source reconciliation 0 of 1,484 (62 strata); derived check 0 of 927,211 (111 series); trade reconciliation 0 of 703 (30 strata); 6,825.9 s; 551.1 MiB (6,212 files) |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-13 npx playwright test real-release --workers=2` | 44 passed, 0 skipped, desktop and 360 px with axe, including Belgium coffee densest-reporter stress and World-level items (`1882`, `1944`, `fao:5000`) |
| `node scripts/perf.mjs` on `fixture-0001` (desktop, 1 run) | pass |
| `node scripts/perf.mjs` on `2026-12-agri-fs-13` (10 runs) | Playwright Chromium mid-tier & desktop: all 4 budgets pass (`2026-12-12-m3-11-swiftshader*.json`); local Chrome Intel Graphics GPU recorded for owner action 11 (`2026-12-12-m3-11-gpu.json`) |

Not run here:

- Symlink-refusal assertions in `tests/unit/dev-data.test.ts` and `pipeline/tests/test_faostat.py`: non-elevated Windows accounts lack symlink creation privilege (`EPERM`/`WinError 1314`); both run on Ubuntu in CI.
- Screenshots: automated e2e and axe checks cover desktop and 360 px; none were committed.
- Screen reader, physical phone, and deployed GitHub Pages measurements: nothing is deployed; planned for M6.

## M3-10 Cross-theme: trade in the profile and the production–trade path (done, merged)

PR 38.

Requirements R-GOAL-02, R-PROF-01, R-PROF-03, R-UX-03; P-PR-01. Decisions D-104 and D-105. Release `2026-12-agri-fs-13` (config `config/releases/2026-12-agri-fs-13.yaml`; -12's content built with contracts 1.13.0).

- **Production links (D-104, contracts 1.13.0 `trade[].production`):** the release builder marks a traded item `same` when production (QCL 5510) is published under its own FAOSTAT code (wheat, rice paddy, maize, soya beans, coffee, cocoa on -13). Five items are reviewed in `config/trade.yaml` `production_links`, checked against the QCL and TCL code lists: milled rice (no QCL item; paddy beside it), raw sugar and palm oil (QCL items not in the release; sugar cane and oil palm fruit beside them), boneless cattle meat (no QCL item; meat with the bone not in the release), and butter (not in the release). A reviewed entry for an item published under its own code stops the build.
- **Crop thread (D-105):** under the Agriculture view (production series) and the Trade view, links to the other module's series of the same or a related commodity; only the module and indicator change, so area, period, and comparison stay. A different commodity carries its note ("not comparable"); a commodity with nothing to follow says so.
- **Profile trade section:** one commodity, first the one with the largest latest import value; cards for import and export quantity and value, the value balance, and the group's food-balance ratios, each with its own period; the five main suppliers in the year of the latest import value, as shares of the total the area reports (TCL), with the identified partners' coverage. The coverage line now says it counts agriculture and food security indicators.
- **Compare** offers trade series.
- **Golden cases on -13 (figures read outside the app):** Egypt's profile shows wheat first (2024 import value 4,442,761 thousand USD), balance −4,440,467, import dependency 63.6 %; suppliers from the raw TM archive: Russian Federation 3,057,344 (68.8 %), Ukraine 595,132 (13.4 %), Romania 6.3 %, Bulgaria 4.0 %, France 4.0 %; coverage 100.0 %. Egypt rice: paddy linked as the same item, milled rice as a different commodity with its note; butter in Trade shows its reviewed note; wheat in Trade back to production keeps area and year.

| Check (Linux sandbox, Node 22.23) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 667 passed, including production links (4) |
| ruff check and format | pass |
| `agrinexus series` | 216 series, ok |
| `npm test` | 634 passed (57 files), including the crop thread (3), profile trade rules (3), and Compare with trade |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 129.1 KiB gzip; 31 files on the allowlist |
| `npm run e2e` (fixture) | 110 passed, 40 skipped (real-release specs), 2 failed on the agriculture picker's item count (the fixture gained synthetic wheat production); after the fix `agriculture` 28 passed, `profile` 8 passed. New: food security → trade → production for one area without reselection, the profile trade section, Compare with a trade series, with axe at desktop and 360 px |
| `agrinexus release --config config/releases/2026-12-agri-fs-13.yaml` | written, 0 errors; warnings as -12; QCL reconciliation 0 of 1,484; derived check 0 of 927,211; trade reconciliation 0 of 703; production links as reviewed (6 same, 3 related, 2 none); 5,035 s; 573 MB |
| `npm run e2e -- real-release` on `-13` | 40 passed, none skipped, including both M3-10 tests on desktop and 360 px with axe |
| `npm run perf` on `-13` | Mid-tier, 10 runs: every budget passes; filter response p95 201 ms, p50 138 ms (n = 60; simple map 160 and 115); cold usable map p95 4,213 ms. The first 10-run measurement failed at p95 354 ms, because the crop thread re-rendered on every period change; with the thread removed (a build not committed) p95 was 169 ms, and the thread is now memoised. Both reports are in `docs/perf/` (D-105) |

Not run here:

- `npm audit` and `pip-audit`: no dependency changed.
- Screenshots: the e2e checks cover the new sections and axe; none were taken.

## M3-09 Food-balance dependency (done, merged)

PR 37.


Requirements R-STAT-02, R-DATA-07; P-TR-07; OV-14, OV-20. Decisions D-102 and D-103. Release `2026-12-agri-fs-12` (config `config/releases/2026-12-agri-fs-12.yaml`; -11 plus FBS and 18 derived ratio series).

- **FBS series (OV-20):** 45 series in `config/series/faostat-fbs.yaml`, production (5511), imports (5611), exports (5911), domestic supply (5301), and stock variation (5072) for groups 2511 wheat, 2514 maize, 2807 rice, 2555 soya beans, 2542 sugar (raw equivalent), 2577 palm oil, 2633 cocoa, 2630 coffee, and 2731 bovine meat, all in thousand tonnes. `agrinexus series --verify --domain FBS` finds all 45 in the 2026-11-23 archive with no problems (`docs/registry/2026-12-12-verification-fbs.json`). French labels were fetched with `--labels fr`.
- **Product mapping (`config/trade.yaml` `food_balances`):** FTN's items to FBS groups. Rice 27 and 31 share 2807, which is listed under `shared_groups`; the build fails on a shared group without review, a stale review, an item both mapped and unmapped, or an item outside the trade scope. Butter (886) is listed under `unmapped` with a reader note.
- **Ratios (D-102):** import dependency M/(P+M−X) and self-sufficiency P/(P+M−X) (FTN `foodRatios`), `derived.<method>.fbs.<group>`, for countries, territories, and former areas only; aggregates, missing or unusable inputs, negative inputs, and a zero or negative denominator are skipped and counted. Values above 100 % are kept and explained. The independent derived check recomputes them from the published inputs.
- **Contracts 1.12.0 (D-103):** `trade[].food_balance` links each commodity to its group, the items sharing it, its published series by role, and a note. The FS theme is renamed "Cereal import dependency ratio (food security)"; the FBS ratios have their own theme; a pipeline test fails if OV-14 and OV-20 ever resolve to the same series.
- **Panel:** under the Trade indicator view, for the selected area and year: the group (and the items sharing it), and, when the reader opens the table (its seven series load only then, so the flow map is not delayed), the five quantities with value, status, and flags, the two ratios marked "derived" with their definition, a note that FAOSTAT's cereal ratio is defined differently, and buttons that open each ratio on the map. A missing value reads "Not published for this year"; a missing ratio is said, never shown as zero.
- **Golden cases (read independently from the raw FBS zip, checked on -12):** Egypt 2024 wheat P 9,437, M 13,430, X 1,749, stock variation 2,547, domestic supply 18,571 thousand tonnes (all I, S E), import dependency 63.6 %, self-sufficiency 44.7 %, as FTN; France 2024 wheat self-sufficiency 208.9 % (kept above 100); Thailand 2024 rice through item 31, shared group 2807, 172.3 %; Burkina Faso 2024 wheat, no production row, imports 454, no ratio; butter, no group.

| Check (Linux sandbox, Node 22.23) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 662 passed, including food-balance derivation (7), mapping review (4), and manifest links (2) |
| ruff check and format | pass |
| `agrinexus series` | 216 series, ok |
| `npm test` | 627 passed (56 files), including the food-balance link helpers (4) |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 128.3 KiB gzip after the deferred table (perf counts 129.6 KiB with its own method); 29 files on the allowlist |
| `npm run e2e` (fixture) | 106 passed, 36 skipped (real-release specs), desktop and 360 px with axe; the food-balance panel (no FBS request before it is opened), above 100 % kept, a missing ratio said, and French. Re-run after the deferred table: `trade` 20 passed |
| `agrinexus release --config config/releases/2026-12-agri-fs-12.yaml` | written, 0 errors; warnings as -11 (label_from_data_file, area_label_differs, yield_identity, yield_outlier); 324 series, 2,728,835 observations; QCL reconciliation 0 of 1,484 mismatched; derived check 111 series, 0 of 927,211 mismatched; trade reconciliation 0 of 703; aggregates skipped for the ratios counted under `derived_area_type`; 5,074 s; 573 MB |
| `npm run e2e -- real-release` on `-12` | 36 passed, including the M3-09 golden cases above on desktop and 360 px, with axe |
| `npm run perf` on `-12` (3 runs) | budgets pass: shell 129.6 KiB, first map 490.0 KiB, cold usable map p95 4,056 ms, filter response p95 259 ms (mid-tier). Trade page of Egypt 8,763 ms cold p50 mid-tier (M3-08: 8,506); a first run with the table loading at once gave 10,310 ms and 574.6 KiB of data, so the table now loads when opened (D-103); `docs/perf/2026-12-12-m3-09.json` |

Not run here:

- `npm audit` and `pip-audit`: no dependency changed.
- Screenshots of the panel: the e2e checks cover its content and axe; none were taken.

## M3-08 Partners, coverage, concentration, and mirrors (done, merged)

PR 36.


Requirements P-TR-03, P-TR-04, P-TR-05, P-TR-06, P-TR-09; D-15. Decisions D-100 and D-101. Release `2026-12-agri-fs-11` (config `config/releases/2026-12-agri-fs-11.yaml`; -10 plus the regional files).

- **Full partner table (P-TR-03):** "Show all partners" lists every partner row for the flow and year: identified partners by rank, then the reporter itself, former areas, and other rows, each with its role. Shares are given for identified partners with a number only. When no partner is identified, the full table opens by itself.
- **Coverage (P-TR-04):** the reported total (TCL), the identified partners' sum and its share of the total, the unallocated figure (total minus identified, shown even when negative), and the self-pair and historical sums apart. A note is shown when identified partners exceed the total.
- **Concentration (P-TR-06):** HHI and the top-3 share only when coverage is 90–100 %; otherwise the panel says which rule withheld it (no total, no identified partner, a negative value, coverage below 90 %, or above 100 %).
- **Mirror (P-TR-05):** for a picked partner, the reporter's value and the partner's own declaration of the same trade side by side, with the relative difference 200(X−M)/(X+M). The reporter's value is never replaced; a partner that does not report in TM is said so.
- **Regional shares (P-TR-09):** the release builder sums TM by M49 region from the reporter's perspective only (`index/trade/<item>-regions.json`, contracts 1.11.0; FTN's region list at bc39137, NOTICE). The panel loads when opened and states the rows left out (self-pairs, empty values, former areas, areas with no region). Shares are withheld when any summed row is negative.
- **Partner CSV (D-15):** one row per partner row, with role, rank, both shares, status, qualifier, flags, the source release, the FAO citation, and the TM third-party note on every row. Fixture files carry `_SYNTHETIC` in the name.
- **Golden cases from FTN (computed independently in Python from the -10 shards, checked on -11):** Egypt 2024 wheat import value, 15 identified partners summing to the TCL total 4,442,761 (100.0 %), HHI 0.499, top 3 88.5 %, Russia 3,057,344 (A); Seychelles 2024 cocoa beans import value, coverage 66.7 %, concentration withheld; France 2024 wheat import value from Germany 20,064 against Germany's declared exports of 31,285, +43.7 %.

| Check (Linux sandbox, Node 22.23) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 648 passed, including three regional tests |
| ruff check and format | pass |
| `npm test` | 622 passed (55 files), including region files (4), regional shares (5), partner CSV (3), full table and mirror (3) |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 126.5 KiB gzip; 29 files on the allowlist |
| `npm run e2e` (fixture) | 102 passed, 34 skipped (real-release specs), desktop and 360 px with axe; coverage, mirror, regions, CSV (file name, rows, synthetic note), and French |
| `agrinexus release --config config/releases/2026-12-agri-fs-11.yaml` | written, 0 errors; warnings as -10 (label_from_data_file, area_label_differs, yield_identity, yield_outlier), none for trade areas without a region; QCL reconciliation 0 of 1,462 mismatched; derived check 0 of 900,801; trade reconciliation 0 of 703; 3,820 s; 547 MB |
| Regional files on -11 | 11, 241–280 KB each, 17–21 KB gzip |
| `npm run e2e -- real-release` on `-11` | 34 passed, including the FTN golden cases above, the Egypt CSV (16 lines, the TM note on each), and axe |
| `npm run perf` on `-11` (3 runs) | budgets pass: shell 127.8 KiB, first map 478.2 KiB, cold usable map p95 3,827 ms, filter response p95 156 ms (mid-tier); `docs/perf/2026-12-12-m3-08.json` |

Not run here:

- `npm audit` and `pip-audit`: no dependency changed.
- Screenshots of the new panels: the e2e checks cover their content and axe; none were taken.

Found on the way: the geography catalogue types m49:637 "North and Central America" (FAO 336) as a country, and m49:830 Channel Islands has no M49 region. Neither appears in TM, so no regional sum is affected; the region warning would name them if they did. Correcting the type of FAO 336 is left for a later geography task.

## M3-07 Bilateral flow map (done, merged)

Requirements R-STAT-02, R-STAT-05, R-ARCH-05; P-TR-02, P-TR-15. Decision D-99. No release is built in this task: release `2026-12-agri-fs-10` (M3-06) is used.

- **One reporter's perspective:** under the Trade indicator view, for an import or export total, the selected area's own partner rows for one year. An import line runs from the partner to the reporter, an export line from the reporter to the partner. The year is the indicator view's, or the latest year with partner rows; the picked partner is kept in the URL (`pt`).
- **Top partners (P-TR-02):** the largest 5, 10, or 20 identified partners are drawn, and the share of identified trade left out is stated (the table sums it). Self-pairs, historical, aggregate, and unlisted partners are never ranked or drawn; notes count them. Partner rows without a number are missing, not zero. A positive share under 0.05 % reads "<0.1%".
- **Both renderers:** MapLibre line, arrowhead, and dot layers, with labels in an SVG overlay (the style has no fonts); the simple SVG map draws the same lines, arrowheads, dots, and labels.
- **Ported (FTN at bc39137, Apache-2.0; NOTICE):** `src/labels.ts` with its ten tests, run unchanged (`tests/unit/geo/labels.test.ts`, type-checked by `tsconfig.ported.json`); the arc, widths, label order, and dot sizes of `src/map.ts`. AgriNexus adds the antimeridian cut and arrow bearings (`src/geo/flows.ts`).
- **Partner table:** the same partners with rank, value, share of identified trade, status, and flags. It is the alternative to the map, and a partner can be picked from it or from the map with the keyboard, as on the area map.
- **Trade files in the app:** `src/core/contracts/trade.ts` expands trade rows with the value rules; `src/data/trade.ts` reads the commodity index pinned by the entry, then the reporter's decade shard pinned by the index, each hash-checked; `DataClient.trade` and `useTradeRows` keep up to 16 shards.
- **Flow colours:** `flow` and `flowSelected` in both schemes, checked with the dataviz palette validator; at least 4.2:1 against the land grey.

| Check (Linux sandbox, Node 22.23) | Result |
|---|---|
| `npm test` | 604 passed (52 files): ported label tests (10), direction and antimeridian (8), top partners (3), partner rows (5), trade files (7). One run of eight showed one failing test that was not identified; seven reruns passed |
| Ported test body against upstream | identical (`diff` of upstream lines 6–111) |
| `npm run typecheck`, `npm run lint` | pass |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 122.1 KiB gzip; 29 files on the allowlist |
| `npm run e2e` (fixture) | 98 passed, desktop and 360 px with axe; three partner tests (map and table with another year, keyboard pick, self-pair) |
| `npm run e2e -- real-release` on `-10` | 32 passed, including Egypt ← Russia 2024: 9,012,083 t, imputed (I), rank 1 |
| `npm run perf` on `-10` (3 runs) | budgets pass; flow map drawn at 8,729 ms cold p50 mid-tier and 1,837 ms desktop (`docs/perf/2026-12-11-m3-07.json`) |
| Screenshots | Egypt wheat imports (both renderers, desktop and 360 px) and United States wheat exports (antimeridian), viewed here; not committed |

Not run here:

- Pipeline tests and ruff: no pipeline file changed; CI runs them.
- `npm audit` and `pip-audit`: no dependency changed.
- A ten-run perf baseline: three runs per profile were taken for the new page; the budgets' baseline stays M3-02's.

## M3-06 Trade & Markets module: national totals (done, merged)

Requirements R-MOD-01, R-STAT-02, R-STAT-04; P-TR-01, P-TR-08, P-TR-10, P-TR-11; P-SH-21. Decision D-98.

- **Module (P-TR-01, P-SH-21):** `#/trade` opens TCL totals in the shared indicator view (map, rankings, table, trend, and change). A flow choice (imports, exports, balance) and a measure choice (quantity, value, unit value) sit above the theme and indicator pickers. A combination the release lacks for the commodity is disabled and says so; balance has no unit value.
- **Derived series (P-TR-08, P-TR-10, R-STAT-02):** two methods in `config/derived.yaml`, ported from FTN `src/metrics.ts` (`balance`, `unitValue`) at bc39137:
  - `trade_balance`: exports minus imports, in value and in quantity, on the union of years; a year with either side missing or unusable has no balance (missing is not zero); zero and negative balances are kept; differing input units stop the build.
  - `unit_value`: 1000 × value (1000 USD) ÷ quantity (t), in USD per tonne, for imports and for exports; no value where the quantity is zero or missing.
  - 44 series: the eleven FTN commodities × four variants. The two FAOSTAT multi-product totals (1882, 1944) are left out, because a balance or unit value across products mixes them. Each series carries its method, inputs, and the weakest input status; published TCL values are never replaced.
- **Nominal dollars (P-TR-11):** every value series shows "current US dollars (nominal), not adjusted for inflation", and both methods record the assumption.
- **Growth (R-STAT-04):** on annual series the trend states the compound annual growth between the first and last values with the count of missing years in between (FTN `seriesGrowth`); none is given for fewer than two values or non-annual periods.
- **Reported totals:** a note says TCL totals are each country's own declarations; partner sums stay in the coverage report (M3-04) and never replace them.
- **Independent check:** `reconcile_derived` recomputes both methods apart from `agrinexus.derive`.

Real release `2026-12-agri-fs-10` (local only, `config/releases/2026-12-agri-fs-10.yaml`, -9 plus the 44 derived series):

| Measure | Result |
|---|---|
| Series / observations | 261 / 2,572,050 (+44 / +449,124 on -9) |
| Trade observations | 1,157,284 (unchanged) |
| Derived recomputation | 93 series, 900,801 observations checked, **0 mismatches** |
| Series reconciliation | population 1,671,249, sample 1,462, **0 mismatches** |
| Trade reconciliation | population 1,157,284, sample 703, **0 mismatches** |
| `verify_release` | no problems |
| Build | 5,695 s (95 min); 544 MB on disk; peak memory not measured |
| Warnings | label_from_data_file 6, area_label_differs 27, yield_identity 1,426, yield_outlier 18; no errors |

| Check (Linux sandbox, Node 22.23) | Result |
|---|---|
| `uv run --project pipeline pytest` | 641 passed; FTN balance and unit-value vectors, register, unusable inputs, unit mismatch, independent check and tamper |
| `ruff check`, `ruff format --check` | pass |
| `npm test` | 571 passed (47 files) |
| `npm run typecheck`, `npm run lint` | pass |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 119.8 KiB gzip; 29 files on the allowlist |
| `npm run e2e` (fixture) | full suite run; the two failures it found (expected number formats) fixed; `release.spec` 12 passed and `trade.spec` 6 passed afterwards (desktop and 360 px, axe) |
| `npm run e2e -- real-release` on `-10` | 30 passed, including the Trade test (desktop and 360 px, axe) |
| Fixture release | 15 series, 32 observations, 7 derived values recomputed, no warnings |

Not run here:

- The full fixture e2e after the fixes: only the affected specs were rerun; CI runs the full suite.
- `npm run perf`: the Trade page uses the shared indicator path already measured; a Trade route measurement is left to M3-11 (M3 exit).
- `npm audit` and `pip-audit`: no dependency changed.

## M3-05 Trade metrics in `src/core` (done, merged)

Requirements R-STAT-02; P-TR-04 to P-TR-08 (logic). Decision D-97. No release is built in this task, and no screen shows these metrics yet (M3-06 and M3-08).

- **Port (FTN `src/metrics.ts` and `tests/metrics.test.ts` at bc39137, Apache-2.0):** `src/core/trade/metrics.ts` keeps upstream's arithmetic for `share`, `balance`, `growth`, `cagr`, `seriesGrowth`, `concentration`, `foodRatios`, `exposure`, `unitValue`, and `mirrorDiscrepancy`. Changes: formatting, return types, and doc comments.
- **Ported tests:** `tests/unit/core/trade-metrics.test.ts` runs the eight metric tests with their bodies byte for byte (checked with `diff` against the upstream file); only the imports changed. The two upstream tests of `src/data.ts` are not ported: `csvCell` was ported in M1 with its vectors, and FTN's snapshot validators are replaced by JSON Schema contracts. NOTICE lists the port.
- **Gaps closed (FTN audit §10, D-97), in `src/core/trade/partners.ts`:**
  - `partnerBreakdown` gives the identified sum (countries and territories other than the reporter), the self-pair and historical amounts beside it, missing partners counted (never zero), aggregate and custom areas left out, coverage, and **unallocated = reported total − identified**, not clipped.
  - `tradeConcentration` leaves self-pairs out, keeps HHI on the 0 to 1 scale with `hhiDenominator: identified_partner_sum` beside `topThreeDenominator: reported_total`, and gives one reason whenever it is withheld.
  - EN/FR labels (`tradeMetrics`) state the 0 to 1 scale, both denominators, the unallocated and self-pair figures, and each withheld reason.
- FTN's `cagr` takes whole years only; `src/core` keeps exporting `statistics/change.ts` `cagr` under that name, and the trade one is imported from `core/trade/metrics`.

| Check (Linux sandbox, Node 22.23) | Result |
|---|---|
| `npm test` | 560 passed (46 files); 8 ported and 18 new trade tests |
| Ported test bodies against upstream | identical (`diff` of upstream lines 17–45 and 61–118) |
| `npm run typecheck`, `npm run lint` | pass (the ported test is type-checked with the Node types, as `breaks-vectors` is) |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 118.5 KiB gzip (117.8 before: the new EN/FR labels) |
| Mutation checks | 7, all caught: self-pairs kept in the identified sum (5 tests fail); unallocated clipped at 0 (1); HHI over the reported total (2); no 90 % threshold (4); historical and aggregate partners identified (2); missing partners not counted (1); the above-100 % reason lost (1) |

Not run here:

- e2e: no screen changed; CI runs it.
- Pipeline tests: no pipeline file changed; CI runs them.
- `npm audit` and `pip-audit`: no dependency changed.

## M3-04 Trade grain and partitions in the release (done, merged)

Requirements R-DATA-05, R-REL-01, R-REL-04, R-GATE, R-STAT-02; P-TR-02 (data). Decisions D-90 to D-96. Contracts 1.10.0.

- **Trade files (R-REL-04, D-92):** TM rows go in their own shards, `trade/<item>/<ns>-<code>/<decade>.json`: one commodity, one reporter, one decade per file, with an index per commodity (`index/trade/<item>.json`) and a `trade` entry per commodity in the manifest. Every row keeps its partner, period, element, direction, measure, unit, raw value, status, and flags. The reporter's perspective is in the file header.
- **Partners (D-87, D-89, D-90):** partners are typed from `config/trade.yaml`. World and aggregates never enter a partner sum. Self-pairs are kept as published and counted; the identified sum leaves them out (`self_pairs_excluded`), and FTN's rule (`self_pairs_included`) is reported beside it. Duplicate grain stops the build.
- **Notes (D-93):** shards and per-area latest files carry `notes` as `[row, note]` pairs, and an observation carries `source_note`, so TCL's "Estimated data using trading partners database" stays with its value.
- **Reconciliation (R-GATE, D-94):** a seeded, stratified sample of trade rows is re-read from the TM ZIP member with Python's csv module and its own element table, independent of the build reader.
- **Coverage (R-STAT-02):** FTN's `reconcile` report is ported to `validation.json` (`trade_coverage`). It is descriptive only: a TCL total is never replaced by a partner sum.
- **Real-data fixes found by the build:**
  - TCL's code list writes ',' as ';' and loses six real semicolons; the data-file label is used, with a warning each (D-91).
  - L-02 now has a name and citation in `config/licences.yaml` (D-95).
  - A domain's data file is read row by row and only the release's items are kept: reading TCL whole needed more than 14 GB (D-96).
  - TCL's five trade-only EU and China groupings (261, 265, 266, 268, 269) are aggregates, and a real build now stops on area-table errors before the long steps (D-96).
- **Fixture release:** four synthetic TCL series and synthetic TM rows, labelled as such, cover the trade files in the fixture e2e.

Real release `2026-12-agri-fs-9` (local only, `config/releases/2026-12-agri-fs-9.yaml`; evidence `docs/registry/2026-12-11-trade-release-9.json`):

| Measure | Result |
|---|---|
| Series / observations | 217 / 2,122,926 (TCL 623,624 rows in the series shards) |
| Trade observations | 1,157,284, equal to the M3-03 scope count |
| Trade files | 3,720 shards and 11 indexes; shards 121.9 MB in all, median 17.4 KB, 95th percentile 123 KB, largest 358 KB |
| Release on disk | 477.6 MB |
| Series reconciliation | population 1,671,249, sample 1,462, **0 mismatches** |
| Trade reconciliation | population 1,157,284, sample 703, **0 mismatches** |
| Build | 5,344 s (89 min); peak resident memory 4.9 GB |
| Warnings | label_from_data_file 6, area_label_differs 27, yield_identity 1,426, yield_outlier 18; no errors |

Coverage of identified partner sums against TCL totals, from 2010 (FTN golden counts, BUILD_BRIEF §12):

| Count | FTN | AgriNexus, FTN's rule (self-pairs included) | AgriNexus, self-pairs excluded |
|---|---|---|---|
| TCL country rows | 104,378 | 104,378 | 104,378 |
| Matched (positive TCL with TM) | 78,439 | 78,439 | 78,435 |
| 90–100 % | 61,423 | 61,423 | 61,420 |
| Above 100 % | 14,054 | 14,054 | 13,985 |
| Below 90 % | 2,962 | 2,962 | 3,030 |
| Positive TCL without TM | 18,687 | 18,687 | 18,691 |
| Median coverage | 100 % | 100 % | 100 % |

FTN samples, all equal: `2010/15/231/eq` 26,946,455 of 27,629,318 (97.53 %); `2010/15/29/iv` 1,973 of 1,972 (100.05 %); `2017/15/181/eq` 0.05 of 16,500.05. Egypt ← Russia, wheat, 2024: import value 3,057,344 (flag A) and import quantity 9,012,082.58 (flag I, status imputed), as in FTN.

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 625 passed |
| ruff check, ruff format | pass |
| `npm test` | 534 passed (44 files) |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `npm run build`, `npm run size`, `npm run check:dist` | pass; initial shell 117.8 KiB gzip; 26 files, all on the allowlist |
| `npm run e2e -- release.spec` (fixture) | 12 passed (the overview now expects the fixture's 13 series and 28 observations) |
| `AGRINEXUS_E2E_RELEASE=<rel9> npm run e2e -- real-release` | 28 passed |
| `verify_release` on the real release | no problems |
| Mutation check: the area-table early stop removed | caught (its test fails) |

Not run here:

- The full fixture e2e suite after the last commit: only the overview spec changed, and it was rerun. CI runs the full suite.
- `npm audit` and `pip-audit`: no dependency changed; CI runs them.
- `npm run perf`: no app path changed; the trade files are not loaded by any page until M3-06.

Build time rose from 37 min (release -6) to 89 min. Most of the increase is schema validation of trade rows, which are validated once as rows and again as whole shards. Recorded in `docs/PERFORMANCE.md` as a candidate for optimisation; it does not affect readers.

## M3-03 Trade sources, scope, and partner areas (done, merged)

Requirements R-DATA-01 to R-DATA-04, R-DATA-07, R-STAT-02; P-TR-01, P-TR-04; OV-16, OV-17. Decisions D-87 to D-89. No release is built in this task.

- **Archives inspected (R-DATA-02):** TCL, TM, and FBS were fetched from the FAO bulk host, quarantined as unreviewed, inspected, recorded in `config/sources.yaml` (members, columns, and findings), and accepted on a second fetch with the same SHA-256.

| Domain | Version | Rows | Years | Findings |
|---|---|---|---|---|
| TCL | 2026-07-24_effb07f6ee6c | 17,143,873 | 1961–2024 | 283 areas (68 aggregates); flags A, E, I, X; 952,262 X rows noted "Estimated data using trading partners database"; no empty value, no repeated grain |
| TM | 2025-12-23_75b7ff8de04e | 52,410,630 | 1986–2024 | 8.5 GB data file (read streamed); 195 reporters, 220 partners with rows; flags A, E, I, X; no Note column; no repeated grain |
| FBS | 2026-11-23_0543004bacfc | 5,399,213 | 2010–2024 | 219 areas; quantities in 1000 t; the 3,259 empty values are exactly the L rows (missing) |

- **L-02 evidence (owner action 1):** the TM catalogue page was read and quoted in the licence register. FAO licenses TM under CC BY 4.0 and states that data from UNSD and Eurostat "might be subject to additional restrictions". Their terms pages are on hosts this environment does not allow (owner action 12).
- **TCL series register (OV-16, OV-17, D-88):** `config/series/faostat-tcl.yaml`, 50 series:
  - FTN's eleven items × import and export quantity and value (44);
  - item aggregate 1882, values only (FAOSTAT publishes no 1882 quantity);
  - item aggregate 1944, all four elements.

  New unit `1000 USD` and theme `trade.totals`.
- **Partner crosswalk (R-DATA-07, D-87):** `config/trade.yaml` and `pipeline/src/agrinexus/partners.py`, with `agrinexus trade-scope`. Partners are typed by code; untyped codes are reported, never mapped.
- **Measured scope (D-88, D-89):** report `docs/registry/2026-12-11-trade-scope.json`.

| Measure (TM 2025-12-23, TCL 2026-07-24) | Result |
|---|---|
| TM partner codes by type | 206 country, 7 historical, 34 aggregate (no rows), 8 special; no problems |
| TM rows by partner type | country 51,975,586; historical 434,726; special 318 |
| TM rows in scope (11 items × 4 elements, from 2010) | 1,157,284 (country 1,156,976; historical 308, Sudan (former) in 2010–2011) |
| Self-pairs (reporter = partner) | 63,949 rows from 106 reporters; 496 in scope from 27 reporters |
| TCL rows in scope (13 items × 4 elements, 1961–2024) | 623,624 |
| Unspecified partners in TM | none: the unallocated share must be computed against the TCL total (M3-08) |

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline agrinexus series --verify --domain TCL` | 50 series, no problems (`docs/registry/2026-12-11-verification-tcl.json`); a registered 1882 quantity is refused ("no rows in the data file") |
| `uv run --project pipeline agrinexus trade-scope` | status ok, no problems, 5 min 16 s |
| Independent counts (DuckDB on the extracted CSVs) | TM scope 1,157,284; TCL scope 623,624; self-pairs 63,949 rows, 106 reporters, 496 in scope: equal to `trade-scope` |
| `uv run --project pipeline pytest pipeline` | 584 passed. 12 are new in `test_partners.py`: config, typing by code, an unknown code, M49 and stale special entries, counts, the report on synthetic archives, and the CLI |
| ruff check, ruff format | pass |
| `npm test` | 518 passed (no app change) |
| `agrinexus release --fixtures` | builds (the new theme and unit change nothing in it) |
| Mutation checks | 4, all caught: no M49 check (1 fails); no self-pair count (2); historical typed as country (3); untyped rows not reported (1) |

Not run here:

- `npm audit` and `pip-audit`: no dependency changed; CI runs them.
- The Comtrade and Eurostat terms pages: their hosts are not allowed in this environment (owner action 12).

## M3-02 Lighter first path and profile (done, merged)

Requirements R-PERF, R-REL-01, R-REL-03, R-PROF-02; ADR 0005 remedies 2 and 3; ADR 0006. Decisions D-84 to D-86. Contracts 1.9.0 (additive). Release `2026-12-agri-fs-8`.

- **Entry (D-84):** the release builder writes `entry.json` (`scope: "entry"`) beside the complete `manifest.json`. The entry keeps every field a page needs and the shard list, and pins catalogues, boundaries, validation, and indexes; the pointer names it with `entry` and `entry_sha256`. A release without an entry loads the old way, and an app from before 1.9.0 reads the complete manifest.
- **Series indexes (D-85):** `index/series/<series_id>.json` pins each series' shards. The app fetches it in parallel with the first shard and checks the shard's bytes against it before parsing; a missing, altered, or mismatched index refuses the shard.
- **Latest-value index (D-86):** `index/latest.json` and one file per area hold every series' latest observation with all its columns and qualifiers. The profile and the World headline cards read it in place of shards. The pipeline and the app each recompute it from the shards and require identical rows.
- **Contracts 1.9.0:** optional pointer fields, an optional manifest `scope`, file kind `index`, and the definitions `SeriesIndex`, `LatestIndex`, and `AreaLatest`; fixtures valid and invalid for each.
- **Production gate:** the allowlist admits the entry and index paths; `check:dist` checks the entry against the pointer's hash.
- **Release `-8`:**
  - 167 series, 331 areas, 634 periods, and 1,499,302 observations, as `-7`.
  - 0 errors; reconciliation sample 1,411 rows, 0 mismatches; derived recomputation 451,677 observations, 0 mismatches.
  - 167 series indexes, 294 area files (the areas with a value), 30,789 latest rows. The release is 240 MB against 232 MB.

| Measure (`2026-12-agri-fs-8`, mid-tier, 10 runs) | Before (complete manifest) | After (entry) |
|---|---|---|
| First document, compressed | 92.1 KiB | **41.7 KiB** (`-7`'s manifest: 70.0 KiB) |
| Country profile, cold p50 | 8,448 ms, 1,166.7 KiB | **2,647 ms**, 105.4 KiB |
| Country profile, low-bandwidth mode, cold p50 | 6,001 ms | 2,592 ms |
| Overview, cold p50 | 3,281 ms | 2,846 ms |
| Time to usable map, cold p95 | 4,137 ms | 4,071 ms (≤ 5 s, pass) |
| Filter response, cached, p95 | 278 ms | 376 ms (< 300 ms, **fail**; same code in both, ADR 0005) |

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 572 passed (new: contracts fixtures for the four schemas; `test_indexes.py`, 6 tests: the latest rule, re-indexed qualifiers, path safety and collisions, entry against manifest, every shard pinned once, latest values against a separate recomputation) |
| ruff check, ruff format | pass |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 518 passed. New tests cover: loading through the entry and its tampers; parallel series-index requests; a missing, altered, or foreign series index; retry after a failed index; latest values with their qualifiers; area-file tampers; the profile reading one area file and no shard; `check:dist` refusing a missing or altered entry |
| Unit tests on Node 24 (`npx node@24 node_modules/vitest/vitest.mjs run`) | 518 passed |
| Release cross-checks, `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-8 npx vitest run tests/unit/data/release-latest.test.ts tests/unit/data/release-breaks.test.ts` | 2 passed: 294 areas, 30,789 latest rows identical to the app's rule; 166 of 166 series' classes identical |
| `npm run e2e` | 86 passed, 26 skipped (the real-release spec without its folder) |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-8 npm run e2e -- real-release` | 28/28, with a new test (the profile from the latest index, no shard requested) and the held-series test kept on a pointer without the entry |
| `npm run build`, `size`, `check:dist` | shell 117.7 KiB gzip; 26 files, all on the allowlist |
| `npm run perf` on `-8`, with and without `--manifest-only` | reports `docs/perf/2026-12-11-m3-02.json` (exit status 1, the filter budget) and `docs/perf/2026-12-11-m3-02-manifest-only.json` (exit status 0) |
| Mutation checks | 4, all caught: no series-index check (2 tests fail); fetching the index after the shard (the parallel test fails, with 2 others); no area check in an area file (1 fails); `>=` in place of `>` on the period end, and ignoring dimensions, in the pipeline's latest rule (1 each) |

Not run here:

- `npm audit` and `pip-audit`: no dependency changed; CI runs them.
- A GPU measurement of the filter response: no GPU in the sandbox (owner action 11).

## M3-01 Fixed-scale classes from the pipeline (done, merged)

Requirements R-PERF, R-STAT-05; ADR 0005 remedy 1. Decisions D-81 to D-83. Contracts 1.8.0 (additive). Release `2026-12-agri-fs-7`.

- **Pipeline (D-81):** `pipeline/src/agrinexus/breaks.py` ports `sequentialBreaks`, `divergingBreaks`, and the app's fixed-scale rule. The release builder writes `Series.fixed_classes` (method `agrinexus.fixed-classes/1`, class counts, breaks, range, and the number of values) for every map-eligible series that has a number in a mapped area.
- **Parity (D-82):**
  - `niceRound` scales by non-negative powers of ten only, because JavaScript's `10 ** -k` is inexact.
  - Python reproduces `Math.round` and `toFixed`.
  - Shared synthetic vectors (`tests/vectors/breaks.json`, 666 rounding cases and 79 value sets) are checked by both suites.
  - `tests/unit/data/release-breaks.test.ts` compares every series of a release with the app; CI runs it on the fixture release.
- **App:**
  - With release classes of a known method and counts, the fixed-scale map draws from the newest shard and loads older decades after the boundaries. Low-bandwidth mode keeps the fixed scale.
  - Without them, as for older releases, the app behaves as before.
- **Coverage wording (D-83):** while older years are held or loading, the coverage note says it counts the years loaded so far. Before, it called a newest-decade count (182 areas) "this indicator covers" (192).
- **Release `-7`:**
  - 167 series, 331 areas, 634 periods, and 1,499,302 observations, as `-6`.
  - 0 errors; reconciliation sample 1,411 rows, 0 mismatches; derived recomputation 451,677 observations, 0 mismatches.
  - 166 of 166 map-eligible series carry classes, one of them diverging.
  - `catalogue/series.json` is 16.2 → 21.1 KiB compressed.

| Measure (mid-tier, 10 runs, `2026-12-agri-fs-7`) | Result | Budget |
|---|---|---|
| Initial shell, compressed | 117.8 KiB | ≤ 500 KiB, pass |
| First map data + geometry | 477.4 KiB | ≤ 3 MiB, pass |
| Time to usable map, cold | p50 4.03 s, p95 4.25 s | ≤ 5 s, **pass** (was p95 5.07 s) |
| Filter response, cached, p95 | 351 ms interactive, 200 ms simple | < 300 ms, **fail by 51 ms** (ADR 0005; not targeted by M3-01) |

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 555 passed (7 new in `test_breaks.py`: shared vectors, JS rounding, large values, mapped areas only, diverging and absent classes, fixture release classes) |
| ruff check, ruff format | pass |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 484 passed. New tests cover: shared vectors; release classes used before the older decade arrives; waiting without them; low-bandwidth fixed scale with held shards; classes of another method refused; the scale default; coverage over loaded years |
| Release cross-check, `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-7 npx vitest run tests/unit/data/release-breaks.test.ts` | 166 of 166 series identical |
| `npm run e2e` | 86 passed, 26 skipped (the real-release spec without its folder) |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-7 npm run e2e -- real-release` | 26/26 |
| `npm run build`, `size`, `check:dist` | shell 116.5 KiB gzip; 26 files, all on the allowlist |
| Colours, `-6` against `-7` | interactive map screenshot identical byte for byte; simple map fills identical for 254 areas (on the agriculture and food-security pages), 223 edge pixels differ by ≤ 6/255 from a 120 px layout shift |
| `npm run perf -- --release 2026-12-agri-fs-7 --profile all --runs 10` | report `docs/perf/2026-12-11-m3-01.json`; exit status 1 (the filter budget, as above) |
| Unit tests on Node 24 (`npx node@24 node_modules/vitest/vitest.mjs run`) | 484 passed; CI's Node 24 had shown `10 ** 23` differs from Node 22, fixed by decimal-literal powers of ten (D-82) |
| Mutation checks | 4, all caught: the old `niceRound` fails the vectors; the `10 **` power fails them on Node 24; ignoring release classes fails 2 app tests; the old coverage wording fails its test |

Not run here:

- `npm audit` and `pip-audit`: no dependency changed; CI runs them.
- A GPU measurement of the filter response: no GPU in the sandbox (owner action 11).

## M2-12 Budgets, low-bandwidth mode, and M2 exit (done, merged)

Requirements R-PERF, R-GOAL-04, R-GATE, R-UX-06; parity P-SH-16, P-PL-05. Decisions D-74 to D-80; ADR 0005. No contract or pipeline change; release `2026-12-agri-fs-6` is the real release checked.

- **Low-bandwidth mode (P-SH-16, D-74, D-75):**
  - Comes from a `lite` link setting or a header switch, and otherwise follows the browser's Save-Data request.
  - Maps start as the simple map.
  - The indicator view holds older decade shards until the reader asks, or the link or scale needs them.
  - The profile holds older shards and says how many.
  - The default legend scale becomes "this period only", unless the reader chose one.
- **Faster first map (D-76):**
  - No antimeridian clipping or spherical rewinding when no boundary edge crosses ±180°.
  - Anchors are computed only for circles or the keyboard.
  - Fixed-scale classes are computed once per series.
  - The release load starts before the first render.
  - Cold mid-tier p50 went from 5.67 s to 4.81 to 4.86 s.
- **Quality checks for readers (D-77):** the release panel reads `validation.json` (hash-checked) and shows the reconciliation sample, the derived recomputation, errors, and warnings by code.
- **Perf (D-78, ADR 0005):**
  - The filter step had measured nothing since M2-07; it now moves the slider.
  - The overview, profile, and low-bandwidth pages are measured.
  - Ten-run report: shell and bytes pass; cold usable-map p95 is 5.07 s and filter p95 331 ms on the interactive map, two small misses. The budgets are kept and the remedies scheduled for early M3.
- **Accessibility (D-80):**
  - A scripted keyboard, structure, reflow, text-spacing, forced-colours, and reduced-motion walkthrough on the real release, read by the reviewer.
  - Four pages scrolled sideways at 320 px; this is fixed and tested.
  - One undersized target is fixed.
  - No screen reader or physical device was used; recorded as open.
- **M2 exit:**
  - The parity exit review in `docs/FEATURE_PARITY.md`.
  - The M2 report in `docs/reports/M2.md`.

| Measure (mid-tier, 10 runs, `2026-12-agri-fs-6`) | Result | Budget |
|---|---|---|
| Initial shell, compressed | 116.2 KiB | ≤ 500 KiB, pass |
| First map data + geometry | 472.6 KiB | ≤ 3 MiB, pass |
| Time to usable map, cold | p50 4.86 s, p95 5.07 s | ≤ 5 s, **fail by 70 ms** (ADR 0005) |
| Filter response, cached, p95 | 331 ms interactive, 208 ms simple | < 300 ms, **fail by 31 ms** (ADR 0005) |
| Low-bandwidth map, cold | p50 3.91 s, p95 4.20 s | (meets both time budgets) |
| Overview / profile / profile in low-bandwidth mode, cold p50 | 3.2 s / 8.4 s / 5.9 s | no budget of their own |

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 548 passed |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 477 passed. New tests cover: `lite` and nullable scale in the link; earlier-shard ranges; held, loaded, and link-forced shards; the shell switch and Save-Data; profile held shards; release checks shown and refused when malformed |
| `npm run e2e` | 86 passed, 26 skipped (the real-release spec without its folder). New tests cover: the low-bandwidth switch, simple map, and quantile scale in EN and FR with axe; release quality checks with axe; 320 px reflow on six pages |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-6 npm run e2e -- real-release` | 26/26. New tests cover: map and profile with held years, then loaded; release quality checks (the reconciliation sample and the derived recomputation, each with 0 mismatches); monthly food prices and their derived annual mean |
| `npm run build`, `size`, `check:dist` | shell 116.3 KiB gzip; 26 files, all on the allowlist |
| `npm run perf -- --release 2026-12-agri-fs-6 --profile all --runs 10` | report `docs/perf/2026-12-11-m2-12.json`; exit status 1 (two budgets fail, as above) |
| Mutation check | 1, caught: the 320 px reflow test fails on three pages without the CSS fix |

Not run here:

- `npm audit`, `pip-audit`, and ruff: no dependency or pipeline file changed; CI runs them.
- A screen reader, a physical phone, and a GPU device: not available in the sandbox.

## M2-11 First country profile (done, merged)

Requirements R-PROF-01, R-PROF-02, R-UX-06; parity P-PR-01 (first). Decisions D-72, D-73. No contract or pipeline change; release `2026-12-agri-fs-6` is the real release checked.

- **Profile (D-73):** `#/profile/<area>` shows one area across agriculture and food security without reselection: production and yield, key crops, livestock, land and inputs, farm structure and population, food security, diet cost, nutrition, and coverage. Trade and climate cards say they arrive in M3 and M4. Each card opens its series in its module, keeping the area.
- **Cards (D-72):** one card is one series' latest observation, with its own period, unit, status, flags, and source; the shared `ValueCard` and `useLatestValues` also serve the Overview headlines now.
- **Key crops:** up to six published single crops in tonnes, by latest production; item groups and derived series are never ranked. Livestock is listed by name.

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 548 passed |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 464 passed (new: one card per series with its own period, empty cards never filled, crop candidates, key-crop ranking, livestock unranked, sections, coverage) |
| `npm run e2e` | 68 passed, 18 skipped (the real-release spec without its folder); new: profile cards with periods, statuses, and sources; area from the link kept into a module and back; French; aggregate note; axe at 360 px and desktop |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-6 npm run e2e -- real-release` | 18/18; new: Burkina Faso profile with six key crops (sorghum, maize, millet, seed cotton, groundnut, sugar cane), PoU 2023–2025 from FAO FS, modelled stunting, coverage, axe |
| `npm run build`, `size`, `check:dist` | shell 114.1 KiB gzip (budget 500 KiB; was 112.7); 26 files, all on the allowlist |
| Mutation checks | 3, all caught: item groups ranked as crops, crops without a number ranked as zero, cards aligned to one period |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them); `npm run perf` (M2-12, which should add the profile's load to the profiles measured); a recorded manual accessibility review (planned with M2-12).

## M2-10 Comparison set and headline cards (done, merged)

Requirements R-UX-02, R-UX-03, R-PROF-02; parity P-AG-08, P-FS-09. Decisions D-68 to D-71. No contract or pipeline change; release `2026-12-agri-fs-6` is the real release checked.

- **Comparison set (D-68):** 2 to 5 areas in the view state and the link (`cmp=`). The first pick is the selected area, the second makes the set, and removing back to one returns it to the selected area, so the URL rule is unchanged.
- **Compare module (P-AG-08, D-70):** one indicator from Agriculture or Food Security; aligned trends on one axis with gaps where an area has no number; a table of every value with its status; CSV. Five validated categorical colours, each following its area.
- **World headline cards (P-FS-09, D-71):** on the Overview, PoU, FIES, healthy-diet unaffordability, stunting, and cereal production, each with value, period, unit, status and flags, and source edition, and a button into its module.
- **Module switch (R-UX-03, D-69):** area, set, period, and language carry over; an indicator the target module does not show is reset and a notice names it; a link naming one gets a note in the view.

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 548 passed |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 456 passed (new: set building and removal, link round-trip of every set a reader can build, module switch, aligned grid and gaps, colours that follow areas, World latest value) |
| `npm run e2e` | 62 passed, 16 skipped (the real-release spec without its folder); new: comparison in the link with table, chart, CSV, and removal; module switch notice; replaced-indicator note; headline cards; axe in each |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-6 npm run e2e -- real-release` | 16/16 on desktop and 360 px; new: five World headlines (PoU 8.1% 2023–2025 E, FIES 26.8%, unaffordable 2025, stunting modelled 2024, cereals 2024 A) with sources; Burkina Faso, Mali, and Niger compared on PoU |
| `npm run build`, `size`, `check:dist` | shell 112.7 KiB gzip (budget 500 KiB; was 109.0); 21 files, all on the allowlist |
| Mutation checks | 3, all caught: no indicator reset on switch, latest value skipping one without a number, positional colours |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them); `npm run perf` (M2-12); a recorded manual accessibility review (planned with M2-12).

## M2-09 Rankings, change, and symbols (done, merged)

Requirements R-CMP-04, R-STAT-01, R-STAT-05; parity P-SH-05, P-SH-20, P-SH-21, P-FS-07. Decisions D-63 to D-67. No contract or pipeline change; release `2026-12-agri-fs-6` is the real release checked.

- **Change (P-SH-21, D-63, D-64):** "Show: values or change" with a start period, kept in the link as `f=`. The rule follows the unit: percentage points for %, relative change only from a start above zero, absolute for signed units (AgriClimate Explorer 91c7983 rules). The map is always zero-centred; every area without a change gives its reason; the CSV keeps both ends, their statuses, the rule, and the release.
- **Ranks (P-SH-20, D-65):** a Rank column with competition ranks for `rank_eligible` series; regions, groups, and values without a number are never ranked, and a note says so.
- **Circles (P-SH-05, D-66):** for amounts only, area proportional to value, no minimum radius; reference circles in the legend; the fill of areas with a value is told apart from no data in both themes (palette validated).
- **SDG 2 tracker (P-FS-07, D-67):** in Food Security, five indicators for the World and the selected area, from the exact baseline only; a missing baseline is refused with the reason (the Zero Hunger Explorer fallback is removed). Change only, in percentage points; no attainment claim and no good/bad colouring. "Show the change on the map" opens the change view from the baseline. Target texts were transcribed (SDG 2.1 wording; WHA 2030 texts from Zero Hunger Explorer) and not checked against the UN metadata pages in this session.

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 548 passed |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 439 passed (new: change-rule vectors by unit, symbol radius, change rows and reasons, ranks with ties and exclusions, symbol sizes, SVG circles and legend, SDG rows and refusals, no-claim wording in EN and FR, `f=` URL state) |
| `npm run e2e` | 56 passed, 12 skipped (the real-release spec without its folder); new: change mode and link, reasons, CSV; ranks; circles sized by area; SDG tracker refusal; axe in each |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-6 npm run e2e -- real-release` | 12/12 on desktop and 360 px; new: World change from the exact baselines (PoU +0.4 pp, FIES +5.2 pp, stunting -3.2 pp, overweight +0.2 pp, anaemia +3.1 pp) and the open-on-map change view, with axe |
| `npm run build`, `size`, `check:dist` | shell 109.0 KiB gzip (budget 500 KiB); 18 files, all on the allowlist |
| Mutation checks | 3, all caught: baseline fallback to another period, a 1.5 px symbol floor, relative change for % |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them); `npm run perf` (M2-12); a recorded manual accessibility review (planned with M2-12).

## M2-08 Food Security and Nutrition module (done)

Requirements R-MOD-01, R-STAT-01, R-UX-06, R-UX-07; parity P-FS-01 to P-FS-06, P-FS-10, P-FS-12. Decisions D-59 to D-62. No contract or pipeline change; release `2026-12-agri-fs-6` (M2-07) is the real release checked.

- **Module:** the Food Security route shows its 31 mappable series by theme (undernourishment, food insecurity with the sex breakdown, diet cost, supply, nutrition with JME and anaemia, prices, context) in the shared view, with a note that PoU, FIES, and IPC/CH measure different things and are never combined.
- **Coverage (P-FS-10, D-59):** beside the map, of the countries and territories the series covers: a number, below a threshold, no value, not reported in the period.
- **Bounds (D-60):** a note names a confidence interval or model bounds; the level is shown only when stated, and FIES and JME state none in `-6`, so none is assumed. Headings and captions carry the period type ("2023–2025 (3-year average)"), since real FAOSTAT labels do not; the fixture labels now match the real ones.
- **Acute food insecurity (P-FS-12, D-61):** IPC and CH explained, the five phases (from Zero Hunger Explorer 57f67c3), release status, and links to the IPC portal and manual. The status reads the series list only; a unit test checks it, and that its files never reach observations.
- **Real-release e2e (D-62):** `tests/e2e/real-release.spec.ts`, run with `AGRINEXUS_E2E_RELEASE` (in `CLAUDE.md` commands); skipped in CI, where no real release exists.

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 548 passed |
| `npm run typecheck`, `lint` | pass |
| `npm test` | 409 passed (new: coverage, bounds level, acute status and section in EN and FR, acute source check) |
| `npm run e2e` | 48 passed, 10 skipped (the real-release spec without its folder); new: coverage, bounds note, measures note, acute section, axe in each |
| `AGRINEXUS_E2E_RELEASE=…/2026-12-agri-fs-6 npm run e2e -- real-release` | 10/10 on desktop and 360 px: PoU periods, censored values, coverage; FIES bounds and band; JME stunting model bounds; JME wasting latest surveys and mixed periods; French; axe in each |
| `npm run build`, `size`, `check:dist` | shell 105.8 KiB gzip (budget 500 KiB); 18 files, all on the allowlist |
| Mutation checks | 4, all caught: censored count, not-reported count, mixed levels, acute source filter |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them); `npm run perf` (M2-12); a recorded manual accessibility review (R-UX-06 needs one; planned with M2-12).

## M2-07 One indicator view for many series (done)

Requirements R-UX-02 to R-UX-05, R-STAT-01, R-STAT-05; parity P-SH-04, P-SH-08, P-SH-18, P-AG-01, P-AG-03 to P-AG-06, P-FS-02. Decisions D-53 to D-58. Contracts 1.7.0 (additive: `Series.themes`).

- **Theme register** `config/themes.yaml` (schema `config/themes.schema.json`): 16 themes in display order (8 agriculture, 7 food security, 1 trade) with EN/FR labels and alias prefixes on whole segments; every alias in exactly one theme, checked by `agrinexus series`. Releases publish `{id, label, order}` on each series; derived series take their method's theme or their first input's (D-53).
- **Shared view** `src/ui/indicator` (moved from the agriculture feature with `git mv`): picker by theme then item (published before derived), map, legend, table, trend, exports. Agriculture and a first Food Security route are thin wrappers choosing series by theme (D-54).
- **Period slider:** periods with an informative value, oldest first, `aria-valuetext` with the label, period type beside it, a latest button, history replaced while sliding; censored-only periods stay selectable (D-55).
- **Survey series** (JME wasting) show each area's latest survey, each period named, with a mixed-periods note and no slider (D-56).
- **Diverging classes** around zero when values span it: five classes, red-grey-blue, light and dark palettes validated with the dataviz script (adjacent ΔE ≥ 15 normal, ≥ 8 CVD; ≥ 15 and ≥ 8 from no-data grey) (D-57).
- **Bounds and periods:** bounds column named by uncertainty type, censored bounds kept ("<0.5 to 1.4"), trend band between numeric bounds with a note; each value's period with its type; legend notes for censored, diverging, three-year average, census, and mixed periods (D-58).
- **Release `2026-12-agri-fs-6`** (`config/releases/2026-12-agri-fs-6.yaml`) is `-5` with themes. Built in this sandbox only; nothing is published.

| Count | Value |
|---|---|
| Series | 167, every one with a theme (0 without); by theme: production 51, yield 25, area 17, livestock 16, land 10, inputs 8, farm structure 7, agriculture context 4; diet cost 9, food insecurity 8, nutrition 5, supply 4, prices 3, undernourishment 2, food security context 1; trade dependency 1 |
| Areas, periods, observations | 331, 634, 1,499,302 (as `-5`: themes change metadata only) |
| `derived_check` | 451,677 of 451,677 recomputed, 0 mismatches |
| Source-row reconciliation | 1,411 of 1,047,625 sampled, 0 mismatches; row counts match |
| Warnings | as `-5`: `yield_outlier` 18, `yield_identity` 1,426, `area_label_differs` 25 |
| Build | 2,279 s; 232 MB on disk; `verify_release` no problems |

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 548 passed (10 new: `test_themes.py` 8, contract fixtures 2) |
| `ruff check`, `ruff format --check` | pass |
| `agrinexus series` | ok |
| `agrinexus release --fixtures` | written, 9 series, 18 observations, themes on every series |
| `agrinexus release --config config/releases/2026-12-agri-fs-6.yaml` | written, 0 errors, see above |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 402 passed (30 files) |
| `npm run e2e` | 46/46 on desktop and mobile-360 (new: theme picker, slider keyboard and URL round-trip, Food Security PoU with censored value and three-year periods, FIES bounds and band, French), axe in each |
| `npm run build`, `size`, `check:dist` | shell 103.7 KiB gzip (budget 500 KiB); 18 files, all on the allowlist |
| Mutation checks | 5, all caught: theme order reversed, diverging condition off, censored-only periods dropped, survey rule off, module filter off |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them); `npm run perf` (M2-12 re-measures); a screenshot of the diverging map and the bounds band on real data (the e2e tests check them on the fixture release).

## M2-06 Derived series (done)

Requirements R-DATA-05, R-STAT-04, R-BRAND-06; parity P-AG-02, P-AG-07, P-FS-08, P-CL-10; overlaps OV-04, OV-21. Decisions D-48 to D-52. Contracts 1.6.0 (additive: `derived-indicator` file schema, `derived_check` in the validation report).

- **Register** `config/derived.yaml` (schema `config/derived.schema.json`): four methods with id, version 1.0.0, upstream, input roles, formula, unit, conversions, validity checks, and assumptions; 49 derived series; the QA limits (D-48).
- **Methods (D-50), ported with their upstream vectors:** share of world and per person (AgriWorld ee36c4a `derive.py` and tests) for 20 QCL production series; recomputed yield (AgriClimate Explorer 91c7983 `build.py`; goldens Azerbaijan 2024 millet 69,574.56 kg/ha and Burkina Faso 2024 maize 1,681.82 kg/ha) for its eight crops; the annual mean of the monthly food CPI 23013 (Zero Hunger Explorer 57f67c3 `prepare.py`), tightened from six months to all twelve. Inflation 23014 is not averaged.
- **Rules (D-49):** usable inputs only, same area and period, no imputation; skipped cases counted; the weakest input status; no publisher flags or source row; `transformation_id` `<method>@<version>`; citation with method, credit line, and every input's citation; licence id of the first input and the weakest permission (per person combines L-01 and L-03, both cleared; the first build refused it and the rule was changed).
- **QA warnings (D-51, D-52), never changing a value:** `yield_outlier` (robust z of log yield beyond 7) and `yield_identity` (published 5412 against 5510 × 1000 / 5312, 0.1 kg/ha + 0.5 %).
- **Independent check:** `reconcile.reconcile_derived` recomputes every derived value apart from `derive.py`; derived series stay out of the source-row sample.
- **App:** the agriculture view labels a derived series "(derived)" in the picker, states that it is an AgriNexus calculation with its method, and shows its definition (EN/FR). Published series state "Published by FAO in FAOSTAT."
- **Release `2026-12-agri-fs-5`** (`config/releases/2026-12-agri-fs-5.yaml`) is `-4` plus the 49 derived series. Built in this sandbox only; nothing is published.

  | Count | Value |
  |---|---|
  | Series | 167 (118 published, 49 derived) |
  | Areas, periods | 331, 634 |
  | Observations | 1,499,302: `-4`'s 1,047,625 plus 451,677 derived (share of world 189,477; per person 186,390; recomputed yield 70,571; CPI annual mean 5,239) |
  | Derived by status | observed 298,332; estimated 135,380; imputed 17,965 |
  | Derived skipped, counted | input unusable 7,552; input missing 3,095; zero denominator 2,040; incomplete year (CPI) 207 |
  | `derived_check` | 451,677 of 451,677 recomputed, 0 mismatches |
  | Source-row reconciliation | 1,411 of 1,047,625 sampled, 0 mismatches; row counts match |
  | Warnings | `yield_outlier` 18 (Azerbaijan millet 2019, 2020, 2023, and 2024, z = 9.1 in 2024; Cabo Verde maize 2017 at 0.1 kg/ha; Senegal sugar cane 1972; Tajikistan soya beans 1992 onwards); `yield_identity` 1,426 (including FAO regional aggregates); 25 area labels, as in `-4` |
  | Build | 2,191 s (`-4`: 1,327 s); 232 MB on disk; `verify_release` no problems |

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 538 passed (31 new: `test_derive.py` 28, contract fixtures 3) |
| `ruff check`, `ruff format --check` | pass |
| `agrinexus series` | ok, 121 series |
| `agrinexus release --fixtures` | written, 18 observations (3 derived), 0 errors; `derived_check` 3, 0 mismatches |
| `agrinexus release --config config/releases/2026-12-agri-fs-5.yaml` | written, 0 errors, see above |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 385 passed |
| `npm run e2e` | 36/36 (new: derived label with axe) |
| `npm run build`, `size`, `check:dist` | shell 102.4 KiB gzip (budget 500 KiB); 14 files, all on the allowlist |
| Mutation checks | 4: share factor, yield factor, and check tolerance caught at once; outlier limit 3.5 survived, a test added, then caught |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them), and `npm run perf` on `-5` (M2-12 re-measures; the derived series add shards, not shell code). The build rejects a release only after writing shards, so a refused derived series cost a 44-minute run; an early stop on errors could be added later.

## M2-05 JME through UNICEF SDMX (done)

Requirements: R-DATA-01 to R-DATA-03, R-DATA-10, R-STAT-01; parity P-FS-05, P-PL-03; licence L-07. Decisions D-43 to D-47. Contracts unchanged (1.5.0).

- **Documentation read:** data.unicef.org (UNICEF's API documentation and terms) answers automated reads with a bot challenge, also after the owner added it to the environment on 10 December 2026 (OD-02). The API's own structure message was read instead (`dataflow/UNICEF/NUTRITION/1.0?references=all`, SDMX-JSON): 8 key dimensions, REPORTING_LVL an attribute, 39 `CL_OBS_STATUS` codes. Zero Hunger's 9-position key was wrong, and the server pads or ignores a wrong key without error.
- **Adapter (D-43):** `pipeline/src/agrinexus/unicef.py`, `agrinexus fetch unicef_jme [--input DIR]`. One data query built from `config/sources.yaml` plus the structure message. Dimension order and requested codes are checked against the structure, the CSV header against the 31 registered columns, every row against the requested codes; otherwise quarantined. Receipts, offline registration (no retrieval time, so no real release), and `latest` as for FAOSTAT.
- **What the file holds** (retrieved 2026-12-10, SHA-256 `abb30fa9d706…`, 19.3 MB, 50,092 rows): modelled stunting and overweight annual 2000–2024 with an empty status on every row and model bounds on country rows; wasting from surveys 1983–2024 as `YYYY` or `YYYY-MM`, status RA, RP, ER, or AD, with bounds on 769 of 1,178 country totals; 56 totals with `DATA_SOURCE_PRIORITY` 0.
- **Harmonisation (`jme.py`, D-44 to D-46):** totals only; RA, RP, ER observed, AD estimated, any other code an error; an empty status only in the two series whose register entry says it means modelled; wasting periods `survey-2021-10` (frequency `survey`, policy `survey_fieldwork`), never annual ids; bounds typed `model_bounds` or `confidence_interval`, level null; countries by ISO3 to M49 through Natural Earth (all 164 map); the global aggregate to FAOSTAT World only.
- **Series register:** `config/series/unicef-jme.yaml`, three rates with aliases `food_security.stunting_rate`, `overweight_rate`, `wasting_rate`. 210250 (stunted children, millions) stays a FAOSTAT series (OV-18). `series --verify` checks them against the fetched file.
- **Reconciliation:** an independent `csv` reader of the JME file (its own reading of totals, preferred surveys, areas, periods, and bounds) compares the sample and counts the rows.
- **ZHE golden cases** (`pipeline/tests/test_goldens_jme.py`, audit §12): all six match through the register and harmoniser: World stunting 2024 23.2250 (modelled); Burkina Faso stunting 19.5408 (18.13–21.04) and wasting October 2021 survey 9.3434 (8.63–10.10, RA); Uganda 23.4973; Brazil 8.8894; India 32.9066. The test needs the fetched file (pinned by SHA-256) and skips without it, so CI skips it; it ran here.
- **Release `2026-12-agri-fs-4`** (`config/releases/2026-12-agri-fs-4.yaml`) replaces `-3`: the same nine FAOSTAT domains and editions plus the three JME series. Built in this sandbox only; nothing is published.

  | Count | Value |
  |---|---|
  | Series | 118 (115 FAOSTAT, 3 JME) |
  | Areas, periods | 331, 634 (87 more: survey years and months) |
  | Observations | 1,047,625: 9,297 more than `-3` (stunting 4,075, overweight 4,100, wasting 1,122) |
  | By status | observed 524,546; estimated 396,172; imputed 97,636; modelled 8,175; missing 6,909; not applicable 6,501; censored 4,082; suppressed 3,599; provisional 5 |
  | JME skipped, counted | disaggregated 31,589; UNICEF regional groupings 9,150; not preferred surveys 56 |
  | Build | 1,327 s; 0 errors; warnings: 25 area labels differ between domains, as in `-3` |
  | `verify_release` | no problems |

- **Reconciliation:** 1,411 of 1,047,625 observations sampled and re-read, 0 mismatches; row counts match. New strata `status_modelled` (86 of 8,175), `period_survey_year` (123 of 1,069), `period_survey_month` (25 of 53).
- **Source record:** edition "not stated by the API; retrieved 2026-12-10", checksum, query URL, licence "Owner permission (OD-01); UNICEF terms of use not yet verified", and the JME citation (D-47).

| Check (Linux sandbox, Node 22.23, Python 3.12) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 507 passed (44 new: adapter 11, harmonisation, periods and reconciliation 26, JME goldens 7) |
| `ruff check`, `ruff format --check` | pass |
| `agrinexus series`, `series --verify` | 121 series, 118 release-ready, 3 held (OEA); 121 verified, 0 problems |
| `agrinexus release --fixtures` | written, 15 observations, 0 errors |
| `agrinexus release --config config/releases/2026-12-agri-fs-4.yaml` | written, 0 errors, reconciliation 0 mismatches |
| `npm run typecheck`, `lint`, `schemas:check` | pass |
| `npm test` | 381 passed |
| `npm run e2e` | 34/34 |
| `npm run build`, `size`, `check:dist` | shell 102.0 KiB gzip (budget 500 KiB); 14 files, all on the allowlist |
| Mutation checks | 7, each caught: unknown status defaulted, priority 0 kept, empty survey status accepted, survey month as annual id, reconciler reading the value as a bound, dimension-order check removed, one-sided bounds accepted |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them), and `npm run perf` (no app change; M2-12 re-measures). The app does not yet show JME; labels for model bounds and confidence intervals come in M2-08.

## M2-04 Uncertainty and supplements (done)

Requirements: R-DATA-05, R-STAT-01; parity P-FS-02 to P-FS-04. Decisions D-40 to D-42. Contracts **1.5.0** (additive: `bound_qualifiers`).

- **This session ran on the owner's Windows machine**, not the Linux sandbox: a fresh checkout with no fetched data, so all nine domains and the boundaries were fetched again (same editions as M2-03; QCL `c5835418…6853` as in M1-09). Windows Application Control blocks the `agrinexus.exe` and `pytest.exe` launchers that uv creates, so commands ran as `uv run --project pipeline python -m agrinexus.cli …` and `python -m pytest`.
- **Bounds (D-40):** `pipeline/src/agrinexus/harmonise.py` attaches each FIES bound row (61211/61212 for percentages, 61321/61322 for numbers) to the value row of the same area, period, and dimensions. A bound row is never an observation. Errors: a bound with no value row (`bound_without_value`), a value row missing a bound row, one side empty, a different unit or flag, bounds for an empty value, and bounds out of order. All three cells empty (flags O and Q): no interval is published.
- **What the FS 2026-11-23 archive holds** (inspected here): 19,680 FIES triples, every one complete, flags always equal across a triple, none out of order. 11,782 + 400 are all numbers; 6,477 are all empty (O and Q); 1,021 have a censored bound (`<0.5`, `<0.1`).
- **Censored bounds (D-41):** the contract could not hold `<0.5` as a bound. Contracts 1.5.0 add an optional `bound_qualifiers` to observations (`{lower, upper}`, each a qualifier or null) and to shards (`[row index, side, comparator, bound]`, so the fixed shard columns stay). The censored side is null in `lower_bound`/`upper_bound`; no number is invented. The app reads them (`boundQualifiersByRow`, `expandShardRow`) and the observation CSV writes `<0.5` in the bound column.
- **Confidence level (D-42):** neither FAOSTAT's element label ("Confidence interval: Lower bound", also in the French list) nor the SDG 2.1.2 metadata (last updated 2024-07-29) states a level. The plan's `ci95` is published as `confidence_interval` with `level: null`. ZHE's "95% CI" had no cited source. See Owner actions.
- **A bound never appears without its type:** `series_defs` refuses bounds without a matching `uncertainty_type` and a type without bounds; the schema and `expandShardRow` refuse bounds without a type, a null side without its qualifier, and a side with both.
- **Reconciliation:** the independent `csv` reader now reads the bound rows itself, compares both bounds (number, or qualifier for a censored cell) and the presence of an interval on every sampled bounded observation, and counts two bound rows per published bounded observation. New strata `bounds` and `bounds_censored`.
- **Supplements:** the four FIES-by-sex series (210091F/M, 210401F/M) and the four totals are release-ready, each its own series. The CAHD food-group costs (70070 to 70120) were already their own series, released since M2-02.
- **ZHE golden cases** (`pipeline/tests/test_goldens_fies.py`, audit §12, same FS edition 2026-11-23): all match through the register and harmoniser, bounds included: World 26.8 (26.3–27.3) and 2,185.7 million; Burkina Faso 41.2 (38.7–43.8); Uganda 51.6; Italy 1.7 (A); Brazil 9.6 (A); India suppressed (Q), with no interval. The test needs the fetched FS archive and skips without it, so CI skips it; it ran here.
- **Fixture release:** FS fixture gains bound rows (an empty pair under a suppressed value, and `<0.5` / `1.4` around 0.9), so the fixture release has 15 observations (was 14) and one shard with `bound_qualifiers`.
- **Also fixed:** `scripts/check-dist.mjs` never ran on Windows (its main-module test compared `file:///C:/…` with `file://C:\…`) and exited 0 without checking anything. Now `pathToFileURL`; CI on Linux was not affected.

- **Release `2026-12-agri-fs-3`** (`config/releases/2026-12-agri-fs-3.yaml`) replaces `-2`: the same nine domains and editions plus the eight FIES series, at contracts 1.5.0. Built on this machine only; nothing is published.

  | Count | Value |
  |---|---|
  | Series | 115 (QCL 61, FS 17, RL 12, CAHD 9, WCAD 6, RFN 4, OA 2, RP 2, CP 2) |
  | Areas, periods | 331, 547 |
  | Observations | 1,038,328: 19,680 more than `-2`, one per FIES triple |
  | By status | observed 523,587; estimated 396,009; imputed 97,636; missing 6,909; not applicable 6,501; censored 4,082; suppressed 3,599; provisional 5 |
  | With an interval | 13,203, of which 1,021 have a censored bound (matches the archive inspection) |
  | Files | 676, 166.5 MB raw, 12.6 MB at gzip level 9 (each file compressed alone) |
  | Build | 1,088 s on this machine; 0 errors; warnings: 25 area labels differ between domains, as in `-2` |
  | `verify_release` | no problems |

- **Reconciliation:** 1,193 of 1,038,328 observations sampled and re-read from the source ZIPs, 0 mismatches; row counts and bound-row counts match. Strata `bounds` 68 sampled of 13,203 and `bounds_censored` 33 of 1,021; FS 246 of 65,069.
- **Found by the first build:** the manifest contract allows lower-case file paths only, and the by-sex series have upper-case item codes (`210091F`). The build was refused before writing anything. Shard paths now use the lower-cased series id, and two ids differing only by case are refused (`shard_path_collision`); the series id keeps its case in every record.

| Check (on Windows 11, Node 24.18, Python 3.12.13) | Result |
|---|---|
| `uv run --project pipeline python -m pytest pipeline` | 459 passed, 1 failed: `test_offline_import_refuses_symlinks_and_missing_files` (Windows needs a privilege to create symlinks; fails the same way on `main` here). 35 new: bounds 27, FIES goldens 8 |
| `ruff check`, `ruff format --check` | pass |
| `agrinexus series`, `series --verify --domain FS` | 118 series, 115 release-ready, 3 held (OEA); FS: 17 series, 0 problems |
| `agrinexus release --fixtures` | written, 15 observations, 0 errors |
| `agrinexus release --config config/releases/2026-12-agri-fs-3.yaml` | written, 0 errors, reconciliation 0 mismatches (second build; the first was refused, see above) |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass; generated types up to date |
| `npm test` | 370 passed, 10 skipped; `tests/unit/dev-data.test.ts` fails to load (symlink privilege, same on `main` here). New: 20 shard/bound, 3 data client, 1 CSV, 7 contract fixtures |
| `npm run e2e` | 34/34, of which 7 passed on retry. Run with the installed Chromium 1228 (`PW_CHROMIUM_PATH`), not Playwright's pinned build 1255, which is not installed here, and with the e2e setup calling `python -m agrinexus.cli` (local edit, not committed, because the launcher is blocked). CI runs it as written |
| `npm run build`, `npm run size`, `npm run check:dist` | built; shell 102.0 KiB gzip (budget 500 KiB); 14 files, all on the allowlist |
| Mutation checks | 9 mutations, each caught: half-bound check, leftover bound rows, censored bound as its number, reconciler bound count, reconciler bound comparison, order check, TS bounds without type, loader dropping qualifiers, CSV writing a number |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them), and `npm run perf` (no app change on the first-map path; M2-12 re-measures).

## M2-03 Statistical integrity in the pipeline (done)

Requirements: R-DATA-10 to R-DATA-12, R-STAT-01, R-STAT-04. Decisions D-36 to D-39. Contracts 1.4.0 (additive: `Series.display_units`).

- **Value statuses:** `fixtures/statistics/value-status-cases.json` (synthetic, refused by the publish allowlist) holds one case each for zero, missing, suppressed, censored, estimated, provisional, imputed, and not applicable. The same cases are read by `pipeline/tests/test_statistics.py` and `tests/unit/core/statistics-rules.test.ts`, so the pipeline and the app agree on them.
- **Units (D-37):** `config/units.yaml` v2 gives every unit a base, a multiplier, and a kind (`config/units.schema.json`). Display conversions are exact fractions, applied for display only; the raw unit stays on every observation. A series shows its alternatives as `display_units`.
- **Aggregation guard (D-38):** `pipeline/src/agrinexus/aggregate.py` and `src/core/statistics/aggregate.ts` refuse to sum rates or indices, to add a country to its own region, to count a member twice, and to treat a missing value or weight as zero. A register entry that asks to sum a non-additive kind stops the register from loading.
- **Layouts and periods (D-36):** OEA's indicator, sex, and source columns; WCAD census rounds (`census-1996`, `census-1985-86`, `census-2004-2008`); CP months (`2024-03`). The series key now includes fixed dimensions, and the independent reconciliation reader reads each layout itself.
- **Projections (D-39):** a series may carry a verified `period_limit`. With population.un.org reachable (owner approval, this session), the OA limits were read from the UN reports: total population estimates end in 2023 (World Population Prospects 2024, Figure 1.3) and rural population estimates in 2018 (World Urbanization Prospects 2018 report). Later rows are skipped and counted. The reconciliation reader drops them on its own reading, and its count must equal the build's.
- **Held:** OEA employment (3 series). ilostat.ilo.org answers automated reads with a bot challenge (HTTP 403), so the year ILO projections start could not be read; see Owner actions.
- **Release `2026-12-agri-fs-2`** (`config/releases/2026-12-agri-fs-2.yaml`) replaces `-1`. It was built from nine FAOSTAT domains with Natural Earth boundaries, has 0 errors, and was built in this sandbox only; nothing is published.

  | Count | Value |
  |---|---|
  | Series | 107 (QCL 61, RL 12, FS 9, CAHD 9, WCAD 6, RFN 4, OA 2, RP 2, CP 2) |
  | Areas | 331 |
  | Periods | 547 (annual, three-year windows, census rounds, and months) |
  | Observations | 1,018,648 |
  | By status | observed 523,176; estimated 383,813; imputed 97,636; not applicable 6,501; censored 3,486; missing 2,417; suppressed 1,614; provisional 5 |
  | Skipped as projections | 29,109 OA rows (total population after 2023, rural after 2018) |
  | Files | 660, 163 MB raw, 13.3 MB gzip; largest is the CP food price index, 2010–2019 (3.96 MB raw, 314 KB gzip) |
  | Build | 1,226 s (4-core sandbox) |

- **Reconciliation:** 1,140 of 1,018,648 observations were sampled and re-read from the source ZIPs, with 0 mismatches; the row counts match. Sampled per domain: QCL 383, FS 179, CP 125, RL 124, WCAD 115, OA 68, RFN 67, CAHD 49, RP 30. Census rounds 115, months 125, multi-year windows 154.
- **Warnings:** 25 area labels differ between domains (14 in `-1`); the newest edition's label is used, as in M2-02.
- **Found and fixed during the build:** the first OA build was refused for want of an L-03 citation (added, naming the UN Population Division as the source of the estimates). The second was rejected by the reconciler, which still counted the skipped projection rows; it now excludes them itself and cross-checks the count.
- **For M2-12:** the CP monthly shards are the largest so far (one decade of twelve months for about 200 areas). No shard-size budget exists; the cold-load budget is what counts, and the CP series are not yet shown in the app.
- **App:** unchanged screens. The core gains `periodMismatch`, `pairByPeriod`, `aggregate`, and display-unit conversion for later modules.

| Check (in this sandbox) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 418/418 (50 new: layouts, census and monthly periods, dimensions, value statuses, units, aggregation guard, period limits, and the reconciler's projection count) |
| `ruff check`, `ruff format --check` | pass |
| `agrinexus series` | 118 series, 107 release-ready, 3 held (OEA) |
| `agrinexus release --fixtures` | written, 0 errors |
| `agrinexus release --config config/releases/2026-12-agri-fs-2.yaml` | written, 0 errors, reconciliation 0 mismatches |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass; generated types up to date |
| `npm test` | 29 files, 354/354 |
| `npm run e2e -- --trace off` | 34/34 |
| `npm run build`, `npm run size`, `npm run check:dist` | built; shell 101.5 KiB gzip (budget 500 KiB); 14 files, all on the allowlist |
| `npm run perf` (mid-tier, 3 runs, `2026-12-agri-fs-2`) | all four budgets pass: cold p95 4.79 s, filter p95 171 ms, first-map bytes 439.8 KiB, shell 102.7 KiB |

Not run here: `npm audit` and `pip-audit` (no dependency changed; CI runs them on the PR).

## M2-02 Multi-domain release (done)

Requirements: R-DATA-01 to R-DATA-03, R-DATA-05 to R-DATA-07, R-REL-01, R-REL-04. Decisions D-33, D-34, D-35.

- **Release `2026-12-agri-fs-1`** (`config/releases/2026-12-agri-fs-1.yaml`) was built from six FAOSTAT domains with Natural Earth boundaries. It has 0 errors and passes `verify_release`. It was built in this sandbox only; nothing is published.

  | Count | Value |
  |---|---|
  | Series | 97 (QCL 61, RL 12, FS 9, CAHD 9, RFN 4, RP 2) |
  | Areas | 328, one table across the six domains |
  | Periods | 89 (annual and three-year windows) |
  | Observations | 854,276 |
  | By status | observed 432,829; estimated 321,716; imputed 85,768; not applicable 6,501; censored 3,486; missing 2,357; suppressed 1,614; provisional 5 |
  | Shards | 580, 135 MB raw, 10.8 MB gzip; largest 429 KB raw, 35 KB gzip |
  | Build | 1,013 s, peak memory 2.9 GB (4-core sandbox) |

- **Reconciliation:** 929 of 854,276 observations were sampled and re-read from the source ZIPs, with 0 mismatches. The row counts match. Every domain, flag, and period type now has its own stratum. Sampled per domain: QCL 415, RL 152, FS 200, RFN 73, CAHD 48, RP 41. Multi-year observations: 172 sampled.
- **One area table (D-33):** areas are joined on the FAOSTAT area code. There were no M49 conflicts. 14 label differences are warnings, and in each the newest edition's label is used. Examples:
  - 148 "Naoero" from FS replaces "Nauru".
  - "Tchécoslovaquie" from RL replaces the truncated "Tchécoslovaq".
  - CAHD's French list labels 5859 "Pays à revenu moyen", although its English label is "Lower-middle-income economies". It also gives English text for 9010 and 9011. FS, which is newer, has the correct French. This supports the newest-edition rule, and it is also why every difference is listed.
- **RFN regional M49 variants** such as `'002.03` ("excluding intra-trade") are now read verbatim, and allowed only on aggregates. The RFN French label fetch used to stop on them.
- **Series wording from the register:**
  - Units come from `config/units.yaml` (D-34).
  - Definitions come from one template per domain, filled from FAOSTAT's EN/FR code lists (D-35). No per-series definition is hand-typed.
  - A release-ready series without a definition or a known unit stops the register from loading.
- **Left out, with the task that brings each in:**
  - FIES series with confidence-interval bounds: M2-04.
  - OA population (projections to 2050 and 2100): M2-03.
  - OEA employment (sex and source dimensions): M2-03.
  - WCAD census rounds and CP monthly prices (periods): M2-03.
- **Performance (not an M2-02 gate; recorded for M2-12):** on the mid-tier profile, the cold time to a usable map is p50 4.74 s and p95 **5.27 s, over the 5 s budget**. The cereal release measured 4.41 s in the same session. The cause is the manifest, which lists all 587 files (41 KiB gzip) and loads before any shard. Details are in `docs/PERFORMANCE.md`. The budget is unchanged; M2-12 re-measures it and needs an ADR if it still fails.
- **App:** unchanged. The agriculture module still shows QCL series only; the indicator view for any series is M2-07.

| Check (in this sandbox) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 368/368 (11 new: merged areas, M49 variants, units, templates, readiness, strata, and a two-domain real release on synthetic fixtures) |
| `ruff check`, `ruff format --check` | pass |
| `agrinexus series` | 118 series, 97 release-ready |
| `agrinexus release --fixtures` | written; differs from `main` only in the FS fixture's source release id (three items added to its code list, which its data already used) |
| `agrinexus release --config config/releases/2026-12-agri-fs-1.yaml` | written, 0 errors, reconciliation 0 mismatches |
| Cereal release rebuild | data and catalogue files identical; only the build time and commit differ |
| `npm run build`, `npm run perf` (mid-tier, 3 runs) | built; cold p95 5.27 s (fail), filter p95 241 ms (pass), first-map bytes 425.5 KiB (pass) |

Not run here: `npm test`, e2e, and the audits. This task changed no TypeScript, schema, or npm dependency, and CI runs them on the PR.

## M2-01 Series register and identity (done, merged)

Requirements: R-DATA-06, R-DATA-08, R-DATA-09, R-GATE uniqueness. Decisions D-31, D-32.

- **Register:** `config/series/` holds 118 canonical series in ten files, one per FAOSTAT domain, with a JSON schema in `config/series.schema.json`. The series by domain:

  | Domain | Series |
  |---|---|
  | QCL | 61 (17 crops × production, area, yield; 7 livestock stocks; 3 livestock products) |
  | RL | 12 |
  | FS | 17, including the FIES breakdown by sex |
  | CAHD | 9 |
  | OA | 2 |
  | OEA | 3 |
  | RFN | 4 |
  | RP | 2 |
  | WCAD | 6 |
  | CP | 2 |

- **Mappings:** the register carries 122 thematic aliases and 127 AgriWorld and Zero Hunger identifiers, each pointing at one series. AgriWorld's trade (TCL) and emissions (GT) series stay for M3 and M4, the three UNICEF JME rates for M2-05, and the derived series for M2-06.
- **Identity rules** (`pipeline/src/agrinexus/series.py`): each `series_id` is derived from its codes and fixed dimensions. There are no duplicate ids or identities. An alias names exactly one series and is never a series id. Each upstream identifier is replaced exactly once. Overlap references and domains must exist. A release block cannot override identity fields. Every breach is listed, and nothing loads until all are fixed.
- **Releases select, never define:** the real release config now lists `faostat.qcl.1717.5510`, and its wording lives in the register. Rebuilding `2026-12-qcl-cereals-1` from the register gives the same data and catalogue files; only the manifest's build time and commit differ. Series with dimensions or bounds are refused until M2-02 and M2-04 carry them.
- **Verified against the archives** (`agrinexus series --verify`, report `docs/registry/2026-12-10-verification.json`): all 118 series were checked against the fetched archives, with 0 problems. Each was checked for:
  - code-list entries for its item and element
  - a single unit equal to the registered one
  - period strings of the registered kind
  - bound rows on every value row
  - no unregistered key column (sex, source) varying inside a series

  On this evidence the overlap rows OV-01 to OV-03, OV-05 to OV-07, OV-09 to OV-15, and OV-21 move to `verified`, and OV-18 is verified on its FAOSTAT side.
- **Fetched and inspected (D-32):** RL, OA, OEA, RFN, RP, WCAD, and CP. FS and CAHD were already reviewed and were refetched.

Found in the data (verified, for later tasks):
- OA runs to 2100 for total population and to 2050 for rural population, with no flag marking projections. The period policy is set in M2-03.
- OEA has total, male, and female rows and several sources, so its series fix sex = 1 and the source (3043, or 3047 for value added).
- WCAD census years are written as `1996`, `1985/86`, or `2004-2008`. Items 270051 and 2700510 share the label "Civil holders; female", which shows again why joins use codes.
- CP 23013 has an empty Unit (the index is 2015 = 100).
- The CAHD food-group costs cover 2021 only (174 rows).
- FS protein and fat supply end at 2021-2023, and cereal import dependency ends at 2022-2024.

| Check (in this sandbox) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 357/357 (29 new in `test_series.py`; harmonise, reconcile, registry, faostat, and workflow tests updated) |
| `ruff check`, `ruff format --check` | pass |
| `agrinexus series`, `agrinexus series --verify` | 118 series, 0 problems |
| `agrinexus release --fixtures` | written, unchanged |
| Real release rebuild | data and catalogue files identical to the M1-11 build |
| `npm test` | 336/336 (no TypeScript change) |

Not run here: e2e, build, and the audits. This task changed no TypeScript, schema, or npm dependency, and CI runs them on the PR.

## M1-11 Budgets, boundary format, and map keyboard access (done, merged)

Requirements: R-PERF (BUILD_BRIEF 9.1), R-UX-06 (WCAG 2.1.1, 2.4.7, 4.1.3), R-STAT-05, R-DATA-05. Decisions D-27 to D-30; ADR 0004.

- **Performance profiles:** `npm run perf` (`scripts/perf.mjs`, helpers in `scripts/perf/stats.mjs`) serves `dist/` and a release as GitHub Pages does and records, per profile, cold and warm time to a usable map, the interactive map's own time, filter response on both maps, transferred bytes by class, CPU, and heap, with p50 and p95 and budget verdicts. CI runs it once on the fixture release after e2e. Results and method: `docs/PERFORMANCE.md`; raw report `docs/perf/2026-12-10-m1-11.json`.
- **Measured first, then fixed.** The M1-09 code missed the time budget: 6.8 s cold on the mid-tier profile against 5 s. Changes:
  - Boundaries are TopoJSON (ADR 0004, contracts **1.3.0**, additive). There is a pipeline encoder (`agrinexus.topology`) and a browser decoder (`src/core/contracts/topology.ts`); the grid comes from the data, so no position changes. The real file went from 428.3 KiB to 176.9 KiB transferred.
  - The boundary file is fetched alongside its catalogue record.
  - The simple map projects with less work: no adaptive resampling, the frame fitted to the globe outline, and one decimal in path data.
  - The interactive map sets area colours as feature state and sets filters only when they change.
  - Name sorting reuses one collator per language.
  - Shard order (D-28): with the fixed scale (default) the map waits for every shard, because its classes come from every year. The unit tests caught an early version that coloured from the newest shard alone. With "this year only", the newest shard comes first and the older decades wait for the boundaries; the trend, series download, and metadata wait for every shard.
- **Map keyboard access (D-29):** both renderers are one tab stop with `role="application"`. Arrow keys move to the nearest area in that direction; Page Up and Page Down go through every area; Home and End jump to the ends; Enter or Space selects; Escape leaves. A dashed outline on a halo marks the focused area, and its name and value are written under the map and announced. On the interactive map, Shift with an arrow pans and + and − zoom. Logic: `src/geo/keyboard.ts` (pure) and `useAreaKeyboard.ts`; help text in EN and FR.
- **Release rebuilt:** `2026-12-qcl-cereals-1` with contracts 1.3.0: 12,941 observations, 0 errors, 0 warnings, reconciliation passed. The local M1-09 copy was deleted first (never published; the builder refuses different content under one id).

| Budget (mid-tier profile, 10 runs) | Target | Result |
|---|---|---|
| Initial shell, compressed | ≤ 500 KiB | 102.7 KiB |
| First map data + boundaries, compressed | ≤ 3 MiB | 379.2 KiB |
| Time to usable map, cold | ≤ 5 s | p50 4.60 s, p95 4.80 s |
| Filter response, cached | < 300 ms | p95 266 ms (interactive), 171 ms (simple) |
| Deployed artefact | < 750 MB | 9.5 MB `dist/` + 2.9 MB release |

| Check (in this sandbox) | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `npm test` | 335/335 (keyboard, topology, newest-first loading, geometry, perf helpers) |
| `npm run e2e` | 34/34 (17 tests on desktop and at 360 px), including keyboard-only use of both maps with axe |
| `uv run --project pipeline pytest pipeline`, `ruff check`, `ruff format --check` | 324/324 (4 new topology tests; workflow guard extended), pass |
| `npm run build && npm run size`, `npm run check:dist` | 101.5 KiB shell at gzip level 9 (102.7 KiB as served in the profile), 14 files on the allowlist |
| `npm audit --audit-level=moderate`, `pip-audit --skip-editable` | 0 vulnerabilities, pass |
| `npm run perf` on the real release | all budgets pass (table above) |
| Real release in the built app (Chromium) | interactive and simple maps, light and dark, keyboard focus checked by screenshot; one console error, the missing favicon (404) |

Not done here:

- A screen-reader pass (NVDA, VoiceOver) of the keyboard map; the behaviour is covered by unit and e2e tests and axe only. R-UX-06 asks for a recorded manual review before conformance is claimed.
- A physical phone, HTTP/2 (GitHub Pages), and slow or offline connections (see `docs/PERFORMANCE.md`, "Limits").
- The time budget passes with about 0.2 s of margin at p95; M2's larger catalogues need a re-measure.

## M1-10 CI (done, merged)

Requirements: R-CI (BUILD_BRIEF 10.1 `ci.yml`), R-SEC-03, R-REL-05, R-UX-06 (axe in CI), R-PERF (size budget). Decision D-26.

- **`.github/workflows/ci.yml`** runs on every pull request, on pushes to `main`, and on manual dispatch. It holds no credentials: the token is `contents: read`, there are no secrets and no `pull_request_target`, and checkouts keep no credentials. Superseded PR runs are cancelled. Three parallel jobs on `ubuntu-24.04`:
  - **web** (Node from `.nvmrc`, 24): `npm ci`, `npm audit --audit-level=moderate`, typecheck, lint, `schemas:check`, unit tests, production build, size budget, `check:dist`.
  - **pipeline** (uv 0.11.32, Python 3.12): `uv sync --locked`, `ruff check`, `ruff format --check`, pytest, `pip-audit --skip-editable`, and a fixture release build.
  - **e2e**: Playwright's own Chromium (`PW_USE_BUNDLED=1`) and `npm run e2e`, which builds the fixture release with the pipeline first, on desktop and at 360 px with axe. A failed run keeps the Playwright report for 7 days.
- **Actions pinned by commit SHA**, resolved from each action's published tags with `git ls-remote` (lightweight tags, so the hash is the commit): `actions/checkout` v7.0.1 `3d3c42e5…`, `actions/setup-node` v7.2.0 `8fccf151…`, `astral-sh/setup-uv` v10.4.2 `36300bab…`, `actions/upload-artifact` v7.0.2 `cf430e03…`. Input names were checked against each action's `action.yml` at that commit, except `actions/checkout`, whose repository this session was not allowed to clone; it uses only `persist-credentials`.
- **`.github/dependabot.yml`**: monthly, grouped updates for actions (SHA and version comment), npm, and uv.
- **`pipeline/tests/test_workflows.py`** (10 tests) guards the workflow: SHA pins with version comments, a read-only token, no secrets or `pull_request_target`, no persisted credentials, Node and Python matching `.nvmrc` and `pyproject.toml`, every check in CLAUDE.md "Commands" run, and Playwright's Chromium installed before e2e. Eight deliberate breakages of the workflow were each caught.
- **Repository settings read (not changed):** the repository is public; secret scanning and push protection are on.
- `CLAUDE.md` "Commands" now lists `schemas:check`, `npm audit`, `ruff format --check`, and `pip-audit --skip-editable`, and names the workflow.

| Check (in this sandbox) | Result |
|---|---|
| `uv run --project pipeline pytest pipeline` | 320/320 (10 new) |
| `ruff check`, `ruff format --check` | pass, 34 files formatted |
| `uv sync --locked --project pipeline`, `pip-audit --skip-editable`, `npm audit --audit-level=moderate` | pass, no known vulnerabilities |
| `agrinexus release --fixtures --out <tmp>` | written |
| Workflow on GitHub, first run (`787b5f8`) | web and e2e pass; pipeline failed: 4 tests could not find `config/releases/2026-12-qcl-cereals-1.yaml` |
| Workflow on GitHub, run 48565157908 (`85cf835`) | web, pipeline, and e2e all pass |

- **Bug found by the first run:** `.gitignore` held `releases/`, which also matched `config/releases/`, so the M1-09 release config was never committed (it existed only in the sandbox). The pattern is now `/releases/` and the config is tracked.

Not checked here: `actionlint` (downloading it was not permitted in this session), and the runner-only steps (`setup-node`, `setup-uv`, `playwright install --with-deps`). The run on GitHub is the evidence for those.

## M1-09 part B: agriculture map, trend, table, and exports (done)

Requirements: R-MOD-01, R-UX-01, R-UX-06, R-STAT-05, R-DATA-10, R-EXP-01, R-EXP-02, R-UX-04, R-UX-05, R-REL-05, R-PERF; parity P-SH-01, P-SH-02, P-SH-03, P-SH-04, P-SH-12, P-AG-01. Decisions D-24 and D-25.

- **`src/data`:** `loadGeometry` and `DataClient.geometry()` load `catalogue/geometries.json` and the boundary file, both hash-checked against the manifest. The load is shared, once per release, and a failed load is retried. Guards: each feature matches the feature mapping (same geography and treatment), only features with values name a geography, the geography exists, and rings are finite. `useGeometry` hook.
- **`src/geo`:**
  - Palette: five blue classes, with a dark-mode ramp running the other way. No data is plain grey; a value reported without a number is grey with a 45° hatch; a disputed area is grey with a 135° hatch (D-24).
  - `GeoMap` chooser: MapLibre GL JS 6 (lazy) where WebGL works; d3-geo SVG in Equal Earth otherwise, on failure, or on request ("Simple map").
  - MapLibre map: background-only style, no tiles, fonts, or other requests; hatch images built as raw RGBA; the worker shipped as a same-origin asset; WebGL context-loss rebuild; zoom buttons in the interface language.
  - SVG map: rewinds rings for d3's spherical winding; disputed shapes are drawn last.
  - Legend with ranges, no data, and the hatched states; hover tooltips; boundary attribution, disclaimer, and notes. Aggregates are never drawn, and areas with values but no polygon are listed under the map.
- **`src/ui`:** lazy ECharts 6 line chart (tree-shaken, SVG renderer, tooltip text escaped; gaps for years without a number), the table styles, and a download helper.
- **`src/features/agriculture`** (lazy; view state and updater as props, D-18):
  - Pure model: series choice (link, then `faostat.qcl.1717.5510`, then first QCL series), years with numbers for areas, fixed or per-year classes, fills, table order (largest first, values without a number last, aggregates on request), trend, and unmapped areas.
  - Indicator and year selects plus colour-class choice, all in the link. A linked year without values is named and the latest is shown.
  - Exports: the shown year and all years as the observation CSV, and a metadata JSON with release id, manifest hash, series definition and citation, sources with licences, boundary attribution and disclaimer, and both disclaimers. File names carry `_SYNTHETIC` for synthetic releases.
- **Shell:** the agriculture module is lazy loaded, a synthetic-data warning shows on module pages, and the release panel names sources readably ("FAOSTAT QCL", "Natural Earth boundaries (countries)").
- **Fixture release:** synthetic boundary boxes (`fixtures/release/boundaries-*.geojson`, `fixtures/release/geography.yaml`), built through the same `geometry_for` path as real releases.
- **Fixes found while checking:** MapLibre rejected the placeholder filter `['==', 1, 0]` as a legacy filter; with no selection the outline matched every feature without a geography; MapLibre 6 builds its worker URL at run time, so the worker was missing from the build; the whole world did not fit at 360 px until `minZoom` went below 0. French typography in `config/geography.yaml` was also corrected (’ and a narrow no-break space before ;).

| Check | Result |
|---|---|
| `npm test` | 312/312 (new: geometry guards and client 11, agriculture model 11, agriculture module 9, geo 8, readable source names 1) |
| `npm run e2e` | 30/30 on desktop and 360 px: map, legend, table, trend, downloads, French, interactive map with WebGL, axe with no violations on each page, and only manifest-listed files requested |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check` | pass |
| `uv run --project pipeline pytest`, `ruff check` | 310/310, pass |
| `npm run build && npm run size` | initial shell 100.0 KiB gzip (budget 500). Lazy: agriculture 16 KiB, MapLibre 287 KiB, its worker 147 KiB, ECharts 165 KiB |
| `npm run check:dist` | pass (14 files; `assets/maplibre-gl-worker-*.mjs` added to the allowlist) |
| `npm audit` | 0 vulnerabilities after adding maplibre-gl 6.21.0, d3-geo 3.1.2, echarts 6.1.0 |
| Real release rebuilt with this code | `2026-12-qcl-cereals-1`: 12,941 observations, 0 errors, 0 warnings |
| Real release in the built app (Chromium) | interactive and simple maps, French, dark mode, and 360 px checked by screenshot; 0 console errors |

Not done here:

- ~~Keyboard selection on the map itself~~: done in M1-11 (D-29).
- The camera is not written to the link yet (`camera` in the view state is unused).
- The MapLibre zoom control keeps its light style in dark mode.
- Observations without a number in any year (for example millet in the fixture) show "no values" with no table; listing them is for M2.


## M1-09 part A: first real release, geography crosswalk, boundaries, reconciliation (done)

Requirements: R-GOAL-03, R-GATE (reconciliation), R-DATA-02, R-DATA-05, R-DATA-07, R-STAT-05, R-I18N; parity P-PL-04, P-PL-05, P-AG-01 (data side).

- **Live fetches (10 December 2026):**
  - QCL bulk archive: 33,921,825 bytes, SHA-256 `c5835418…6853`, edition 2025-12-31, 4,209,110 rows.
  - QCL French code lists, read by range requests: 84,130 bytes of the 34,228,386-byte French archive, pinned by ETag.
  - Natural Earth v5.1.2 50m countries (`3e458fc0…fdeb`) and breakaway/disputed areas (`e91f0f95…e01`), from the v5.1.2 tag on GitHub.
- **New pipeline modules:**
  - `remote_zip` (port of AgriWorld `acquisition/remote_zip.py`). Range reads through `Http`, with ETag pinning, member and transfer caps, and CRC checks.
  - `labels`: English and French code lists, the display form of labels (D-21), and a per-build check against the data file.
  - `geography` (port of AgriWorld `classify_area` and `build_geometry`, plus AgriClimate special areas). Classification, the area table, and Natural Earth matching with overrides, no-data features, and the disputed overlay. Coordinate rounding falls back to finer precision so small islands survive (D-20, D-22).
  - `boundaries`: Natural Earth files with a receipt.
  - `reconcile`: seeded stratified sample, an independent `csv` reader, and a full row count (D-23).
  - `inputs.build_real_release`: receipts, code lists, geography, boundaries, reconciliation, then the existing release builder.
- **CLI:**
  - `fetch faostat --domain QCL --labels fr`
  - `fetch boundaries`
  - `release --config config/releases/<id>.yaml [--data-dir]`
- **Fix found by the live run:** `Http.download` compared a gzip-decoded body with the compressed `Content-Length` (GitHub serves gzip). Downloads now ask for identity encoding, and the length is checked only for unencoded bodies.
- **Contracts 1.2.0 (additive):**
  - Geometry files in the manifest (`kind: geometry`, `schema: geojson`) and `catalogue/geometries.json`.
  - An optional `reconciliation` block in `validation.json`, and optional `notes` on `Geometry`.
  - TS types regenerated and fixtures added. The app reads 1.2.0.
- **Config:**
  - `config/geography.yaml` and `config/releases/2026-12-qcl-cereals-1.yaml`.
  - The Natural Earth host is now `raw.githubusercontent.com` in `config/sources.yaml`, and French catalogues are under `label_catalogues`.
  - L-12 is in `config/licences.yaml`, and `data/*/geometry/*.json` is on the production allowlist.
- **Licence evidence:** L-12 (Natural Earth) evidence pages read and recorded in `docs/LICENCE_REGISTER.md`.

Release `2026-12-qcl-cereals-1` (built here, not published; release data stays out of Git, ADR 0002):

| Item | Value |
|---|---|
| Series | `faostat.qcl.1717.5510`, Cereals, primary: production (t). Item and element labels from FAOSTAT's code lists in EN and FR |
| Observations | 12,941, equal to the number of source rows for item 1717 and element 5510: observed 10,317 (A and X), estimated 2,581 (E), not applicable 43 (M, empty cells kept empty), 50 exact zeros kept as zeros |
| Geographies | 244: 202 reporting areas (198 mapped; Martinique, Réunion, French Guiana, and Guadeloupe have no polygon at 1:50m and are disclosed), 35 aggregates, 7 historical |
| Periods | 64 (1961–2024); 7 decade shards |
| Geometry | 254 features: 202 with values for 198 areas (Somaliland with Somalia and Northern Cyprus with Cyprus by override; Ashmore and Cartier Islands and the Indian Ocean Territories share Australia's code 036, with a caution note), 40 no-data, 12 disputed overlay; about 1.5 MB, 430 KB gzipped |
| Reconciliation | seed 20261210; 399 of 12,941 observations sampled across 17 strata (every status, 35 of 43 empty cells, 30 of 50 zeros, every decade, aggregates, historical areas, top and bottom 1%); **0 mismatches**; full row count equal |
| Validation | 0 errors, 0 warnings. Skipped (informational): 4,196,169 rows of other items and elements; 40 boundary features with no area in this domain; 3 configured areas absent from QCL (151, 164, 420) |

| Check | Result |
|---|---|
| `uv run --project pipeline pytest` | 310/310 (new: remote ZIP and labels 11, geography 10, reconciliation and real release 13, release +5, CLI +2, contracts +5 via fixtures) |
| Same `SOURCE_DATE_EPOCH`, two builds | byte-identical (`diff -r`); rebuilding into the same directory reports `unchanged` |
| `verify_release` on the real release | no problems |
| Real release copied into a built `dist/data/` | `check:dist` passes: 20 files on the allowlist, L-01 and L-12 cleared |
| Dev server with the real release | release panel shows title, 1 series, 244 geographies, 12,941 observations, and the three sources; 0 console errors (screenshot checked) |
| `npm test`, typecheck, lint, `schemas:check` | 272/272, pass, pass, up to date |
| `npm run e2e` | 18/18 (fixture release rebuilt at contracts 1.2.0) |
| `ruff check`, `ruff format --check` | pass |
| Tests are load-bearing | 21 mutations, each caught: the row count, the raw-value, flag, and missing-not-zero checks; ETag pinning, member and transfer caps, and the Content-Range check; identity encoding; the M49 override and the override ISO3 rule; aggregate classification; disputed-area presence; duplicate geo_id; the rounding fallback; the label display form; the French list checksum; the hand-typed label rule; the unknown-geography and checksum rules for geometry; and the reconciliation gate |

Not done here (part B and later):

- ~~`src/geo`, the agriculture slice, and their e2e and axe tests~~: done in part B.
- ~~Readable source names in the release panel~~: done in part B.
- ~~1:110m low-bandwidth geometry and a TopoJSON or budget decision~~: TopoJSON at 1:50m, M1-11 (ADR 0004).
- A release spanning several domains needs a merged area table (M2).


## M1-08 data client (done)

Requirements: R-REL-01, R-REL-03, R-REL-04, R-UX-04, R-UX-05, R-SEC-01; parity P-SH-17 (done) and P-SH-11 (pin warning). Decision D-19.

- **`src/data` (framework-free, plus React bindings):**
  - `loadRelease`: reads `current.json` (bypassing the HTTP cache), then the manifest (its SHA-256 must match the pointer), then the four catalogue files (each checked against the manifest's size and SHA-256).
  - Light shape guards: identities, contract major version, safe paths, and the mixed-release checks.
  - `ShardCache`, ported from AgriClimate Explorer `frontend/src/data/loader.ts` at 91c7983 (LRU, de-duplication, cancellation). Changes over upstream:
    - every shard is hash-checked;
    - every row is checked for the value rules;
    - the cache is bounded by rows as well as shards;
    - the download stops once no caller still wants it;
    - failures are never cached.
  - `DataClient`: keeps the last good release when a reload fails (state `stale`); `series()` fails closed for a series the release lacks.
  - `DataProvider`, `useReleaseState`, and `useSeries`. A changed selection aborts the previous request, and a result is never shown for another selection or release.
- **`src/core`:** `expandShardRow` (pure inverse of the pipeline's `shard_rows`) rejects missing values that carry a number, numeric statuses without one, and censored values without a qualifier. Contract constants moved to `contracts/constants.ts` to avoid an import cycle.
- **Shell:**
  - The overview shows the loaded release: title, id, build date, counts, and each source's edition, retrieval date, and licence. Synthetic releases show a warning.
  - Loading, error, and stale states are announced in a status region, in English and French.
  - A link pinned to another release shows a dismissible notice.
  - Link settings the release does not contain (geography, period, indicator) are dropped and listed (completes the M1-05 deferral).
- **Tests:**
  - An in-memory synthetic release, hashed with Web Crypto exactly as the pipeline does.
  - The e2e global setup builds the real fixture release with `agrinexus release --fixtures` and routes it to the page at `/data/`. The preview server never serves data.

| Check | Result |
|---|---|
| `npm test` | 267/267 (new: data client 31, shell with a release and `useSeries` 12, `expandShardRow` 15) |
| `npm run e2e` | 18/18, desktop and 360 px. New: release panel with axe, pin notice with axe, link settings dropped, no release, tampered file refused; only the pointer, the manifest, and files it lists were requested |
| `npm run dev` with `releases/` | release panel rendered from the real fixture release; no console errors (Chromium) |
| Tests are load-bearing | disabling any of these fails tests: hash check, size check, manifest hash, manifest or shard release-id check, major-version check, waiter count, network abort, eviction, LRU refresh, source check, stale state, `useSeries` stale-result guard, hook abort, catalogue check, missing-is-not-zero row check, safe-path check |
| `npm run build`, `size`, `check:dist` | pass; 95.2 KiB gzip (was 89.3). `check:dist` first refused the bundle because the new synthetic-release message contained its marker phrase; the message was reworded and the marker kept strict |
| typecheck, lint, `schemas:check`, `npm audit --omit=dev` | pass; 0 vulnerabilities |
| `uv run --project pipeline pytest`, ruff, format, `pip-audit` | 264/264 (the constants drift test now reads `constants.ts`); pass; no known vulnerabilities |

Not done here:

- Older releases are not kept online, so the pin notice always reports another release as unavailable (D-19; retention with the rollback work, M6).
- Data loads only in secure contexts (https or localhost), because hashes are checked with `crypto.subtle`.
- No feature consumes `useSeries` yet; the first is the QCL map, trend, and table slice (M1-09 onwards).

## M1-07 fixture release and production allowlist (done)

Requirements: R-REL-01, R-REL-04, R-REL-05, R-ARCH-06, R-DATA-04, R-DATA-10.

- **Contracts 1.1.0 (additive):**
  - `release-manifest` (with `$defs.ValidationReport` and `$defs.ReleasePointer`) and `shard`. Shard rows are fixed-order tuples; the release builder expands every row back to a full `Observation` and validates it, because the tuple schema alone cannot check "missing is not zero".
  - Valid and invalid fixtures for all four shapes in both languages. TypeScript types regenerated; `SHARD_COLUMNS` exported in TS and Python, with drift tests.
- **`pipeline/src/agrinexus/`:**
  - `harmonise`: normalised FAOSTAT rows become contract observations. Each row is published, skipped (no series definition, informational), warned (area not in the geography table, dropped), or an error (unit or frequency mismatch, unreadable value or period, duplicate identity, disallowed geography type).
  - `release`: writes `releases/<id>/` (manifest, catalogue, decade shards, validation report) and `releases/current.json`. Every record is validated before anything is written; any error writes nothing. Staged write, then rename. Real releases are immutable; a synthetic release may be rebuilt in place. `verify_release` re-checks hashes, sizes, and unlisted files.
  - `licences`: permission status read from `docs/LICENCE_REGISTER.md` only; `config/licences.yaml` adds licence names and citation templates. Real releases refuse L-14 (tests only); synthetic releases must cite it.
  - `inputs`: source records from fetch receipts (a real release refuses a receipt without a retrieval time), deterministic fixture ZIPs, and the fixture build.
  - CLI `agrinexus release --fixtures [--out DIR]`. Exit 4 means validation errors.
- **Inputs:** `fixtures/release/{release.yaml,series.yaml,geographies.yaml}` (synthetic, L-14, declared dates), `config/upstreams.yaml` (tested against the audit pins), and `config/licences.yaml`.
- **Production allowlist:** `config/publish-allowlist.json` and `npm run check:dist`. These refuse:
  - files no pattern matches;
  - fixture or synthetic path segments;
  - fixture markers in text files;
  - JSON marked synthetic;
  - manifests that are synthetic, cite an uncleared or tests-only licence, or do not match their files;
  - a `current.json` with the wrong hash.
- **Dev serving:** a dev-only Vite plugin (`apply: 'serve'`) serves `releases/` at `<base>data/`, with a path guard against traversal, symlinks, and hidden files. Nothing goes in `public/`.

| Check | Result |
|---|---|
| `uv run --project pipeline pytest` | 264/264 (new: harmonise 18, release 19, licences 8, release config 3, CLI +2, contracts +19) |
| `agrinexus release --fixtures` | 8 series, 3 geographies, 4 periods, 14 observations (15 synthetic rows, 1 skipped for having no series definition); second run reports `unchanged` and gives byte-identical output |
| Fixture release copied into a built `dist/data/` | `check:dist` exit 1 with 30 problems (fixture paths, synthetic documents, L-14, fixture release id) |
| `npm run build && npm run size && npm run check:dist` | pass; 89.3 KiB gzip; 4 files on the allowlist; the dev plugin is absent from the bundle |
| `npm test`, typecheck, lint | 209/209 (new: check-dist 11, dev-data 10, contracts +13), pass, pass |
| `npm run e2e` | 8/8 (desktop and 360 px) |
| Dev server | `/data/current.json` and a shard served as JSON; `..`, `%2e%2e`, and malformed encodings give 404 |
| Tests are load-bearing | disabling the error gate, the unit check, the duplicate check, the tests-only licence rule, release immutability, the shard Observation check, the synthetic check, the allowlist match, the register check, or the dev path guard each fails tests. One mutation (dropping the fixed ZIP timestamp) is equivalent, because `ZipInfo` already defaults to 1980-01-01 |
| `ruff check`, `ruff format --check`, `pip-audit`, `npm audit --omit=dev`, `schemas:check` | pass; no known vulnerabilities |

Not done here:

- Real releases from fetched archives and a geography crosswalk (M1-09).
- The data client and pin warning in the UI (M1-08).
- `vite preview` does not serve `releases/`; e2e against data needs M1-08's test setup.

## M1-06 pipeline: source register and FAOSTAT bulk adapter (done)

- **`config/sources.yaml`, validated by `config/sources.schema.json`:**
  - All 12 FAOSTAT domains named in R-DATA-03, with their file names checked against the live bulk catalogue.
  - Expected members and columns are recorded only for QCL, FS, and CAHD, whose real archives were inspected. The other nine are quarantined on first fetch until their layout is reviewed.
  - JME and Natural Earth are listed as planned (no adapter yet).
  - Each entry carries its licence id from the register.
- **`pipeline/src/agrinexus/`:**
  - `registry`.
  - `net`: HTTPS only, host allowlist (redirects included), timeouts, bounded retries honouring `Retry-After`, pacing, size caps, conditional GET, resume, atomic writes, SHA-256, and redaction.
  - `archive`: safe ZIP handling.
  - `faostat`: catalogue, bulk fetch, offline `--input` mode, receipts, one archive per version, and quarantine on any change to members, columns, encoding, or flags.
  - `parse`: values, flags, periods, and codes.
  - CLI commands `sources` and `fetch`.
- **Fixes over upstream, each with a test:**
  - Months end on their real last day (Zero Hunger used day 28).
  - Unknown or empty flags are errors, never defaulted.
  - A missing-value flag on a number is a conflict.
  - Flag T maps to observed (AgriWorld called it "unflagged").
  - No invented lower bound of 0 for `<` values.
  - Duplicate ZIP member names are refused (AgriWorld flattened paths, so members could overwrite each other).
- **Bugs found by the new tests and fixed:**
  - httpx treats 304 as a redirect.
  - A damaged cached archive was kept on re-fetch.

| Check | Result |
|---|---|
| `uv run --project pipeline pytest` | 195/195 (registry 12, parse 63, net 19, archive 15, adapter 24, CLI 5, contracts 57) |
| Tests are load-bearing | removing the column check, the host check, or the symlink check, defaulting unknown flags, or using day-28 month ends each fails tests. Sources restored |
| Live fetch, CAHD and FS (`bulks-faostat.fao.org`) | both downloaded and accepted; the second run sent `If-None-Match` and got real `304 Not Modified` replies |
| Real-data parse, CAHD and FS | 296,505 rows, 0 parse errors; status counts reconcile exactly with flag and value counts (for example, FS empty cells 40,603 = O + Q + L) |
| `ruff check`, `ruff format --check`, `pip-audit` | pass; no known vulnerabilities |
| `npm test`, typecheck, lint | front end unchanged; rerun: 175/175, pass |

Live facts recorded in this session:

- The QCL ETag is a multipart S3 ETag (`…-5`), so receipts treat ETags as opaque validators.
- Each archive's `Flags.csv` header has a leading space (`" Description"`).
- M49 and CPC codes carry a leading apostrophe.
- The catalogue lists SDGB with `DateUpdate` 2027-02-28, which is in the future. Receipts keep it as published; review it when SDGB is first fetched.

Not done here:

- Reading observations into contract records, and crosswalks (M1-07 to M1-09).
- QCL was not fetched live in this session (33 MB). Its layout was inspected from a manual download.

## M1-05 shell, routing, and URL state (done)

- **`src/core/state` (pure):**
  - Typed view state with every R-UX-02 field: module, language, release pin, geography, a comparison set of 2–5, period or period policy, indicator, commodity, partner, measure, map mode, scale, and camera.
  - A hash codec, `#/<module>/<geo>?v=1&r=…&lang=…`, with canonical key order and defaults left out.
  - Every rejected part is reported with a reason and never echoes its value. Rejected parts include unknown or duplicate keys, bad patterns, enums, or ranges, a period that conflicts with a policy, an unsupported version (the route is kept and the parameters ignored), and links over 2,048 characters.
  - A check of ids against the release catalogue, and a release-pin status (current, older available, unavailable, or unpinned). Both are ready for when a release loads.
- **`src/app`:**
  - A Zustand store with URL sync: the URL is rewritten to canonical form on load; committed changes push a history entry; camera moves and language switches replace the current one; back, forward, and hand-edited hashes reload the view.
  - Persistent module navigation (`aria-current`, and links keep the current selections), a skip link, and focus moved to the page heading after navigation.
  - A dismissible notice for ignored link settings, and module pages that say plainly they are not built yet.
  - The language in the link wins over the browser preference.
- **Decision D-18:** state types are in core and the store is in app; features get state as props.

| Check | Result |
|---|---|
| `npm test` | 175/175 (22 codec, 5 catalogue, 5 history-sync, 13 shell cases) |
| Tests are load-bearing | always using replaceState fails the history and back/forward tests; dropping the duplicate-key check or the length limit fails its test. Sources restored |
| `CI=1 npm run e2e` | 8/8 (desktop and 360 px): a deep link survives a refresh; back and forward work; a malformed link is cleaned and explained; no axe violations |
| Typecheck, lint, build (also with `AGRINEXUS_BASE=/AgriNexus_FAOSTAT/`) | pass |
| Size | 89.3 KiB gzip, within 500 KiB |
| `npm audit`; pipeline pytest | 0 vulnerabilities; 59/59 |

Manual look: the French trade route at 360 px with the notice (screenshot in the session only).

Deferred:

- The pinned-release warning and catalogue checks in the UI: these need a loaded release manifest (M1-07, M1-08).
- Keeping or explaining filters when switching modules (R-UX-03): this needs feature filters (M2 onwards).
- Search and methodology pages (R-UX-01): later milestones.

## M1-04 i18n (done)

`src/i18n` provides:

- Typed EN/FR dictionaries. `fr` must match the `Messages` type derived from `en`, so a missing key fails the compiler.
- An i18next instance (bundled resources, synchronous, falls back to English, never to raw keys) with key-typed `t`.
- Language resolution: unknown codes give English; browser preference is matched by primary subtag.
- Locale formatters: numbers, compact numbers, percentages, percentage points, units, observation values, UTC dates, name sorting, and accent-insensitive search.
- A provider that keeps `<html lang>` in step.

The shell now takes all text from the dictionaries and has an EN/FR switch (`aria-pressed`, `lang` on each button, 44 px targets). The disclaimer stays bilingual in both languages, and the title and FAOSTAT link follow the language.

Ported vectors with citations: AgriWorld `format.test.ts` and `i18n.test.ts`, AgriClimate `format_geometry.test.ts`, and Food Trade Navigator `i18n.test.ts`. The tests now assert exact characters (upstream tests normalised spaces away). Dates are fixed to UTC, because AgriWorld used the reader's time zone and dates could shift by a day.

| Check | Result |
|---|---|
| `npm test` | 136/136 (26 i18n cases, 6 shell cases) |
| Tests are load-bearing | a plain space before `:`, a straight apostrophe, and a renamed placeholder each fail a test; a deleted French key fails typecheck. Sources restored |
| `CI=1 npm run e2e` | 4/4 (desktop and 360 px; English and French after a keyboard switch), no axe violations |
| Typecheck, lint, build | pass |
| Size | 85.9 KiB gzip (was 67.5; i18next and react-i18next), within 500 KiB |
| `npm audit`; `uv run --project pipeline pytest` | 0 vulnerabilities; 59/59 |

Manual look: French at 360 px, chosen from an `fr-FR` browser preference (screenshot in the session only, not committed).

Deferred:

- FAOSTAT flag descriptions: they come from each source's flag table in the release (M1-09), so they are not hard-coded.
- Unit scaling for display: this needs series unit metadata (M1-09).
- The language in the URL: this is part of the URL state work (M1-05).

## M1-03 core (done)

Pure TypeScript in `src/core` (no React, no browser globals; boundary rules enforce this):

- `values.ts`: value kinds (number, censored, suppressed, missing, not applicable); missing and censored values never become numbers.
- `statistics/`: change rules (percent, percentage point, absolute; percent needs a positive start), CAGR, safe ratios, competition ranks with ties (countries and territories only, with exclusion reasons), quantile and diverging map breaks, Pearson and Spearman with a minimum of 10 pairs and listed exclusions, top-n share, index to base, mixed-period detection.
- `export/csv.ts`: formula-injection guard, RFC 4180 quoting, UTF-8 BOM, CRLF, safe file names, and a 34-column observation CSV that keeps raw strings, qualifiers, flags, bounds, units, periods, and source release (R-EXP-02).

Upstream vectors ported with citations in each test file: AgriWorld `stats.ts`, Zero Hunger `formatters.ts` and statistical-rule tests, AgriClimate `stats.ts` and `csv.ts`, Food Trade Navigator `csvCell`. Three upstream defects are fixed and covered by tests:

1. AgriWorld top-n share counted a missing value as zero; it now returns no result.
2. Zero Hunger's CSV guard prefixed raw numbers such as `-2.5`; plain numbers are now left intact.
3. AgriWorld exempted any text starting `-<digit>`, so `-1+cmd` passed unguarded; only plain numbers are exempt now.

| Check | Result |
|---|---|
| `npm test` | 107/107 (49 new core cases across 7 files) |
| Fix tests are load-bearing | restoring the AgriWorld-style `-<digit>` exemption fails the `-1+cmd` test; source restored |
| Typecheck, lint, build, size | pass; shell unchanged at 67.5 KiB gzip (core is not yet imported by the shell) |
| `uv run --project pipeline pytest` | 59/59 (unchanged) |

Deferred: metadata JSON export next to CSV (M1-09, needs a release manifest). E2E not rerun: the shell is unchanged.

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
- (M0) No AgriNexus code existed, so the `CLAUDE.md` commands could not run; they run from M1-01. `agrinexus release --fixtures` runs from M1-07.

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

Nothing blocks M6-03. Owner actions 1, 4, 6, and 8 to 17 remain open before M6 release candidate sign-off and public deployment (especially action 12 gating bilateral TM trade in public releases under D-123, action 13 gating descriptive `"FAOSTAT"` naming in `"Build with FAOSTAT"`, and action 11 on GPU measurement review).

## Owner actions (open)

Each is collected, with its evidence and the effect of each answer, in `docs/LAUNCH_CHECKLIST.md` (M6-08). The owner's responses go there.

1. **Evidence follow-up (non-blocking):** **Decided 18 December 2026: accept as recorded (D-140).** rows L-03 to L-11 and L-13 in the licence register are cleared by owner decision; their evidence pages will be read and recorded before the release that first publishes each dataset. L-12 (Natural Earth) evidence was recorded in M1-09, and L-02 (TM) in M3-03 (see action 12). M4-01 recorded FAO's bulk catalogue entries for ET, GT, SDGB (L-01), and LC (L-06); FAO's per-dataset catalogue pages for them, and the terms of LC's third-party land cover products, are still to read. **M6-03 (16 December 2026):** FAOSTAT's metadata pages were read for every domain in `-18`. For LC, FAO states that the four source datasets are distributed under CC BY 4.0 by their producers; NASA's pages refuse automated reads (403). The World Bank's default data licence (CC BY 4.0) and WPP 2024 (CC BY 3.0 IGO) were read; the ICP data terms and WUP 2018 were not.
2. **IPC/CH:** supply an IPC API token as a GitHub Actions secret if IPC data is wanted (P1).
3. **Later hosts:** `data.chc.ucsb.edu`, `api.figshare.com`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com`, `api-cropcalendar.apps.fao.org` when climate rainfall work starts (M7; the M4 plan does not need them).
4. **Flag F and manual refreshes.** Confirm the flag F proposal for emissions (D-09, D-111). Where forecasts are admitted, keep the value, flag, and status in tables and exclude the row from rankings and change maps by default. The current enteric period limit stays at 2024. Manual-only data refreshes (D-14) also remain proposed.
5. **Toolchain (optional):** the sandbox runs Node 22.23; CI pins Node 24 (M1-10).
6. **Branch protection (recommended):** in Settings → Branches, require the `web`, `pipeline`, and `e2e` checks of the `ci` workflow before merging to `main`. This changes repository settings, so it is left to the owner. **Done 17 December 2026:** ruleset `agrinexus` requires all four `ci` jobs (`recipes` too); verified through the API ("Owner Pages setup" above).
7. **Local real release (if you built one in M1-09):** delete `releases/2026-12-qcl-cereals-1` and rebuild it with `agrinexus release --config config/releases/2026-12-qcl-cereals-1.yaml`. The builder refuses different content under an existing id, and the boundaries are now TopoJSON (contracts 1.3.0). Nothing was published, so no public URL changes.
8. **OEA projection start year (non-blocking):** **Decided 18 December 2026: leave OEA out until a later task (D-141).** ilostat.ilo.org blocks automated reads (bot challenge), so the year ILOSTAT's modelled employment estimates (ILOEST) turn into projections could not be verified. Either supply that year with its source (a page or PDF from ILO), or approve leaving OEA out until a later task. OEA is otherwise ready: its sex and source dimensions are carried.
9. **FIES confidence level (non-blocking, D-42):** FAO's FIES bounds are published with `level: null` because no FAO page read in this session states the level. If you know of FAO documentation that does (for example the FAOSTAT FS metadata or a SOFI annex), send the link; the register's `bounds.level` then carries it.
10. **UNICEF terms of use (non-blocking, D-47, L-07):** **Decided 18 December 2026: keep JME as it is (D-140).** data.unicef.org blocks automated reads (bot challenge), so the JME terms could not be read. JME is published under your OD-01 permission, named "UNICEF terms of use not yet verified". If you can send the terms page (or a saved copy), its licence and link replace that wording. **M6-03 (16 December 2026):** data.unicef.org still answers 403, so the data terms remain unread; saving the page by hand would settle it. The general notice at https://www.unicef.org/legal **was** read: it prohibits use of "UNICEF Internet material for any purpose" without prior written permission. Whether it covers data from the SDMX API is not established. WHO's data terms (public health purposes) were also read. Decide whether JME stays in the first release.

11. **GPU measurement (non-blocking, ADR 0005):** M3-11 measured the interactive map on this Windows 11 laptop's Intel Graphics GPU (`ANGLE (Intel, Intel(R) Graphics (0x00007D45) Direct3D11 vs_5_0 ps_5_0, D3D11)`, Chrome `159.0.8154.58`, `docs/perf/2026-12-12-m3-11-gpu.json`): desktop unthrottled filter response is **p50 31 ms, p95 80 ms** (simple SVG p50 30 ms, p95 90 ms; Egypt trade-flows cold p50 1,331 ms; Belgium trade-dense cold p50 1,321 ms). Under 4× CDP CPU throttling in full Chrome `--headless=new` on Windows, both maps hit periodic frame-pacing stalls (interactive p95 976 ms, simple SVG p95 776 ms), whereas Playwright's `chromium_headless_shell` passes at 187 ms interactive / 107 ms simple. Left open for the owner to review and close.
12. **TM third-party terms (before any public release carries bilateral flows; L-02, D-15, D-123):** FAO's TM page (read 2026-12-11) licenses TM under CC BY 4.0 but says data from UNSD and Eurostat "might be subject to additional restrictions" and points to https://comtrade.un.org/licenseagreement.html and https://ec.europa.eu/eurostat/help/copyright-notice. Those hosts are not allowed in this environment, so they were not read. Either confirm that OD-01 covers TM with this caveat, or allow those two hosts so the terms can be read and recorded. Bilateral flows, regional shares, and partner CSVs stay in local releases only until resolved, enforced by `scripts/check-dist.mjs` and `config/publish-allowlist.json` (M5-01, D-123). **M6-03 (16 December 2026), evidence only, TM not cleared:** UN Comtrade's licence (now https://comtradeplus.un.org/LicenseAgreement) and re-dissemination policy say the data are for internal use and may not be re-disseminated without UNSD's permission, with exceptions. Eurostat (https://ec.europa.eu/eurostat/help/copyright-notice) authorises reuse with acknowledgement, with exceptions that bar commercial reuse of some data.
13. **Decided 18 December 2026: confirmed as is (D-140).** **"Build with FAOSTAT" hub and recipe naming (non-blocking until M6 public release; R-BRAND-01, R-BRAND-03, D-12, D-122):** confirm that descriptive use of "FAOSTAT" in the "Build with FAOSTAT" hub name, navigation label, and recipe titles (with explicit non-endorsement wording) is acceptable, or specify an alternative title before public release.
14. **Preset 5 default: 25 % reduction or full loss (100 %) of one supplier (non-blocking, M5-05/M5-06, D-127):** confirm whether Story preset 5 (`trade-exposure`) should default to a 25 % hypothetical supplier reduction (current default) or a full 100 % loss of one supplier.
15. **Manual accessibility pass (M6-04, before public release):** **Decided 18 December 2026: the owner runs it with the script (D-140); results awaited.** with the candidate build, follow the short script in the M6 plan using NVDA with Firefox on the map/table alternative, period slider, Compare chart, and profile; use VoiceOver on iOS or Mac if available. Check a physical phone at 360 px with 200 % text. Record device, browser, assistive technology, reading order, focus, labels, and failures; an agent records automated zoom, reduced-motion, forced-colours, keyboard, and axe results separately. Do not mark the Accessibility gate passed without the manual evidence or an explicit owner-accepted exception. **M6-04 (16 December 2026):** the script is `docs/a11y/MANUAL_REVIEW_SCRIPT.md`; record results in `docs/ACCESSIBILITY_REVIEW.md`, "Manual results". Open.
16. **Pages setup and deployment approval (M6-09/M6-10, before public release):** the deployment workflow and runbook exist (`docs/DEPLOYMENT.md`, M6-09) and nothing has run on GitHub; complete the numbered Pages setup in `docs/IMPLEMENTATION_PLAN.md` (GitHub Actions source, protected `github-pages` environment with owner review, branch checks, approved asset and checksum), then approve the exact deployment and rollback demonstration. No Pages setting, environment, secret, public deployment, or old-site redirect has been changed in this planning PR. **Setup done 17 December 2026 (owner's report; the ruleset is verified, the environment and Pages source are not readable by an agent):** Pages source GitHub Actions; `github-pages` protected with the owner as reviewer, `main` only, no bypass, no secrets. Open: approving one release asset (action 20), the deployment, and the rollback demonstration, which needs a second published release or an accepted exception.
17. **Git history holds a local path (owner decision; the repository is already public; M6-02).** Past versions of two documentation files hold one Windows home path, with this machine's account name, in 4 added lines. The current files are clean and no secret was found. To see the files, run `python scripts/security_scan.py --history --locations`. The repository is already public on GitHub, so those old commits are already visible. Either accept that, or ask for a history rewrite, which changes every later commit hash and needs a force push; a rewrite would not remove copies already in forks, clones, or caches. Nothing has been rewritten. Commit metadata also carries 2 author or committer addresses, as usual for Git.
18. **Decided 18 December 2026: publish as they are (D-140).** **Third-party caveats on other FAOSTAT domains (before public release; L-01, L-05; M6-03).** FAO's metadata for CP, FS, GT, QCL, RFN, RP, and CAHD says third-party data "might be subject to additional restrictions", the same form of words that holds TM back under action 12. `-18` carries these domains, and no citation mentions it. Decide whether they publish as they are, with an added note, or wait for the third parties' terms to be read.
19. **OA licence label (before public release; L-03; M6-03).** **Decided and done 18 December 2026: corrected to CC BY 3.0 IGO for releases from `-19` (D-140).** The app and exports say CC BY 4.0; FAO's OA metadata, read 16 December 2026, says CC BY 3.0 IGO (as does the UN's WPP 2024). Approve correcting `config/licences.yaml`, which needs a rebuild.
20. **First data-release run (M6-06; `docs/RELEASING.md`).** **Dry run done 17 December 2026** (run 50174758089, `-19`: all steps passed; see "First data-release dry run on GitHub" above). **Draft `-19` created 19 December 2026** (run 50498929158; package SHA-256 `20787301…6ca4`; see "First real data-release run" above). Open: publication of the draft, then `-20`. After merging, run `data-release` once as a dry run. Approve the first real run (which creates a draft release) only after that. Before approving, accept that the repository is public, so any signed-in GitHub user can download the data package from the run for up to one day (**accepted 18 December 2026, D-141**).

21. **Repository "About" text (M6-07; R-BRAND-05).** In the repository settings, paste: "An independent open-source analytical atlas showcasing the potential of FAOSTAT data through interactive maps, integrated statistics and reproducible analytical tools."

## Next

**Owner responses to `docs/LAUNCH_CHECKLIST.md`** (M6-08 is written and awaiting them). Then the owner's Pages setup (`docs/DEPLOYMENT.md`), then M6-10, which has its own STOP.

Owner actions 1, 4, 6, and 8 to 21 remain open. M6-10 requires separate owner-approved Pages setup and deployment.

### API comparison rule in the build (PR 94, 21 December 2026)

`agrinexus.api_gate` and `scripts/api_vs_bulk.py --gate` apply the rule of ADR 0007: a mismatch in a verified mapping entry fails the build, a candidate mismatch warns, an unavailable API runs no comparison (`api_status: unavailable`), and a domain with differing API and bulk editions is skipped with both dates. The workflow has the step "Apply the API comparison rule" and the `probe_only` input. Verified here: pytest 927 passed, ruff clean, security scan 0 findings. Not run: a live gate run in Actions (needs a dispatch, which the owner decides); the API edition date is the `date_update` of each domain in the saved `groupsanddomains_en.json`; with none, the comparison runs and its messages say "API edition unknown".

#### Edition dates, API against bulk (21 December 2026)

The API's `date_update` per domain (`groupsanddomains_en.json`, run 50891609593) against the bulk archive's catalogue date, for the 15 domains of `-21` (`docs/registry/2026-12-21-edition-dates.json`):

| Domain | API `date_update` | Bulk archive date | State |
|---|---|---|---|
| QCL | 2025-12-31 | 2025-12-31 | equal |
| RL | 2026-10-02 | 2026-10-02 | equal |
| RFN | 2026-07-30 | 2026-07-30 | equal |
| RP | 2026-07-30 | 2026-07-30 | equal |
| FS | 2026-11-23 | 2026-11-23 | equal |
| CAHD | 2026-07-21 | 2026-07-21 | equal |
| OA | 2026-03-09 | 2026-03-09 | equal |
| WCAD | 2026-04-27 | 2026-04-27 | equal |
| CP | 2026-10-20 | 2026-10-20 | equal |
| TCL | 2026-07-24 | 2026-07-24 | equal |
| FBS | 2026-12-21 | 2026-12-21 | equal |
| ET | 2026-04-01 | 2026-04-01 | equal |
| GT | 2026-11-06 | 2026-11-06 | equal |
| SDGB | 2026-12-09 | 2027-02-28 | skewed |
| LC | 2026-07-17 | 2026-07-17 | equal |

**14 domains carry the same edition in both sources; SDGB is skewed** (API 2026-12-09, bulk 2027-02-28), so the gate skips its comparison with both dates. No SDGB entry is `verified` (its elements are unmapped and the probe took no SDGB sample), so no entry needed downgrading. Every one of the 17 verified elements (ET 1; FBS 2; GT 1; LC 1; OA 2; QCL 2; RFN 1; RL 1; RP 2; TCL 2; WCAD 2) therefore rests on a sample from a domain whose two editions are equal. No item entry is marked `verified`. The bulk dates are those of the archives fetched locally for the `-21` build (their receipts); the `-21` source lock was not read here.

