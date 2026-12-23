// Value semantics (R-DATA-10). Missing is not zero: only numeric statuses yield a number, and
// censored values keep their published string and qualifier.
// Ported in part from Zero Hunger Explorer src/utils/formatters.ts (getBinIndex, getChoroplethColor)
// and AgriWorld src/utils/stats.ts (observation), at the SHAs pinned in docs/UPSTREAM_AUDIT.md.
import type { ObservationStatus, ValueFields } from './contracts';
import { NUMERIC_STATUSES } from './contracts';

export type ValueKind = 'number' | 'censored' | 'suppressed' | 'missing' | 'not_applicable';

const NUMERIC = new Set<ObservationStatus>(NUMERIC_STATUSES);

/** True when the value carries a finite number that may be used in arithmetic. */
export function hasNumber<T extends ValueFields>(v: T): v is T & { numeric_value: number } {
  return NUMERIC.has(v.status) && typeof v.numeric_value === 'number' && Number.isFinite(v.numeric_value);
}

/** The number for arithmetic, or null. Never coerces missing, suppressed, or censored values to 0. */
export function numericOrNull(v: ValueFields | null | undefined): number | null {
  return v && hasNumber(v) ? v.numeric_value : null;
}

/** What a legend, map fill, or table cell should show for this value. */
export function valueKind(v: ValueFields | null | undefined): ValueKind {
  if (!v) return 'missing';
  if (v.status === 'censored') return 'censored';
  if (v.status === 'suppressed') return 'suppressed';
  if (v.status === 'not_applicable') return 'not_applicable';
  return hasNumber(v) ? 'number' : 'missing';
}

/** The published text of a censored value, for example "<2.5". */
export function censoredText(v: ValueFields): string | null {
  return v.status === 'censored' ? v.raw_value : null;
}

/** The FAOSTAT observation flags the glossary explains (EN and FR text under `catalogue.glossary.flags`). */
export const FLAG_CODES = ["A", "E", "I", "M", "O", "Q", "F", "X", "B", "L", "T", "P", "N", "RA"] as const;
export type FlagCode = (typeof FLAG_CODES)[number];

export function isKnownFlag(code: string): code is FlagCode {
  return (FLAG_CODES as readonly string[]).includes(code);
}
