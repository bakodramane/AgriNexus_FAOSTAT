# CLAUDE.md — AgriNexus_FAOSTAT

AgriNexus is an independent, open-source, bilingual (EN/FR) analytical atlas of FAOSTAT data. It merges four existing apps (AgriWorld, Zero Hunger Explorer, Food Trade Navigator, AgriClimate Explorer) into one static web application with one data release. It is not an FAO or UN product.

The full specification is `docs/agent/BUILD_BRIEF.md`. Read the sections relevant to your current task; do not load the whole brief into every session. Current progress, blockers, and the next task live in `docs/PROJECT_STATUS.md`.

## Session protocol

1. Read `docs/PROJECT_STATUS.md` and the brief sections cited by the next open task.
2. State a short plan (files, tests, acceptance criteria with requirement IDs) before editing.
3. Implement in small, reviewable commits on a short-lived branch. One milestone task per PR.
4. Run the checks listed under "Commands" that cover what you changed. Re-run only failing tests while fixing.
5. Update `docs/PROJECT_STATUS.md` (done, verified evidence, blocked, next) before ending the session.
6. If you hit an owner checkpoint (below), record it under "Owner actions" in the status file, then continue with work that does not depend on it.

## Priority order when rules conflict

1. Privacy, secrets, and data-rights restrictions
2. Statistical correctness and honest provenance
3. Accessibility (WCAG 2.2 AA target)
4. Working integrated functionality
5. Performance budgets
6. Feature parity with the upstream apps
7. Visual polish

## Hard rules

- Never invent, estimate, or "fill in" statistics. Real data comes from approved source releases; test data lives in `fixtures/`, is labelled synthetic, and is excluded from production builds by an allowlist.
- Never report a test, build, deployment, or screenshot as done without having run or captured it in this repository. Record unrun checks and why.
- Missing is not zero. Preserve flags, censored strings (for example `<2.5`), bounds, units, periods, and source release on every observation, chart, and export.
- No mandatory accounts, paid APIs, trackers, external AI services, or runtime servers. No secrets in code, URLs, logs, fixtures, or client bundles.
- No FAO/UN logos or wording that implies endorsement. Show the bilingual independent-project disclaimer.
- Do not modify, archive, or open PRs on the upstream repositories. Read them at the SHAs pinned in `docs/UPSTREAM_AUDIT.md`.
- No iframes, redirects, or four sub-apps as a substitute for integration.

## Owner checkpoints (stop that line of work and ask)

- Enabling GitHub Pages, creating environments or secrets, or deploying to production
- Publishing any dataset whose redistribution status is not "cleared" in `docs/LICENCE_REGISTER.md` (CHIRPS, CROPGRIDS, FAO Crop Calendar, IPC/CH, and the detailed trade matrix need explicit review)
- Any decision about using "FAOSTAT" in the product name or repository name beyond the descriptive subtitle
- Billable infrastructure or a change of hosting
- Changes to upstream repositories, the portfolio site, or existing public URLs

## Stack (defaults; deviate only with an ADR in `docs/adr/`)

- Node 24 LTS, npm, single `package.json` and lockfile; Vite 8, React 19, TypeScript strict
- MapLibre GL JS for maps, d3-geo for SVG fallback and trade-flow arcs, ECharts 6 (tree-shaken) for charts, Zustand for state, i18next with typed EN/FR dictionaries
- Vitest + Testing Library, Playwright + axe-core, ESLint with module-boundary rules
- Python 3.12 via `uv` (`pipeline/pyproject.toml`, `uv.lock`); polars, DuckDB, pyarrow, jsonschema, httpx, pytest, ruff

## Layout

