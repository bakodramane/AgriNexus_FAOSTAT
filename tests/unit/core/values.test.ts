// Vectors adapted from Zero Hunger Explorer tests/unit/statistical_rules.test.ts and AgriWorld
// tests/unit/stats.test.ts ("distinguishes missing records, flagged missing values, censored values
// and true zeros"), at the SHAs pinned in docs/UPSTREAM_AUDIT.md.
import { describe, expect, it } from 'vitest';
import { censoredText, hasNumber, numericOrNull, valueKind } from '@/core/values';
import { v } from './helpers';

describe('value semantics (R-DATA-10)', () => {
  it('keeps a true zero as a number', () => {
    expect(valueKind(v('observed', 0))).toBe('number');
    expect(numericOrNull(v('observed', 0))).toBe(0);
  });

  it('never turns missing, suppressed, censored, or not-applicable values into numbers', () => {
    expect(numericOrNull(v('missing', null))).toBeNull();
    expect(numericOrNull(v('suppressed', null, ''))).toBeNull();
    expect(numericOrNull(v('censored', null, '<2.5'))).toBeNull();
    expect(numericOrNull(v('not_applicable', null))).toBeNull();
    expect(numericOrNull(null)).toBeNull();
  });

  it('classifies values for legends and table cells', () => {
    expect(valueKind(v('censored', null, '<2.5'))).toBe('censored');
    expect(valueKind(v('suppressed', null, ''))).toBe('suppressed');
    expect(valueKind(v('not_applicable', null))).toBe('not_applicable');
    expect(valueKind(v('missing', null))).toBe('missing');
    expect(valueKind(undefined)).toBe('missing');
  });

  it('keeps the published censored string', () => {
    expect(censoredText(v('censored', null, '<2.5'))).toBe('<2.5');
    expect(censoredText(v('observed', 3))).toBeNull();
  });

  it('is defensive about malformed records: a number on a missing status is ignored', () => {
    const malformed = { ...v('missing', null), numeric_value: 0 };
    expect(hasNumber(malformed)).toBe(false);
    expect(hasNumber({ ...v('observed', 1), numeric_value: Number.NaN })).toBe(false);
  });
});
