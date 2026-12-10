# Fixtures

**Everything in this folder is synthetic test data, not real statistics.** Values are made up; codes (FAOSTAT area, item, and element codes, M49, ISO3) are real identifiers so that the contracts are exercised realistically.

Fixtures are excluded from production builds by the production allowlist (R-REL-05, from M1-07).

- `faostat/<domain>/`: synthetic English bulk archive members; `faostat/QCL-fr/`: synthetic French code lists (labels only) for the range-request reader and the geography crosswalk tests.
- `contracts/valid/<schema>--<case>.json`: instances that must validate against `schemas/<schema>.schema.json`.
- `contracts/invalid/<schema>--<case>.json`: instances that break exactly one rule and must be rejected.

Each file is `{ "synthetic": true, "schema", "description", "instance" }`. The TypeScript (Ajv) and Python (`jsonschema`) test suites both run every file, so the two languages accept and reject the same cases.
