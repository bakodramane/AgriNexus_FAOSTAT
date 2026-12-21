# Agent prompt: FAOSTAT and Natural Earth–only edition, with the FAOSTAT API

You are working in `bakodramane/AgriNexus_FAOSTAT`. Follow `CLAUDE.md` exactly (session protocol, priority order, hard rules, owner checkpoints). Start by reading `docs/PROJECT_STATUS.md`, `docs/LICENCE_REGISTER.md`, `config/sources.yaml`, `config/licences.yaml`, `config/releases/2026-12-agri-fs-climate-20.yaml`, `docs/RELEASING.md`, `docs/DEPLOYMENT.md`, and `docs/SECURITY.md`.

## State on 21 December 2026 (verify through `gh api`; the status file predates it)

- The repository is **public** and GitHub Pages is **on**. The owner deployed `-19` and `-20` to Pages after the status file was last updated.
- Releases `data-2026-12-agri-fs-climate-19` and `-20` are **published** (19 December 2026). Their packages contain UNICEF JME data from the UNICEF SDMX feed and can be downloaded by anyone.
- The site has not been shared with anyone yet. **The owner has decided to take the current deployment offline** (Part 0).

## Why

Releases `-19` and `-20` carry the UNICEF/WHO/World Bank Joint Child Malnutrition Estimates (JME, register row L-07), fetched directly from the UNICEF SDMX feed. UNICEF has not yet confirmed that they may be redistributed publicly, and the owner is asking UNICEF for approval. Until then, the owner needs a release and app build that contain **only FAOSTAT data and Natural Earth boundaries**. The owner also wants the pipeline to use the **FAOSTAT API with the owner's developer credentials**, alongside the bulk downloads, and wants the app and README to promote the FAOSTAT API to a wide public.

## Goal

