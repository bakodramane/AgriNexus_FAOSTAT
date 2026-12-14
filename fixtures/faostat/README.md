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
  the period averaged. Includes a synthetic alternative-baseline element (`7272`) for fixture-only
  comparability tests (M5-02). Synthetic values.
- `GT/`: emissions totals with `Source Code` (`3050` FAO TIER 1 and `3051` UNFCCC, so the fixed-dimension
  filter is tested), farm-gate (`6996`) and agrifood-systems (`6518`) scopes, a synthetic fixture-only
  AR6 element (`723114`) for GWP-basis comparability tests (M5-02), and enteric fermentation (`5058`) with a
  2024 flag E row plus a 2030 flag F forecast row for story non-F fallback tests (M5-06). Synthetic values.
- `SDGB/`: SDG indicators with water stress (`24027-_T`, including a valid value above 100 % and 10 synthetic
  countries plus World for M5-03 scatter tests) (M5-02, M5-03). Synthetic values.
- `RL/`: land use with area equipped for irrigation (`6690`, 10 synthetic countries for M5-03 scatter tests,
  omitting Côte d'Ivoire so missing-is-not-zero stays exercised) (M5-02, M5-03). Synthetic values.
- `LC/`: land cover (experimental MODIS tree-covered areas `6974`, element `5007`, no `Note` column as in
  the official archive) (M5-02). Synthetic values.
- `CAHD/`: cost and affordability of a healthy diet (`70040` PPP cost per person per day and `7005`
  unaffordability share %, with `Releases.csv` as in the official archive) for Example Gallery food-security
  and diet-affordability tests (M5-07). Synthetic values.

The production allowlist excludes `fixtures/` from releases.
