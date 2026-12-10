# Schema changelog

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
