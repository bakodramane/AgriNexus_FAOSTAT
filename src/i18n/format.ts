// Locale-aware display formatting (R-UX-07). Data files never use these: exports keep
// locale-independent numbers (R-EXP-03, src/core/export/csv.ts).
// Ported from AgriWorld src/utils/format.ts, AgriClimate Explorer frontend/src/utils/format.ts, and
// Zero Hunger Explorer src/utils/formatters.ts (formatObservationValue), at the SHAs pinned in
// docs/UPSTREAM_AUDIT.md. Changes: one cached formatter table; dates fixed to UTC (AgriWorld used
// the reader's time zone, so a date could shift by a day); censored values show their comparator
// and bound in the reader's locale instead of a hard-coded "%" suffix.
import type { Comparator, Observation, ValueFields } from '@/core';
import { valueKind } from '@/core';
import { type Lang, LOCALE_TAGS } from './locales';
import { MESSAGES } from './messages';

/** Narrow no-break space: French thousands separator and the space before % (Intl fr-FR uses it). */
export const NNBSP = '\u202f';
/** Shown for an absent number in compact cells. */
export const NO_VALUE = '–';

const cache = new Map<string, Intl.NumberFormat>();
function nf(lang: Lang, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = lang + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE_TAGS[lang], opts);
    cache.set(key, f);
  }
  return f;
}

export interface NumberOptions {
  /** Maximum fraction digits before magnitude rules apply (default 2). */
  digits?: number;
  /** Always show this many fraction digits. */
  fixed?: number;
  signed?: boolean;
}

/**
 * Number for tables and tooltips. Large values lose spurious decimals (AgriClimate rule:
 * at most 1 decimal from 100, none from 1,000); `fixed` overrides this.
 */
export function formatNumber(value: number | null | undefined, lang: Lang, opts: NumberOptions = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE;
  const signDisplay = opts.signed ? 'exceptZero' : 'auto';
  if (opts.fixed !== undefined) {
    return nf(lang, { minimumFractionDigits: opts.fixed, maximumFractionDigits: opts.fixed, signDisplay }).format(value);
  }
  const abs = Math.abs(value);
  let digits = opts.digits ?? 2;
  if (abs >= 1000) digits = 0;
  else if (abs >= 100) digits = Math.min(digits, 1);
  return nf(lang, { maximumFractionDigits: digits, signDisplay }).format(value);
}

/** Compact number for map labels and headlines: 3.13 billion, 3,13 milliards. */
export function formatCompact(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE;
  const abs = Math.abs(value);
  if (abs < 10_000) return nf(lang, { maximumSignificantDigits: abs < 10 ? 3 : 4 }).format(value);
  return nf(lang, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }).format(value);
}

/** A value already expressed in percent: 12.5% (en), 12,5 % with a narrow no-break space (fr). */
export function formatPercent(value: number | null | undefined, lang: Lang, opts: NumberOptions = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE;
  const n = formatNumber(value, lang, { fixed: 1, ...opts });
  return lang === 'fr' ? `${n}${NNBSP}%` : `${n}%`;
}

/** Percentage-point change, always signed: +1.5 pp, +1,5 pt. */
export function formatPercentagePoints(value: number | null | undefined, lang: Lang, opts: NumberOptions = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE;
  return `${formatNumber(value, lang, { fixed: 1, ...opts, signed: true })}\u00a0${MESSAGES[lang].units.percentagePoints}`;
}

/** Number followed by its unit, kept together on one line. Percent units use formatPercent. */
export function formatWithUnit(value: number | null | undefined, unit: string, lang: Lang, opts: NumberOptions = {}): string {
  if (unit === '%') return formatPercent(value, lang, opts);
  const n = formatNumber(value, lang, opts);
  return n === NO_VALUE || unit === '' ? n : `${n}\u00a0${unit}`;
}

const COMPARATOR_SIGN: Readonly<Record<Comparator, string>> = { '<': '<', '<=': '≤', '>': '>', '>=': '≥' };

/**
 * Display text for an observation value. Missing, suppressed, and not-applicable values get
 * their own words; a censored value shows its comparator and bound ("<2.5", "<\u202f2,5"),
 * or its published string if no qualifier was parsed. Never shows 0 for an absent value.
 */
export function formatObservationValue(v: ValueFields | null | undefined, lang: Lang, unit = '', opts: NumberOptions = {}): string {
  const m = MESSAGES[lang].value;
  switch (valueKind(v)) {
    case 'missing':
      return m.missing;
    case 'suppressed':
      return m.suppressed;
    case 'not_applicable':
      return m.notApplicable;
    case 'censored': {
      if (!v?.qualifier) return v?.raw_value ?? m.missing;
      const sign = COMPARATOR_SIGN[v.qualifier.comparator];
      const bound = formatWithUnit(v.qualifier.bound, unit, lang, opts);
      return lang === 'fr' ? `${sign}${NNBSP}${bound}` : `${sign}${bound}`;
    }
    case 'number':
      return formatWithUnit(v?.numeric_value, unit, lang, opts);
  }
}

/**
 * One bound of an observation (M2-07): its number, or the comparator and bound of a censored bound
 * ("<0.5", "<\u202f0,5"), or null when the observation has no bound on that side.
 */
export function formatBound(
  o: Pick<Observation, 'lower_bound' | 'upper_bound' | 'bound_qualifiers'>,
  side: 'lower' | 'upper',
  lang: Lang,
  opts: NumberOptions = {},
): string | null {
  const value = side === 'lower' ? o.lower_bound : o.upper_bound;
  if (typeof value === 'number') return formatNumber(value, lang, opts);
  const q = o.bound_qualifiers?.[side];
  if (!q) return null;
  const sign = COMPARATOR_SIGN[q.comparator];
  const bound = formatNumber(q.bound, lang, opts);
  return lang === 'fr' ? `${sign}${NNBSP}${bound}` : `${sign}${bound}`;
}

/** Long date in UTC, so a release date never shifts with the reader's time zone. */
export function formatDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return NO_VALUE;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const formatted = new Intl.DateTimeFormat(LOCALE_TAGS[lang], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
  // French typography writes the first day of the month with the ordinal "1er" (R-UX-07).
  return lang === 'fr' && d.getUTCDate() === 1 ? formatted.replace(/^1\b/, '1er') : formatted;
}

const collators = new Map<Lang, (a: string, b: string) => number>();

/** Locale-aware, case- and accent-insensitive comparison for sorting names (one collator per language). */
export function compareNames(lang: Lang): (a: string, b: string) => number {
  let compare = collators.get(lang);
  if (!compare) {
    compare = new Intl.Collator(LOCALE_TAGS[lang], { sensitivity: 'base', numeric: true }).compare;
    collators.set(lang, compare);
  }
  return compare;
}

/** Accent-, case-, and apostrophe-insensitive search key: "Côte d’Ivoire" matches "cote d'ivoire". */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’ʼ]/g, "'")
    .toLowerCase()
    .trim();
}
