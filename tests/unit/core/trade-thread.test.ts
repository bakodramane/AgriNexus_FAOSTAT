import { describe, expect, it } from 'vitest';
import { productionForTrade, tradeForProduction, type ReleaseManifest } from '@/core';

type Entry = NonNullable<ReleaseManifest['trade']>[number];
const entry = (item: string, production?: Entry['production']): Entry => ({
  commodity_id: `faostat_item:${item}`,
  item_code: item,
  index: `index/trade/${item}.json`,
  reporters: 1,
  partitions: 1,
  rows: 1,
  ...(production ? { production } : {}),
});
const note = { en: 'Different commodity.', fr: 'Autre produit.' };
const trade: Entry[] = [
  entry('31', { relation: 'related', items: ['27'], note }),
  entry('27', { relation: 'same', items: ['27'], note: null }),
  entry('886', { relation: 'none', items: [], note }),
  entry('15'),
];

describe('crop thread (M3-10)', () => {
  it('lists the same traded item first, then reviewed related items with their note', () => {
    expect(tradeForProduction(trade, '27')).toEqual([
      { item: '27', relation: 'same', note: null },
      { item: '31', relation: 'related', note },
    ]);
  });
  it('never links a production item through a "none" entry or an entry without a link', () => {
    expect(tradeForProduction(trade, '886')).toEqual([]);
    expect(tradeForProduction(trade, '15')).toEqual([]);
    expect(tradeForProduction(undefined, '27')).toEqual([]);
  });
  it('gives a traded item its link, or null before contracts 1.13.0', () => {
    expect(productionForTrade(trade, '886')).toEqual({ relation: 'none', items: [], note });
    expect(productionForTrade(trade, '15')).toBeNull();
    expect(productionForTrade(trade, '999')).toBeNull();
  });
});
