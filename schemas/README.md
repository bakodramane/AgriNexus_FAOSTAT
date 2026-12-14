# Data contracts

JSON Schema (draft 2020-12) definitions for every record AgriNexus produces or reads (R-DATA-05). These files are the source of truth:

- TypeScript types in `src/core/contracts/types.generated.ts` are **generated** (`npm run schemas:types`). `npm test` fails if they are stale.
- Python `TypedDict`s in `pipeline/src/agrinexus/contracts.py` are **hand-matched**. `pytest` compares every field, nested objects included, and fails on drift.
- Both languages validate the same synthetic fixtures in `fixtures/contracts/` (Ajv in Vitest, `jsonschema` in pytest) and must agree.

| Schema | Entity | Key rules |
|---|---|---|
| `common` | Shared definitions | `ValueFields`: statuses that carry a number must have one; censored, suppressed, missing, and not-applicable values never do (missing is not zero); censored values keep the raw string and a parsed qualifier |
| `source-release` | One retrieved source version | SHA-256 checksum, UTC retrieval time, HTTPS URL, licence register id, permission status |
| `geography` | Country, territory, aggregate, historical entity | Bilingual labels; aggregates are never drawn on polygons; mapped geographies name boundary and vintage |
| `period` | Reference period | Multi-year periods carry their window length; annual periods do not |
| `series` | Statistical series | Provenance class; derived series use the `derived.` prefix and name a method; FAOSTAT series name domain and element. Climate series can carry a typed reference baseline, an emissions scope, and a GWP basis |
| `observation` | One value | Identity: series, geography, period, dimensions, source release (R-DATA-06); bounds require an uncertainty type and vice versa |
| `trade-observation` | Trade total or bilateral flow | Reporter perspective; totals have no partner, bilateral flows must have one |
| `derived-indicator` | Method record | Formula, inputs with source releases, validity checks |
| `geometry` | Boundary file | Vintage, checksum, licence, bilingual attribution and disclaimer, feature mapping |
| `release-manifest` | One data release (`manifest.json`, and the smaller `entry.json` with `scope: "entry"`), plus `ValidationReport`, `ReleasePointer` (`current.json`), `SeriesIndex`, and `LatestIndex` | Every file listed with SHA-256 and size (the entry lists all but the shards, which each series index pins); `synthetic` marks fixture releases, which never enter a production build; sources, licences, counts, coverage, shard list |
| `shard` | Observations of one series in one period range, plus `AreaLatest` (the latest observation of each series for one area) | Fixed column order; each row expands to one `Observation` |

Rules that need more than one record (uniqueness of identities, period start before end, membership of a geography in a release) are pipeline QA checks, not schema rules.

## Versioning and migration

The schemas form one family with one version, `SCHEMA_FAMILY_VERSION` (currently **1.15.0**), recorded in `common.schema.json`, `src/core/contracts/constants.ts`, and `pipeline/src/agrinexus/contracts.py`. The release manifest (M1-07) records the version it was built with.

- **Patch** (1.0.x): descriptions, comments, or fixes that accept and reject exactly the same instances.
- **Minor** (1.x.0): additive and backward compatible, for example a new optional property or a new enum value that old readers can ignore. Old releases stay valid.
- **Major** (x.0.0): anything that can reject a previously valid instance or change a field's meaning (rename, removal, a new required field, a tighter pattern). The `$id` path moves to `/schemas/v<major>/`, the previous major stays in place for reading old releases, and the change ships with a migration function in the pipeline and an entry in `schemas/CHANGELOG.md`.

Every change updates the fixtures (a valid case and an invalid case per new rule), regenerates the TypeScript types, and updates the matching `TypedDict`.

## Changelog

See `CHANGELOG.md`.
