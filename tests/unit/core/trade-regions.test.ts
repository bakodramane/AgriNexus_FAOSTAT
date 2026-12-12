// Regional within- and outside-region shares (P-TR-09, M3-08), after Food Trade Navigator src/main.ts
// `renderRegions` (bc39137). Synthetic figures, not real statistics.
import { describe, expect, it } from 'vitest';
import { regionalShares, regionMatrix, regionPeriods, type TradeRegions } from '@/core';

const f = (reporter: string, partner: string, value: number, extra: Partial<TradeRegions['flows'][number]> = {}) => ({
  period_id: '2024',
  direction: 'import' as const,
  measure: 'quantity' as const,
  reporter_region: reporter,
  partner_region: partner,
  value,
  reporters: 1,
  negative_rows: 0,
  ...extra,
});

const doc = {
  regions: [
    { code: '002', label: { en: 'Africa', fr: 'Afrique' } },
    { code: '150', label: { en: 'Europe', fr: 'Europe' } },
    { code: '142', label: { en: 'Asia', fr: 'Asie' } },
    { code: '009', label: { en: 'Oceania', fr: 'Océanie' } },
  ],
  flows: [
    f('002', '002', 300),
    f('002', '150', 60),
    f('002', '142', 40),
    f('150', '150', 900),
    f('142', '150', 10, { negative_rows: 1 }),
    f('142', '142', 5),
    f('002', '002', 7, { period_id: '2023' }),
    f('002', '002', 3, { direction: 'export' }),
  ],
  totals: [
    { period_id: '2024', direction: 'import', measure: 'quantity', region: '002', value: 320, reporters: 4, matrix_reporters: 3 },
    { period_id: '2024', direction: 'import', measure: 'quantity', region: '150', value: null, reporters: 0, matrix_reporters: 2 },
  ],
} as unknown as TradeRegions;

describe('regional shares', () => {
  const rows = new Map(regionalShares(doc, '2024', 'import', 'quantity').map((r) => [r.region, r]));

  it('splits each reporting region’s trade into within and outside, as shares of their sum', () => {
    const africa = rows.get('002');
    expect(africa).toMatchObject({ within: 300, outside: 100, mapped: 400, withinShare: 75, outsideShare: 25 });
  });

  it('gives coverage of the national totals, above 100 % as it is', () => {
    expect(rows.get('002')?.coverage).toBe(125);
    expect(rows.get('002')).toMatchObject({ totalReporters: 4, matrixReporters: 3 });
    // No national total: no coverage, never a zero.
    expect(rows.get('150')).toMatchObject({ within: 900, outside: null, withinShare: 100, outsideShare: 0, total: null, coverage: null });
  });

  it('withholds shares for a region with a negative row, and leaves a region without rows empty', () => {
    expect(rows.get('142')).toMatchObject({ within: 5, outside: 10, withinShare: null, outsideShare: null });
    expect(rows.get('009')).toMatchObject({ within: null, outside: null, mapped: null, withinShare: null, coverage: null, matrixReporters: 0 });
  });

  it('keeps year, direction, and measure apart', () => {
    expect(regionPeriods(doc, 'import', 'quantity')).toEqual(['2023', '2024']);
    expect(regionPeriods(doc, 'export', 'quantity')).toEqual(['2024']);
    const exports = regionalShares(doc, '2024', 'export', 'quantity');
    expect(exports.find((r) => r.region === '002')).toMatchObject({ within: 3, outside: null, withinShare: 100 });
  });

  it('builds the reporter × partner matrix with absent pairs left out', () => {
    const m = regionMatrix(doc, '2024', 'import', 'quantity');
    expect(m.get('002')?.get('150')).toBe(60);
    expect(m.get('150')?.get('002')).toBeUndefined();
  });
});
