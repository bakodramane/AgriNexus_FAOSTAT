// Trade & Markets: which flow and measure a series is, and its sibling for another choice (M3-06; P-TR-01,
// P-TR-08). Pure functions over the release's series, tested without a browser. A TCL total is an import
// or export, quantity (t) or value (1000 USD), from the reporter's perspective; the derived series are the
// balance (exports minus imports, value or quantity) and the unit value of imports or exports
// (config/derived.yaml, ids derived.<method>.tcl.<item>.<variant>).
import type { Series } from '@/core';

export const FLOWS = ['import', 'export', 'balance'] as const;
export const MEASURES = ['quantity', 'value', 'unit_value'] as const;
export type Flow = (typeof FLOWS)[number];
export type Measure = (typeof MEASURES)[number];

export interface TradeKey {
  item: string;
  flow: Flow;
  measure: Measure;
}

/** TCL elements, from the reporter's perspective (config/trade.yaml roles). */
const ELEMENTS: Readonly<Record<string, { flow: Flow; measure: Measure }>> = {
  '5610': { flow: 'import', measure: 'quantity' },
  '5622': { flow: 'import', measure: 'value' },
  '5910': { flow: 'export', measure: 'quantity' },
  '5922': { flow: 'export', measure: 'value' },
};

const DERIVED = /^derived\.(trade_balance|unit_value)\.tcl\.([0-9]+)\.(value|quantity|import|export)$/;

/** The flow and measure of a trade series; null for any other series (such as FS cereal import dependency). */
export function tradeKey(s: Series): TradeKey | null {
  if (s.provenance_class !== 'derived') {
    const role = s.domain === 'TCL' && s.element ? ELEMENTS[s.element.code] : undefined;
    return role ? { item: s.item.code, ...role } : null;
  }
  const m = DERIVED.exec(s.series_id);
  if (!m) return null;
  const [, method, item, variant] = m as unknown as [string, string, string, string];
  if (method === 'trade_balance') return { item, flow: 'balance', measure: variant as Measure };
  return { item, flow: variant as Flow, measure: 'unit_value' };
}

/** A balance has no unit value: the two flows' unit values are not subtracted. */
export const combines = (flow: Flow, measure: Measure): boolean => !(flow === 'balance' && measure === 'unit_value');

/** The series of the same commodity with the requested flow and measure, if the release has it. */
export function sibling(options: readonly Series[], item: string, flow: Flow, measure: Measure): Series | null {
  if (!combines(flow, measure)) return null;
  return (
    options.find((s) => {
      const k = tradeKey(s);
      return k !== null && k.item === item && k.flow === flow && k.measure === measure;
    }) ?? null
  );
}

/**
 * The series to show when the reader picks another flow or measure: the exact sibling, or, when the
 * combination does not exist (a balance has no unit value), the sibling with the value measure.
 */
export function switchTo(options: readonly Series[], current: TradeKey, patch: Partial<Pick<TradeKey, 'flow' | 'measure'>>): Series | null {
  const flow = patch.flow ?? current.flow;
  const measure = patch.measure ?? current.measure;
  return sibling(options, current.item, flow, measure) ?? (patch.flow && !combines(flow, measure) ? sibling(options, current.item, flow, 'value') : null);
}

/** A value in US dollars: stated as nominal current dollars, never deflated (R-STAT-02). */
export const inDollars = (s: Series): boolean => /\bUSD\b/.test(s.unit.code);
