// Story facts CSV export (M5-05, refined M5-06; R-EXP-02, R-EXP-03, R-BRAND-06, D-126, D-127).
// Exports every fact backing a story preset with provenance, formula/inputs for derived facts,
// explicit denominator, M5-04 load states (`missing` vs `not_loaded_held` vs `not_loaded_error`),
// and the `hypothetical` flag on static supplier-loss arithmetic.
import type { StateLang } from '../state/model';
import type { StoryFact, StoryResult } from '../stories/types';
import { type Cell, toCsv } from './csv';

const t = (text: string | null | undefined): Cell => ({ text });
const n = (num: number | null | undefined): Cell => ({ num });

export const STORY_CSV_COLUMNS = [
  'release_id',
  'story_preset',
  'statement_id',
  'statement_kind',
  'hypothetical',
  'fact_id',
  'provenance',
  'derived_method',
  'formula',
  'inputs',
  'denominator',
  'series_id',
  'series_label',
  'geo_id',
  'geo_label',
  'period_id',
  'period_start',
  'period_end',
  'period_frequency',
  'raw_value',
  'numeric_value',
  'unit_code',
  'unit_label',
  'unit_multiplier',
  'status',
  'qualifier_comparator',
  'qualifier_bound',
  'flags',
  'source_release_id',
  'source_edition',
  'source_publisher',
  'source_citation',
  'licence_id',
  'experimental',
] as const;

export function storyCsv(
  releaseId: string,
  story: StoryResult,
  lang: StateLang,
  resolveLabel?: (fact: StoryFact) => string,
): string {
  const rows: Cell[][] = [];
  for (const st of story.statements) {
    for (const f of st.facts) {
      const derived = f.provenance.kind === 'derived' ? f.provenance : null;
      const label = resolveLabel ? resolveLabel(f) : (f.seriesLabel?.[lang] ?? f.labelKey ?? f.seriesId);
      rows.push([
        t(releaseId),
        t(story.presetId),
        t(st.id),
        t(st.kind),
        t(st.hypothetical || f.hypothetical ? 'true' : 'false'),
        t(f.factId),
        t(f.provenance.kind),
        t(derived?.methodId ?? ''),
        t(derived?.formula ?? ''),
        t(derived ? derived.inputs.join('; ') : ''),
        t(f.denominator === 'none' ? '' : f.denominator),
        t(f.seriesId),
        t(label),
        t(f.geoId),
        t(f.geoLabel[lang]),
        t(f.periodId ?? ''),
        t(f.period?.start ?? ''),
        t(f.period?.end ?? ''),
        t(f.period?.frequency ?? ''),
        t(f.rawValue ?? ''),
        n(f.numericValue),
        t(f.unit.code),
        t(f.unit.label[lang]),
        n(f.unit.multiplier),
        t(f.status),
        t(f.qualifier?.comparator ?? ''),
        n(f.qualifier?.bound ?? null),
        t(f.flags.join(' ')),
        t(f.sourceReleaseId ?? ''),
        t(f.sourceEdition ?? ''),
        t(f.sourcePublisher ?? ''),
        t(f.sourceCitation ?? ''),
        t(f.sourceLicenceId ?? ''),
        t(f.experimental ? 'true' : 'false'),
      ]);
    }
  }
  return toCsv(STORY_CSV_COLUMNS, rows);
}
