import { describe, expect, it } from 'vitest';
import type { Geography, TradeObservation } from '@/core';
import { flowRows, flowYears, mirrorOf, partnerRows, partnerValues, shareText, yearOf } from '@/features/trade/partners';

const unit = { code: 't', label: { en: 'tonnes', fr: 'tonnes' }, multiplier: 1 };
const row = (partner: string, period: string, direction: 'import' | 'export', measure: 'quantity' | 'value', value: number | null): TradeObservation => ({
  record_type: 'bilateral',
  reporter_geo_id: 'm49:818',
  partner_geo_id: partner,
  period_id: period,
  commodity_id: 'faostat_item:15',
  direction,
  measure,
  unit,
  raw_value: value === null ? null : String(value),
  numeric_value: value,
  status: value === null ? 'missing' : 'observed',
  qualifier: null,
  flags: ['A'],
  source_release_id: 'faostat:TM:x',
  original_codes: { reporter_code: '59', partner_code: '1', item_code: '15', element_code: '5610' },
});
const geo = (geo_id: string, geo_type: Geography['geo_type']) => [geo_id, { geo_id, geo_type } as Geography] as const;

describe('trade partner rows', () => {
  const rows = [
    row('m49:643', '2024', 'import', 'quantity', 9012082.58),
    row('m49:804', '2024', 'import', 'quantity', 1000),
    row('m49:804', '2024', 'import', 'value', 300),
    row('m49:643', '2023', 'import', 'quantity', 8000000),
    row('m49:818', '2024', 'import', 'quantity', 5),
    row('fao:5000', '2024', 'import', 'quantity', 99),
    row('m49:999', '2024', 'import', 'quantity', null),
    row('m49:643', '2022', 'export', 'quantity', 1),
  ];

  it('keeps one flow, measure, and year', () => {
    expect(flowRows(rows, 2024, 'import', 'quantity').map((r) => r.partner_geo_id)).toEqual(['m49:643', 'm49:804', 'm49:818', 'fao:5000', 'm49:999']);
    expect(flowRows(rows, 2024, 'export', 'quantity')).toEqual([]);
  });

  it('lists the years with rows of the flow', () => {
    expect(flowYears(rows, 'import', 'quantity')).toEqual([2023, 2024]);
    expect(flowYears(rows, 'export', 'quantity')).toEqual([2022]);
  });

  it('types partners from the release and keeps missing values null', () => {
    const geoById = new Map([geo('m49:643', 'country'), geo('m49:804', 'country'), geo('m49:818', 'country'), geo('fao:5000', 'aggregate')]);
    const values = partnerValues(flowRows(rows, 2024, 'import', 'quantity'), geoById);
    expect(values).toContainEqual({ partner_geo_id: 'fao:5000', geo_type: 'aggregate', value: 99 });
    // A partner the release does not list is never summed.
    expect(values).toContainEqual({ partner_geo_id: 'm49:999', geo_type: 'custom', value: null });
  });

  it('reads only annual periods as years', () => {
    expect(yearOf('2024')).toBe(2024);
    expect(yearOf('2020-2022')).toBeNull();
    expect(yearOf(null)).toBeNull();
  });
});

describe('shareText', () => {
  it('never prints a positive share as zero', () => {
    expect(shareText(0.004, 'en')).toBe('<0.1%');
    expect(shareText(0.004, 'fr')).toBe('<\u202f0,1\u202f%');
    expect(shareText(0, 'en')).toBe('0.0%');
    expect(shareText(12.34, 'en')).toBe('12.3%');
    expect(shareText(null, 'en')).toBe('–');
  });
});

describe('full partner table (M3-08, P-TR-03)', () => {
  const geoById = new Map([
    geo('m49:643', 'country'),
    geo('m49:804', 'country'),
    geo('m49:250', 'country'),
    geo('m49:818', 'country'),
    geo('fao:228', 'historical'),
    geo('fao:5000', 'aggregate'),
  ]);
  const rows = [
    row('m49:804', '2024', 'import', 'quantity', 100),
    row('fao:5000', '2024', 'import', 'quantity', 99),
    row('m49:643', '2024', 'import', 'quantity', 300),
    row('m49:818', '2024', 'import', 'quantity', 5),
    row('fao:228', '2024', 'import', 'quantity', 2),
    row('m49:250', '2024', 'import', 'quantity', null),
  ];

  it('ranks identified partners, then the rest by role, with shares for identified partners only', () => {
    const out = partnerRows('m49:818', rows, geoById, 500);
    expect(out.map((r) => [r.observation.partner_geo_id, r.role, r.rank])).toEqual([
      ['m49:643', 'identified', 1],
      ['m49:804', 'identified', 2],
      ['m49:250', 'identified', null],
      ['m49:818', 'self_pair', null],
      ['fao:228', 'historical', null],
      ['fao:5000', 'excluded', null],
    ]);
    const russia = out[0];
    expect(russia?.shareOfIdentified).toBe(75);
    expect(russia?.shareOfTotal).toBe(60);
    // A partner without a number gets no share; nor do the reporter itself, former areas, or groups.
    expect(out.slice(2).every((r) => r.shareOfIdentified === null && r.shareOfTotal === null)).toBe(true);
  });

  it('gives no share of the total when the total is missing', () => {
    expect(partnerRows('m49:818', rows, geoById, null)[0]?.shareOfTotal).toBeNull();
  });
});

describe('mirror declarations (P-TR-05)', () => {
  it('reads the partner’s opposite flow of the same measure and year, with the reporter as partner', () => {
    const egyptAsPartner = (direction: 'import' | 'export', period: string, value: number, measure: 'quantity' | 'value' = 'quantity') => ({
      ...row('m49:818', period, direction, measure, value),
      reporter_geo_id: 'm49:643',
    });
    const russiaRows = [egyptAsPartner('export', '2024', 9_100_000), egyptAsPartner('export', '2023', 1), egyptAsPartner('import', '2024', 2), egyptAsPartner('export', '2024', 7, 'value')];
    expect(mirrorOf(russiaRows, 'm49:818', 2024, 'import', 'quantity')?.numeric_value).toBe(9_100_000);
    expect(mirrorOf(russiaRows, 'm49:818', 2022, 'import', 'quantity')).toBeNull();
    expect(mirrorOf(russiaRows, 'm49:999', 2024, 'import', 'quantity')).toBeNull();
  });
});
