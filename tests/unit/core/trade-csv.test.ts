// Partner CSV (R-EXP-01, D-15; M3-08): every row keeps its published value fields and carries the source
// citation (with the third-party note) and the perspective note. Synthetic figures, not real statistics.
import { describe, expect, it } from 'vitest';
import { type Geography, PARTNER_CSV_COLUMNS, partnersCsv, type TradeObservation } from '@/core';

const TM = 'faostat:TM:2025-12-23_x';
const CITATION =
  'FAO. 2025. FAOSTAT: Trade: Detailed trade matrix. Licence: CC BY 4.0. Includes data that FAO obtained from UNSD (UN Comtrade) and Eurostat.';
const obs = (partner: string, raw: string | null, value: number | null, status: TradeObservation['status'], flags: string[]): TradeObservation => ({
  record_type: 'bilateral',
  reporter_geo_id: 'm49:854',
  partner_geo_id: partner,
  period_id: '2024',
  commodity_id: 'faostat_item:15',
  direction: 'import',
  measure: 'quantity',
  unit: { code: 't', label: { en: 'tonnes', fr: 'tonnes' }, multiplier: 1 },
  raw_value: raw,
  numeric_value: value,
  status,
  qualifier: null,
  flags,
  source_release_id: TM,
  original_codes: { reporter_code: '233', partner_code: '107', item_code: '15', element_code: '5610' },
});
const geo = (geo_id: string, en: string): Geography => ({ geo_id, geo_type: 'country', label: { en, fr: en } }) as Geography;

describe('partner CSV', () => {
  const csv = partnersCsv(
    [
      { observation: obs('m49:384', '1350.000000', 1350, 'observed', ['A']), partner: geo('m49:384', "Côte d'Ivoire"), role: 'identified', rank: 1, shareOfIdentified: 100, shareOfTotal: 84.375 },
      { observation: obs('m49:250', null, null, 'missing', []), partner: geo('m49:250', '=France'), role: 'identified', rank: null, shareOfIdentified: null, shareOfTotal: null },
    ],
    {
      reporter: geo('m49:854', 'Burkina Faso'),
      itemLabel: 'Wheat',
      reportedTotal: 1600,
      citations: new Map([[TM, CITATION]]),
      note: 'Value as the reporter declares it.',
    },
    'en',
  );
  const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');

  it('has the stable header and one line per row', () => {
    expect(lines[0]).toBe(PARTNER_CSV_COLUMNS.join(','));
    expect(lines).toHaveLength(3);
  });

  it('carries the citation with the third-party note, and the perspective note, on every row', () => {
    for (const line of lines.slice(1)) {
      expect(line).toContain('Includes data that FAO obtained from UNSD (UN Comtrade) and Eurostat.');
      expect(line).toContain('Value as the reporter declares it.');
    }
  });

  it('keeps raw values and statuses, leaves a missing value empty, and neutralises formulas', () => {
    expect(lines[1]).toContain(',1350.000000,1350,observed,');
    expect(lines[1]).toContain(',1,100,1600,84.375,');
    expect(lines[2]).toContain(',,,missing,');
    expect(lines[2]).toContain("'=France");
  });
});
