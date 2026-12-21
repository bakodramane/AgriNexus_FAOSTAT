# ADR 0007: FAOSTAT API as a retrieval route, with developer credentials

Status: accepted for the adapter; the data-query route is **not yet usable** (see "Not read, not assumed"). Date: 21 December 2026. Decision records: D-145.

## Context

The owner holds FAOSTAT Developer Portal credentials and wants the pipeline to use the FAOSTAT API next to the bulk downloads, and the app and README to promote the API. The bulk archives stay the reference input and the fallback. The app stays static: only the pipeline calls the API, only while building a release, never from the browser, and no credential or token reaches `dist/`.

## What was read, and when

Source: an export of the Developer Portal's **Welcome** tab, captured 21 April 2026 (supplied by the owner, not committed because it shows an access token and an identity), and the public `GET https://faostatservices.fao.org/api/v1/ping` (HTTP 200 without credentials, 21 December 2026).

| Item | What the Welcome tab states |
|---|---|
| Terms | Data are provided under the FAO statistical database Terms of Use, https://www.fao.org/contact-us/terms/db-terms-of-use/en/ |
| Base URL | `https://faostatservices.fao.org/api/v1/` |
| Sign-in | `POST …/auth/login`, `Content-Type: application/x-www-form-urlencoded`, form fields `username` (the account e-mail) and `password` |
| Requests | `Authorization: Bearer <access token>` |
| Lifetimes | access token 60 minutes; the session refresh token 5 days of inactivity |
| Discovery | `GET …/{lang}/groupsanddomains` (`en`, `fr`) |
| Data | `GET …/{lang}/data/{domain}?area=&item=&element=&year=`, example QCL, area 106, item 15, element **2510**, 2022 |
| Health | `GET …/ping` |
| Libraries | community-driven: Python `faostat` (PyPI), R `FAOSTAT` (CRAN), `faostat-mcp` (GitHub `berba-q/faostat-mcp`) |

## Not read, not assumed

The Developer Portal's **API documentation** tab has not been exported (owner action 25). Until it is, these are **unknown and not assumed anywhere in the code**:

- the refresh-token call (the client signs in again, 5 minutes before expiry and on a 401, instead);
- the shape of `groupsanddomains` and `data` responses, paging, page-size limits, output formats, and any rate limit (the client backs off on 408, 425, 429, 5xx, and honours `Retry-After`; no request interval is assumed);
- the documented error codes.

### What public community code shows (read 21 December 2026)

These are **community code, not FAO documentation**. The Python package `faostat` 2.0.1 (PyPI source distribution, file `faostat/faostat.py`) calls, under `https://faostatservices.fao.org/api/v1/`:

- `POST auth/login` with form fields `username` and `password`, and reads the token at `AuthenticationResult.AccessToken` (function `set_requests_args`). The client therefore tries that nested path first, then the flat names above.
- `GET {lang}/groups`, `GET {lang}/domains/{group}`, `GET {lang}/dimensions/{domain}` (response `data[].id`, each with `subdimensions[]` carrying `id`, `label`, `coding_systems`), and `GET {lang}/codes/{dimension}/{domain}` (response `data[]` with `code`, `label`, `aggregate_type`).
- `GET {lang}/data/{domain}` with the dimension filters plus `show_codes`, `show_unit`, `show_flags`, `show_notes`, `null_values`, `limit`, `offset`, `output_type=objects` (response `metadata.dsd` and `data`).

The R package `FAOSTAT` (CRAN) was not read: `cran.r-project.org` is outside this environment's network policy. Neither package is evidence for the element-code mapping; the mapping stays `unverified`.

### Read live (dry run 50812255617, 21 December 2026; key names and code lists, no values of any credential)

- **Sign-in response** (key names only): `AuthenticationResult.{AccessToken, ExpiresIn, IdToken, RefreshToken, TokenType}` and `ChallengeParameters`. The client reads `AuthenticationResult.AccessToken` explicitly and takes the refresh time from `AuthenticationResult.ExpiresIn` (seconds; the stated 60 minutes when it is missing or not a number). A reply without the access token is an error that lists key names, so a change of shape is visible. The refresh token is not used.
- **Code lists:** `GET {lang}/dimensions/{domain}` lists each domain's own dimensions (`area`, `element`, `item`, `year`, and for some domains `year3`, `month`, `source`, `release`, `yearwca`, `censusyear`; ET has no `item`), and `GET {lang}/codes/{dimension}/{domain}` returns `data[]` with `code`, `label`, and `aggregate_type`. The 164 saved files are the evidence behind `config/faostat_api.yaml`.
- **Codes:** area codes are FAO's own and equal the bulk codes in every domain (labels differ only for Nauru, "Naoero" in the API, and WCAD's API list has no regional aggregates). Item codes are equal in most domains; FS, CAHD, and SDGB differ. **Element codes differ for the same measure** (bulk 5312, 5412 against API 2312, 2413), and several bulk elements share one label that the API lists once (bulk FS 6121, 6123, 6128, and 6132 are all "Value" against the API's 6120; QCL 5111 and 5112 are both "Stocks" against 2111), so a label cannot tell them apart. `scripts/api_code_mapping.py` maps an element only on a unique label match (and QCL 5510 on the Developer Portal's own example), and lists every other one under `unmapped_elements` with its reason. **The mapping stays `unverified`:** it becomes `verified` only when the API's values equal the bulk values for a sample, which needs the data route. The probe now saves up to two data samples per domain (`probe_data_*.json`) so that the next dry run shows the data route's shape.

