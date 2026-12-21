# Security controls

AgriNexus is a static site: no server of ours, no accounts, no cookies, no trackers, and no upload. The planned host is GitHub Pages. Nothing is deployed yet. This page records what M6-02 put in place (`R-SEC-01` to `R-SEC-04`, `R-PACK-02`, `P-PL-08`), what was measured, and what these controls do not do. Results are dated 15 December 2026.

| Test ID | What it proves | Where |
|---|---|---|
| `T-SEC-01` | The secret and private-data scan finds what it should and never prints a value | `pipeline/tests/test_security_scan.py`; the scan itself in CI |
| `T-SEC-02` | The built page carries the policy, nothing violates it, and it is enforced | `tests/unit/csp.test.ts`, `tests/e2e/security.spec.ts` |
| `T-SEC-03` | No request leaves the page's own origin | `tests/e2e/security.spec.ts` |
| `T-SEC-04` | Application code has no raw-HTML or string-evaluation sink | `tests/unit/raw-html.test.ts` |

## Content Security Policy (R-SEC-02)

The production `index.html` carries this `<meta http-equiv="Content-Security-Policy">`, added at build time by `scripts/vite/csp.ts`:

```text
default-src 'self';
script-src 'self' 'sha256-Ba2izPZFj49knw0+QPcd+D9oIxWWz2jU+qlKrpVs640=';
style-src 'self';
img-src 'self' data: blob:;
font-src 'self';
connect-src 'self';
worker-src 'self';
object-src 'none';
base-uri 'self';
form-action 'none'
```

There is no external host, no `'unsafe-inline'`, and no `'unsafe-eval'`. The same policy serves the root base and the `/AgriNexus_FAOSTAT/` base (ADR 0003).

- **The one inline script** is the pre-paint theme script (D-132). The build hashes it as the browser does, after turning CRLF into LF, and fails if `index.html` gains a second inline script. A test compares the hash with the bytes of the built file.
- **`style-src 'self'` needs no exception.** React and ECharts set styles through the CSS object model, which the policy allows. An ECharts tooltip given a `position` draws its arrow with a `style` attribute, which the policy would refuse; no chart sets one. If one does, set `confine: true` on that tooltip.
- **`worker-src` has no `blob:`.** MapLibre starts its worker from a same-origin asset URL.
- **`img-src data: blob:`** covers MapLibre's control icons and drawing an SVG export to PNG. A test checks that inline styles survive that drawing.
- **The development server has no policy**, because it needs inline styles and a WebSocket.
- **The profiler (`scripts/perf.mjs`) sets the policy aside** in its own browser contexts (`bypassCSP`): Playwright's waits evaluate code in the page, which the policy refuses. It measures speed only.

`tests/e2e/security.spec.ts` visits every module on the built site, under both base paths, with a stored light and a stored dark theme, on desktop and at 360 px: the interactive map and globe toggle, map and chart SVG and PNG exports, CSV and metadata downloads, every Example Gallery link, period playback, tooltips, and French. It records `securitypolicyviolation` events, console messages, and page errors: **0 violations**, on the fixture release and on the `-18` candidate. A separate test injects a script, a `style` attribute, and an outside `fetch`, and checks that all three are refused, so a zero means something.

### What a meta policy cannot do on GitHub Pages

GitHub Pages does not let us set response headers. A `<meta>` policy therefore:

- cannot use `frame-ancestors`: the browser ignores it;
- cannot use `report-uri` or `report-to`, so no violation is reported back from readers;
- cannot use `sandbox`;
- applies only from where the parser reaches it (it is placed straight after the charset, before every script and link);
- does not restrict a dedicated worker loaded from a network URL, which takes its policy from its own response headers. MapLibre's worker is such a worker. It is the library's own file served from our origin, and the request test records requests made inside workers.

No other security headers can be added either (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and cross-origin isolation).

### Clickjacking and framing

**Not mitigated.** Another site can show AgriNexus in a frame, and on this host nothing can prevent it. The impact is low: there are no accounts, sessions, or personal data, and the only stored state is the theme preference. A script that breaks out of frames would be partial, and is not used. Full mitigation needs a host that sends headers, which is an owner decision (hosting checkpoint).

## No external runtime requests (R-SEC-04)

The published app loads only from its own origin. Links to FAO and other sites are ordinary `<a href>` links that the reader chooses to follow.

The same browser tour records every request and WebSocket, and fails on any other origin: **0 external requests**, on fixtures (in CI) and on the `-18` candidate (locally). Requests made inside workers are recorded, which a test of its own checks. DNS-prefetch and preconnect hints would not appear as requests; the page has none.

If a feature ever needs an outside host, stop and record it for the owner. Do not add it to the policy.

## Secret and private-data scan (R-SEC-03, R-PACK-02, P-PL-08)

```text
uv run --project pipeline python scripts/security_scan.py --dist dist
uv run --project pipeline python scripts/security_scan.py --history --locations
```

`scripts/secret_scan.py` is ported from AgriClimate Explorer (`NOTICE`). `scripts/security_scan.py` adds to it and is the command CI runs, on every tracked file and on the built `dist/`.

| Looks for | Detail |
|---|---|
| Secrets | Private keys; AWS, GitHub, GitLab, Google, Slack, Stripe, npm, and AI-service tokens; bearer and web tokens; passwords in URLs; quoted credentials; `.env` and key files |
| Private data | Home-directory paths (Windows, Unix, and Git Bash forms); email addresses outside reserved example domains and the allowlist; the user and host names of the machine running the scan; anything but hardware fields under a JSON `host` key |
| `R-PACK-02` material | Column or key names in `fixtures/` that suggest microdata, survey design identifiers, contributor shares, or coordinates; fixture files that cannot be read as text |

