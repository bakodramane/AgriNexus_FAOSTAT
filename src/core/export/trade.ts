// Partner CSV (R-EXP-01, R-EXP-02, D-15; M3-08): one reporter's partner rows for one commodity, year,
// direction, and measure, as the reporter declares them. Every row keeps its raw value, status, qualifier,
// flags, and source release, and carries the source's citation, which for the detailed trade matrix states
// that FAO obtained part of the data from UNSD (UN Comtrade) and Eurostat, and the perspective note, so a
// row read alone still says where it comes from. Shares are computed here only for identified partners
// (countries and territories other than the reporter) and are never filled in for the others.
import type { Geography, TradeObservation } from '../contracts';
import { type Cell, toCsv } from './csv';

export const PARTNER_CSV_COLUMNS = [
  'reporter_geo_id',
  'reporter_label',
  'partner_geo_id',
  'partner_label',
  'partner_type',
  'partner_role',
  'commodity_id',
  'item_code',
  'item_label',
  'direction',
  'measure',
  'element_code',
  'unit',
  'period_id',
  'raw_value',
  'numeric_value',
  'status',
  'qualifier_comparator',
  'qualifier_bound',
  'flags',
  'rank',
  'share_of_identified_pct',
  'reported_total',
  'share_of_reported_total_pct',
  'source_release_id',
  'source_citation',
  'note',
] as const;

/** How a partner row counts in the sums (see core/trade/partners.ts). */
export type PartnerRole = 'identified' | 'self_pair' | 'historical' | 'excluded';

export interface PartnerExportRow {
  observation: TradeObservation;
  partner: Geography | null;
  role: PartnerRole;
  /** Rank among identified partners with a positive value; null otherwise. */
  rank: number | null;
  /** Percent of the identified-partner sum; null when not identified or not computable. */
  shareOfIdentified: number | null;
  /** Percent of the reported national total; null when not identified or the total is missing. */
  shareOfTotal: number | null;
}

export interface PartnerExportContext {
  reporter: Geography;
  itemLabel: string;
  /** The reporter's reported national total for the same flow (TCL), or null. */
  reportedTotal: number | null;
  /** Citation of each source release, by id. */
  citations: ReadonlyMap<string, string>;
  /** The perspective note in the export's language. */
  note: string;
}

export function partnersCsv(rows: readonly PartnerExportRow[], ctx: PartnerExportContext, lang: 'en' | 'fr'): string {
  const body = rows.map(({ observation: o, partner, role, rank, shareOfIdentified, shareOfTotal }): Cell[] => [
    { text: ctx.reporter.geo_id },
    { text: ctx.reporter.label[lang] },
    { text: o.partner_geo_id },
    { text: partner?.label[lang] ?? null },
    { text: partner?.geo_type ?? null },
    { text: role },
    { text: o.commodity_id },
    { text: o.original_codes.item_code },
    { text: ctx.itemLabel },
    { text: o.direction },
    { text: o.measure },
    { text: o.original_codes.element_code },
    { text: o.unit.code },
    { text: o.period_id },
    { text: o.raw_value },
    { num: o.numeric_value },
    { text: o.status },
    { text: o.qualifier?.comparator ?? null },
    { num: o.qualifier?.bound ?? null },
    { text: o.flags.join(' ') },
    { num: rank },
    { num: shareOfIdentified },
    { num: ctx.reportedTotal },
    { num: shareOfTotal },
    { text: o.source_release_id },
    { text: ctx.citations.get(o.source_release_id) ?? null },
    { text: ctx.note },
  ]);
  return toCsv(PARTNER_CSV_COLUMNS, body);
}
