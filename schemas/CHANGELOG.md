# Schema changelog

## 1.16.0 — 14 December 2026 (M5-06)

Additive:

- New entity schema `DomainInventory` (`schemas/domain-inventory.schema.json`, written to `catalogue/domains.json`): live FAOSTAT domain inventory pinned to the fetched `datasets_E.json` catalogue (code, name, group, topic, FAO dataset date, official and bulk URLs, size, rows, one of the three availability states `in_agrinexus` / `at_source_not_integrated` / `restricted_or_pending`, bilingual reason/caveat with owner actions and decisions, release series count/themes/licences, experimental flag, and proposed owner-editable `R-FAO-05` roadmap priority and short reasons), plus supplementary non-FAOSTAT source notes and an explicit non-FAOSTAT fisheries/databases note.
- `ReleaseManifest`: `files[].schema` accepts `"domain-inventory"` (kind `"catalogue"`). 1.15.0 instances stay valid.

## 1.15.0 — 14 December 2026 (M5-02)

Additive:

- `AreaLatest` (`index/latest/<area>.json`): rows may carry the series' single-valued fixed dimensions (such as FAOSTAT GT emissions `source: '3050'`), matching `fixedDimensions` and `matchesFixedDimensions` in `src/core/statistics/latest.ts`. A series with no dimensions keeps the empty-dimensions rule; series with a multi-valued dimension stay excluded from area-latest files. 1.14.0 instances stay valid.

## 1.14.0 — 13 December 2026 (M4-02)

- Series can carry a typed `baseline` with its id, inclusive year range, and provider, plus optional `emissions_scope` and `gwp_basis`. The climate register uses the typed baseline. Previously valid Series records, including records with a text or null baseline, stay valid.

## 1.13.0 — 12 December 2026 (M3-10)

Additive:

- `ReleaseManifest`: each `trade` entry gains the optional `production`: how the traded item relates to production (QCL element 5510). `relation` is `same` when the release publishes production under the item's own FAOSTAT code, `related` when reviewed production items of other commodities are carried (milled rice beside paddy, raw sugar beside sugar cane), and `none` otherwise; `items` lists the production item codes and `note` says, in both languages, how the commodities differ or why there is none.

1.12.0 instances stay valid.

## 1.12.0 — 12 December 2026 (M3-09)

Additive:

- `ReleaseManifest`: each `trade` entry gains the optional `food_balance`: the FAOSTAT food-balance group (FBS item code) the traded item stands for, the traded items that share it (paddy and milled rice share "Rice and products"), and the role → series id of the release's series for that group (production, imports, exports, domestic supply, stock variation, and the derived import dependency and self-sufficiency). An item with no group has `group_code: null` and a `note` in both languages. Absent when the release has no food-balance series.

1.11.0 instances stay valid.

## 1.11.0 — 11 December 2026 (M3-08)

Additive:

- `TradeRegions` (in `release-manifest.schema.json`, `index/trade/<item code>-regions.json`): one commodity's bilateral trade summed by the five main UN M49 regions, from the reporters' perspective only. `flows` gives, for each year, direction, measure, and pair of regions, the sum of numeric values, the number of reporters in it, and the number of negative rows; `totals` gives the sum of the reported national totals (TCL) of each region's countries and how many there are; `excluded` counts the self-pair, missing-value, historical-partner, and no-region rows left out, and names the areas with no region. Regions are named by their M49 codes, with labels in both languages.
- `ReleaseManifest`: file schema name `trade-regions`; each `trade` entry gains the optional `regions` path, pinned in `files` like the index (kind `index`, so the entry keeps it).

1.10.0 instances stay valid.

## 1.10.0 — 11 December 2026 (M3-04)

Additive:

