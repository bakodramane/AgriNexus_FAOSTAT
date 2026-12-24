# Deploying the site

How the site is deployed to GitHub Pages, checked, and rolled back (BUILD_BRIEF 10.1 and 10.2; R-HOST; R-SEC-03, R-SEC-04; ADR 0002 and 0003; D-139). Every step that changes anything on GitHub is taken by the owner, by hand.

**Update, 21 December 2026 (owner action 20 for `-21`, and M6-10 first deployment).** The owner published the draft `data-2026-12-faostat-ne-21` (package SHA-256 `d354da2ae6e8a082af940c24ba38830fd6651f0be6db5145d459178c58667b11`), approved the `github-pages` environment, and ran `deploy` as a dry run first, then for real. Read through `gh api` and `curl` on 21 December 2026: dry run 50888924916 (`main` at `4845b80`): build and check succeeded, deploy and smoke skipped, as a dry run requires; real run 50889597736 (same commit): build, deploy to GitHub Pages, and live smoke succeeded. Reported by the orchestrator session from the run logs: `check:dist` 2,600 files, initial shell 175.5 KiB gzip, site 481.59 MB, security scan 0 findings, and both builds gave the same `dist/` SHA-256 `e423a8f9…9052`. **Live site:** `https://bakodramane.github.io/AgriNexus_FAOSTAT/` returns 200; `data/current.json` names `2026-12-faostat-ne-21` (`synthetic: false`, manifest SHA-256 `6894b6ec…5383`); the live manifest contains no `unicef_jme` or `sdmx.data.unicef.org` text. **Still open:** the rollback demonstration, which needs a second FAOSTAT-only release (the `-19` and `-20` pre-releases stay drafts, D-143); and the manual accessibility pass (owner action 15).

**Update, 21 December 2026 (D-143).** The owner deployed `-19` and `-20` to Pages after the paragraph below was written, then took the site offline because those packages carry UNICEF JME data whose redistribution UNICEF has not confirmed (L-07). The site is unpublished (404) and both releases are drafts, each read back through `gh api` on 21 December 2026. **The Path A rollback demonstration (`-19` ↔ `-20`) is suspended.** The next deployment starts from `2026-12-faostat-ne-21` (FAOSTAT and Natural Earth only, D-142), and a rollback demonstration needs a second FAOSTAT-only release. The `github-pages` environment and the Pages source are unchanged and hold no secrets.

