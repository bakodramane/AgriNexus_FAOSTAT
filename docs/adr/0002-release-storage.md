# ADR 0002 — Release data storage

- **Status:** Accepted (M0, 10 December 2026)
- **Requirements:** R-REL-01, R-REL-02, R-REL-05, R-ARCH-07, R-HOST
- **Evidence:** `docs/audit/*.md` (upstream release strategies)

## Context

Upstreams use different strategies: AgriWorld and Food Trade Navigator build data in CI; Zero Hunger Explorer and AgriClimate Explorer commit tens of megabytes of release data to Git (sizes in the audit notes). Committed data bloats history permanently, and FAOSTAT does not guarantee that past source vintages stay downloadable.

## Decision

- Release data is **not committed to Git**. Only small synthetic fixtures under `fixtures/` are committed, and they are excluded from production builds by the production allowlist (R-REL-05).
- The `data-release` workflow builds an immutable candidate `releases/<release_id>/` (manifest, shards, validation reports) from cached sources and uploads it as a GitHub Release asset `data-<release_id>.tar.zst`, in a **draft** release with a change log.
- The owner approves a release by publishing it. The `deploy` workflow downloads the approved asset, verifies its hashes against `manifest.json`, and copies it into `dist/`.
- Approved assets are retained indefinitely for rollback and reproducibility. `current.json` points at the deployed release.
- Raw source archives are cached in Actions cache or a separate draft asset, never in Git and never in `dist/`.

## Consequences

- Rollback is "redeploy the previous approved asset" (documented in `docs/DEPLOYMENT.md` in M6).
- Local development uses the fixture release (`agrinexus release --fixtures`) or a downloaded approved asset.
- GitHub Release assets are limited to 2 GiB each; the release must stay far below this and within the Pages budget (R-PERF, under 750 MB deployed).

## Alternatives considered

- Commit releases to Git (Zero Hunger, AgriClimate pattern): rejected for history growth.
- Git LFS: rejected; bandwidth quotas and anonymous-clone friction.
- External object storage: billable infrastructure, an owner checkpoint; revisit only if Pages limits are exceeded.
