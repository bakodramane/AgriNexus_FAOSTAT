// Vectors from AgriWorld tests/unit/format.test.ts and AgriClimate Explorer
// frontend/tests/unit/format_geometry.test.ts ("formats per locale and unit", "search keys"), at the
// SHAs pinned in docs/UPSTREAM_AUDIT.md. Upstream tests normalised spaces with /\s/; these assert the
// exact characters, because French typography (R-UX-07) depends on them.
import { describe, expect, it } from 'vitest';
import type { ValueFields } from '@/core';
import {
  compareNames,
  formatBound,
  formatCompact,
  formatDate,
  formatNumber,
  formatObservationValue,
  formatPercent,
  formatPercentagePoints,
  formatWithUnit,
  NO_VALUE,
  searchKey,
} from '@/i18n';
import { v } from '../core/helpers';

const NBSP = '\u00a0';
const NNBSP = '\u202f';

describe('numbers', () => {
  it('AgriClimate vectors: separators per locale', () => {
    expect(formatWithUnit(1234567, 't', 'en', { digits: 0 })).toBe(`1,234,567${NBSP}t`);
    expect(formatWithUnit(1234567, 't', 'fr', { digits: 0 })).toBe(`1${NNBSP}234${NNBSP}567${NBSP}t`);
    expect(formatPercentagePoints(1.5, 'en')).toBe(`+1.5${NBSP}pp`);
    expect(formatPercent(12.3, 'fr')).toBe(`12,3${NNBSP}%`);
    expect(formatWithUnit(null, 't', 'en')).toBe(NO_VALUE);
  });

  it('AgriWorld vectors: compact numbers', () => {
    expect(formatCompact(3133222740, 'en')).toBe('3.13 billion');
    expect(formatCompact(3133222740, 'fr')).toBe('3,13 milliards');
    expect(formatCompact(12.345, 'fr')).toBe('12,35');
    expect(formatCompact(0.12345, 'en')).toBe('0.123');
  });

  it('uses a decimal comma in French and a point in English', () => {
    expect(formatNumber(2.5, 'fr')).toBe('2,5');
    expect(formatNumber(2.5, 'en')).toBe('2.5');
    expect(formatNumber(-0.25, 'fr')).toBe('-0,25');
    expect(formatNumber(0, 'fr')).toBe('0');
  });

  it('drops spurious decimals on large values unless digits are fixed', () => {
    expect(formatNumber(1234.567, 'en')).toBe('1,235');
    expect(formatNumber(123.456, 'en')).toBe('123.5');
    expect(formatNumber(1234.5, 'en', { fixed: 1 })).toBe('1,234.5');
  });

  it('signs changes without signing zero', () => {
    expect(formatNumber(4.7, 'en', { signed: true })).toBe('+4.7');
    expect(formatNumber(-4.7, 'fr', { signed: true })).toBe('-4,7');
    expect(formatNumber(0, 'en', { signed: true })).toBe('0');
    expect(formatPercentagePoints(-2, 'fr')).toBe(`-2,0${NBSP}pt`);
  });

  it('shows a dash, never 0, for absent numbers', () => {
    for (const x of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(formatNumber(x, 'en')).toBe(NO_VALUE);
      expect(formatCompact(x, 'fr')).toBe(NO_VALUE);
      expect(formatPercent(x, 'fr')).toBe(NO_VALUE);
    }
  });
});

describe('observation values (R-DATA-10)', () => {
  const censored: ValueFields = {
    ...v('censored', null, '<2.5'),
    qualifier: { comparator: '<', bound: 2.5 },
  };

  it('a true zero shows 0, a missing value shows words', () => {
    expect(formatObservationValue(v('observed', 0), 'en')).toBe('0');
    expect(formatObservationValue(v('missing', null), 'en')).toBe('No data');
    expect(formatObservationValue(v('missing', null), 'fr')).toBe('Aucune donnée');
    expect(formatObservationValue(null, 'en')).toBe('No data');
  });

  it('suppressed and not-applicable values have their own words', () => {
    expect(formatObservationValue(v('suppressed', null), 'en')).toBe('Suppressed by publisher');
    expect(formatObservationValue(v('not_applicable', null), 'fr')).toBe('Sans objet');
  });

  it('censored values keep comparator and bound, localised for display', () => {
    expect(formatObservationValue(censored, 'en', '%')).toBe('<2.5%');
    expect(formatObservationValue(censored, 'fr', '%')).toBe(`<${NNBSP}2,5${NNBSP}%`);
    const ge: ValueFields = { ...censored, raw_value: '>=97.5', qualifier: { comparator: '>=', bound: 97.5 } };
    expect(formatObservationValue(ge, 'en')).toBe('≥97.5');
  });

  it('a censored value with no parsed qualifier shows its published string', () => {
    expect(formatObservationValue({ ...censored, qualifier: null }, 'fr')).toBe('<2.5');
  });

  it('numbers carry their unit', () => {
    expect(formatObservationValue(v('estimated', 1234567), 'fr', 't', { digits: 0 })).toBe(`1${NNBSP}234${NNBSP}567${NBSP}t`);
  });
});

describe('dates, sorting, and search', () => {
  it('formats dates in UTC so they never shift by a day, using French month names, 1er ordinal, and order', () => {
    expect(formatDate('2026-11-23', 'en')).toBe('23 November 2026');
    expect(formatDate('2026-11-23', 'fr')).toBe('23 novembre 2026');
    expect(formatDate('2026-12-15', 'fr')).toBe('15 décembre 2026');
    expect(formatDate('2026-02-01', 'fr')).toBe('1er février 2026');
    expect(formatDate('2026-02-02', 'fr')).toBe('2 février 2026');
    expect(formatDate('2026-02-01', 'en')).toBe('1 February 2026');
    expect(formatDate('2026-11-23T23:30:00-05:00', 'en')).toBe('24 November 2026');
    expect(formatDate('not a date', 'en')).toBe('not a date');
    expect(formatDate(null, 'en')).toBe(NO_VALUE);
  });

  it('sorts names by locale, ignoring accents and case', () => {
    const names = ['Équateur', 'Egypte', 'Zambie', 'Côte d’Ivoire', 'cameroun'];
    expect([...names].sort(compareNames('fr'))).toEqual(['cameroun', 'Côte d’Ivoire', 'Egypte', 'Équateur', 'Zambie']);
  });

  it('AgriClimate vector: accent-insensitive search keys, and typographic apostrophes match', () => {
    expect(searchKey("Côte d'Ivoire")).toBe("cote d'ivoire");
    expect(searchKey('Côte d’Ivoire')).toBe(searchKey("cote d'ivoire"));
    expect(searchKey('  Réunion ')).toBe('reunion');
  });
});

describe('bounds (M2-07, R-STAT-01)', () => {
  const o = { lower_bound: null, upper_bound: 1.4, bound_qualifiers: { lower: { comparator: '<' as const, bound: 0.5 }, upper: null } };
  it('a numeric bound is a number; a censored bound keeps its comparator; no bound is null', () => {
    expect(formatBound(o, 'upper', 'en', { digits: 1 })).toBe('1.4');
    expect(formatBound(o, 'lower', 'en', { digits: 1 })).toBe('<0.5');
    expect(formatBound(o, 'lower', 'fr', { digits: 1 })).toBe(`<${NNBSP}0,5`);
    expect(formatBound({ lower_bound: null, upper_bound: null, bound_qualifiers: null }, 'lower', 'en')).toBeNull();
    expect(formatBound({ lower_bound: 0, upper_bound: 1, bound_qualifiers: null }, 'lower', 'en')).toBe('0');
  });
});
