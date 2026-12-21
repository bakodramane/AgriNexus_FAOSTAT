// Country profile model (M2-11; R-PROF-01, R-PROF-02, P-PR-01 first). Pure functions over the release
// and the latest observations of one area. Each card is one series' latest observation for the area with
// its own period: cards are never merged into one snapshot, summed, or scored.
//
// Sections follow AgriWorld ee36c4a `src/components/CountryProfile.tsx` (key crops by production, main
// livestock, land) and Zero Hunger Explorer 57f67c3 `src/features/profile/CountryProfileDrawer.tsx`
// (PoU, FIES, diet cost, JME), on the series this release carries.
import { africaIncludes, type Geography, hasNumber, numericOrNull, type Observation, type ReleaseManifest, type Series } from '@/core';

export type SectionKey = 'production' | 'crops' | 'livestock' | 'land' | 'farms' | 'foodSecurity' | 'diet' | 'nutrition';

export interface ProfileSection {
  key: SectionKey;
  /** Series ids in display order; those the release lacks are dropped. */
  seriesIds: string[];
}

/** Fixed sections; key crops and livestock come from the release's themes (see `profileSections`). */
const FIXED: Record<Exclude<SectionKey, 'crops' | 'livestock'>, string[]> = {
  production: ['faostat.qcl.1717.5510', 'faostat.qcl.1717.5312', 'faostat.qcl.1717.5412', 'derived.per_capita.qcl.1717.5510'],
  land: ['faostat.rl.6610.5110', 'faostat.rl.6620.5110', 'faostat.rl.6646.7209', 'faostat.rl.6690.7252', 'faostat.rfn.3102.5159', 'faostat.rp.1357.5159'],
  farms: ['faostat.wcad.27002.60850', 'faostat.wcad.27002.5017', 'faostat.wcad.2700510.62020', 'faostat.oa.3010.551', 'faostat.oa.3010.511'],
  foodSecurity: ['faostat.fs.210041.6121', 'faostat.fs.210011.6132', 'faostat.fs.210091.6121', 'faostat.fs.21010.6121', 'faostat.fs.22000.6128'],
  diet: ['faostat.cahd.70040.6226', 'faostat.cahd.7005.6121'],
  nutrition: [
    // FAOSTAT's own series only (D-142, D-144). The UNICEF feed's series are not in this edition; rows whose
    // series the release lacks are left out, and a section with none says so.
    'faostat.fs.21025.6121',
    'faostat.fs.21041.6121',
    'faostat.fs.21026.6121',
    'faostat.fs.210250.6132',
    'faostat.fs.21043.6121',
  ],
};

export const KEY_CROPS = 6;

const hasTheme = (s: Series, theme: string) => (s.themes ?? []).some((t) => t.id === theme);

/**
 * Crop production series that can be ranked against each other: published (not derived), in tonnes,
 * for a single item. FAOSTAT item groups (codes from 1700, such as 1717 cereals) are left out, so a group
 * never competes with its own members.
 */
export function cropCandidates(series: readonly Series[]): Series[] {
  return series.filter(
    (s) => hasTheme(s, 'agriculture.production') && s.provenance_class !== 'derived' && s.unit.code === 't' && s.item !== null && Number(s.item.code) < 1700,
  );
}

/** Published livestock series (stocks and products), by label: their units differ, so they are not ranked. */
export function livestockSeries(series: readonly Series[], lang: 'en' | 'fr', compare: (a: string, b: string) => number): Series[] {
  return series.filter((s) => hasTheme(s, 'agriculture.livestock') && s.provenance_class !== 'derived').sort((a, b) => compare(a.label[lang], b.label[lang]));
}

export function profileSections(series: readonly Series[], has: (id: string) => boolean, lang: 'en' | 'fr', compare: (a: string, b: string) => number): ProfileSection[] {
  const fixed = (key: keyof typeof FIXED): ProfileSection => ({ key, seriesIds: FIXED[key].filter(has) });
  return [
    fixed('production'),
    { key: 'crops', seriesIds: cropCandidates(series).map((s) => s.series_id) },
    { key: 'livestock', seriesIds: livestockSeries(series, lang, compare).map((s) => s.series_id) },
    fixed('land'),
    fixed('farms'),
    fixed('foodSecurity'),
    fixed('diet'),
    fixed('nutrition'),
  ];
}

