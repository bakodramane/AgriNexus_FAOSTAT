// Shard rows → Observations (R-REL-04, R-DATA-10). Pure inverse of the pipeline's shard_rows
// (pipeline/src/agrinexus/release.py). Each row is checked for the value rules the compact tuple
// form cannot express: a numeric status carries a finite number, every other status carries none
// (missing is not zero), and only censored values carry a qualifier. Bounds (M2-04, contracts 1.5.0)
// never appear without their uncertainty type; each side is a number or, when the publisher gave a
// censored bound such as <0.5, null with its qualifier (passed in from the shard's bound_qualifiers).
import { NUMERIC_STATUSES, SHARD_COLUMNS } from './constants';
import type { Comparator, Observation, ObservationStatus, Qualifier, UncertaintyType } from './types.generated';

export const STATUSES = new Set<string>([
  ...NUMERIC_STATUSES,
  'censored',
  'suppressed',
  'missing',
  'not_applicable',
]);
export const NUMERIC = new Set<string>(NUMERIC_STATUSES);
export const COMPARATORS = new Set<string>(['<', '<=', '>', '>=']);
const UNCERTAINTY_TYPES = new Set<string>([
  'confidence_interval',
  'model_bounds',
  'standard_error',
  'coefficient_of_variation',
]);

export class ShardRowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShardRowError';
  }
}

export const numOrNull = (v: unknown, what: string): number | null => {
  if (v === null) return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  throw new ShardRowError(`${what} is not a finite number or null`);
};
export const strOrNull = (v: unknown, what: string): string | null => {
  if (v === null || typeof v === 'string') return v;
  throw new ShardRowError(`${what} is not a string or null`);
};

export type BoundQualifiers = NonNullable<Observation['bound_qualifiers']>;

const qualifierOrNull = (v: unknown, what: string): Qualifier | null => {
  if (v === null || v === undefined) return null;
  if (
    typeof v === 'object' &&
    typeof (v as Qualifier).comparator === 'string' &&
    COMPARATORS.has((v as Qualifier).comparator) &&
    typeof (v as Qualifier).bound === 'number' &&
    Number.isFinite((v as Qualifier).bound)
  ) {
    return { comparator: (v as Qualifier).comparator, bound: (v as Qualifier).bound };
  }
  throw new ShardRowError(`${what} is not a censoring qualifier`);
};

/**
 * Group a shard's `bound_qualifiers` entries ([row index, side, comparator, bound]) by row index.
 * Throws ShardRowError for a malformed entry, an index outside the rows, or a side given twice.
 */
export function boundQualifiersByRow(entries: unknown, rowCount: number): Map<number, BoundQualifiers> {
  const out = new Map<number, BoundQualifiers>();
  if (entries === undefined) return out;
  if (!Array.isArray(entries)) throw new ShardRowError('bound_qualifiers is not a list');
  for (const e of entries as unknown[]) {
    if (!Array.isArray(e) || e.length !== 4) throw new ShardRowError('bound_qualifiers entry is not a 4-tuple');
    const [i, side, comparator, bound] = e as unknown[];
    if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= rowCount) {
      throw new ShardRowError('bound_qualifiers entry names no row');
    }
    if (side !== 'lower' && side !== 'upper') throw new ShardRowError('bound_qualifiers side is not lower or upper');
    const q = qualifierOrNull({ comparator, bound }, 'bound_qualifiers entry');
    const current = out.get(i) ?? { lower: null, upper: null };
    if (current[side] !== null) throw new ShardRowError(`bound_qualifiers gives the ${side} side twice`);
    out.set(i, { ...current, [side]: q });
  }
  return out;
}

/**
 * Group a shard's `notes` entries ([row index, note], contracts 1.10.0) by row index: the source row's
 * Note cell as published. Throws ShardRowError for a malformed entry, an index outside the rows, or a
 * row given two notes.
 */
export function notesByRow(entries: unknown, rowCount: number): Map<number, string> {
  const out = new Map<number, string>();
  if (entries === undefined) return out;
  if (!Array.isArray(entries)) throw new ShardRowError('notes is not a list');
  for (const e of entries as unknown[]) {
    if (!Array.isArray(e) || e.length !== 2) throw new ShardRowError('notes entry is not a pair');
    const [i, note] = e as unknown[];
    if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= rowCount) {
      throw new ShardRowError('notes entry names no row');
    }
    if (typeof note !== 'string' || note.length === 0) throw new ShardRowError('note is not a non-empty string');
    if (out.has(i)) throw new ShardRowError('a row has two notes');
    out.set(i, note);
  }
  return out;
}

/** Expand one shard row. Throws ShardRowError when the row breaks a value rule. */
export function expandShardRow(
  seriesId: string,
  row: readonly unknown[],
  boundQualifiers: BoundQualifiers | null = null,
  note: string | null = null,
): Observation {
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
  if (uType !== null && (typeof uType !== 'string' || !UNCERTAINTY_TYPES.has(uType))) {
    throw new ShardRowError(`unknown uncertainty type ${String(uType)}`);
  }
  const uncertainty = uType === null ? null : { type: uType as UncertaintyType, level };
  const lowerBound = numOrNull(lower, 'lower_bound');
  const upperBound = numOrNull(upper, 'upper_bound');
  const quals = boundQualifiers
    ? { lower: qualifierOrNull(boundQualifiers.lower, 'lower'), upper: qualifierOrNull(boundQualifiers.upper, 'upper') }
    : null;
  if (uncertainty === null) {
    if (lowerBound !== null || upperBound !== null || quals !== null) {
      throw new ShardRowError('bounds without an uncertainty type');
    }
  } else {
    for (const [side, value] of [
      ['lower', lowerBound],
      ['upper', upperBound],
    ] as const) {
      const q = quals?.[side] ?? null;
      if ((value === null) === (q === null)) {
        throw new ShardRowError(`${side} bound must be a number or a censored bound, not ${value === null ? 'neither' : 'both'}`);
      }
    }
    if (lowerBound !== null && upperBound !== null && lowerBound > upperBound) {
      throw new ShardRowError('lower bound exceeds upper bound');
    }
  }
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
    lower_bound: lowerBound,
    upper_bound: upperBound,
    uncertainty,
    ...(quals ? { bound_qualifiers: quals } : {}),
    source_row_ref: strOrNull(ref, 'source_row_ref'),
    transformation_id: strOrNull(tid, 'transformation_id'),
    ...(note ? { source_note: note } : {}),
  } as Observation;
}
