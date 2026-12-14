// Contract constants shared by TypeScript readers; Python mirrors them in pipeline/src/agrinexus/contracts.py.

/** Version of the schema family in schemas/ (semantic versioning; see schemas/README.md). */
export const SCHEMA_FAMILY_VERSION = '1.15.0';

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

/**
 * Contracts 1.15.0 (M5-02) include single-valued fixed-dimension series (such as FAOSTAT GT
 * `source: '3050'`) in per-area latest files. Earlier indexed releases (1.9.0 to 1.14.x) omit them.
 */
export function isFixedDimensionLatestVersion(version: string): boolean {
  const m = SEMVER.exec(version);
  if (!m) return false;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  return major > 1 || (major === 1 && minor >= 15);
}

/** Statuses that carry a numeric value. All others have numeric_value null: missing is not zero. */
export const NUMERIC_STATUSES = ['observed', 'estimated', 'imputed', 'modelled', 'provisional'] as const;

/** Column order of shard rows (schemas/shard.schema.json `columns`). Readers check it before decoding. */
export const SHARD_COLUMNS = [
  'geo_id',
  'period_id',
  'raw_value',
  'numeric_value',
  'status',
  'comparator',
  'bound',
  'flags',
  'lower_bound',
  'upper_bound',
  'uncertainty_type',
  'uncertainty_level',
  'dimensions',
  'source_release_id',
  'source_row_ref',
  'transformation_id',
] as const;

/** Column order of bilateral trade shard rows (schemas/shard.schema.json `$defs.TradeShard.columns`, 1.10.0). */
export const TRADE_SHARD_COLUMNS = [
  'partner_geo_id',
  'partner_code',
  'period_id',
  'element_code',
  'direction',
  'measure',
  'unit',
  'raw_value',
  'numeric_value',
  'status',
  'comparator',
  'bound',
  'flags',
] as const;
