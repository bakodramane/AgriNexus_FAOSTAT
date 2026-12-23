// World headline cards (M2-10, P-FS-09, R-PROF-02). Ported from the vital-signs strip of Zero Hunger
// Explorer 57f67c3 `src/App.tsx` (PoU, FIES, healthy-diet unaffordability, stunting), with cereal
// production from AgriWorld ee36c4a as the agriculture headline. Each card is one published World value
// with its own period, unit, status, flags, and source; the periods differ and nothing is summed.
// The stunting card shows FAOSTAT's own prevalence of stunting among children under 5 (FS 21025), under FAOSTAT's label;
// the JME series of the UNICEF feed is not in the FAOSTAT-only edition (D-142, D-144), and one is never shown as the other.
import type { ModuleId } from '@/core';

export interface Headline {
  key: 'pou' | 'fies' | 'diet' | 'stunting' | 'cereals';
  seriesId: string;
  /** The module that opens the series. */
  module: ModuleId;
}

export const HEADLINES: readonly Headline[] = [
  { key: 'cereals', seriesId: 'faostat.qcl.1717.5510', module: 'agriculture' },
  { key: 'pou', seriesId: 'faostat.fs.210041.6121', module: 'food-security' },
  { key: 'fies', seriesId: 'faostat.fs.210091.6121', module: 'food-security' },
  { key: 'diet', seriesId: 'faostat.cahd.7005.6121', module: 'food-security' },
  { key: 'stunting', seriesId: 'faostat.fs.21025.6121', module: 'food-security' },
];

/** How many headline cards show in full on the home; the rest sit in a disclosure (D-154). */
export const HEADLINES_SHOWN = 3;

/**
 * The series the home map draws (UX-06, D-150): the cereals headline's own series, so one place names it.
 * The period is never named: it comes from the release (`latestWellCoveredPeriod`, D-153).
 */
export const HOME_MAP_SERIES_ID = (HEADLINES.find((h) => h.key === 'cereals') as Headline).seriesId;
