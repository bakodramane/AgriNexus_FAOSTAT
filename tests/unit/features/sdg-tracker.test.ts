// SDG 2 tracker (P-FS-07, R-CMP-04, R-STAT-01): change from the exact baseline period only, refused when
// the baseline is missing (the `|| worldSeries[0]` fallback of Zero Hunger Explorer 57f67c3
// `src/features/sdg/SdgTrackerView.tsx` is removed), percentage points for rates, and no attainment words.
// Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Observation, ObservationStatus, Period, Series } from '@/core';
import { en, fr } from '@/i18n';
import { SDG_ITEMS, sdgRow, sdgRule, worldGeoId } from '@/features/food-security/sdg';

const obs = (geoId: string, p: string, value: number | null, status: ObservationStatus = 'observed', dimensions: Record<string, string> = {}): Observation =>
  ({ geo_id: geoId, period_id: p, numeric_value: value, raw_value: value === null ? null : String(value), status, flags: [], qualifier: null, dimensions }) as unknown as Observation;
const period = (id: string, start: string): Period => ({ period_id: id, start, end: start, label: { en: id, fr: id } }) as Period;
const periods = new Map(
  [period('2012', '2012-01-01'), period('2013', '2013-01-01'), period('2014-2016', '2014-01-01'), period('2022-2024', '2022-01-01'), period('2023-2025', '2023-01-01')].map((p) => [p.period_id, p]),
);
const series = (unit: string) => ({ unit: { code: unit } }) as Series;

describe('SDG 2 tracker rows (P-FS-07)', () => {
  it('measures change in percentage points from the exact baseline to the latest later value', () => {
    const data = [obs('w', '2012', 9), obs('w', '2014-2016', 7.7), obs('w', '2022-2024', 8.4), obs('w', '2023-2025', 8.1)];
    const row = sdgRow(data, 'w', '2014-2016', periods, 'percentage_point');
    expect(row.reason).toBeNull();
    expect(row.baseline?.period_id).toBe('2014-2016');
    expect(row.latest?.period_id).toBe('2023-2025');
    expect(row.change).toBeCloseTo(0.4);
  });

  it('refuses a missing baseline: no earlier or later period stands in for it', () => {
    const data = [obs('w', '2012', 9), obs('w', '2022-2024', 8.4), obs('w', '2023-2025', 8.1)];
    expect(sdgRow(data, 'w', '2014-2016', periods, 'percentage_point')).toEqual({ geoId: 'w', baseline: null, latest: null, change: null, reason: 'no_baseline' });
  });

  it('refuses a baseline period the release does not carry', () => {
    expect(sdgRow([obs('w', '2023-2025', 8)], 'w', '2015', periods, 'percentage_point')).toMatchObject({ change: null, reason: 'baseline_not_in_release' });
  });

  it('gives no change for a censored or missing value at either end, with the reason', () => {
    expect(sdgRow([obs('w', '2014-2016', null, 'censored'), obs('w', '2023-2025', 3)], 'w', '2014-2016', periods, 'percentage_point')).toMatchObject({
      change: null,
      reason: 'baseline_without_number',
    });
    expect(sdgRow([obs('w', '2014-2016', 3), obs('w', '2023-2025', null, 'missing')], 'w', '2014-2016', periods, 'percentage_point')).toMatchObject({
      change: null,
      reason: 'latest_without_number',
    });
    expect(sdgRow([obs('w', '2014-2016', 3)], 'w', '2014-2016', periods, 'percentage_point')).toMatchObject({ change: null, reason: 'no_later' });
  });

  it('reads only the area asked for and its rows without a breakdown', () => {
    const data = [obs('w', '2012', 30), obs('w', '2013', 99, 'observed', { sex: 'F' }), obs('x', '2013', 1), obs('w', '2013', 28)];
    expect(sdgRow(data, 'w', '2012', periods, 'percentage_point')).toMatchObject({ change: -2, reason: null });
  });

  it('rates change in points; another unit keeps its own rule', () => {
    expect(sdgRule(series('%'))).toBe('percentage_point');
    expect(sdgRule(series('t'))).toBe('percent');
  });

  it('tracks the five indicators with the upstream baselines, and finds the World', () => {
    expect(SDG_ITEMS.map((i) => [i.code, i.baseline])).toEqual([
      ['SDG 2.1.1', '2014-2016'],
      ['SDG 2.1.2', '2014-2016'],
      ['SDG 2.2.1', '2012'],
      ['SDG 2.2.2', '2012'],
      ['SDG 2.2.3', '2012'],
    ]);
    expect(worldGeoId((id) => id === 'fao:5000')).toBe('fao:5000');
    expect(worldGeoId(() => false)).toBeNull();
  });

  it('makes no attainment claim in either language', () => {
    for (const m of [en, fr]) {
      const text = JSON.stringify(m.foodSecurity.sdg).toLowerCase();
      expect(text).not.toMatch(/achieved|on track to|off track to|will meet|atteinte d|en bonne voie|good progress|bonne progression/);
    }
  });
});
