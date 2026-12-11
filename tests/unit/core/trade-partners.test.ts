// Partner sums and concentration (M3-05): the FTN audit's gaps (§10) closed around the ported metrics.
import { describe, expect, it } from 'vitest';
import { concentration } from '@/core/trade/metrics';
import { partnerBreakdown, tradeConcentration, type PartnerValue } from '@/core/trade/partners';

const EGY = 'm49:818';
const p = (id: string, value: number | null, geo_type: PartnerValue['geo_type'] = 'country'): PartnerValue => ({
  partner_geo_id: id,
  geo_type,
  value,
});

describe('self-pairs (D-89, D-90)', () => {
  const partners = [p('m49:643', 60), p('m49:804', 30), p(EGY, 10)];

  it('are left out of the identified sum and reported beside it', () => {
    const b = partnerBreakdown(EGY, partners, 100);
    expect(b.identified).toBe(90);
    expect(b.identifiedPartners).toBe(2);
    expect(b.selfPair).toBe(10);
    expect(b.coverage).toBe(90);
  });

  it('are left out of concentration, which FTN summed in', () => {
    const c = tradeConcentration(EGY, partners, 100);
    expect(c.selfPairsExcluded).toBe(1);
    expect(c.identified).toBe(90);
    expect(c.hhi).toBeCloseTo((60 / 90) ** 2 + (30 / 90) ** 2, 12);
    // FTN's rule, self-pair included, gives another answer:
    expect(concentration([60, 30, 10], 100).hhi).toBeCloseTo(0.46, 12);
    expect(c.hhi).not.toBeCloseTo(0.46, 6);
  });

  it('can withhold concentration that FTN would show', () => {
    // 85 + 10 self = 95 % under FTN; 85 % without the self-pair, below the threshold.
    const partners2 = [p('m49:643', 85), p(EGY, 10)];
    expect(concentration([85, 10], 100).hhi).not.toBeNull();
    const c = tradeConcentration(EGY, partners2, 100);
    expect(c.hhi).toBeNull();
    expect(c.withheld).toBe('coverage_below_threshold');
  });
});

describe('unallocated (R-STAT-02)', () => {
  it('is the reported total minus identified partners, self-pairs and historical partners included in it', () => {
    const b = partnerBreakdown(EGY, [p('m49:643', 50), p(EGY, 5), p('fao:206', 7, 'historical')], 80);
    expect(b.identified).toBe(50);
    expect(b.unallocated).toBe(30);
    expect(b.selfPair).toBe(5);
    expect(b.historical).toBe(7);
  });

  it('is negative, not clipped, when identified partners exceed the total', () => {
    const b = partnerBreakdown(EGY, [p('m49:643', 1973)], 1972);
    expect(b.unallocated).toBe(-1);
    expect(b.coverage).toBeCloseTo(100.0507, 4);
  });

  it('is missing when the total or every identified value is missing', () => {
    expect(partnerBreakdown(EGY, [p('m49:643', 50)], null).unallocated).toBeNull();
    const none = partnerBreakdown(EGY, [p('m49:643', null)], 80);
    expect(none.identified).toBeNull();
    expect(none.unallocated).toBeNull();
    expect(none.coverage).toBeNull();
  });

  it('a total of zero gives an unallocated figure but no coverage', () => {
    const b = partnerBreakdown(EGY, [p('m49:643', 0)], 0);
    expect(b.unallocated).toBe(0);
    expect(b.coverage).toBeNull();
  });
});

