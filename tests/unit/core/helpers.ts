import type { ObservationStatus, ValueFields } from '@/core/contracts';

/** Minimal synthetic value for tests. */
export function v(status: ObservationStatus, numeric: number | null, raw?: string | null): ValueFields {
  return {
    raw_value: raw === undefined ? (numeric === null ? null : String(numeric)) : raw,
    numeric_value: numeric,
    status,
    qualifier: status === 'censored' ? { comparator: '<', bound: 2.5 } : null,
    flags: [],
  };
}
