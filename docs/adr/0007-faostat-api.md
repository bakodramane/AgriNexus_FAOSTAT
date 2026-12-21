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

- the sign-in response's field names (the client tries `access_token`, `accessToken`, `AccessToken`, `token`, `id_token` and, if none matches, reports the key *names* only);
- the refresh-token call (the client signs in again, 5 minutes before expiry and on a 401, instead);
- the shape of `groupsanddomains` and `data` responses, paging, page-size limits, output formats, and any rate limit (the client backs off on 408, 425, 429, 5xx, and honours `Retry-After`; no request interval is assumed);
- the documented error codes and the code-list or dimension endpoints.

TODO for the owner's export: record here the endpoints, parameters, paging, formats, rate limits, error codes, and the code-list endpoints, with the read date.

## Element, area, and item codes

The portal's example uses element **2510** for wheat production where the bulk archives and `config/series/` use **5510**. No offset is assumed. `config/faostat_api.yaml` holds the mapping with its source and read date; it is `status: unverified` and empty, and `agrinexus fetch faostat --api --domain D` **refuses** to query until every element it needs has a verified entry (`CodeMapping.api_element`). Verification means: read the codes from the API's own code lists, store them with the endpoint and date, and test them against the bulk archive for every element in the release through `reconcile.reconcile_api`. Area and item codes are checked the same way (an empty map means "same code", to be confirmed).

## Decision

1. **Adapter** `pipeline/src/agrinexus/faostat_api.py`: sign-in with `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD` from the environment only; the password only in the form body of `POST auth/login`; the token in memory only; re-sign-in 5 minutes before the 60-minute expiry and once on a 401 (the original request is retried once only); backoff for 429 and 5xx; HTTPS only; no redirects followed. Request logging of httpx and httpcore is switched off; error messages hold the method, path, and status only, never a header, body, token, or credential. On GitHub's runner the client prints `::add-mask::<token>` after sign-in.
2. **Commands:** `agrinexus fetch faostat --api --ping | --catalogue | --domain D [--series ID]`. Without the credentials the command exits 3 with a message; the bulk path is unchanged and CI needs no secrets.
3. **Provenance:** every API file gets a receipt (`method: api`, endpoint, query, retrieval time, size, SHA-256; never a credential or token). The source lock lists them under `api_inputs`; each bulk entry carries `retrieval: bulk`.
4. **Reconciliation:** `reconcile.reconcile_api` compares a seeded, element-stratified sample of bulk rows with the API's rows: raw value strings (so `<2.5` must match exactly), flags, units, and periods. Missing stays missing. Every mismatch is listed as a QA error for the owner and none is resolved silently. It is **not yet wired into the release build**, because the API's response rows cannot be turned into `SourceRow` until the response shape is known.
5. **Workflow:** the `data-release` job `fetch-api` ("Fetch FAOSTAT inputs (API)") runs in the `faostat-api` environment (deployments from `main` only, no reviewer, no other secrets; created by the owner), with `contents: read`. The secrets reach only its one fetch step, through `env:`. It runs the ping and the domain catalogue in English and French, and hands the files to `build` as the one-day artefact `faostat-api-inputs`; `build` needs it. `deploy.yml` and `github-pages` hold no reference to `faostat-api` or the secrets. `pipeline/tests/test_workflows.py` fails on any breach. GitHub lists each run as a deployment to `faostat-api`.
6. **Scan:** `scripts/security_scan.py` also finds a literal value after `FAOSTAT_USERNAME` or `FAOSTAT_PASSWORD`, JSON web tokens, and `Authorization: Bearer` values, in tracked files, logs, and `dist/`.

## Consequences

- The first live check is the owner's dry run of `data-release` for `-21`: its log shows the ping and the catalogue fetch, with no secret.
- Per-series data queries, paging, and the live API-versus-bulk reconciliation need the API documentation export and the verified mapping. Until then the bulk archives are the only source of observations, and the API adds the catalogue, the lock entries, and the connectivity check.
- Terms of use: data retrieved through the API are used under the same FAO terms as the bulk files (L-01 to L-06 in `docs/LICENCE_REGISTER.md`).