```
src/app/        shell, routing, URL state            src/core/      contracts, filters, statistics (pure TS)
src/data/       manifest reader, shard loader        src/geo/       map abstraction, SVG fallback, flows
src/ui/         design system, charts, tables        src/i18n/      EN/FR messages and formatters
src/features/   agriculture, food-security, trade, climate, compare, catalogue, build, profile
pipeline/       adapters, harmonisation, QA, release builder (Python)
recipes/        standalone credentials-free FAOSTAT recipes (python, r, typescript)
config/ schemas/ fixtures/ tests/ docs/ docs/adr/ scripts/
```

`src/core` imports nothing from React or the browser. Features import from `core`, `data`, `geo`, `ui`, and `i18n`, never from each other.

## Commands

```
npm ci && uv sync --project pipeline          # install
npm run dev                                   # dev server; serves releases/ at /data/ (dev only)
npm run typecheck && npm run lint             # static checks
npm test -- <pattern>                         # unit tests (Vitest)
npm run e2e -- <spec>                         # Playwright + axe (builds the fixture release with uv first)
AGRINEXUS_E2E_RELEASE=<release dir> npm run e2e -- real-release   # same checks on a locally built real release
uv run --project pipeline pytest <path>       # pipeline tests
uv run --project pipeline agrinexus sources             # list the source register (config/sources.yaml)
uv run --project pipeline agrinexus fetch faostat --domain QCL [--input DIR]   # fetch or register a bulk archive
uv run --project pipeline agrinexus fetch faostat --domain QCL --labels fr   # French code lists only, by range requests
uv run --project pipeline agrinexus fetch faostat --catalogue   # fetch and cache live datasets_E.json domain catalogue
uv run --project pipeline agrinexus fetch faostat --api --ping   # FAOSTAT API health check (no credentials); --api needs FAOSTAT_USERNAME and FAOSTAT_PASSWORD for the rest
uv run --project pipeline agrinexus fetch faostat --api --catalogue   # domain list in EN and FR through the API (developer credentials; ADR 0007)
uv run --project pipeline agrinexus fetch faostat --api --probe config/releases/<id>.yaml   # sign-in key names and each domain's code lists, EN and FR, as probe_*.json (developer credentials; ADR 0007)
uv run --project pipeline python scripts/api_code_mapping.py --probe <probe dir> --config config/releases/<id>.yaml --read-on YYYY-MM-DD [--verified FILE] [--write]   # compare the API code lists (probe_*.json) with the bulk archives; --write regenerates config/faostat_api.yaml (candidates only)
uv run --project pipeline python scripts/api_vs_bulk.py --probe <probe dir> [--out FILE] [--gate]   # --gate applies the ADR 0007 rule (verified mismatch fails, candidate warns); compare each probe_data_*.json sample with the bulk archive, every row (value, flag, unit, period); input for api_code_mapping.py --verified
uv run --project pipeline agrinexus fetch faostat --api --domain QCL [--series ID]   # per-series API queries; refuses until config/faostat_api.yaml is verified
uv run --project pipeline agrinexus fetch boundaries      # Natural Earth files named in config/geography.yaml
uv run --project pipeline agrinexus fetch unicef_jme [--input DIR]   # UNICEF SDMX JME query and structure (config/sources.yaml)
uv run --project pipeline agrinexus series                # series register: one identity per series (config/series/)
uv run --project pipeline agrinexus series --verify [--domain D] [--out FILE]   # register against fetched archives
uv run --project pipeline agrinexus trade-scope [--out FILE]   # TM partner crosswalk and trade-scope row counts (config/trade.yaml; needs TCL, TM, OA)
uv run --project pipeline agrinexus release --fixtures   # build the synthetic fixture release into releases/
uv run --project pipeline agrinexus release --config config/releases/<id>.yaml   # real release from fetched inputs
uv run --project pipeline agrinexus release-diff <release dir> [--previous <release dir or manifest.json>] --out <dir>   # change log, Markdown and JSON
uv run --project pipeline python scripts/data_release.py --dry-run --work <dir> --release-id <id> --config config/releases/<id>.yaml [--cached --data-dir <dir>] [--previous <dir, manifest.json, or .tar.zst>]   # the data-release workflow's steps; uploads nothing; needs npm run build (docs/RELEASING.md)
uv run --project pipeline python scripts/data_release.py --dry-run --work <dir> --fixtures   # same on fixtures; stops at check:dist, as synthetic data must
npm run build && npm run size                 # production build and size budget
uv run --project pipeline python scripts/deploy_build.py --package <data-<id>.tar.zst> --sha256 <hex> [--sha256-file <asset>] [--builds 2] [--summary FILE] [--result FILE]   # the deploy workflow's build job: both checksums, unpack, current.json, Pages build, gates, dist/ checksum; uploads and deploys nothing (docs/DEPLOYMENT.md)
AGRINEXUS_LIVE_URL=<site root, ending /AgriNexus_FAOSTAT/> [AGRINEXUS_EXPECT_RELEASE=<id>] npm run e2e:live   # live smoke spec against a deployed or `vite preview` site; `npm run e2e` skips it when the variable is unset
npm run e2e:live:preview                      # the live smoke spec against a local `vite preview` of a Pages build with the fixture release, no AGRINEXUS_EXPECT_RELEASE (CI runs it after `npm run e2e`; D-156, ADR 0009)
npm run screenshots -- --release <release dir>   # documentation screenshots from a Pages build of a real release, into docs/screenshots/ (refuses synthetic data)
npm run recipes:test                          # standalone Python, R (when installed / required in CI), and TypeScript recipes against fixtures
npm run perf -- --release <id> [--releases DIR] [--profile mid-tier|desktop|all] [--runs N] [--out FILE] [--route '/#/…'] [--manifest-only] [--dense-only] [--memory-only]   # cold/warm load profiles, other pages, and budgets; --manifest-only loads a 1.9.0 release the pre-entry way; --dense-only and --memory-only run the dense-flow stress pass or peak memory alone (docs/PERFORMANCE.md)
npm run check:dist                            # production allowlist: refuses fixtures, synthetic or uncleared data, and missing third-party notices
uv run --project pipeline python scripts/security_scan.py --dist dist   # secrets and private data in tracked files and dist/ (CI runs it with python3; docs/SECURITY.md)
uv run --project pipeline python scripts/security_scan.py --history [--locations]   # every line ever added: counts only
npm run schemas:types                         # regenerate TS contract types after editing schemas/
npm run schemas:check                         # fail if the generated TS contract types are stale
uv run --project pipeline python scripts/vectors/breaks.py   # regenerate the legend-break vectors both suites check (M3-01)
npm audit --audit-level=moderate              # npm dependency audit
uv run --project pipeline ruff check pipeline && uv run --project pipeline ruff format --check pipeline
uv run --project pipeline ruff check recipes/python && uv run --project pipeline ruff format --check recipes/python
uv run --project pipeline pip-audit --skip-editable   # pipeline dependency audit
```

CI (`.github/workflows/ci.yml`) runs all of these on every pull request and on `main`, with a read-only token and actions pinned by SHA; `pipeline/tests/test_workflows.py` keeps it in step with this list. Dependabot (`.github/dependabot.yml`) proposes monthly updates.

Set `AGRINEXUS_BASE=/AgriNexus_FAOSTAT/` for a GitHub Pages build (ADR 0003). Playwright uses a preinstalled Chromium when present (`PW_CHROMIUM_PATH`, default `/opt/pw-browsers/chromium`); set `PW_USE_BUNDLED=1` to use Playwright's own download.

Keep this list true. If you add or rename a script, update it here in the same commit.

## Working habits

- Do not print large data files to the terminal. Use `head`, DuckDB queries, or row counts.
- Use subagents for broad read-only exploration (for example one per upstream repository) and have them write findings to `docs/`.
- Port tested upstream logic and its tests before rewriting it; cite the upstream file and SHA in the commit message.
- Prefer British English in docs and UI copy, and idiomatic French in `fr` messages.
