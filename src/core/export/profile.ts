// Full country profile CSV export with provenance (M5-04; R-EXP-02, R-EXP-03, P-PR-02).
// Exports every loaded theme section for the selected area (agriculture, food security, active trade
// commodity, and climate and resources), plus any active published regional aggregate comparison rows
// (marked with role = "regional_aggregate" so subject and aggregate values are never mixed or summed).
// Unloaded rows keep their load state (`not_loaded_held` or `not_loaded_error`) instead of being
// misreported as `missing`. Every text cell passes through `toCsv` (UTF-8 BOM, CRLF, formula-safe).
import type { Geography, Observation, Period, Series, SourceRelease } from '../contracts';
import { type Cell, SERIES_METADATA_CSV_COLUMNS, seriesMetadataCells, toCsv } from './csv';

export type ProfileCsvRole = 'subject' | 'regional_aggregate';
export type ProfileCsvLoadState = 'ready' | 'held' | 'error';

export interface ProfileCsvRow {
  section: string;
  role: ProfileCsvRole;
  /** Load outcome of this value: only `ready` with `observation === null` is exported as `missing`. */
  loadState: ProfileCsvLoadState;
  /** For `regional_aggregate` rows: true when subject and aggregate have different native period IDs. */
  periodsDiffer?: boolean | null;
  series: Series;
  geography: Geography;
  /** Null when the release has no observation for this geography or the value could not be loaded. */
  observation: Observation | null;
  period: Period | null;
  source: SourceRelease | null;
}

export interface ProfileCsvInput {
  releaseId: string;
  rows: readonly ProfileCsvRow[];
  lang: 'en' | 'fr';
}

export const PROFILE_CSV_COLUMNS = [
  'release_id',
  'section',
  'role',
  'periods_differ',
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
  'source_edition',
  'citation',
  'licence_id',
  'transformation_id',
  'source_row_ref',
  'source_note',
  ...SERIES_METADATA_CSV_COLUMNS,
] as const;

function boundCell(value: number | null | undefined, qualifier: { comparator: string; bound: number } | null | undefined): Cell {
  return qualifier ? { text: `${qualifier.comparator}${String(qualifier.bound)}` } : { num: value ?? null };
}

function resolveStatus(loadState: ProfileCsvLoadState, observation: Observation | null): string {
  if (loadState === 'error') return 'not_loaded_error';
  if (loadState === 'held') return 'not_loaded_held';
  return observation?.status ?? 'missing';
}

export function profileCsv({ releaseId, rows, lang }: ProfileCsvInput): string {
  const body = rows.map(({ section, role, loadState, periodsDiffer, series: s, geography: g, observation, period, source }): Cell[] => {
    const o = loadState === 'ready' ? observation : null;
    const p = loadState === 'ready' ? period : null;
    const src = loadState === 'ready' ? source : null;
    const faostatArea = g.source_codes.find((c) => c.namespace === 'faostat_area')?.code ?? null;
    const dims = o
      ? Object.entries(o.dimensions)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${k}=${v}`)
          .join(';')
      : '';
    const diffText =
      role === 'regional_aggregate' && periodsDiffer !== null && periodsDiffer !== undefined
        ? String(periodsDiffer)
        : null;
    return [
      { text: releaseId },
      { text: section },
      { text: role },
      { text: diffText },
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
      { text: p?.period_id ?? o?.period_id ?? null },
      { text: p?.start ?? null },
      { text: p?.end ?? null },
      { text: p?.frequency ?? null },
      { text: o?.raw_value ?? null },
      { num: o?.numeric_value ?? null },
      { text: resolveStatus(loadState, o) },
      { text: o?.qualifier?.comparator ?? null },
      { num: o?.qualifier?.bound ?? null },
      { text: o ? o.flags.join(' ') : '' },
      boundCell(o?.lower_bound, o?.bound_qualifiers?.lower),
      boundCell(o?.upper_bound, o?.bound_qualifiers?.upper),
      { text: o?.uncertainty?.type ?? null },
      { num: o?.uncertainty?.level ?? null },
      { text: dims },
      { text: o?.source_release_id ?? null },
      { text: src?.edition ?? null },
      { text: s.citation },
      { text: s.licence_id },
      { text: o?.transformation_id ?? null },
      { text: o?.source_row_ref ?? null },
      { text: o?.source_note ?? null },
      ...seriesMetadataCells(s),
    ];
  });
  return toCsv(PROFILE_CSV_COLUMNS, body);
}