/**
 * The area's key crops: the crops with a number in their latest period, largest production first, at
 * most `KEY_CROPS`. Each keeps its own period; a crop whose latest value has no number is not ranked.
 */
export function keyCrops(candidates: readonly string[], latest: ReadonlyMap<string, Observation | null>, labelOf: (id: string) => string): string[] {
  return candidates
    .flatMap((id) => {
      const o = latest.get(id);
      const v = o && hasNumber(o) ? numericOrNull(o) : null;
      return v !== null && v > 0 ? [{ id, v }] : [];
    })
    .sort((a, b) => b.v - a.v || labelOf(a.id).localeCompare(labelOf(b.id)))
    .slice(0, KEY_CROPS)
    .map((c) => c.id);
}

export interface Coverage {
  /** Series on the profile with a number for the area. */
  withNumber: number;
  /** With an observation but no number (censored, missing, suppressed, not applicable). */
  withoutNumber: number;
  /** With no observation of the area in this release. */
  none: number;
  total: number;
}

/** Coverage of the profile's series for the area; only counted once every series has loaded. */
export function coverage(seriesIds: readonly string[], latest: ReadonlyMap<string, Observation | null>): Coverage {
  const c: Coverage = { withNumber: 0, withoutNumber: 0, none: 0, total: seriesIds.length };
  for (const id of seriesIds) {
    const o = latest.get(id) ?? null;
    if (!o) c.none += 1;
    else if (hasNumber(o)) c.withNumber += 1;
    else c.withoutNumber += 1;
  }
  return c;
}

export interface ProfileCard {
  seriesId: string;
  /** The area's latest observation in the series, with its own period; null when there is none. */
  observation: Observation | null;
}

/**
 * The cards of a section: one per series, each holding a single observation. Two series with different
 * latest periods are two cards with two periods; nothing is aligned to a shared year or combined.
 */
export function profileCards(seriesIds: readonly string[], latest: ReadonlyMap<string, Observation | null>): ProfileCard[] {
  return seriesIds.map((seriesId) => ({ seriesId, observation: latest.get(seriesId) ?? null }));
}

// -- Trade (M3-10; R-PROF-01, P-PR-01) --------------------------------------------------------------------

type TradeEntry = NonNullable<ReleaseManifest['trade']>[number];

/** The series behind an import value card (TCL element 5622), used to rank commodities. */
export const importValueId = (item: string) => `faostat.tcl.${item}.5622`;

/**
 * The trade cards of one commodity, in display order, each one series with its own period: import and export
 * quantity and value (TCL), the value balance (derived), and the food-balance ratios of the commodity's group
 * (FBS, derived). Series the release lacks are dropped.
 */
export function tradeCardIds(entry: TradeEntry, has: (id: string) => boolean): string[] {
  const item = entry.item_code;
  const fb = entry.food_balance?.series ?? {};
  return [
    `faostat.tcl.${item}.5610`,
    importValueId(item),
    `faostat.tcl.${item}.5910`,
    `faostat.tcl.${item}.5922`,
    `derived.trade_balance.tcl.${item}.value`,
    fb.import_dependency ?? '',
    fb.self_sufficiency ?? '',
  ].filter((id) => id !== '' && has(id));
}

/** National TCL and FBS cards when the public release has no TM trade metadata. */
export function tradeCardIdsWithoutBilateral(item: string, group: string | null, has: (id: string) => boolean): string[] {
  return [
    `faostat.tcl.${item}.5610`,
    importValueId(item),
    `faostat.tcl.${item}.5910`,
    `faostat.tcl.${item}.5922`,
    `derived.trade_balance.tcl.${item}.value`,
    ...(group ? [`derived.import_dependency.fbs.${group}`, `derived.self_sufficiency.fbs.${group}`] : []),
  ].filter(has);
}

/**
 * The commodity the trade section shows first: the one with the largest latest import value for the area,
 * each value in its own year (as key crops are ranked), ties by name; the release's first commodity when none
 * has a positive number. Null when the release has no trade commodity.
 */
