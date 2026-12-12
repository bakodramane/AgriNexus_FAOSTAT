import type { Series } from '../contracts';

type BlockReason = 'baseline_mismatch' | 'emissions_scope_mismatch' | 'emissions_scope_unknown' | 'gwp_basis_mismatch';

export type SeriesComparison =
  | { kind: 'shared_scale' }
  | { kind: 'independent_legends' }
  | { kind: 'blocked'; reason: BlockReason };

function sameBaseline(a: Series['baseline'], b: Series['baseline']): boolean {
  if (a && typeof a === 'object' && b && typeof b === 'object') {
    return a.id === b.id && a.period === b.period && a.provider === b.provider;
  }
  return (a ?? null) === (b ?? null);
}

/** Climate comparison gate (R-STAT-03, R-CMP-01). Reason codes are independent of display language. */
export function compareSeries(a: Series, b: Series): SeriesComparison {
  const sameUnitCode = a.unit.code === b.unit.code;
  const bothAnomalies = a.baseline != null && b.baseline != null;
  const bothEmissions = Boolean((a.emissions_scope || a.gwp_basis) && (b.emissions_scope || b.gwp_basis));
  // Known climate quantities still need matching metadata when stored in different units.
  if (sameUnitCode || bothAnomalies || bothEmissions) {
    if (!sameBaseline(a.baseline, b.baseline)) return { kind: 'blocked', reason: 'baseline_mismatch' };
    if (a.emissions_scope !== b.emissions_scope) return { kind: 'blocked', reason: 'emissions_scope_mismatch' };
    if (a.gwp_basis !== b.gwp_basis) return { kind: 'blocked', reason: 'gwp_basis_mismatch' };
    if (bothEmissions && !a.emissions_scope && a.series_id !== b.series_id) {
      return { kind: 'blocked', reason: 'emissions_scope_unknown' };
    }
  }
  return sameUnitCode && a.unit.multiplier === b.unit.multiplier
    ? { kind: 'shared_scale' }
    : { kind: 'independent_legends' };
}
