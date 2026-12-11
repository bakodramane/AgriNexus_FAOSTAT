// Partner sums and concentration for one reporter, commodity, period, and flow (R-STAT-02, P-TR-04 to
// P-TR-06; M3-05). AgriNexus code around the ported Food Trade Navigator metrics (./metrics.ts), closing the
// gaps of the FTN audit (docs/audit/food-trade-navigator.md §10):
//
// - Self-pairs (partner = reporter, D-89, D-90) are kept as published, counted, and left out of the
//   identified sum and of concentration. FTN summed them in.
// - The unallocated figure is explicit: reported total minus identified partners. It is not clipped: a
//   negative figure means identified partners exceed the total, and is shown as such.
// - HHI is on the 0 to 1 scale, with its denominator (the identified-partner sum) named beside the top-three
//   share's (the reported total), so an interface can say both wherever it shows them.
//
// Only countries and territories are identified partners. Historical partners are summed apart (FTN's
// "special partners"); aggregate and custom areas are never added to anything (R-DATA-12). A partner row
// with no numeric value is counted as missing, never as zero (R-DATA-10).
import type { Geography } from '../contracts';
import { concentration, share } from './metrics';

export type PartnerGeoType = Geography['geo_type'];

/** One partner's value for the flow: from the reporter's perspective, in the flow's unit. */
export interface PartnerValue {
  partner_geo_id: string;
  geo_type: PartnerGeoType;
  /** Numeric value, or null when the row has none (empty, censored, suppressed): missing, not zero. */
  value: number | null;
}

export interface PartnerBreakdown {
  /** The reporter's published national total (TCL); never replaced by a partner sum. */
  total: number | null;
  /** Sum over countries and territories other than the reporter; null when none has a numeric value. */
  identified: number | null;
  identifiedPartners: number;
  /** Value the reporter declares with itself as partner; outside `identified`. Null when there is none. */
  selfPair: number | null;
  /** Sum over historical partners; outside `identified`. Null when there is none. */
  historical: number | null;
  /** Partner rows with no numeric value. */
  missingPartners: number;
  /** Aggregate or custom partner rows, left out of every sum. */
  excludedPartners: number;
  /**
   * total − identified, in the flow's unit. Includes any self-pair and historical amounts, shown beside it.
   * Negative when identified partners exceed the total. Null when either side is missing.
   */
  unallocated: number | null;
  /** share(identified, total): percent of the reported total that identified partners account for; may exceed 100. */
  coverage: number | null;
}

const IDENTIFIED: ReadonlySet<PartnerGeoType> = new Set(['country', 'territory']);

function sum(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
}

function identifiedValues(reporterGeoId: string, partners: readonly PartnerValue[]): (number | null)[] {
  return partners.filter((p) => IDENTIFIED.has(p.geo_type) && p.partner_geo_id !== reporterGeoId).map((p) => p.value);
}

/** Identified, self-pair, historical, and unallocated amounts for one flow, with the reported total kept apart. */
export function partnerBreakdown(reporterGeoId: string, partners: readonly PartnerValue[], total: number | null): PartnerBreakdown {
  const identifiedRows = identifiedValues(reporterGeoId, partners);
  const identifiedNumbers = identifiedRows.filter((v): v is number => v !== null);
  const selfPairs = partners.filter((p) => p.partner_geo_id === reporterGeoId && p.value !== null).map((p) => p.value as number);
  const historical = partners.filter((p) => p.geo_type === 'historical' && p.value !== null).map((p) => p.value as number);
  const counted = partners.filter((p) => p.geo_type !== 'aggregate' && p.geo_type !== 'custom');
  const identified = sum(identifiedNumbers);
  return {
    total,
    identified,
    identifiedPartners: identifiedNumbers.length,
    selfPair: sum(selfPairs),
    historical: sum(historical),
    missingPartners: counted.filter((p) => p.value === null).length,
    excludedPartners: partners.length - counted.length,
    unallocated: total === null || identified === null ? null : total - identified,
    coverage: identified === null ? null : share(identified, total),
  };
}

/** Why concentration is not shown; null when it is. */
export type ConcentrationWithheld =
  | 'no_total' // the reported total is missing or not positive
  | 'no_identified_partners' // no identified partner has a numeric value, or their sum is zero
  | 'negative_value' // an identified partner value is negative
  | 'coverage_below_threshold' // identified partners cover less than the threshold of the total
  | 'coverage_above_100'; // identified partners exceed the reported total

export interface TradeConcentration {
  /** Herfindahl–Hirschman index, 0 to 1 (not 0 to 10,000). */
  hhi: number | null;
  hhiScale: '0-1';
  /** HHI shares are of the identified-partner sum. */
  hhiDenominator: 'identified_partner_sum';
  /** Top three identified partners' share of the reported total, in percent. */
  topThree: number | null;
  topThreeDenominator: 'reported_total';
  /** Identified-partner sum (self-pairs and historical partners excluded). */
  identified: number;
  coverage: number | null;
  /** Coverage at or above which concentration is shown, in percent (FTN: 90). */
  threshold: number;
  withheld: ConcentrationWithheld | null;
  /** Self-pair rows left out of the calculation. */
  selfPairsExcluded: number;
}

/**
 * Conditional concentration among identified partners (FTN `concentration`), with self-pairs left out and
 * the reason given whenever it is withheld.
 */
export function tradeConcentration(
  reporterGeoId: string,
  partners: readonly PartnerValue[],
  total: number | null,
  threshold = 90,
): TradeConcentration {
  const values = identifiedValues(reporterGeoId, partners);
  const result = concentration(values, total, threshold);
  const numeric = values.filter((v): v is number => v !== null);
  let withheld: ConcentrationWithheld | null = null;
  if (result.hhi === null) {
    if (total === null || total <= 0) withheld = 'no_total';
    else if (!numeric.length) withheld = 'no_identified_partners';
    else if (numeric.some((v) => v < 0)) withheld = 'negative_value';
    else if (result.known <= 0) withheld = 'no_identified_partners';
    else if (result.coverage !== null && result.coverage > 100) withheld = 'coverage_above_100';
    else withheld = 'coverage_below_threshold';
  }
  return {
    hhi: result.hhi,
    hhiScale: '0-1',
    hhiDenominator: 'identified_partner_sum',
    topThree: result.topThree,
    topThreeDenominator: 'reported_total',
    identified: result.known,
    coverage: result.coverage,
    threshold,
    withheld,
    selfPairsExcluded: partners.filter((p) => p.partner_geo_id === reporterGeoId).length,
  };
}
