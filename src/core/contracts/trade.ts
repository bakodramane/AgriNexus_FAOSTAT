// Trade shard rows → TradeObservations (contracts 1.10.0, M3-04; read by the app from M3-07). Pure inverse
// of the pipeline's trade shard rows (pipeline/src/agrinexus/trade.py). Each row keeps its reporter's
// perspective: an import row is what the reporter says it imported from the partner. The value rules are
// those of series rows: a numeric status carries a finite number, every other status none (missing is not
// zero), and only a censored value carries a qualifier.
import { TRADE_SHARD_COLUMNS } from './constants';
import { COMPARATORS, NUMERIC, numOrNull, ShardRowError, STATUSES, strOrNull } from './shard';
import type { Comparator, ObservationStatus, TradeObservation, TradeShard, Unit } from './types.generated';

/** Expand one trade shard row with the shard's reporter, commodity, units, and source. */
export function expandTradeRow(shard: TradeShard, row: readonly unknown[]): TradeObservation {
  if (row.length !== TRADE_SHARD_COLUMNS.length) throw new ShardRowError('trade row length differs from the columns');
  const [partner, partnerCode, period, element, direction, measure, unitCode, raw, num, status, comparator, bound, flags] = row;
  if (typeof partner !== 'string' || typeof partnerCode !== 'string' || typeof period !== 'string' || typeof element !== 'string') {
    throw new ShardRowError('partner, partner code, period, and element must be strings');
  }
  if (direction !== 'import' && direction !== 'export') throw new ShardRowError(`unknown direction ${String(direction)}`);
  if (measure !== 'quantity' && measure !== 'value') throw new ShardRowError(`unknown measure ${String(measure)}`);
  const unit: Unit | undefined = typeof unitCode === 'string' ? shard.units[unitCode] : undefined;
  if (!unit) throw new ShardRowError(`unit ${String(unitCode)} is not in the shard's units`);
  if (typeof status !== 'string' || !STATUSES.has(status)) throw new ShardRowError(`unknown status ${String(status)}`);
  const numeric = numOrNull(num, 'numeric_value');
  const rawValue = strOrNull(raw, 'raw_value');
  if (NUMERIC.has(status) && (numeric === null || rawValue === null)) throw new ShardRowError(`${status} value without a number`);
  if (!NUMERIC.has(status) && numeric !== null) throw new ShardRowError(`${status} value carries a number (missing is not zero)`);
  let qualifier: TradeObservation['qualifier'] = null;
  if (status === 'censored') {
    const b = numOrNull(bound, 'bound');
    if (typeof comparator !== 'string' || !COMPARATORS.has(comparator) || b === null || rawValue === null) {
      throw new ShardRowError('censored value without its published string and qualifier');
    }
    qualifier = { comparator: comparator as Comparator, bound: b };
  } else if (comparator !== null || bound !== null) {
    throw new ShardRowError('qualifier on a value that is not censored');
  }
  if (!Array.isArray(flags) || flags.some((f) => typeof f !== 'string')) throw new ShardRowError('flags must be strings');
  return {
    record_type: 'bilateral',
    reporter_geo_id: shard.reporter_geo_id,
    partner_geo_id: partner,
    period_id: period,
    commodity_id: shard.commodity_id,
    direction,
    measure,
    unit,
    raw_value: rawValue,
    numeric_value: numeric,
    status: status as ObservationStatus,
    qualifier,
    flags: flags as string[],
    source_release_id: shard.source_release_id,
    original_codes: { reporter_code: shard.reporter_code, partner_code: partnerCode, item_code: shard.item_code, element_code: element },
  };
}
