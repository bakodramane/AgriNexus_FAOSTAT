import { describe, expect, it } from 'vitest';
import { type PartnerValue, topPartners } from '@/core';

const p = (partner_geo_id: string, value: number | null, geo_type: PartnerValue['geo_type'] = 'country'): PartnerValue => ({ partner_geo_id, value, geo_type });

describe('topPartners', () => {
  const rows = [p('a', 50), p('b', 30), p('c', 15), p('d', 5), p('r', 400), p('h', 9, 'historical'), p('w', 999, 'aggregate'), p('m', null), p('z', 0)];

  it('ranks identified partners and states the share of identified trade left out', () => {
    const t = topPartners('r', rows, 2);
    expect(t.top).toEqual([
      { partner_geo_id: 'a', value: 50, rank: 1 },
      { partner_geo_id: 'b', value: 30, rank: 2 },
    ]);
    expect(t.identified).toBe(100);
    expect(t.omittedPartners).toBe(2);
    expect(t.omitted).toBe(20);
    expect(t.omittedShare).toBe(20);
  });

  it('never ranks the self-pair, historical, aggregate, missing, or zero partners', () => {
    const ids = topPartners('r', rows, 20).top.map((x) => x.partner_geo_id);
    expect(ids).toEqual(['a', 'b', 'c', 'd']);
    expect(topPartners('r', rows, 20).omittedShare).toBe(0);
  });

  it('breaks ties by geography id and gives no share without identified trade', () => {
    expect(topPartners('r', [p('y', 1), p('x', 1)], 1).top.map((x) => x.partner_geo_id)).toEqual(['x']);
    const none = topPartners('r', [p('m', null), p('r', 3)], 5);
    expect(none.top).toEqual([]);
    expect(none.identified).toBeNull();
    expect(none.omittedShare).toBeNull();
  });
});
