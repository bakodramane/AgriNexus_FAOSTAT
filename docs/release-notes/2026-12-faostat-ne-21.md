# Release notes: `2026-12-faostat-ne-21` (draft, not built or published)

FAOSTAT, agriculture, food security, trade totals, and climate and resources. FAOSTAT domains and Natural Earth v5.1.2 boundaries only.

## What changed since `-20`

- **Removed:** the three UNICEF, WHO, and World Bank Joint Child Malnutrition Estimates series (`unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT`, `…NT_ANT_WHZ_PO2_MOD.PCNT`, `…NT_ANT_WHZ_NE2.PCNT`) and the UNICEF SDMX source. They are held until redistribution terms are confirmed. The UNICEF adapter stays in the repository for a later release.
- **Unchanged:** every FAOSTAT domain and series of `-20`, including the FAOSTAT food-security series that FAO compiles from JME. FAOSTAT is the publisher of those, under its own terms.
- **Added:** three FAOSTAT food-security series, `faostat.fs.21025.6121` (children under 5 who are stunted, %), `faostat.fs.21041.6121` (overweight, %), and `faostat.fs.21026.6121` (wasting, %). They take over the stunting card, SDG 2.2.1, SDG 2.2.2, and the profile's wasting row under FAOSTAT's own labels and citations (D-144).
- **Views:** the profile nutrition section also shows the FAOSTAT count of stunted children. The Data Catalogue lists the UNICEF feed as a known source that this release does not include.

## Expected release-diff against `-20`

Only `unicef_jme.*` series disappear, and three FAOSTAT FS series appear. Any other difference comes from FAOSTAT's own updates between the two builds and is explained in the change log of the run.

## Checks that gate it

`npm run check:dist` refuses any source other than FAOSTAT and Natural Earth in `dist/` (D-142). The release is built, packaged, and published by the owner (`docs/RELEASING.md`); nothing in this file means that has happened.
