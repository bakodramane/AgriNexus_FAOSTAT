# AgriNexus pipeline

Offline, build-time Python pipeline (R-ARCH-01): source adapters, harmonisation, QA, and the release builder. Python 3.12, managed with `uv`.

```
uv sync --project pipeline
uv run --project pipeline pytest
uv run --project pipeline agrinexus sources                                  # list config/sources.yaml
uv run --project pipeline agrinexus fetch faostat --domain QCL               # official bulk archive
uv run --project pipeline agrinexus fetch faostat --domain QCL --input DIR   # offline: register a ZIP from DIR
```

## Fetching (M1-06)

- **Route.** FAOSTAT is fetched only from the official bulk downloads listed in the live catalogue (R-DATA-01). No API calls and no credentials.
- **Where archives go.** By default they go under `data/` (git-ignored; override with `AGRINEXUS_DATA_DIR` or `--data-dir`):
  - `raw/faostat/<DOMAIN>/<version>/`: the archive, byte for byte, plus `receipt.json`. The receipt records the URL, UTC retrieval time, catalogue date, ETag, SHA-256, licence, members, columns, and flag table.
  - `raw/faostat/<DOMAIN>/latest.json`: the newest accepted version.
  - `quarantine/faostat/<DOMAIN>/<version>/`: archives whose members, columns, encoding, or flags differ from `config/sources.yaml`, and domains whose layout has not been reviewed yet. Nothing in quarantine is used. To accept a new layout, review the report and update the register.
- **Versions.** A version is `<catalogue date>_<sha256[:12]>`, so each distinct archive is stored once. Later fetches are conditional (`If-None-Match`), and an unchanged archive is not downloaded again.
- **Exit codes.** 0 means everything was accepted, 2 means something was quarantined, and 3 means a source problem (catalogue change, download failure, or missing file).
