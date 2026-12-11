// Regional trade shares by UN M49 region (P-TR-09, M3-08), from the release's TradeRegions file
// (contracts 1.11.0). Food Trade Navigator src/main.ts `renderRegions` (bc39137), reimplemented as pure
// functions: for each reporting region, the trade its reporters declare with partners in the same region
// (within) and in the other regions (outside), each as a share of their sum, and that sum against the
// region's reported national totals (TCL). One perspective only: the reporters'. A region with any
// negative row in its sums has no shares, as in FTN; a region with no national total has no coverage.
import type { TradeRegions } from '../contracts';
import { share } from './metrics';

export type RegionFlow = TradeRegions['flows'][number];
export type RegionTotal = TradeRegions['totals'][number];

export interface RegionShare {
  region: string;
  /** Trade its reporters declare with partners in the same region; null when there is none. */
  within: number | null;
  /** Trade with partners in the other regions; null when there is none. */
  outside: number | null;
  /** within + outside; null when both are. */
  mapped: number | null;
  /** Percent of `mapped`; null when a row is negative or `mapped` is not positive. */
  withinShare: number | null;
  outsideShare: number | null;
  /** Sum of the region's reported national totals; null when none has one. */
  total: number | null;
  /** share(mapped, total): may exceed 100, and is shown as such. */
  coverage: number | null;
  /** Countries in the national-total sum. */
  totalReporters: number;
  /** Reporters with partner rows in the sums. */
  matrixReporters: number;
}

type Direction = RegionFlow['direction'];
type Measure = RegionFlow['measure'];

const sameFlow = (periodId: string, direction: Direction, measure: Measure) => (r: { period_id: string; direction: string; measure: string }) =>
  r.period_id === periodId && r.direction === direction && r.measure === measure;

/** Years with regional flow rows for a direction and measure, oldest first. */
export function regionPeriods(doc: TradeRegions, direction: Direction, measure: Measure): string[] {
  const out = new Set(doc.flows.filter((f) => f.direction === direction && f.measure === measure).map((f) => f.period_id));
  return [...out].sort();
}

/** One row per region of the file (in its order), for one year, direction, and measure. */
export function regionalShares(doc: TradeRegions, periodId: string, direction: Direction, measure: Measure): RegionShare[] {
  const match = sameFlow(periodId, direction, measure);
  const flows = doc.flows.filter(match);
  const totals = doc.totals.filter(match);
  return doc.regions.map(({ code }) => {
    const own = flows.filter((f) => f.reporter_region === code);
    const withinRow = own.find((f) => f.partner_region === code);
    const others = own.filter((f) => f.partner_region !== code);
    const within = withinRow ? withinRow.value : null;
    const outside = others.length ? others.reduce((a, f) => a + f.value, 0) : null;
    const mapped = within === null && outside === null ? null : (within ?? 0) + (outside ?? 0);
    const eligible = mapped !== null && mapped > 0 && own.every((f) => f.negative_rows === 0);
    const t = totals.find((r) => r.region === code);
    const total = t?.value ?? null;
    return {
      region: code,
      within,
      outside,
      mapped,
      withinShare: eligible ? share(within ?? 0, mapped) : null,
      outsideShare: eligible ? share(outside ?? 0, mapped) : null,
      total,
      coverage: mapped === null ? null : share(mapped, total),
      totalReporters: t?.reporters ?? 0,
      matrixReporters: t?.matrix_reporters ?? 0,
    };
  });
}

/** reporter region → partner region → sum, for one year, direction, and measure (absent pairs: no rows). */
export function regionMatrix(doc: TradeRegions, periodId: string, direction: Direction, measure: Measure): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const f of doc.flows.filter(sameFlow(periodId, direction, measure))) {
    let row = out.get(f.reporter_region);
    if (!row) out.set(f.reporter_region, (row = new Map()));
    row.set(f.partner_region, f.value);
  }
  return out;
}