### What a disagreement means (the comparison rule)

`agrinexus.api_gate.gate` classifies the comparison (`scripts/api_vs_bulk.py --gate`, the build's step "Apply the API comparison rule"). The bulk archives are the reference input.

1. **Verified entry, mismatch:** a QA **error** that fails the build. A mismatch in the value string (censored strings included), flag, unit, or period means that the mapping or a source is wrong, and the owner must see it before publishing. The message lists the domain, area, item, element, period, both values, and the API endpoint; never a credential.
2. **Candidate (unverified) entry, mismatch:** a QA **warning**. The entry stays unverified, the change log lists it, and the release is not blocked.
3. **API unavailable** (sign-in failed, timeout, or no artefact): no comparison runs, and `api_status: unavailable` with the reason is recorded (PR 90). That is not an error.
4. **Edition skew:** when the API catalogue's date for a domain differs from the bulk archive's `catalogue_date_update`, that domain's comparison is **skipped** with both dates, and is neither an error nor a warning. The API's date is the `date_update` field of each domain in `groupsanddomains_en.json`, the domain catalogue `fetch-api` saves on every run (read from the 21 December 2026 artefact: QCL `date_update` 2025-12-31, as its bulk archive). No new request is needed. Where a domain has no such date, nothing is skipped: the comparison runs, and a mismatch message says "API edition unknown" beside the bulk edition, so the owner can tell a possible timing difference from a real fault.

Tests: `pipeline/tests/test_faostat_api.py` (one per case) and `pipeline/tests/test_workflows.py` (the step's place in the build).

### Edition dates, API against bulk (21 December 2026)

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

**Scope of each verification.** Each verified element rests on **one area (Italy, 106) in one sample** per element. That confirms the code mapping (the API element and item codes, the units, and the row shape) for that element; it does not show that every area, period, or flag agrees. The bulk dates in the table above were checked against the published `-21` source lock (`vintage` of the 15 `kind: data` entries) by the orchestrator session on 21 December 2026: all 15 are identical.

### Data samples compared with the bulk archives (probe of 21 December 2026)

The second `faostat-api-inputs` artefact held 21 `probe_data_*.json` samples (Italy, area 106, one candidate series per sample, up to two per domain). `scripts/api_vs_bulk.py` compared every row of each sample with the same series in the fetched bulk archive: value, flag, unit, and period (month, census round, or source where the domain has one). **Result: 2,103 rows in 21 samples across QCL, TCL, FBS, RL, RP, RFN, GT, LC, OA, ET, and WCAD, 0 mismatches** (`docs/registry/2026-12-21-api-vs-bulk.json`).

What the samples showed:
- The data route is `GET {lang}/data/{domain}?area=&item=&element=`; the response is `{metadata: {processing_time, datasource, dsd}, data: [...]}`, where `dsd` lists each column's `key`, `type`, and `dimension_id`. Rows hold `Domain Code`, `Area Code`, `Element Code`, `Item Code` (not for ET), the period columns, `Unit`, `Value`, `Flag`, `Flag Description`, and `Note` (WCAD, ...), all strings.
- **The rows carry the bulk element codes, not the query's.** A query for element 2510 returns rows with `Element Code` 5510. The element-code difference exists in the query and the code lists only.
- Values are strings. The bulk files write fixed decimals (`13933400.000000`) where the API drops trailing zeros (`13933400`). `reconcile.same_value` therefore compares plain numbers by value and every other string (censored values such as `<2.5`, empty values) exactly.
- ET has no `item` dimension: the query's `item` was accepted and ignored. WCAD's period dimensions come as labels (`WCA Round`, `Census Year`), not codes.
- The API returned the full history for the area (for example 64 QCL years), so in these samples a query without `year` was complete.

**Why there are no samples for FS, CAHD, CP, and SDGB.** `probe_data_samples` queries only mapped elements, and the elements of these four domains are unmapped (shared labels, differing codes, or no unique label match), so the probe skips them rather than guess a query. Checked against the 21 sample files: they cover ET, FBS, GT, LC, OA, QCL, RFN, RL, RP, TCL, and WCAD only. These domains stay unmapped until the API documentation tab or a verified sample settles their codes.

**Probe-only runs.** The data-release workflow has a `probe_only` input (default false). It runs the `fetch-api` job alone and skips `build` and `draft`, so a probe needs no new release id and no tag check.

**Status of the mapping.** 17 of the 27 element candidates (ET 7271; FBS 5611, 5911; GT 723113; LC 5007; OA 511, 551; QCL 5312, 5510; RFN 5159; RL 5110; RP 5157, 5159; TCL 5610, 5622; WCAD 5017, 60850) and the items that were sampled are marked `verified` in `config/faostat_api.yaml`, each with its sample file, SHA-256, and row count. `fetch faostat --api --domain D` queries only verified entries; it refuses the other 10 candidates and the 15 unmapped elements. The file status is `partial`.

### The probe

`agrinexus fetch faostat --api --probe config/releases/<id>.yaml` (run by `fetch-api` after the ping and the catalogue) signs in, prints the **key names** of the sign-in response (never values), and saves `groups`, `dimensions/{domain}`, and every `codes/{dimension}/{domain}` response, English and French, for each domain in the release config, as `probe_*.json` in the artefact. The owner's first dry run therefore delivers the evidence for `config/faostat_api.yaml`; `--domain` keeps refusing until that mapping is verified from those files.

TODO for the owner's export: record here the endpoints, parameters, paging, formats, rate limits, error codes, and the code-list endpoints, with the read date.

## Element, area, and item codes

The portal's example uses element **2510** for wheat production where the bulk archives and `config/series/` use **5510**. No offset is assumed. `config/faostat_api.yaml` holds the mapping with its source and read date; it is `status: unverified` and empty, and `agrinexus fetch faostat --api --domain D` **refuses** to query until every element it needs has a verified entry (`CodeMapping.api_element`). Verification means: read the codes from the API's own code lists, store them with the endpoint and date, and test them against the bulk archive for every element in the release through `reconcile.reconcile_api`. Area and item codes are checked the same way (an empty map means "same code", to be confirmed).

## Decision

1. **Adapter** `pipeline/src/agrinexus/faostat_api.py`: sign-in with `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD` from the environment only; the password only in the form body of `POST auth/login`; the token in memory only; re-sign-in 5 minutes before the 60-minute expiry and once on a 401 (the original request is retried once only); backoff for 429 and 5xx; HTTPS only; no redirects followed. Request logging of httpx and httpcore is switched off; error messages hold the method, path, and status only, never a header, body, token, or credential. On GitHub's runner the client prints `::add-mask::<token>` after sign-in.
2. **Commands:** `agrinexus fetch faostat --api --ping | --catalogue | --domain D [--series ID]`. Without the credentials the command exits 3 with a message; the bulk path is unchanged and CI needs no secrets.
3. **Provenance:** every API file gets a receipt (`method: api`, endpoint, query, retrieval time, size, SHA-256; never a credential or token). The source lock lists them under `api_inputs`; each bulk entry carries `retrieval: bulk`.
4. **Reconciliation:** `reconcile.reconcile_api` compares a seeded, element-stratified sample of bulk rows with the API's rows: raw value strings (so `<2.5` must match exactly), flags, units, and periods. Missing stays missing. Every mismatch is listed as a QA error for the owner and none is resolved silently. It is **not yet wired into the release build**, because the API's response rows cannot be turned into `SourceRow` until the response shape is known.
5. **Workflow:** the `data-release` job `fetch-api` ("Fetch FAOSTAT inputs (API)") runs in the `faostat-api` environment (deployments from `main` only, no reviewer, no other secrets; created by the owner), with `contents: read`. The secrets reach only its one fetch step, through `env:`. It runs the ping and the domain catalogue in English and French, and hands the files to `build` as the seven-day artefact `faostat-api-inputs`. **A failure of this job never blocks a release:** `build` runs with `if: ${{ !cancelled() }}`, the artefact download may find nothing, and the bulk archives remain the reference input. The absence is never silent: the fetch records `status.json` (unavailable, and why, never a secret), the source lock carries `api_status` (`available` or `unavailable` with the reason; required by the lock schema), and the build job's summary says so. The job also refuses a `config` that is not `config/releases/*.yaml` before any credential is used. `deploy.yml` and `github-pages` hold no reference to `faostat-api` or the secrets. `pipeline/tests/test_workflows.py` fails on any breach. GitHub lists each run as a deployment to `faostat-api`.
6. **Scan:** `scripts/security_scan.py` also finds a literal value after `FAOSTAT_USERNAME` or `FAOSTAT_PASSWORD`, JSON web tokens, and `Authorization: Bearer` values, in tracked files, logs, and `dist/`.

## Consequences

- The first live check is the owner's dry run of `data-release` for `-21`: its log shows the ping and the catalogue fetch, with no secret.
- Per-series data queries, paging, and the live API-versus-bulk reconciliation need the API documentation export and the verified mapping. Until then the bulk archives are the only source of observations, and the API adds the catalogue, the lock entries, and the connectivity check.
- Terms of use: data retrieved through the API are used under the same FAO terms as the bulk files (L-01 to L-06 in `docs/LICENCE_REGISTER.md`).