describe('missing values and partner types (R-DATA-10, R-DATA-12)', () => {
  it('counts a partner with no value as missing, never as zero', () => {
    const b = partnerBreakdown(EGY, [p('m49:643', 40), p('m49:804', null)], 100);
    expect(b.identified).toBe(40);
    expect(b.missingPartners).toBe(1);
    expect(b.identifiedPartners).toBe(1);
  });

  it('never adds an aggregate or custom area, and keeps historical partners apart', () => {
    const b = partnerBreakdown(
      EGY,
      [p('m49:643', 40), p('fao:5000', 900, 'aggregate'), p('custom:x', 5, 'custom'), p('fao:228', 3, 'historical')],
      100,
    );
    expect(b.identified).toBe(40);
    expect(b.historical).toBe(3);
    expect(b.excludedPartners).toBe(2);
    expect(tradeConcentration(EGY, [p('m49:643', 95), p('fao:5000', 900, 'aggregate')], 100).identified).toBe(95);
  });

  it('counts territories as identified partners', () => {
    expect(partnerBreakdown(EGY, [p('m49:643', 40), p('m49:630', 10, 'territory')], 100).identified).toBe(50);
  });
});

describe('HHI scale and the two denominators', () => {
  const c = tradeConcentration(EGY, [p('a', 50), p('b', 30), p('c', 15), p('d', 0)], 100);

  it('HHI is on the 0 to 1 scale, of the identified-partner sum', () => {
    expect(c.hhiScale).toBe('0-1');
    expect(c.hhiDenominator).toBe('identified_partner_sum');
    expect(c.hhi).toBeCloseTo((50 / 95) ** 2 + (30 / 95) ** 2 + (15 / 95) ** 2, 12);
    expect(c.hhi).toBeGreaterThan(0);
    expect(c.hhi).toBeLessThanOrEqual(1);
  });

  it('top-three share is of the reported total, so it is 95 % here, not 100 %', () => {
    expect(c.topThreeDenominator).toBe('reported_total');
    expect(c.topThree).toBeCloseTo(95, 12);
    expect(c.coverage).toBe(95);
    expect(c.withheld).toBeNull();
  });

  it('one partner with the whole total gives HHI 1', () => {
    expect(tradeConcentration(EGY, [p('a', 100)], 100).hhi).toBe(1);
  });
});

describe('concentration withheld, with its reason', () => {
  it('below 90 % coverage: the FTN fixture case, Egypt wheat at 83.33 %', () => {
    const c = tradeConcentration(EGY, [p('a', 50), p('b', 33.33)], 100);
    expect(c.coverage).toBeCloseTo(83.33, 10);
    expect(c.hhi).toBeNull();
    expect(c.topThree).toBeNull();
    expect(c.withheld).toBe('coverage_below_threshold');
  });

  it('at exactly 90 % it is shown; at 100 % it is shown', () => {
    expect(tradeConcentration(EGY, [p('a', 90)], 100).withheld).toBeNull();
    expect(tradeConcentration(EGY, [p('a', 60), p('b', 40)], 100).hhi).toBeCloseTo(0.52, 12);
  });

  it('above 100 %', () => {
    const c = tradeConcentration(EGY, [p('a', 1973)], 1972);
    expect(c.withheld).toBe('coverage_above_100');
    expect(c.hhi).toBeNull();
  });

  it('a negative value, no total, a zero total, or no identified partner', () => {
    expect(tradeConcentration(EGY, [p('a', 95), p('b', -2)], 100).withheld).toBe('negative_value');
    expect(tradeConcentration(EGY, [p('a', 95)], null).withheld).toBe('no_total');
    expect(tradeConcentration(EGY, [p('a', 95)], 0).withheld).toBe('no_total');
    expect(tradeConcentration(EGY, [], 100).withheld).toBe('no_identified_partners');
    expect(tradeConcentration(EGY, [p('a', null)], 100).withheld).toBe('no_identified_partners');
    expect(tradeConcentration(EGY, [p(EGY, 100)], 100).withheld).toBe('no_identified_partners');
  });

  it('a stricter threshold is honoured', () => {
    const c = tradeConcentration(EGY, [p('a', 95)], 100, 98);
    expect(c.threshold).toBe(98);
    expect(c.withheld).toBe('coverage_below_threshold');
  });
});
