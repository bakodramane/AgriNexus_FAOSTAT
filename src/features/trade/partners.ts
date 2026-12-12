// Partners of one reporter for one flow (M3-07; R-STAT-02, P-TR-02): the rows a flow map draws, read from
// the reporter's bilateral trade file. Pure functions, tested without a browser. Rows keep the reporter's
// perspective; partner types come from the release's geographies, and a partner the release does not list
// is never summed (it counts as excluded, as aggregates do).
import { type Geography, type PartnerRole, type PartnerValue, share, topPartners, type TradeObservation } from '@/core';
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

/** One row of the full partner table and the partner CSV (M3-08, P-TR-03). */
export interface PartnerRow {
  observation: TradeObservation & { partner_geo_id: string };
  role: PartnerRole;
  /** Rank among identified partners with a value above zero; null otherwise. */
  rank: number | null;
  /** Percent of the identified-partner sum (identified partners only). */
  shareOfIdentified: number | null;
  /** Percent of the reported national total (identified partners only); null when the total is missing. */
  shareOfTotal: number | null;
}

const ROLE_ORDER: Record<PartnerRole, number> = { identified: 0, self_pair: 1, historical: 2, excluded: 3 };

/**
 * Every partner row of one flow, ranked: identified partners with a value above zero by value, then other
 * identified partners (zero, negative, or no number), the reporter itself, former areas, and groups or
 * unlisted areas. Shares are computed for identified partners only, against the identified sum and the
 * reported total (core/trade/partners.ts rules); a row with no number gets no share.
 */
export function partnerRows(
  reporter: string,
  rows: readonly TradeObservation[],
  geoById: ReadonlyMap<string, Geography>,
  total: number | null,
): PartnerRow[] {
  const values = partnerValues(rows, geoById);
  const ranked = topPartners(reporter, values, Number.MAX_SAFE_INTEGER);
  const rankOf = new Map(ranked.top.map((p) => [p.partner_geo_id, p.rank]));
  const identified = ranked.identified;
  const out = rows
    .filter((r): r is TradeObservation & { partner_geo_id: string } => r.partner_geo_id !== null)
    .map((o): PartnerRow => {
      const type = geoById.get(o.partner_geo_id)?.geo_type ?? 'custom';
      const role: PartnerRole =
        o.partner_geo_id === reporter
          ? 'self_pair'
          : type === 'country' || type === 'territory'
            ? 'identified'
            : type === 'historical'
              ? 'historical'
              : 'excluded';
      const value = o.numeric_value;
      const counted = role === 'identified' && value !== null;
      return {
        observation: o,
        role,
        rank: rankOf.get(o.partner_geo_id) ?? null,
        shareOfIdentified: counted && identified !== null && identified > 0 ? share(value, identified) : null,
        shareOfTotal: counted ? share(value, total) : null,
      };
    });
  return out.sort(
    (a, b) =>
      ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
      (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
      (b.observation.numeric_value ?? -Infinity) - (a.observation.numeric_value ?? -Infinity) ||
      a.observation.partner_geo_id.localeCompare(b.observation.partner_geo_id),
  );
}

/**
 * The partner's own declaration of the same trade (P-TR-05): in the partner's rows, the opposite direction,
 * the same measure and year, with the reporter as partner. Null when the partner reports no such row.
 */
export function mirrorOf(
  partnerRowsOfPartner: readonly TradeObservation[],
  reporter: string,
  year: number,
  direction: Direction,
  measure: FlowMeasure,
): TradeObservation | null {
  const opposite: Direction = direction === 'import' ? 'export' : 'import';
  return flowRows(partnerRowsOfPartner, year, opposite, measure).find((r) => r.partner_geo_id === reporter) ?? null;
}