It prints the file, line, and rule, never the value. It is not a substitute for a dedicated scanner or GitHub secret scanning: it has no entropy detection, and does not unpack archives or compressed files.

**Allowlist** (`scripts/security_scan_allowlist.json`). An exception names a file pattern, a rule, and the SHA-256 of one exact value, with a reason; an entry that no longer matches anything fails the scan. Today: made-up credentials in the URL-redaction test; the sampling strata of the reconciliation check in synthetic QA-report fixtures; the owner's published credit line (D-11); and the two public no-reply addresses of Anthropic and GitHub. The upstream audits gave a sandbox clone path, which was removed instead.

**Results**

| Scope | Findings |
|---|---:|
| Tracked files | 0 |
| Built `dist/` | 0 |
| `dist/` with the `-18` candidate staged (2,600 files) | 0 |
| Git history, file contents and messages (332 commits) | 16 |

The history findings are lines that were later removed:

| Rule | Added lines | Distinct values | Files |
|---|---:|---:|---:|
| Windows home path | 4 | 1 | 2 |
| This machine's account name (the same lines) | 4 | 1 | 2 |
| Unix home path (a generic sandbox user) | 8 | 1 | 4 |

No secret was found. Commit metadata also holds 2 author or committer addresses outside the allowlist, as any Git repository does. History has not been rewritten: that is the owner's decision (owner action 17).

## Workflows (R-SEC-03)

`pipeline/tests/test_workflows.py` applies these rules to every workflow and local action, present and future, and has a case that breaks each one:

- every action is pinned by full commit SHA, with a version comment;
- `permissions` is set at the top of each workflow and is read-only;
- a write scope is allowed only per job, listed in `WRITE_SCOPES` with a reason (none today), and never in a workflow that a pull request can start;
- no secrets, no `pull_request_target`, and no `workflow_run`;
- every checkout sets `persist-credentials: false`.

## Dependency audits

| Command | 15 December 2026 |
|---|---|
| `npm audit --audit-level=moderate` | 0 vulnerabilities |
| `uv run --project pipeline pip-audit --skip-editable` | no known vulnerabilities (the local `agrinexus` package is skipped as editable) |

CI runs both on every pull request. Dependabot proposes monthly updates.

## Input safety (R-SEC-01)

No `dangerouslySetInnerHTML`, `innerHTML`, `insertAdjacentHTML`, `document.write`, `srcdoc`, `eval`, or `new Function` in `src/` (`T-SEC-04`). Where release or reader text reaches markup:

| Path | Input | Handling |
|---|---|---|
| ECharts tooltips (trend, compare, and scatter charts), which the library writes as HTML | Release labels, values, periods, and flags | `escapeHtml` |
| SVG and PNG export (`src/core/export/image.ts`) | Release labels, legend, and caption text | `escapeXml`; the result is a downloaded file or an image drawn to a canvas, never inserted as markup |
| Links from release data (catalogue and licence pages) | Release URLs | Set as React attributes; the policy refuses `javascript:` URLs |
| Theme script in `index.html` | `localStorage` | Only `light` and `dark` are accepted |
| URL hash | Reader input | Unknown parameters are rejected (`tests/e2e/smoke.spec.ts`) |

Fonts are the system's and every asset is local: the CSS names no web font or outside `url()`, and the policy and request test would catch one.

**Pipeline archives.** `pipeline/src/agrinexus/archive.py` checks member names and limits sizes. `pipeline/tests/test_archive.py` covers path traversal, unsafe names, compression-ratio bombs, symbolic links, unexpected types, duplicates, member counts, size limits, corrupt files, and members that inflate past their declared size; `pipeline/tests/test_remote_zip.py` covers transfer and member caps and checksums for range reads.

## Data rights and third-party notices

The per-dataset review of the M6 candidate is in `docs/LICENCE_REGISTER.md`, "M6-03 publication review". The built site's code notices are `dist/THIRD_PARTY_NOTICES.txt` (D-135).

## FAOSTAT API credentials (ADR 0007, D-145)

The pipeline can read FAOSTAT through its API with the owner's developer credentials. They are two GitHub secrets, **`FAOSTAT_USERNAME`** and **`FAOSTAT_PASSWORD`**, held in a dedicated environment, **`faostat-api`** (deployments from `main` only, no required reviewer, no other secrets; created and filled by the owner, who also removed them from `github-pages`). Rules, each held by a test:

- Only the `fetch-api` job of `data-release.yml` ("Fetch FAOSTAT inputs (API)", `contents: read`, no `url:`) uses the environment, and only its one fetch step reads the secrets, through `env:`. Never a command-line argument, input, output, or artefact. `deploy.yml` and the `github-pages` environment hold no reference to either (`pipeline/tests/test_workflows.py`).
- In the pipeline the credentials come from the environment only. The password is sent only in the form body of `POST auth/login`; tokens stay in memory. Nothing logs the username, password, tokens, headers, or bodies; httpx and httpcore request logging is off; error messages carry the method, path, and status only; the runner masks the token (`::add-mask::`). No credential or token enters the cache, source lock, manifest, change log, QA report, or `dist/`.
- Without the credentials (local runs, pull-request CI, forks) `fetch faostat --api` exits with a message, and the bulk path works as before.
- `scripts/security_scan.py` finds a literal value after the two names, JSON web tokens, and `Authorization: Bearer` values in tracked files, logs, and `dist/` (`pipeline/tests/test_security_scan.py`, with fake credentials and a fake token).
- Never commit a screenshot, PDF, or capture of the Developer Portal that shows a token or an identity.
- The Pages environment still holds no secrets (`docs/DEPLOYMENT.md`).
