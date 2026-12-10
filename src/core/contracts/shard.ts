// Shard rows → Observations (R-REL-04, R-DATA-10). Pure inverse of the pipeline's shard_rows
// (pipeline/src/agrinexus/release.py). Each row is checked for the value rules the compact tuple
// form cannot express: a numeric status carries a finite number, every other status carries none
// (missing is not zero), and only censored values carry a qualifier.
import { NUMERIC_STATUSES, SHARD_COLUMNS } from './constants';
import type { Comparator, Observation, ObservationStatus, UncertaintyType } from './types.generated';

const STATUSES = new Set<string>([
  ...NUMERIC_STATUSES,
  'censored',
  'suppressed',
  'missing',
  'not_applicable',
]);
const NUMERIC = new Set<string>(NUMERIC_STATUSES);
const COMPARATORS = new Set<string>(['<', '<=', '>', '>=']);

export class ShardRowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShardRowError';
  }
}

const numOrNull = (v: unknown, what: string): number | null => {
  if (v === null) return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  throw new ShardRowError(`${what} is not a finite number or null`);
};
const strOrNull = (v: unknown, what: string): string | null => {
  if (v === null || typeof v === 'string') return v;
  throw new ShardRowError(`${what} is not a string or null`);
};

/** Expand one shard row. Throws ShardRowError when the row breaks a value rule. */
export function expandShardRow(seriesId: string, row: readonly unknown[]): Observation {
  if (row.length !== SHARD_COLUMNS.length) throw new ShardRowError('row length differs from the columns');
  const [geo, period, raw, num, status, comparator, bound, flags, lower, upper, uType, uLevel, dims, srid, ref, tid] =
    row;
  if (typeof geo !== 'string' || typeof period !== 'string' || typeof srid !== 'string') {
    throw new ShardRowError('geo_id, period_id, and source_release_id must be strings');
  }
  if (typeof status !== 'string' || !STATUSES.has(status)) throw new ShardRowError(`unknown status ${String(status)}`);
  const numeric = numOrNull(num, 'numeric_value');
  const rawValue = strOrNull(raw, 'raw_value');
  if (NUMERIC.has(status) && (numeric === null || rawValue === null)) {
    throw new ShardRowError(`${status} value without a number`);
  }
  if (!NUMERIC.has(status) && numeric !== null) {
    throw new ShardRowError(`${status} value carries a number (missing is not zero)`);
  }
  let qualifier: Observation['qualifier'] = null;
  if (status === 'censored') {
    const b = numOrNull(bound, 'bound');
    if (typeof comparator !== 'string' || !COMPARATORS.has(comparator) || b === null || rawValue === null) {
      throw new ShardRowError('censored value without its published string and qualifier');
    }
    qualifier = { comparator: comparator as Comparator, bound: b };
  } else if (comparator !== null || bound !== null) {
    throw new ShardRowError('qualifier on a value that is not censored');
  }
  if (!Array.isArray(flags) || flags.some((f) => typeof f !== 'string')) throw new ShardRowError('flags must be strings');
  if (typeof dims !== 'object' || dims === null || Array.isArray(dims)) throw new ShardRowError('dimensions must be an object');
  const level = numOrNull(uLevel, 'uncertainty_level');
  const uncertainty = uType === null ? null : { type: uType as UncertaintyType, level };
  return {
    series_id: seriesId,
    geo_id: geo,
    period_id: period,
    dimensions: dims as Record<string, string>,
    source_release_id: srid,
    raw_value: rawValue,
    numeric_value: numeric,
    status: status as ObservationStatus,
    qualifier,
    flags: flags as string[],
    lower_bound: numOrNull(lower, 'lower_bound'),
    upper_bound: numOrNull(upper, 'upper_bound'),
    uncertainty,
    source_row_ref: strOrNull(ref, 'source_row_ref'),
    transformation_id: strOrNull(tid, 'transformation_id'),
  } as Observation;
}
