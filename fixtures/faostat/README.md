# FAOSTAT bulk fixtures (synthetic)

**Synthetic test data — not real statistics** (licence register L-14). Every value, flag pattern,
and catalogue date here was written by hand for tests. Area, item, and element codes and names follow
FAOSTAT conventions so the parsers see realistic input, but no number in these files was published by FAO.

Layout mirrors the official normalised bulk archives as inspected on 2026-12-10 (see
`config/sources.yaml`): the same member names, the same column headers (including the leading space in
`Flags.csv`'s `" Description"`), CRLF line endings, UTF-8, and M49 and CPC codes with a leading apostrophe.

- `catalogue.json`: a cut-down `datasets_E.json` with the official keys.
- `QCL/`, `FS/`: the CSV members of each archive. Tests zip them at run time (`*.zip` is git-ignored).
- `QCL-fr/`, `FS-fr/`: French code lists for the same codes, as read from the French archives.
- `ET/`: a temperature-change archive without an item list, as ET publishes (M4-01): `Months Code` names
  the period averaged. Synthetic values.

The production allowlist excludes `fixtures/` from releases.