**Nothing is deployed** (as first written, 17 December 2026). `.github/workflows/deploy.yml` has never been dispatched; GitHub cannot run it until it is on the default branch. On 17 December 2026 the owner set the Pages source to GitHub Actions and created the protected `github-pages` environment (steps 2 and 3 below; owner's report), and `main` requires the four CI checks (step 4). No `data-*` release is published, and no rollback has been demonstrated (M6-10). What exists is the workflow, the script it runs, the live smoke test, and a local dry run (below).

## What the `deploy` workflow does

Started by hand (`workflow_dispatch`); no other trigger exists. Three inputs:

| Input | Meaning |
|---|---|
| `release_tag` | A **published** GitHub Release, `data-<release id>`. A draft, a pre-release, or a tag with no release is refused. |
| `expected_sha256` | The SHA-256 of `data-<id>.tar.zst` that the owner approved. |
| `dry_run` | `true` by default. Everything runs except the upload and the deployment. |

| Job | Permissions | What it does |
|---|---|---|
| `build` | `contents: read` | Checks the inputs; refuses anything but a published release; downloads the package and its `.sha256` asset; runs `scripts/deploy_build.py`; uploads the site as the Pages artefact (not in a dry run). |
| `deploy` | `pages: write`, `id-token: write` | Runs only when `dry_run` is false and the run is on `main`. Has `environment: github-pages`, so GitHub asks for the owner's approval first. Checks out nothing and runs no repository code: it calls the pinned `actions/deploy-pages` once. |
| `smoke` | `contents: read` | Runs after a successful `deploy`. Runs the live smoke test against the deployed address. On failure it writes the rollback command into the run summary. |

One deployment runs at a time and a running one is never cancelled. Every action is pinned by full commit SHA. There are no secrets other than the built-in token.

### What `scripts/deploy_build.py` checks

It runs the same way on a laptop and in the job. It never uploads or deploys, and makes no network request.

1. The package's SHA-256 equals `expected_sha256` **and** the checksum in the release's own `.sha256` asset (which must name this package).
2. The package holds only `current.json` and one release folder named for the tag; the manifest names that release, says `synthetic: false`, and matches every file's size and SHA-256; `current.json` is written afresh from the manifest and must equal the packaged one.
3. The app is built from a clean `dist/` with `AGRINEXUS_BASE=/AgriNexus_FAOSTAT/` (twice in the workflow, and the two `dist/` trees must be identical), and the release is copied into `dist/data/`.
4. Gates, all run, all must pass: `npm run check:dist` (production allowlist, licence register, no fixtures, no held trade data, third-party notices); `npm run size` (initial shell under 500 KiB gzip); no links or hidden files in `dist/` (a Pages artefact cannot hold them); site size under the project's 750 MB and the Pages 1 GB; `scripts/security_scan.py --dist dist` (secrets and private data); **no external runtime**.
5. A SHA-256 over the whole `dist/` tree (the list of each file's checksum and path, sorted) goes into the job summary.

The "no external runtime" gate is static: the built page carries one Content-Security-Policy whose every source is `'self'`, `'none'`, a hash of the page's own inline script, or `data:`/`blob:` for images; and no built `.js`, `.mjs`, `.css`, or `.html` file calls `fetch`, `import()`, a worker, a socket, or a beacon with an address on another origin, sets `src` to one, or names one in `url()`, `@import`, or a loading tag. Plain links for readers (for example the MapLibre logo's link) are counted, not refused. A static scan cannot prove what code does when it runs; the live smoke test records every request the browser makes and fails on any to another origin.

## Before the first deployment (owner steps)

These repeat "Owner Pages setup" in `docs/IMPLEMENTATION_PLAN.md`; keep the two in step. No agent does any of this.

1. **Review and approve one release.** Review `docs/LAUNCH_CHECKLIST.md` (every blocker, including entries 16 and 20), the rights register, the candidate's checksum, and the `check:dist` result. Run the `data-release` workflow (`docs/RELEASING.md`), review its draft, and **publish** it. Publishing creates the tag `data-<id>`; that is the approval of the asset. Write down the package's SHA-256 (it is in the draft's `.sha256` asset and the change log).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.** Do not choose a branch.
3. **Settings → Environments → New environment `github-pages`.** Add yourself as a required reviewer, set deployment branches to `main` only (selected branches), and keep "Allow administrators to bypass" off if you want the approval to bind you too. **Create it before any dispatch, even a dry run** (see the next section).
4. **Settings → Branches (or rulesets):** require the `web`, `pipeline`, `e2e`, and `recipes` checks of `ci` on `main` (owner action 6). Create no secrets: the workflow uses only the built-in token.
5. Confirm the project path `/AgriNexus_FAOSTAT/` (if the repository is renamed, the base path in `deploy_build.py`, `AGRINEXUS_BASE`, and the smoke test change with it: owner action N-1), the approved tag and checksum, the reviewer, and which earlier release would be the rollback.
6. **Merge the deployment workflow's pull request.** GitHub dispatches a workflow only from the default branch.

### Does a dispatch create the environment?

What GitHub's documentation says (read 17 December 2026): running a workflow that references an environment that does not exist creates an environment of that name, with no protection rules ([Managing environments for deployment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)); the Pages publishing-source page says the same for the workflow templates ([Configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)). **Neither page says whether a job that is skipped by its `if` creates the environment.** In a dry run the `deploy` job is skipped, so this is not known, and has not been tested (nothing has run on GitHub). Assume that a dispatch, dry or not, might create an unprotected `github-pages` environment. Create and protect it first (step 3), so that the first real run waits for you.

## Deploying

**A dry run first.** In GitHub: Actions → deploy → Run workflow, any branch, leave "Dry run" ticked. Or:

```powershell
gh workflow run deploy.yml --ref main -f release_tag=data-<id> -f expected_sha256=<64 hex digits> -f dry_run=true
```

Read the `build` job's summary: it lists each gate, the `dist/` tree checksum, and whether the two builds were identical. Nothing is uploaded or deployed.

**Then the real run.** Only after a dry run of the same inputs passed:

```powershell
gh workflow run deploy.yml --ref main -f release_tag=data-<id> -f expected_sha256=<64 hex digits> -f dry_run=false
```

The `build` job runs again and uploads the site. The `deploy` job then waits: GitHub shows **Review deployments**. Check that the tag and checksum in the run are the ones you approved, and approve. If anything is wrong, reject; nothing is deployed.

**What the smoke job checks** (`tests/e2e/live-smoke.spec.ts`, `npm run e2e:live`, run against the address `deploy-pages` reports; set `AGRINEXUS_LIVE_URL` to the site root, ending `/AgriNexus_FAOSTAT/`, and `AGRINEXUS_EXPECT_RELEASE` to the release id): the landing page and a deep link to each of the nine modules load under `/AgriNexus_FAOSTAT/` and survive a refresh; English to French and back; data load from `data/current.json`, whose release id is the one shown on the page, not synthetic, and equal to the tag; the bilingual disclaimer; FAOSTAT attribution and the independent-project wording; the owner action 12 notice on Trade; **no request to any origin but the site's own**; no Content-Security-Policy violation, console error, or page error; axe (WCAG 2.2 AA) on two pages.

**Reading the result.** A green `smoke` job means the checks above passed on the live site. A red one means the site **is live and failed**: the run summary says so and prints the rollback command. The failed deployment stays live until the rollback runs. The same test can be run again by hand at any time with the command above.

## Rollback

Rolling back is deploying an earlier approved release again, with the same workflow:

```powershell
gh workflow run deploy.yml --ref main -f release_tag=data-<previous id> -f expected_sha256=<previous checksum> -f dry_run=false
```

It goes through the same checks, the same approval prompt, and the same smoke test. Note the tag and checksum of each release when it is approved; each release's own `.sha256` asset also holds its checksum, so the previous pair can always be found.

**What is kept.** Published releases are never deleted or edited (`docs/RELEASING.md`), so any earlier approved package can be deployed again, even if a publisher no longer serves the file it was built from. Each deployment replaces the whole site: Pages keeps no history of its own, which is why the packages are the record.

**What a rollback does not undo.**

- **Application code.** The data come from the old release, but the app is built from `main` as it stands when the workflow is dispatched. A rollback restores data, not code. If a code change caused the fault, revert it on `main` through a pull request and deploy again. An old data release the current code cannot read would fail the gates or the smoke test (the schema family version is in `current.json`).
- **Browser caches.** Visitors' browsers may keep the old page and files for a while (how long was not measured). Shared links keep working because the address does not change, but a shared link that names a release (`r=<id>` in the address) shows its "different release" notice until the data of that release are served again.
- **Anything linked or copied elsewhere:** exports downloaded from the faulty release, citations, and archived copies.

**Not demonstrated.** No rollback has been run, and the `-19`/`-20` demonstration is suspended (D-143): `-19` and `-20` are not to be deployed again while they hold UNICEF data. M6-10 deploys the approved candidate, rolls back to an earlier release once, and restores the intended one. If there is no earlier published release, M6-10 records that limit and the Deployment gate stays open unless the owner accepts a documented exception.

## Limits, and what to do if they are exceeded

From [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), read 17 December 2026: a published site may be no larger than **1 GB**; a deployment times out after **10 minutes**; bandwidth has a soft limit of **100 GB per month**; the 10-builds-per-hour soft limit does not apply to a custom Actions workflow. From the [`upload-pages-artifact`](https://github.com/actions/upload-pages-artifact) and [`deploy-pages`](https://github.com/actions/deploy-pages) READMEs, read the same day: the artefact is one tar of files and directories, with no links, and hidden files are left out unless asked for (the build gate refuses both); `.git` and `.github` are never included; the artefact's own ceiling is 10 GB, with 1 GB recommended; `deploy-pages` needs `pages: write` and `id-token: write`, waits 10 minutes by default, and recommends the `github-pages` environment. None of these pages shows a last-updated date.

Measured: the staged site for `-18` is **481.67 MB** in 2,601 files (about 48 % of the 1 GB limit; the project's own budget is 750 MB), and the package that carries the data is **32.1 MB**. Bandwidth is not measured: a visitor loads only the files a view needs (the first map is about 0.5 MiB compressed, `docs/PERFORMANCE.md`), so 100 GB a month is on the order of hundreds of thousands of first views, an estimate and not a measurement.

If a limit is exceeded (a larger release, or traffic past the soft limit): do not work around it. Propose an alternative static data origin, with its cost, CORS, security, and licensing analysis, and wait for the owner's approval (BUILD_BRIEF 10.2). A change of hosting is an owner checkpoint.

## The same build on a computer

```powershell
uv run --project pipeline python scripts/deploy_build.py --package data-<id>.tar.zst --sha256 <hex> --sha256-file data-<id>.tar.zst.sha256 --builds 2 --work <empty folder> --result result.json
```

It builds into `dist/`. To run the smoke test against it, serve that build with the Pages base and point the test at it:

```powershell
$env:AGRINEXUS_BASE = '/AgriNexus_FAOSTAT/'; npx vite preview --outDir dist --port 4175 --strictPort
$env:AGRINEXUS_LIVE_URL = 'http://localhost:4175/AgriNexus_FAOSTAT/'; npm run e2e:live
```

CI runs the same spec against a local preview of a Pages build of the fixture release (`npm run e2e:live:preview`, ADR 0009, D-156), with `AGRINEXUS_EXPECT_RELEASE` unset so that only the real-release assertions are skipped; the deploy workflow's smoke job sets it and stays strict.

That is a local preview, not a live site. The figures from the M6-09 dry run are in `docs/PROJECT_STATUS.md`.

## Not done

- No deployment, and no workflow run on GitHub (dry or real).
- The Pages setup is done (owner's report, 17 December 2026); no secret exists. Owner action 16 stays open for the deployment approval.
- The live smoke test has run only against a local preview of the staged build.
- No rollback has been demonstrated (M6-10).
- Whether a skipped job creates an environment is unknown.
