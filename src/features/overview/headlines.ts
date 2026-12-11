// World headline cards (M2-10, P-FS-09, R-PROF-02). Ported from the vital-signs strip of Zero Hunger
// Explorer 57f67c3 `src/App.tsx` (PoU, FIES, healthy-diet unaffordability, stunting), with cereal
// production from AgriWorld ee36c4a as the agriculture headline. Each card is one published World value
// with its own period, unit, status, flags, and source; the periods differ and nothing is summed.
import type { ModuleId } from '@/core';

export interface Headline {
  key: 'pou' | 'fies' | 'diet' | 'stunting' | 'cereals';
  seriesId: string;
  /** The module that opens the series. */
  module: ModuleId;
}

export const HEADLINES: readonly Headline[] = [
  { key: 'pou', seriesId: 'faostat.fs.210041.6121', module: 'food-security' },
  { key: 'fies', seriesId: 'faostat.fs.210091.6121', module: 'food-security' },
  { key: 'diet', seriesId: 'faostat.cahd.7005.6121', module: 'food-security' },
  { key: 'stunting', seriesId: 'unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT', module: 'food-security' },
  { key: 'cereals', seriesId: 'faostat.qcl.1717.5510', module: 'agriculture' },
];
