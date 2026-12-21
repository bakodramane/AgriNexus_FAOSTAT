# Releasing data

How a data release is built, reviewed, published, and rolled back (R-REL-01, R-REL-02, R-REL-05; ADR 0002; D-138). Every step that changes anything on GitHub is taken by the owner, by hand. Nothing is scheduled (owner action 4). Deploying a release to the site is a separate task (M6-09) and is not set up.

**No draft release exists yet, and the workflow has never been run on GitHub.** The first run that writes a draft needs the owner's approval.

## What the `data-release` workflow does

`.github/workflows/data-release.yml` is started by hand (`workflow_dispatch`) with three inputs.

| Input | Meaning |
|---|---|
| `release_id` | The new release's id. It must equal `release_id` in the config. |
| `config` | A file in `config/releases/`. |
| `dry_run` | `true` by default. Everything runs except the draft release. |

| Job | Permission | What it does |
|---|---|---|
| `build` | `contents: read` | Checks the inputs; refuses an existing tag or published release and an unpublishable config; discovers and fetches the sources; checks them against the series register; builds the release with QA and reconciliation; builds the app and runs `check:dist` on the staged site; packages the release; writes the source lock and change log. |
| `draft` | `contents: write` | Runs only when `dry_run` is false and the run is on `main`. Checks out nothing. Verifies the package's SHA-256, refuses any release or tag named `data-<release_id>` (drafts included), and creates a draft, never marked latest. |

A failed step stops the run. The workflow never edits, deletes, publishes, or replaces a release. If an upload fails halfway, a partial draft may be left behind: the next run refuses that id, and the owner deletes the draft by hand.

**What may not be in a package:** bilateral trade (the TM matrix, its shards and regional shares), partner CSVs, held OEA, raw archives, fixtures or synthetic data, and any dataset not `cleared` in `docs/LICENCE_REGISTER.md`. The config is refused before fetching; `check:dist` refuses the built site.

## A release id and config

Use a new id for each build, with its own config: copy the last one to `config/releases/<new id>.yaml`, change `release_id` and the comment, and merge it through a pull request. The local `2026-12-agri-fs-climate-18` is a different build from anything the runner makes: the runner fetches the files the publishers serve that day.

**The first run** uses `config/releases/2026-12-agri-fs-climate-19.yaml`: the `-18` config with only `release_id` and the comment changed (a test holds them equal). So it is run with `release_id=2026-12-agri-fs-climate-19` and `config=config/releases/2026-12-agri-fs-climate-19.yaml`. **The second run** uses `config/releases/2026-12-agri-fs-climate-20.yaml`, the same config under the next id: the owner chose to demonstrate rollback between two published releases (M6-10, Path A). Run it only after `-19` is published.

## 1. Dry run

In GitHub: **Actions → data-release → Run workflow**, choose `main`, fill in the two names, leave **dry run** ticked. Or:

```powershell
gh workflow run data-release.yml --ref main -f release_id=<id> -f config=config/releases/<id>.yaml -f dry_run=true
```

Read the change log in the run's summary. The `review-<id>` artefact holds the change log, the source lock, and the package's checksum. A dry run keeps no data package.

## 2. The first real run

Only after a dry run of the same config succeeded, and after deciding the points under "Before the first real run": run the workflow again on `main` with **dry run** unticked. It builds everything again, then creates the draft.

### Before the first real run

- **The package can be read by signed-in GitHub users for up to one day.** This repository is public, and the package passes from the build job to the draft job as a workflow artefact (kept one day). Every dataset in it is `cleared`, but the release is not yet approved at that moment. If that is not acceptable, do not run; the alternative is to give the build job the write scope, which this design avoids. **Accepted by the owner on 18 December 2026 (D-141).**
- Owner actions about the data: 8 (OEA left out, D-141), 10, 18, and 19 (D-140) are decided. 12 (TM third-party terms) stays open; it affects only a release with bilateral trade, and `-19` and `-20` have none. A draft publishes nothing, but publishing it does.

## 3. Review the draft

In **Releases**, open the draft `data-<id>`. It is visible only to people who can write to the repository. It holds:

