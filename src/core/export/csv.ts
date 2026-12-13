// CSV export (R-EXP-02, R-EXP-03). Cell guard merged from Food Trade Navigator src/data.ts (csvCell:
// leading whitespace and BOM before a trigger), AgriClimate Explorer frontend/src/utils/csv.ts (textCell,
// numberCell, toCsv, file-name sanitising), Zero Hunger Explorer src/utils/formatters.ts (escapeCsvCell),
// and AgriWorld src/utils/export.ts (csvField). Fixes while porting: Zero Hunger prefixed raw numbers
// such as "-2.5" (altering raw values); AgriWorld exempted any text starting with "-<digit>", so
// "-1+cmd" passed. Here only text that is exactly a plain decimal number is exempt.
import type { Geography, Observation, Period, Series } from '../contracts';

/** A trigger after optional whitespace or BOM, or a leading control character. */
const FORMULA_TRIGGER = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/;
/** Text that is exactly a plain number keeps its value (for example raw_value "-2.5"). */
const PLAIN_NUMBER = /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/;
const NEEDS_QUOTES = /[",;\r\n]/;

/** Escape a text cell: neutralise spreadsheet formulas, then quote when needed (RFC 4180). */
export function textCell(value: string | null | undefined): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (FORMULA_TRIGGER.test(s) && !PLAIN_NUMBER.test(s)) s = `'${s}`;
  if (NEEDS_QUOTES.test(s) || s !== s.trim()) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Numbers are written plainly and locale-independently (decimal point, sign kept); non-finite → empty. */
export function numberCell(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  return String(value);
}

export type Cell = { text: string | null | undefined } | { num: number | null | undefined };

/** CSV document with UTF-8 BOM (accented names in spreadsheets) and CRLF line endings. */
export function toCsv(header: readonly string[], rows: readonly (readonly Cell[])[]): string {
  const line = (cells: readonly Cell[]) => cells.map((c) => ('num' in c ? numberCell(c.num) : textCell(c.text))).join(',');
  return '\uFEFF' + [header.map((h) => textCell(h)).join(','), ...rows.map(line)].join('\r\n') + '\r\n';
}

/** File name restricted to [A-Za-z0-9._-]; never empty, never hidden, at most 120 characters. */
export function safeFileName(name: string, fallback = 'agrinexus-export'): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^[._]+/, '')
    .slice(0, 120);
  return cleaned || fallback;
}

/**
 * A bound cell: its number, or the censored bound as published (`<0.5`) when the publisher gave no
 * number for that side (contracts 1.5.0). Never a made-up limit.
 */
function boundCell(value: number | null, qualifier: { comparator: string; bound: number } | null | undefined): Cell {
  return qualifier ? { text: `${qualifier.comparator}${String(qualifier.bound)}` } : { num: value };
}

export interface ObservationExportRow {
  observation: Observation;
  series: Series;
  geography: Geography;
  period: Period;
}

export const SERIES_METADATA_CSV_COLUMNS = ['baseline_id', 'baseline_period', 'baseline_provider', 'baseline_text', 'emissions_scope', 'gwp_basis', 'series_status'] as const;

export function seriesMetadataCells(series: Series): Cell[] {
  const baseline = series.baseline;
  const typed = typeof baseline === 'object' ? baseline : null;
  return [
    { text: typed?.id },
    { text: typed?.period },
    { text: typed?.provider },
    { text: typeof baseline === 'string' ? baseline : null },
    { text: series.emissions_scope },
    { text: series.gwp_basis },
    { text: series.status },
  ];
}

/** Column order of the observation CSV; stable across releases (machine-readable names). */
export const OBSERVATION_CSV_COLUMNS = [
  'series_id',
  'series_label',
  'provenance_class',
  'domain',
  'item_code',
  'item_label',
  'element_code',
  'element_label',
  'unit',
  'unit_multiplier',
  'geo_id',
  'geo_label',
  'geo_type',
  'iso3',
  'm49',
  'faostat_area_code',
  'period_id',
  'period_start',
  'period_end',
  'period_frequency',
  'raw_value',
  'numeric_value',
  'status',
  'qualifier_comparator',
  'qualifier_bound',
  'flags',
  'lower_bound',
  'upper_bound',
  'uncertainty_type',
  'uncertainty_level',
  'dimensions',
  'source_release_id',
  'transformation_id',
  'source_row_ref',
  'source_note',
  ...SERIES_METADATA_CSV_COLUMNS,
] as const;

/**
 * Full observation CSV: codes and labels, raw and numeric values, status, qualifier, flags, period
 * start and end, uncertainty, source release, provenance, and the source row's note (R-EXP-02, 1.10.0).
 * Labels use `lang`.
 */
export function observationsCsv(rows: readonly ObservationExportRow[], lang: 'en' | 'fr'): string {
  const body = rows.map(({ observation: o, series: s, geography: g, period: p }): Cell[] => {
    const faostatArea = g.source_codes.find((c) => c.namespace === 'faostat_area')?.code ?? null;
    const dims = Object.entries(o.dimensions)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(';');
    return [
      { text: s.series_id },
      { text: s.label[lang] },
      { text: s.provenance_class },
      { text: s.domain },
      { text: s.item.code },
      { text: s.item.label[lang] },
      { text: s.element?.code ?? null },
      { text: s.element?.label[lang] ?? null },
      { text: s.unit.code },
      { num: s.unit.multiplier },
      { text: g.geo_id },
      { text: g.label[lang] },
      { text: g.geo_type },
      { text: g.iso3 },
      { text: g.m49 },
      { text: faostatArea },
      { text: p.period_id },
      { text: p.start },
      { text: p.end },
      { text: p.frequency },
      { text: o.raw_value },
      { num: o.numeric_value },
      { text: o.status },
      { text: o.qualifier?.comparator ?? null },
      { num: o.qualifier?.bound ?? null },
      { text: o.flags.join(' ') },
      boundCell(o.lower_bound, o.bound_qualifiers?.lower),
      boundCell(o.upper_bound, o.bound_qualifiers?.upper),
      { text: o.uncertainty?.type ?? null },
      { num: o.uncertainty?.level ?? null },
      { text: dims },
      { text: o.source_release_id },
      { text: o.transformation_id },
      { text: o.source_row_ref },
      { text: o.source_note ?? null },
      ...seriesMetadataCells(s),
    ];
  });
  return toCsv(OBSERVATION_CSV_COLUMNS, body);
}
