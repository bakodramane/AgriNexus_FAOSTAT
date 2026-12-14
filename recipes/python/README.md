# Python recipe: FAOSTAT bulk download and harmonisation check

Standalone, credentials-free recipe demonstrating how to:

1. Read FAO's official bulk catalogue (`datasets_E.json`) and locate a domain's ZIP URL without inventing endpoints.
2. Verify HTTPS and the official host (`bulks-faostat.fao.org`), then record the archive's byte size and SHA-256 checksum.
3. Open the `*All_Data_(Normalized).csv` member safely (refusing path traversal), preserve FAOSTAT observation flags, and keep missing values as `null` (never zero).
4. Run a harmonisation check: strip the leading apostrophe on `Area Code (M49)` (for example `'854` → `854`) and count rows by `Flag`.

This recipe does **not** import AgriNexus code and requires no account, login, or API key.

## Pinned toolchain

- Python `3.12` (`pyproject.toml`, `uv.lock`)
- Standard library only (zero third-party runtime dependencies)

## Run in CI (synthetic fixtures, offline)

```bash
npm run recipes:test
```

Expected synthetic output: [`expected/qcl-fixture-summary.json`](expected/qcl-fixture-summary.json) (labelled `"synthetic": true`; not real FAOSTAT statistics).

## Run manually against live FAOSTAT bulk downloads

Live-network bulk fetches are **not** run in CI. Run manually with:

```bash
uv run --project recipes/python python recipes/python/faostat_bulk_check.py --domain QCL
```

See also the French version: [`README.fr.md`](README.fr.md).
