# AgriNexus pipeline

Offline, build-time Python pipeline (R-ARCH-01): source adapters, harmonisation, QA, and the release builder. Python 3.12, managed with `uv`.

```
uv sync --project pipeline
uv run --project pipeline pytest
uv run --project pipeline agrinexus --version
```

Subcommands are added as their milestone tasks land (`docs/IMPLEMENTATION_PLAN.md`): fetch and harmonise in M1-06, `release --fixtures` in M1-07.