- `data-<id>.tar.zst` and its `.sha256`;
- `source-lock-<id>.json`: the catalogue date, and each file read, with its URL, vintage, bytes, and SHA-256. A vintage the source does not state is `null` (UNICEF JME). The schema is `schemas/pipeline/source-lock.schema.json`;
- `changelog.md` (also the release text) and `changelog.json`.

Check:

1. **Vintages** are the ones expected.
2. **Added and removed series** are intended.
3. **Revisions**: the counts and the sample are plausible source revisions, not a pipeline change.
4. **QA errors** are 0, **mismatches** are 0, and the warnings are understood.
5. The package matches its checksum, in the folder holding the two downloaded files:

```powershell
(Get-FileHash data-<id>.tar.zst -Algorithm SHA256).Hash.ToLower() -eq (Get-Content data-<id>.tar.zst.sha256).Split(' ')[0]
```

The comparison is with the most recently **published** `data-*` release. Before there is one, the change log says there is nothing to compare with.

## 4. Publish, or discard

- **Publish:** edit the draft and choose **Publish release**. This is the approval. It creates the tag `data-<id>`. Do not replace its files afterwards.
- **Discard:** delete the draft in the Releases page. No tag was created. Use a new id for the next attempt, or the same id once the draft is gone.

## Rollback

Published releases are kept, because a publisher may no longer serve an older file. Rolling back means deploying an earlier release's package again (the deploy workflow is M6-09). Do not delete or edit earlier releases. A rollback does not change which release later change logs compare with: that is always the most recently published one.

## The same steps on a computer

`scripts/data_release.py` runs the workflow's steps and uploads nothing. It needs a built app (`npm run build`) and, without `--cached`, fetches the sources.

```powershell
uv run --project pipeline python scripts/data_release.py --dry-run --cached --data-dir <fetched files> --work <empty folder> --release-id <id> --config config/releases/<id>.yaml --previous <earlier release folder>
```

The outputs are in `<folder>/out/`. `--previous` takes a release folder, a `manifest.json` alone (counts and coverage, no revisions), or a downloaded `.tar.zst`. `--fixtures` runs the synthetic fixtures, which must stop at `check:dist`.

## Size and time on a GitHub runner

See `docs/PROJECT_STATUS.md`, "M6-06", for the figures from the local dry run and what has not been verified on a runner.

## The FAOSTAT API route (ADR 0007, D-145)

`data-release` has a first job, **"Fetch FAOSTAT inputs (API)"** (`fetch-api`), that runs in the `faostat-api` environment. GitHub therefore lists every run as a deployment to `faostat-api` (the job sets no `url:`). It signs in with `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD`, runs the ping, fetches the domain catalogue in English and French, and runs the probe (the sign-in response's key names and each domain's code lists, EN and FR, as `probe_*.json`). It hands the files to `build` as the seven-day artefact `faostat-api-inputs` (public FAOSTAT metadata, no credential or token; seven days so the owner can read the probe files). **A failed API fetch never blocks the build:** `build` runs anyway, and the lock's `api_status` (`unavailable`, with the reason) and the job summary say so. The bulk archives remain the reference input and are fetched in `build` as before. The source lock records each API file under `api_inputs` (endpoint, query, retrieval time, size, SHA-256; never a credential or token), and marks each bulk file `retrieval: bulk`.

**The API-versus-bulk rule.** After the fetch, `build` compares each API data sample with the bulk archives (`scripts/api_vs_bulk.py`). A mismatch in a **verified** mapping entry is a QA error and fails the build, so the owner sees it before publishing. A mismatch in a **candidate** entry is a warning: the entry stays unverified and the change log lists it. With the API unavailable no comparison runs, and `api_status: unavailable` records the reason (not an error). With a domain's API and bulk editions on different dates, that domain is skipped with both dates (the API's date is the domain's `date_update` in the saved `groupsanddomains_en.json`; where unknown, the comparison runs and says "API edition unknown"). Messages never carry a credential (ADR 0007).

**Probe only.** Dispatch with `probe_only` true to run `fetch-api` alone, with no new release id, no build, and no draft.

Per-series API queries wait for the verified element-code mapping (`config/faostat_api.yaml`) and the API documentation export (ADR 0007). **First live check:** the owner dispatches `data-release` as a dry run for `-21` from `main`; its log must show the ping and the catalogue fetch passing and no secret.
