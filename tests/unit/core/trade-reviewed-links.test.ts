import { describe, expect, it } from 'vitest';
import {
  FBS_GROUP_BY_TRADE_ITEM,
  FOOD_BALANCE_UNMAPPED_NOTES,
  productionForTrade,
  productionLinksWithoutMatrix,
  RELATED_PRODUCTION,
  TRADE_SCOPE_ITEMS,
  tradeForProduction,
} from '@/core';
import tradeYaml from '../../../config/trade.yaml?raw';

const yaml = tradeYaml.replace(/\r\n/g, '\n');

/** The lines indented under `key:`, which sits at `indent` spaces. */
function block(source: string, key: string, indent: number): string {
  const lines = source.split('\n');
  const start = lines.indexOf(`${' '.repeat(indent)}${key}:`);
  expect(start, key).toBeGreaterThanOrEqual(0);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.trim() !== '' && l.length - l.trimStart().length <= indent);
  return rest.slice(0, end < 0 ? rest.length : end).join('\n');
}

const codes = (list: string) => [...list.matchAll(/'(\d+)'/g)].map((m) => m[1]);
const text = (entry: string, lang: 'en' | 'fr') => new RegExp(`^ +${lang}: (.+)$`, 'm').exec(entry)?.[1];
const entries = (source: string) => [...source.matchAll(/^ {4}'(\d+)':$/gm)].map((m) => m[1] as string);

describe('reviewed trade links match config/trade.yaml (M6-01)', () => {
  it('lists the same traded items and food-balance groups', () => {
    expect(TRADE_SCOPE_ITEMS).toHaveLength(11);
    expect([...TRADE_SCOPE_ITEMS].sort()).toEqual(codes(/^ {2}items: (.+)$/m.exec(block(yaml, 'scope', 0))?.[1] ?? '').sort());
    const products = block(block(yaml, 'food_balances', 0), 'products', 2);
    expect(Object.fromEntries([...products.matchAll(/'(\d+)': '(\d+)'/g)].map((m) => [m[1], m[2]]))).toEqual(FBS_GROUP_BY_TRADE_ITEM);
  });

  it('carries the same notes on unmapped and related items, in both languages', () => {
    const unmapped = block(block(yaml, 'food_balances', 0), 'unmapped', 2);
    expect(entries(unmapped).sort()).toEqual(Object.keys(FOOD_BALANCE_UNMAPPED_NOTES).sort());
    for (const [item, note] of Object.entries(FOOD_BALANCE_UNMAPPED_NOTES)) {
      const entry = block(unmapped, `'${item}'`, 4);
      expect(note).toEqual({ en: text(entry, 'en'), fr: text(entry, 'fr') });
    }
    const related = block(block(yaml, 'production_links', 0), 'related', 2);
    expect(entries(related).sort()).toEqual(Object.keys(RELATED_PRODUCTION).sort());
    for (const [item, link] of Object.entries(RELATED_PRODUCTION)) {
      const entry = block(related, `'${item}'`, 4);
      expect(link.items).toEqual(codes(/^ +items: (.+)$/m.exec(entry)?.[1] ?? ''));
      expect(link.note).toEqual({ en: text(entry, 'en'), fr: text(entry, 'fr') });
    }
  });
});

describe('production links without the bilateral matrix (M6-01)', () => {
  const published = new Set([
    'faostat.tcl.15.5610',
    'faostat.tcl.27.5622',
    'faostat.tcl.31.5610',
    'faostat.tcl.870.5610',
    'faostat.tcl.1882.5622',
    'faostat.qcl.15.5510',
    'faostat.qcl.27.5510',
  ]);
  const links = productionLinksWithoutMatrix((id) => published.has(id));

  it('links only traded items the release has totals for, never an aggregate', () => {
    expect(links.map((l) => l.item_code)).toEqual(['15', '27', '31', '870']);
    expect(productionLinksWithoutMatrix((id) => id.startsWith('faostat.qcl.'))).toEqual([]);
  });

  it('says same, related, or none by what production the release publishes', () => {
    expect(productionForTrade(links, '15')).toEqual({ relation: 'same', items: ['15'], note: null });
    expect(productionForTrade(links, '31')).toMatchObject({ relation: 'related', items: ['27'] });
    // Cattle meat with the bone (867) is not published here: the note stays, and nothing is linked.
    expect(productionForTrade(links, '870')).toEqual({ relation: 'none', items: [], note: RELATED_PRODUCTION['870']?.note });
    expect(tradeForProduction(links, '27').map((l) => [l.item, l.relation])).toEqual([
      ['27', 'same'],
      ['31', 'related'],
    ]);
  });
});
