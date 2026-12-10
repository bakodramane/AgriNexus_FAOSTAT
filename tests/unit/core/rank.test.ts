// Vectors from AgriWorld tests/unit/stats.test.ts ("uses competition ranking with ties", "excludes
// aggregates, composites and missing values") and AgriClimate Explorer frontend/tests/unit/stats.test.ts
// ("ranks with ties"), at the SHAs pinned in docs/UPSTREAM_AUDIT.md.
import { describe, expect, it } from 'vitest';
import type { Geography } from '@/core/contracts';
import { competitionRank, isRankableGeography, rankObservations } from '@/core/statistics/rank';
import { v } from './helpers';

describe('competition ranking', () => {
  it('AgriWorld vector: 1224 with ties', () => {
    const values: Record<string, number> = { a: 10, b: 30, c: 30, d: 5 };
    const r = new Map(competitionRank(['a', 'b', 'c', 'd'], (x) => values[x] as number).map((o) => [o.row, o.rank]));
    expect([r.get('b'), r.get('c'), r.get('a'), r.get('d')]).toEqual([1, 1, 3, 4]);
  });

  it('AgriClimate vector: ties are flagged', () => {
    const r = competitionRank([{ v: 5 }, { v: 9 }, { v: 5 }, { v: 1 }], (x) => x.v);
    expect(r.map((x) => x.rank)).toEqual([1, 2, 2, 4]);
    expect(r.filter((x) => x.tied)).toHaveLength(2);
  });

  it('ascending order', () => {
    expect(competitionRank([3, 1, 2], (x) => x, false).map((o) => o.row)).toEqual([1, 2, 3]);
  });
});

describe('rankObservations', () => {
  const geos: Record<string, Pick<Geography, 'geo_type'>> = {
    'm49:001': { geo_type: 'country' },
    'm49:002': { geo_type: 'territory' },
    'm49:003': { geo_type: 'country' },
    'm49:004': { geo_type: 'country' },
    'fao:5000': { geo_type: 'aggregate' },
    'fao:351': { geo_type: 'custom' },
    'm49:200': { geo_type: 'historical' },
  };
  const rows = [
    { geo_id: 'm49:001', ...v('observed', 10) },
    { geo_id: 'm49:002', ...v('estimated', 20) },
    { geo_id: 'm49:003', ...v('censored', null, '<2.5') },
    { geo_id: 'm49:004', ...v('missing', null) },
    { geo_id: 'fao:5000', ...v('observed', 100) },
    { geo_id: 'fao:351', ...v('observed', 50) },
    { geo_id: 'm49:200', ...v('observed', 70) },
  ];

  it('ranks only numeric values of countries and territories, and reports the rest', () => {
    const { ranked, excluded } = rankObservations(rows, (id) => geos[id]);
    expect(ranked.map((r) => [r.row.geo_id, r.rank])).toEqual([
      ['m49:002', 1],
      ['m49:001', 2],
    ]);
    expect(excluded.map((e) => [e.row.geo_id, e.reason])).toEqual([
      ['m49:003', 'not_numeric'],
      ['m49:004', 'not_numeric'],
      ['fao:5000', 'not_rankable_geography'],
      ['fao:351', 'not_rankable_geography'],
      ['m49:200', 'not_rankable_geography'],
    ]);
  });

  it('treats an unknown geography as not rankable', () => {
    expect(isRankableGeography(undefined)).toBe(false);
  });
});