0. The current deployment is taken offline, and the evidence is recorded.
1. A new real release config, `config/releases/2026-12-faostat-ne-21.yaml` (keep the repository's id convention; use the next free number), whose only sources are FAOSTAT domains and Natural Earth v5.1.2.
2. An app that works fully on that release. Every view that used the UNICEF feed shows an honest "not in this release" state, never a zero, an unexplained blank chart, or a stale value.
3. A FAOSTAT API adapter in the pipeline that signs in with the owner's credentials from GitHub secrets, used by the `data-release` workflow alongside the bulk archives.
4. A bilingual (EN/FR) landing-page section and a README section that explain and promote the FAOSTAT API.

Deliver this as small, reviewable PRs on short-lived `claude/…` branches (suggested split below). Do not deploy, publish a release, or dispatch a non-dry workflow run: those stay owner checkpoints.

## Part 0 — Take the current deployment offline (owner-authorised; do this first)

The owner authorised this on 21 December 2026. This session's GitHub proxy refuses `repos/{owner}/{repo}/pages` and `…/environments`, so you probably cannot do it yourself. If you cannot, give the owner these steps at the start of your first reply, then carry on with Parts A to D:

1. **Unpublish the site:** Settings → Pages → "Unpublish site" (or turn Pages off). Do not change the Pages source, the `github-pages` environment, or its protection rules, because the deploy workflow will need them again for `-21`.
2. **Withdraw the JME packages:** edit releases `data-2026-12-agri-fs-climate-19` and `-20` and set them back to **draft**, so their assets are no longer public. Do not delete them: they hold the approved checksums and the rollback history, and JME may come back if UNICEF approves. (API equivalent, owner only: `gh api -X PATCH repos/bakodramane/AgriNexus_FAOSTAT/releases/<id> -F draft=true`.)

Afterwards, verify what you can: the site root returns 404, and `gh api repos/bakodramane/AgriNexus_FAOSTAT/releases` lists both as `draft: true`. Record the result in `docs/PROJECT_STATUS.md` and `docs/DECISIONS.md` (new D-number). Update `docs/DEPLOYMENT.md`: the Path A rollback demonstration (`-19` ↔ `-20`) is suspended; the next deploy starts from `-21`, and a rollback demonstration needs a second FAOSTAT-only release.

## Part A — Data scope: FAOSTAT and Natural Earth only

**Keep:** the FAOSTAT domains in the `-20` config (QCL, RL, RFN, RP, FS, CAHD, OA, WCAD, CP, TCL, FBS, ET, GT, SDGB, LC) with **all** their series. This includes the FS series that FAO compiles from JME (for example `faostat.fs.210250.6132`, stunted children under 5, and the FS wasting, overweight, and anaemia items). The owner's decision (21 December 2026, record it as a D-number): FAO publishes these under its own terms in FAOSTAT, so they stay. Their citations keep naming FAOSTAT as the publisher; keep any existing note that names JME as FAO's source.

**Keep:** Natural Earth Admin 0 v5.1.2 (L-12).

**Remove from the release:** `sdmx_sources: [unicef_jme]` and every `unicef_jme.*` series; any derived series in `config/derived.yaml` that uses one; and any catalogue, theme, headline, SDG, or profile entry that would show the UNICEF-feed series as present.

**Where FAOSTAT covers the same indicator, use it.** Where the app showed a `unicef_jme.*` series (SDG 2.2.1 stunting, SDG 2.2.2 wasting and overweight, the stunting headline, the profile rows), check whether a FAOSTAT FS or SDGB series in the release carries that indicator. If so, point the view at it, with FAOSTAT's own label, unit, period, flags, and citation. Do not relabel one as the other, and do not mix them in one chart. List each mapping, with the series ids, in the PR description and in `docs/DECISIONS.md`. Where no FAOSTAT series exists, the view shows "Not in this release" / « Absent de cette version » with a short reason.

**Leave in place, unused by this release:** `pipeline/src/agrinexus/unicef.py`, `jme.py`, `config/series/unicef-jme.yaml`, the `unicef_jme` source entry, and their tests, so the UNICEF feed can return in a later release.

**Enforce it:** extend `scripts/check-dist.mjs` and `config/publish-allowlist.json` (or add a release-level allowlist field) so that a build of this release fails if any source other than FAOSTAT or Natural Earth appears in `dist/` (source, series, citation, or file). Add a test that proves the gate fails when a `unicef_jme` shard is planted.

**App changes:** `src/features/overview/headlines.ts`, `src/features/food-security/sdg.ts`, `src/features/profile/model.ts`, `src/core/catalogue/filter.ts`, and the EN/FR messages refer to `unicef_jme.*` ids. Make each one read availability from the release manifest instead of hard-coded ids. The catalogue still lists the UNICEF SDMX feed as a known source, marked "not included in this release". Features keep importing only from `core`, `data`, `geo`, `ui`, and `i18n`.

**Release title:** EN "FAOSTAT, agriculture, food security, trade totals, and climate and resources"; FR « FAOSTAT : agriculture, sécurité alimentaire, totaux du commerce, climat et ressources ».

## Part B — FAOSTAT API adapter with developer credentials

### What the owner's FAOSTAT Developer Portal page states (captured 21 April 2026)

- Portal: `https://www.fao.org/faostat/en/#developer-portal` (tabs: Welcome, Query builder, API documentation). Data are provided under the FAO statistical database Terms of Use: `https://www.fao.org/contact-us/terms/db-terms-of-use/en/`.
- Base URL: `https://faostatservices.fao.org/api/v1/`.
- Sign-in: `POST https://faostatservices.fao.org/api/v1/auth/login`, `Content-Type: application/x-www-form-urlencoded`, with form fields `username` (the account e-mail) and `password`. It returns an access token. The page does not show the response body: read the "API documentation" tab, or inspect one real response in the workflow (field **names** only; never log values).
- Requests: header `Authorization: Bearer <access token>`.
- Lifetimes: the access token lasts **60 minutes**; the session refresh token stays valid for **5 days of inactivity**. A release build takes 45 to 75 minutes, so the client must refresh or sign in again before expiry and on any 401. Retry the original request once only.
- Discovery: `GET /api/v1/{lang}/groupsanddomains` (`lang` = `en` or `fr`).
- Data: `GET /api/v1/{lang}/data/{domain}?area=…&item=…&element=…&year=…`, for example QCL, area 106 (Italy), item 15 (wheat), element **2510** (production), 2022.
- Health: `GET /api/v1/ping`.
- Community libraries listed by FAO: Python `faostat` (PyPI), R `FAOSTAT` (CRAN), and `faostat-mcp` (GitHub `berba-q/faostat-mcp`).

**Element codes differ.** The portal's example uses element `2510` for production, while the bulk archives and this repository's series register use `5510`. Do not assume a fixed offset. Build the mapping from the API's own code-list or dimension endpoints (see the API documentation tab), store it in config with its source and read date, and test it against the bulk archive for every element in the release. Check area and item codes the same way.

Read the "API documentation" tab and record in a new ADR in `docs/adr/`: endpoints used, parameters, paging, output formats, rate limits, error codes, and terms of use, with the read date. The portal is a single-page app; if you cannot read the tab, ask the owner for a PDF or text export, as they supplied for the Welcome tab. Do not invent parameters.

### Network

`faostatservices.fao.org` is **not** on this session's network allowlist (it lists `bulks-faostat.fao.org`, `www.fao.org`, and `data.fao.org`). Ask the owner to allow the exact host `faostatservices.fao.org`. Until then, write and test the adapter against recorded, credential-free fixture responses. GitHub-hosted runners reach the host without changes.

### Scope of use

The app stays static. Only the pipeline calls the API, and only while it builds a release; the browser never calls it, and no credential or token ever reaches the client bundle. Use the API for:

- the domain list and last-update dates (`groupsanddomains`), cross-checked with the bulk `datasets_E.json` catalogue;
- code lists and metadata in EN and FR, for the series in the config;
- targeted data queries for the release's series, cross-checked against the bulk archive.

Keep the bulk archives as the reference input and the fallback. For every input, record in the source lock and the manifest: the retrieval method (`api` or `bulk`), the endpoint path and query (never credentials or tokens), the retrieval time, the response size, and its SHA-256. Add an API-versus-bulk stratum to `pipeline/src/agrinexus/reconcile.py`: on a seeded sample, values, flags, units, periods, and censored strings must match. Any mismatch is a QA error for the owner and is never resolved silently. Missing stays missing.

### Credentials

- Secret names (owner-defined): **`FAOSTAT_USERNAME`** and **`FAOSTAT_PASSWORD`**. They live in a dedicated GitHub environment, **`faostat-api`**: deployments from `main` only, no required reviewer, and no other secrets (owner decision, 21 December 2026; record it as a D-number). The owner creates this environment and moves the two secrets into it from `github-pages`, where they were first created. Do not create, rename, move, or read secrets or environments. Until the owner confirms the move, write and test the code anyway; the live check waits.
- In `.github/workflows/data-release.yml`, add a fetch job with `environment: faostat-api` and `permissions: contents: read`. It runs the API fetch and hands the fetched files to the build as an artefact; never pass it the credentials. Keep the bulk fetch, build, and later steps in their current jobs. Pass both secrets through `env:` on the single step that needs them. Never pass them as command-line arguments, workflow inputs, outputs, or artefacts. Keep actions pinned by SHA. Give the job a clear name, for example "Fetch FAOSTAT inputs (API)", and set no `url:` (GitHub shows each run as a deployment to `faostat-api`; say so in `docs/RELEASING.md`).
- `deploy.yml` and `github-pages` stay as they are: no reference to `faostat-api` or the secrets. `pipeline/tests/test_workflows.py` must fail if `FAOSTAT_USERNAME` or `FAOSTAT_PASSWORD` appears anywhere except that one step of `data-release.yml`, if any other job references `faostat-api`, or if any job other than the deploy job references `github-pages`.
- Record the new environment and its secrets in `docs/SECURITY.md` and `docs/RELEASING.md`. `docs/DEPLOYMENT.md` stays true: the Pages environment holds no secrets.
- In the pipeline, read `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD` from the environment only. Send the password only in the form body of `POST /auth/login`. Keep tokens in memory only. Never log the username, password, tokens, or request headers or bodies. Turn off httpx and httpcore request logging for this client, and redact `Authorization` and form bodies from every error and traceback. Never write any of them to the cache, lock, manifest, change log, QA reports, or `dist/`. Add `::add-mask::` for the access token in the workflow step, in case anything echoes it.
- Without the credentials (local runs, CI on pull requests, forks), `fetch faostat --api` exits with a clear message, and the bulk path works as it does now. CI must pass without the secrets.
- Extend `scripts/security_scan.py` to catch JSON Web Tokens (`eyJ…` three-part strings), `Authorization: Bearer` values, and the literal secret names followed by values, in tracked files, logs, and `dist/`. Add tests with fake credentials and a fake token.
- New CLI commands, also listed in `CLAUDE.md` "Commands" in the same commit, for example:
  `uv run --project pipeline agrinexus fetch faostat --api --ping`
  `uv run --project pipeline agrinexus fetch faostat --api --catalogue`
  `uv run --project pipeline agrinexus fetch faostat --api --domain QCL [--series …]`
- Tests: `pytest` with recorded fixture responses (labelled synthetic where they hold values) and `httpx.MockTransport`. Cover: sign-in success and failure, token expiry mid-run and refresh, 401 retry once, rate limiting with backoff, paging, empty results, censored values, and the element-code mapping.
- A live check happens only in the workflow. After the PR merges, the owner dispatches `data-release` as a **dry run** for `-21`. Its log must show the ping and the API fetch passing, with no secret in the log.

### Recipes

`recipes/` stay free of credentials. Add an optional, separate API example (Python and R, using FAO's listed libraries or `httpx`) in the docs. It reads the reader's **own** credentials from environment variables, and it is excluded from `npm run recipes:test` unless the variables are set.

## Part C — Promote the FAOSTAT API (landing page and README)

Add a short bilingual section to the landing page (overview) and a README section, for example "Get the data yourself: the FAOSTAT API" / « Accéder vous-même aux données : l'API FAOSTAT ». In plain UK English and idiomatic French, it says:

- this release's data were retrieved from FAOSTAT through its bulk downloads and its API, using developer credentials;
- anyone can register for developer access on the FAOSTAT API Developer Portal (`https://www.fao.org/faostat/en/#developer-portal`), which has a query builder and the API documentation; data are provided under the FAO statistical database Terms of Use (link);
- one minimal example: sign in, then the Italy wheat production request above, with `<YOUR_ACCESS_TOKEN>` as a placeholder and a note that tokens last 60 minutes;
- the community libraries FAO lists (Python `faostat`, R `FAOSTAT`, `faostat-mcp`), described as FAO describes them: community-driven;
- the existing independence disclaimer, next to the section: AgriNexus is an independent project, not an FAO or UN product, and FAO does not endorse it.

Do not use FAO logos or FAO visual identity, or wording such as "official", "partner", or "powered by FAO". Never show a real token, e-mail address, or username, not even in screenshots. Keep the section accessible (headings in order, link text that names the destination, external links marked, contrast) and within the size budget. Add EN/FR message keys in the typed dictionaries, a unit test, and an axe check in the existing e2e spec. Run the checks in `docs/BRANDING_REVIEW.md` on the new copy and record the result.

## Part D — Docs and register

- `docs/LICENCE_REGISTER.md`: a change-log entry recording that `-21` excludes the UNICEF SDMX feed (L-07) until UNICEF answers, and keeps the FAOSTAT FS series that FAO compiles from JME, under L-01 (owner decision). Add the FAOSTAT API as a retrieval route for L-01 to L-06, under the same FAO terms. Do not change L-07's status.
- `docs/RELEASING.md`, `docs/SECURITY.md`, and `docs/DEPLOYMENT.md`: the API route, the secrets and their environment, the new source gate, and the suspended rollback path.
- `docs/PROJECT_STATUS.md`: done, verified evidence (commands and results), blocked, next, and the owner actions below.
- Release notes for `-21`: what was removed and why, in neutral terms ("held until redistribution terms are confirmed").

## Suggested PR split

1. Part 0 record, and release scope: the `-21` config, FAOSTAT substitutes or "not in this release" states, the source gate in `check:dist`, and tests.
2. The FAOSTAT API adapter, element-code mapping, reconciliation stratum, workflow environment, security scan, tests, and ADR.
3. The landing-page and README API section, in EN and FR, with the accessibility and branding checks.

## Checks to run (record any you could not run, and why)

`npm run typecheck && npm run lint`, `npm test`, `npm run schemas:check`, `uv run --project pipeline pytest`, ruff check and format, `uv run --project pipeline agrinexus release --fixtures`, `npm run e2e`, `npm run build && npm run size`, `npm run check:dist`, `security_scan.py --dist dist`, and `scripts/data_release.py --dry-run --fixtures`. If FAOSTAT's bulk host is reachable, also build `-21` locally from bulk inputs with `--dry-run`, run `AGRINEXUS_E2E_RELEASE=<dir> npm run e2e -- attribution real-release security`, and compare with `-20` using `release-diff`: only `unicef_jme.*` series should disappear. Explain any other difference.

## Acceptance criteria

- The current site is offline and the `-19` and `-20` releases are drafts, verified and recorded, or the owner's steps are handed over and recorded as open.
- The `-21` manifest lists only FAOSTAT and Natural Earth sources, with every FAOSTAT FS series from `-20` still present. `check:dist` fails on a planted `unicef_jme` file.
- No `unicef_jme` series id or `sdmx.data.unicef.org` URL appears in the `-21` `dist/`, except the catalogue's "not included in this release" entry (tested). FAOSTAT notes that name JME as FAO's source are allowed.
- Each former UNICEF-feed view shows either a FAOSTAT series with its own citation or an explicit EN/FR "not in this release" state. e2e and axe pass at desktop and 360 px.
- With the secrets, the workflow signs in, refreshes before the 60-minute expiry, and fetches through the API. Without them, CI is green and the bulk path works. No credential, token, or header appears in logs, artefacts, the lock, or `dist/`; the security scan and tests prove it.
- API-versus-bulk reconciliation reports 0 mismatches on the sample, including the element-code mapping, or lists every mismatch as a QA error for the owner.
- The landing page and README promote the FAOSTAT API and its Developer Portal in EN and FR, with verified links and the independence disclaimer.
- `CLAUDE.md` "Commands" lists every new command, and `pipeline/tests/test_workflows.py` passes.

## Owner actions to record (stop and ask; continue other work)

1. Part 0: unpublish the Pages site, and set releases `-19` and `-20` back to draft, if the agent cannot.
2. Create the `faostat-api` environment (`main` only, no reviewer), add `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD` to it, then delete both from `github-pages`. Confirm to the agent when done.
3. Allow `faostatservices.fao.org` in the agent's network policy.
4. Supply an export of the portal's "API documentation" tab, if the agent cannot read it.
5. Dispatch `data-release` for `-21` (dry run first), approve the draft's checksum, publish it, and deploy it when ready to share.

## Do not

- Deploy, publish or delete releases, create, move, or change environments or secrets, or change the Pages source or settings beyond what Part 0 states.
- Delete the UNICEF adapter, its tests, or its register row.
- Fill in, estimate, or relabel any value to replace a removed UNICEF-feed series.
- Call the FAOSTAT API from the browser, or put credentials or tokens anywhere other than the GitHub secrets and process memory.
- Commit any screenshot, PDF, or capture of the Developer Portal that shows a token or the owner's identity.
- Modify the upstream repositories.
