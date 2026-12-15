// Crop thread (M3-10, R-PROF-03): how a traded item and production relate, from the release's reviewed
// `trade[].production` links (contracts 1.13.0). Pure. FAOSTAT uses one item list across domains, so the
// same code is the same item; other links are reviewed pairs of different commodities, each with a note, and
// a link never says two commodities are the same when the release does not.
import type { ReleaseManifest } from '../contracts';

type Entry = NonNullable<ReleaseManifest['trade']>[number];
type Entries = readonly Pick<Entry, 'item_code' | 'production'>[] | undefined;
export type ProductionLink = NonNullable<Entry['production']>;
export type ProductionRelation = ProductionLink['relation'];

export interface TradeForProduction {
  /** Traded item code. */
  item: string;
  relation: Exclude<ProductionRelation, 'none'>;
  note: ProductionLink['note'];
}

/** A traded item's link to production; null when the release has no such link (before 1.13.0). */
export function productionForTrade(trade: Entries, tradeItem: string): ProductionLink | null {
  return (trade ?? []).find((e) => e.item_code === tradeItem)?.production ?? null;
}

/**
 * The traded items linked to a production item: the same item first, then reviewed related items, each in
 * the release's order. Empty when nothing is traded under the item or beside it.
 */
export function tradeForProduction(trade: Entries, productionItem: string): TradeForProduction[] {
  const out: TradeForProduction[] = [];
  for (const e of trade ?? []) {
    const p = e.production;
    if (!p || p.relation === 'none' || !p.items.includes(productionItem)) continue;
    out.push({ item: e.item_code, relation: p.relation, note: p.note });
  }
  return out.sort((a, b) => Number(a.relation !== 'same') - Number(b.relation !== 'same'));
}