export function defaultTradeItem(items: readonly string[], latest: ReadonlyMap<string, Observation | null>, labelOf: (item: string) => string): string | null {
  const ranked = items
    .flatMap((item) => {
      const o = latest.get(importValueId(item));
      const v = o && hasNumber(o) ? numericOrNull(o) : null;
      return v !== null && v > 0 ? [{ item, v }] : [];
    })
    .sort((a, b) => b.v - a.v || labelOf(a.item).localeCompare(labelOf(b.item)));
  return ranked[0]?.item ?? items[0] ?? null;
}

// -- Climate and resources (M4-07; R-PROF-01, R-PROF-02, P-PR-01) -----------------------------------------

/**
 * Climate and resource series shown in the profile's climate section, in display order: temperature change
 * (meteorological year), farm-gate and agrifood-system emissions as separate cards (never added, OV-08),
 * water stress, irrigation, forest land, and MODIS land cover (experimental).
 */
export const CLIMATE_CARD_IDS = [
  'faostat.et.7020.7271',
  'faostat.gt.6996.723113.source-3050',
  'faostat.gt.6518.723113.source-3050',
  'faostat.sdgb.24027-_T.6121',
  'faostat.rl.6690.5110',
  'faostat.rl.6646.5110',
  'faostat.lc.6974.5007',
  'faostat.lc.6971.5007',
] as const;

/** Climate cards this release carries, in display order; series the release lacks are dropped. */
export function climateCardIds(has: (id: string) => boolean): string[] {
  return CLIMATE_CARD_IDS.filter(has);
}

// -- Regional comparison (M5-04; R-PROF-04, R-DATA-12) ----------------------------------------------------

/**
 * Headline series across all themes for side-by-side comparison against a published regional aggregate
 * (R-DATA-12: published aggregates only, never averaged rates or summed countries).
 */
export const REGIONAL_COMPARISON_IDS = [
  'faostat.qcl.1717.5510',
  'faostat.qcl.1717.5412',
  'faostat.qcl.56.5510',
  'faostat.fs.210041.6121',
  'faostat.fs.210091.6121',
  'faostat.cahd.7005.6121',
  'faostat.fs.21025.6121',
  'faostat.et.7020.7271',
  'faostat.gt.6996.723113.source-3050',
  'faostat.gt.6518.723113.source-3050',
  'faostat.sdgb.24027-_T.6121',
  'faostat.rl.6690.5110',
  'faostat.rl.6646.5110',
] as const;

/** Series from REGIONAL_COMPARISON_IDS that the active release carries, in display order. */
export function regionalComparisonIds(has: (id: string) => boolean): string[] {
  return REGIONAL_COMPARISON_IDS.filter(has);
}

const EXCLUDING_INTRA_TRADE = /\(excluding intra-trade\)|\(hors commerce intra/i;

/**
 * Published regional and global aggregates eligible for profile regional comparison (R-DATA-12).
 * Excludes trade-only "(excluding intra-trade)" aggregates and places World first, then by name.
 */
export function regionalAggregates(
  geographies: readonly Geography[],
  lang: 'en' | 'fr',
  compare: (a: string, b: string) => number,
): Geography[] {
  return geographies
    .filter((g) => g.geo_type === 'aggregate' && !EXCLUDING_INTRA_TRADE.test(g.label.en) && !EXCLUDING_INTRA_TRADE.test(g.label.fr))
    .sort((a, b) => {
      if (a.geo_id === 'fao:5000') return -1;
      if (b.geo_id === 'fao:5000') return 1;
      return compare(a.label[lang], b.label[lang]);
    });
}

/**
 * Suggested published aggregate for quick regional comparison: first listed published parent_geo_id
 * if present, else Africa (`fao:5100`) for UN M49 Africa countries when present in the release, else
 * World (`fao:5000`), else the first available aggregate.
 */
export function suggestedRegionId(
  subject: Geography,
  aggregates: readonly Geography[],
): string | null {
  const byId = new Set(aggregates.map((g) => g.geo_id));
  for (const parent of subject.parent_geo_ids) {
    if (byId.has(parent)) return parent;
  }
  if (africaIncludes(subject) && byId.has('fao:5100')) return 'fao:5100';
  if (byId.has('fao:5000')) return 'fao:5000';
  return aggregates[0]?.geo_id ?? null;
}
