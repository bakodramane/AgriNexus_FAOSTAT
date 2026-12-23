// The World aggregate and its latest value (M2-10, P-FS-09): the latest observation as published, never
// an earlier number in place of a censored or missing one. Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Observation, ObservationStatus, Period } from '@/core';
import { latestObservation, worldGeoId } from '@/ui';
import { HEADLINES } from '@/features/overview/headlines';

const obs = (geoId: string, p: string, value: number | null, status: ObservationStatus = 'observed', dimensions: Record<string, string> = {}): Observation =>
  ({ geo_id: geoId, period_id: p, numeric_value: value, raw_value: value === null ? null : String(value), status, flags: [], qualifier: null, dimensions }) as unknown as Observation;
const period = (id: string, start: string, end = start): Period => ({ period_id: id, start, end, label: { en: id, fr: id } }) as Period;
const periods = new Map([period('2022', '2022-01-01'), period('2023', '2023-01-01'), period('2022-2024', '2022-01-01', '2024-12-31'), period('2023-2025', '2023-01-01', '2025-12-31')].map((p) => [p.period_id, p]));

describe('World latest value (P-FS-09)', () => {
  it('takes the latest period, keeping its status even when it has no number', () => {
    expect(latestObservation([obs('w', '2022', 5), obs('w', '2023', null, 'missing')], 'w', periods)?.status).toBe('missing');
  });

  it('orders multi-year periods by start, then end, and ignores other areas and breakdowns', () => {
    const data = [obs('w', '2022-2024', 1), obs('w', '2023-2025', 2), obs('x', '2023', 9), obs('w', '2023', 7, 'observed', { sex: 'F' })];
    expect(latestObservation(data, 'w', periods)?.period_id).toBe('2023-2025');
    expect(latestObservation([], 'w', periods)).toBeNull();
  });

  it('finds the World by the FAOSTAT code first, then M49', () => {
    expect(worldGeoId((id) => id === 'm49:001')).toBe('m49:001');
    expect(worldGeoId(() => true)).toBe('fao:5000');
  });

  it('five headlines (cereals first, D-154), each opening its own module', () => {
    expect(HEADLINES.map((h) => [h.key, h.module])).toEqual([
      ['cereals', 'agriculture'],
      ['pou', 'food-security'],
      ['fies', 'food-security'],
      ['diet', 'food-security'],
      ['stunting', 'food-security'],
    ]);
  });
});
