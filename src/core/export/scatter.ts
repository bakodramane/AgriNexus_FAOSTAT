// Scatter CSV export with provenance (M5-03; R-EXP-02, R-CMP-03).
// Includes a summary row (method, n, Pearson r, Spearman rho or "withheld", excluded count, and all three
// caveats), every paired country observation with original codes, units, native periods, statuses, flags,
// and source release IDs, plus every excluded area with its reason. Every cell passes `toCsv` (formula-safe,
// UTF-8 BOM, CRLF).
import type { Period, Series } from '../contracts';
import type { ScatterResult } from '../statistics/scatter';
import { type Cell, toCsv } from './csv';

export const SCATTER_CSV_COLUMNS = [
  'row_type',
  'release_id',
  'alignment_rule',
  'method',
  'n',
  'pearson_r',
  'spearman_rho',
  'withheld_reason',
  'excluded_count',
  'caveats',
  'geo_id',
  'geo_label',
  'geo_type',
  'iso3',
  'm49',
  'faostat_area_code',
  'exclusion_reason',
  'x_series_id',
  'x_series_label',
  'x_domain',
  'x_item_code',
  'x_element_code',
  'x_unit',
  'x_unit_multiplier',
  'x_series_status',
  'x_period_id',
  'x_period_start',
  'x_period_end',
  'x_raw_value',
  'x_numeric_value',
  'x_status',
  'x_flags',
  'x_source_release_id',
  'y_series_id',
  'y_series_label',
  'y_domain',
  'y_item_code',
  'y_element_code',
  'y_unit',
  'y_unit_multiplier',
  'y_series_status',
  'y_period_id',
  'y_period_start',
  'y_period_end',
  'y_raw_value',
  'y_numeric_value',
  'y_status',
  'y_flags',
  'y_source_release_id',
] as const;

export interface ScatterCsvInput {
  releaseId: string;
  xSeries: Series;
  ySeries: Series;
  result: Extract<ScatterResult, { kind: 'ready' }>;
  periods: ReadonlyMap<string, Period>;
  lang: 'en' | 'fr';
  /** The three caveats (ecological inference, selection, non-causal/non-forecasting) in `lang`. */
  caveats: readonly string[];
}

const EMPTY: Cell = { text: null };

function seriesCells(series: Series, lang: 'en' | 'fr'): Cell[] {
  return [
    { text: series.series_id },
    { text: series.label[lang] },
    { text: series.domain },
    { text: series.item.code },
    { text: series.element?.code ?? null },
    { text: series.unit.code },
    { num: series.unit.multiplier },
    { text: series.status },
  ];
}

function coeffCell(value: number | null): Cell {
  return value === null ? { text: 'withheld' } : { num: Number(value.toFixed(6)) };
}

export function scatterCsv({ releaseId, xSeries, ySeries, result, periods, lang, caveats }: ScatterCsvInput): string {
  const xBase = seriesCells(xSeries, lang);
  const yBase = seriesCells(ySeries, lang);
  const rows: Cell[][] = [];

  // 1. Summary row: method, n, coefficients (or "withheld"), excluded count, and caveats.
  rows.push([
    { text: 'summary' },
    { text: releaseId },
    { text: result.alignment },
    { text: 'pearson_and_spearman' },
    { num: result.stats.n },
    coeffCell(result.stats.pearson),
    coeffCell(result.stats.spearman),
    { text: result.stats.withheldReason },
    { num: result.excluded.length },
    { text: caveats.join(' ') },
    EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY,
    ...xBase,
    { text: result.period.xPeriod.period_id },
    { text: result.period.xPeriod.start },
    { text: result.period.xPeriod.end },
    EMPTY, EMPTY, EMPTY, EMPTY, EMPTY,
    ...yBase,
    { text: result.period.yPeriod.period_id },
    { text: result.period.yPeriod.start },
    { text: result.period.yPeriod.end },
    EMPTY, EMPTY, EMPTY, EMPTY, EMPTY,
  ]);

  // 2. Included country points.
  for (const pt of result.points) {
    const g = pt.geography;
    const faostatArea = g.source_codes.find((c) => c.namespace === 'faostat_area')?.code ?? null;
    rows.push([
      { text: 'included' },
      { text: releaseId },
      { text: result.alignment },
      EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY,
      { text: g.geo_id },
      { text: g.label[lang] },
      { text: g.geo_type },
      { text: g.iso3 },
      { text: g.m49 },
      { text: faostatArea },
      EMPTY,
      ...xBase,
      { text: result.period.xPeriod.period_id },
      { text: result.period.xPeriod.start },
      { text: result.period.xPeriod.end },
      { text: pt.x.raw_value },
      { num: pt.x.numeric_value },
      { text: pt.x.status },
      { text: pt.x.flags.join(' ') },
      { text: pt.x.source_release_id },
      ...yBase,
      { text: result.period.yPeriod.period_id },
      { text: result.period.yPeriod.start },
      { text: result.period.yPeriod.end },
      { text: pt.y.raw_value },
      { num: pt.y.numeric_value },
      { text: pt.y.status },
      { text: pt.y.flags.join(' ') },
      { text: pt.y.source_release_id },
    ]);
  }

  // 3. Excluded areas with their reasons and whatever source values were present (never inventing numbers).
  for (const ex of result.excluded) {
    const g = ex.geography;
    const faostatArea = g?.source_codes.find((c) => c.namespace === 'faostat_area')?.code ?? null;
    const xp = ex.x ? (periods.get(ex.x.period_id) ?? result.period.xPeriod) : null;
    const yp = ex.y ? (periods.get(ex.y.period_id) ?? result.period.yPeriod) : null;
    rows.push([
      { text: 'excluded' },
      { text: releaseId },
      { text: result.alignment },
      EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY,
      { text: ex.geo_id },
      { text: g?.label[lang] ?? null },
      { text: g?.geo_type ?? null },
      { text: g?.iso3 ?? null },
      { text: g?.m49 ?? null },
      { text: faostatArea },
      { text: ex.reason },
      ...xBase,
      { text: xp?.period_id ?? null },
      { text: xp?.start ?? null },
      { text: xp?.end ?? null },
      { text: ex.x?.raw_value ?? null },
      { num: ex.x?.numeric_value ?? null },
      { text: ex.x?.status ?? null },
      { text: ex.x ? ex.x.flags.join(' ') : null },
      { text: ex.x?.source_release_id ?? null },
      ...yBase,
      { text: yp?.period_id ?? null },
      { text: yp?.start ?? null },
      { text: yp?.end ?? null },
      { text: ex.y?.raw_value ?? null },
      { num: ex.y?.numeric_value ?? null },
      { text: ex.y?.status ?? null },
      { text: ex.y ? ex.y.flags.join(' ') : null },
      { text: ex.y?.source_release_id ?? null },
    ]);
  }

  return toCsv(SCATTER_CSV_COLUMNS, rows);
}
