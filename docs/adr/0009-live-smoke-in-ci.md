# ADR 0009: the live smoke test runs in CI, against a preview of the fixture build

Status: accepted (owner decision D-156, 24 December 2026). Date: 24 December 2026. Decision records: D-156; the tab icon that the same change adds is D-155.

## Context

`tests/e2e/live-smoke.spec.ts` checks what a visitor sees on a deployed or previewed site: the page under the project path, the bilingual disclaimer, deep links and refresh, the language switch, a table with values, the Reproduce panel, axe on two pages, and the rule that every request stays on the site's own origin with no console error or policy violation. It ran only in the deploy workflow, after the deployment. `npm run e2e` skips it unless `AGRINEXUS_LIVE_URL` is set, and CI did not set it.

On 24 December 2026 that gap cost a failed smoke job on the live site (run 51583917989, 15 passed and 1 failed): UX-03 had moved the language buttons into the Settings menu, nothing in CI ran the spec, and the stale step surfaced only after the deployment. The site was fine; the spec was stale. The same run also showed that the spec fails in a browser that asks for `/favicon.ico`, because the app named no icon (D-155).

## Decision

1. **CI runs the spec on every pull request**, in the `e2e` job, straight after `npm run e2e`: `npm run e2e:live:preview` (`scripts/live-smoke-preview.mjs`). The script builds the app with the Pages base `/AgriNexus_FAOSTAT/` into `node_modules/.cache/agrinexus-e2e/live-preview` (never `dist/`), copies the fixture release that the e2e run just built into its `data/`, serves it with `vite preview` on `127.0.0.1:4175`, runs `npm run e2e:live` against it, and stops the preview.
2. **The release-specific assertions are skipped when `AGRINEXUS_EXPECT_RELEASE` is unset**, each with a visible annotation: no synthetic warning, a dated release id, the expected id, `current.json` reporting `synthetic: false`, and the wording a real release carries (the withheld-trade and third-party-terms text; the fixture holds bilateral trade, so that notice does not apply). One size check relaxes with them: a table of more than one row instead of more than five (the fixture has few areas). Every other assertion runs unchanged, including the request-origin, console, CSP, deep-link, language, icon, and axe checks.
3. **The deploy workflow is unchanged.** It still sets `AGRINEXUS_EXPECT_RELEASE` to the release it just built and runs the strict spec against the live site. `pipeline/tests/test_workflows.py` asserts both.

## Why not the alternatives

- *Run the strict spec in CI.* It cannot pass: the fixture release is synthetic by design (R-REL-05), and a real release is not in the repository.
- *Put a real release in CI.* It is 32 MB packed and 480 MB built, and a real release is owner-published, not a CI input.
- *Leave it to the deploy.* That is what failed on 24 December.

## Consequences

- **The fixture build served here is not a production build.** It sits under `node_modules/.cache/`, is not uploaded, and `check:dist` is not run on it (it would refuse the synthetic data, correctly). The spec's own origin and console checks still apply.
- **A UI change that breaks the spec fails the pull request,** not the deployment. A change to the header, navigation, language switch, or icon is covered.
- **Cost:** a second Pages-base build and 17 tests, **11 s** in the `e2e` job on its first CI run (`docs/PROJECT_STATUS.md`), against a job that takes 9 to 12 minutes. No new secret, no new host, and the job keeps its read-only token and SHA-pinned actions.
- **What it does not show:** the real release's content (counts, the real withheld wording) and the deployed host. The strict deploy run covers those.