- `TradeShard` (in `shard.schema.json`, `trade/<item code>/<namespace>-<code>/<YYYY>-<YYYY>.json`): the bilateral rows of one commodity, one reporter, and one decade. Columns `partner_geo_id`, `partner_code`, `period_id`, `element_code`, `direction`, `measure`, `unit` (a code, expanded from the shard's `units`), and the value fields. Each row expands to one `TradeObservation` with `record_type: bilateral`, always from the reporter's perspective.
- `TradeIndex` (in `release-manifest.schema.json`, `index/trade/<item code>.json`): one commodity's trade shards with their hashes and sizes. The entry pins it; trade shards have kind `shard`, so the entry leaves them out like the series shards.
- `ReleaseManifest`: file schema names `trade-shard` and `trade-index`; optional `trade` (one entry per commodity: index, reporters, partitions, rows) and `counts.trade_observations`.
- `ValidationReport`: optional `trade_reconciliation` (the reconciliation block's shape) and `trade_coverage` (identified partner sums against reported totals, with self-pairs excluded and included).
- `Observation` gains optional `source_note`, and `Shard` and `AreaLatest` optional `notes` (`[row index, note]`): the source row's Note cell as published.

1.9.0 instances stay valid.

## 1.9.0 — 11 December 2026 (M3-02)

Additive (ADR 0006):

- `ReleasePointer` gains the optional `entry` and `entry_sha256`, each requiring the other: the release entry the app loads in place of the manifest.
- `ReleaseManifest` gains the optional `scope`, either `complete` (`manifest.json`, every file) or `entry` (`entry.json`, every file but the shards).
- File entries gain the kind `index` and the schema names `release-manifest`, `series-index`, `latest-index`, and `area-latest`.
- New definitions:
  - `SeriesIndex` (`index/series/<series_id, lower case>.json`): one series' shard files with their hashes.
  - `LatestIndex` (`index/latest.json`): the per-area files with their hashes.
  - `AreaLatest` (in `shard.schema.json`): the latest observation of each series for one area, in shard row form.

1.8.0 instances stay valid.

## 1.8.0 — 11 December 2026 (M3-01)

Additive: `Series` gains optional `fixed_classes` (`method`, `max_classes`, `diverging_arm_classes`, `breaks`, `min`, `max`, `diverging`, `values`): the legend classes of the fixed scale over every period, computed by the release builder from the numbers of mapped areas, so the default map can be drawn from the newest shard (ADR 0005). The app uses them only for a method and class counts it implements, and otherwise computes the classes itself. 1.7.0 instances stay valid.

## 1.7.0 — 11 December 2026 (M2-07)

Additive: `Series` gains optional `themes`, a list of `{id, label, order}`: the groups of the indicator picker from the theme register (`config/themes.yaml`), with EN/FR labels and their position in the register, which is the picker's order. A published series takes the themes of its register aliases; a derived series takes its first input's, unless its method names one. 1.6.0 instances stay valid.

## 1.6.0 — 11 December 2026 (M2-06)

Additive: `release-manifest` files may have `schema: derived-indicator` (kind `catalogue`): `catalogue/derived-indicators.json`, the list of `DerivedIndicator` method records of the release's derived series. `ValidationReport` gains an optional `derived_check` block (`method`, `series`, `checked`, `mismatches`, `examples`): every derived observation recomputed from the published input observations by an independent implementation. 1.5.0 instances stay valid.

## 1.5.0 — 10 December 2026 (M2-04)

Additive: `Observation` gains optional `bound_qualifiers`, `{lower, upper}`, each a `Qualifier` or null. A bound published as a censored string (`<0.5`) has no number, so its side of `lower_bound` or `upper_bound` is null and its comparator and bound are kept there; a null side under an uncertainty type must have its qualifier, a numeric side must not, and there are no qualifiers without an uncertainty type. `Shard` gains optional `bound_qualifiers`, a list of `[row index, "lower" | "upper", comparator, bound]`, so the fixed row columns are unchanged. 1.4.0 instances stay valid.

## 1.4.0 — 10 December 2026 (M2-03)

Additive: `Series` gains optional `display_units`, a list of `{code, label, factor}`: other units a value may be shown in, derived from the units register (`config/units.yaml`, same base, exact factor) and used for display only. Shards and exports keep the published value and unit. 1.3.0 instances stay valid.

## 1.3.0 — 10 December 2026 (M1-11)

Additive: `release-manifest` files may have `schema: topojson`, a boundary file published as a TopoJSON `Topology` (ADR 0004). Its single object, `boundaries`, is a `GeometryCollection` whose geometries carry the feature `id` and `properties` (`geo_id`, `treatment`, and the optional label point and name), and its `Geometry` record has `format: topojson`. GeoJSON boundary files stay valid; 1.2.0 instances stay valid.

## 1.2.0 — 10 December 2026 (M1-09)

Additive: `release-manifest` files may be `kind: geometry` with `schema: geojson` (a boundary file) and `schema: geometry` (the `catalogue/geometries.json` list of `Geometry` records); `ValidationReport` gains an optional `reconciliation` block (seeded stratified sample, strata, checked fields, mismatches); `Geometry` gains optional caution `notes`. 1.1.0 instances stay valid.

## 1.1.0 — 10 December 2026 (M1-07)

Additive: `release-manifest` (with `$defs.ValidationReport` and `$defs.ReleasePointer` for `current.json`) and `shard`. Existing schemas unchanged; 1.0.0 instances stay valid.

## 1.0.0 — 10 December 2026 (M1-02)

First version: common definitions, source release, geography, period, series, observation, trade observation, derived indicator, and geometry.
