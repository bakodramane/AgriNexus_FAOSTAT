// Partners of one reporter for one flow (M3-07; R-STAT-02, P-TR-02): the rows a flow map draws, read from
// the reporter's bilateral trade file. Pure functions, tested without a browser. Rows keep the reporter's
// perspective; partner types come from the release's geographies, and a partner the release does not list
// is never summed (it counts as excluded, as aggregates do).
import type { Geography, PartnerValue, TradeObservation } from '@/core';
import { formatPercent, type Lang, NNBSP } from '@/i18n';

export type Direction = 'import' | 'export';
export type FlowMeasure = 'quantity' | 'value';

/** Rows of one flow and measure in one year, one per partner (the release builder refuses duplicate grain). */
export function flowRows(rows: readonly TradeObservation[], year: number, direction: Direction, measure: FlowMeasure): TradeObservation[] {
  const period = String(year);
  return rows.filter((r) => r.period_id === period && r.direction === direction && r.measure === measure);
}

/** Years with at least one row of the flow and measure, oldest first (annual periods only). */
export function flowYears(rows: readonly TradeObservation[], direction: Direction, measure: FlowMeasure): number[] {
  const years = new Set<number>();
  for (const r of rows) if (r.direction === direction && r.measure === measure && /^\d{4}$/.test(r.period_id)) years.add(Number(r.period_id));
  return [...years].sort((a, b) => a - b);
}

/** Each row as a partner value with its geography type; a value without a number stays null (missing). */
export function partnerValues(rows: readonly TradeObservation[], geoById: ReadonlyMap<string, Geography>): PartnerValue[] {
  return rows
    .filter((r): r is TradeObservation & { partner_geo_id: string } => r.partner_geo_id !== null)
    .map((r) => ({ partner_geo_id: r.partner_geo_id, geo_type: geoById.get(r.partner_geo_id)?.geo_type ?? 'custom', value: r.numeric_value }));
}

/** An annual period id as a year, or null (the flow map shows one calendar year). */
export function yearOf(periodId: string | null): number | null {
  return periodId && /^\d{4}$/.test(periodId) ? Number(periodId) : null;
}

export const TOP_CHOICES = [5, 10, 20] as const;
export type TopChoice = (typeof TOP_CHOICES)[number];

/** A share in percent with one decimal; a positive share below 0.05 % is "<0.1%", never "0.0%". */
export function shareText(value: number | null, lang: Lang): string {
  if (value !== null && value > 0 && value < 0.05) return `<${lang === 'fr' ? NNBSP : ''}${formatPercent(0.1, lang, { digits: 1 })}`;
  return formatPercent(value, lang, { digits: 1 });
}
