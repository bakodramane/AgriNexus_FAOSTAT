# R recipe: FAOSTAT bulk download and summary check

Standalone, credentials-free base-R recipe demonstrating how to:

1. Read FAO's official bulk catalogue (`datasets_E.json`) and locate a domain's ZIP URL without inventing endpoints.
2. Verify HTTPS and the official host (`bulks-faostat.fao.org`), then record the archive's byte size and SHA-256 checksum.
3. Extract `*All_Data_(Normalized).csv` safely (refusing path traversal), read all columns as character strings so leading zeros and empty values stay intact, preserve FAOSTAT flags, and keep missing values distinct from zero.
4. Strip the leading apostrophe on `Area Code (M49)` (for example `'854` → `854`) and count rows by `Flag`.

This recipe does **not** import AgriNexus code and requires no account, login, or API key.

## Pinned toolchain

- R `4.4.3` in CI (`r-lib/actions/setup-r`, `DESCRIPTION` pins `R >= 4.4.0`)
- Base R only (zero external CRAN packages)

## Run in CI (synthetic fixtures, offline)

```bash
AGRINEXUS_REQUIRE_R=1 npm run recipes:test
```

Expected synthetic output: [`expected/qcl-fixture-summary.json`](expected/qcl-fixture-summary.json) (labelled `"synthetic": true`; not real FAOSTAT statistics).

## Run manually against live FAOSTAT bulk downloads

Live-network bulk fetches are **not** run in CI. Run manually with:

```bash
Rscript recipes/r/faostat_summary.R --domain QCL
```

See also the French version: [`README.fr.md`](README.fr.md).
