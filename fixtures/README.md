# Fixtures

**Everything in this folder is synthetic test data, not real statistics.** Values are made up; codes (FAOSTAT area, item, and element codes, M49, ISO3) are real identifiers so that the contracts are exercised realistically.

Fixtures are excluded from production builds by the production allowlist (R-REL-05, from M1-07).

- `faostat/<domain>/`: synthetic English bulk archive members; `faostat/QCL-fr/`: synthetic French code lists (labels only) for the range-request reader and the geography crosswalk tests.
- `unicef/NUTRITION/`: a synthetic UNICEF SDMX data file (`NUTRITION.csv`, 12 rows in the API's 31-column layout, `DATA_SOURCE` "Synthetic test data") and a minimal SDMX-JSON structure message (`structure.json`) for the JME adapter and harmonisation tests (M2-05). The rows cover modelled and survey series, bounds and their absence, a global and an unmapped regional aggregate, a survey JME does not prefer, an adjusted survey, and a disaggregated row.
- `comparability/`: shared TypeScript and Python vectors for climate comparison, using the synthetic Series contract fixtures.
- `release/`: inputs of the synthetic fixture release (`agrinexus release --fixtures`), including `boundaries-countries.geojson` and `boundaries-disputed.geojson` (made-up boxes, not real borders) and `geography.yaml`, which maps them like the real Natural Earth files.
- `statistics/value-status-cases.json`: one case per value status (zero, missing, suppressed, censored, estimated, provisional, not applicable), read by both the pytest and Vitest suites (M2-03).
- `contracts/valid/<schema>--<case>.json`: instances that must validate against `schemas/<schema>.schema.json`.
- `contracts/invalid/<schema>--<case>.json`: instances that break exactly one rule and must be rejected.

Each file is `{ "synthetic": true, "schema", "description", "instance" }`. The TypeScript (Ajv) and Python (`jsonschema`) test suites both run every file, so the two languages accept and reject the same cases.
