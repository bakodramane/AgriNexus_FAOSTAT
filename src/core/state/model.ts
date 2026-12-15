// Typed global view state (R-UX-02). It holds only selections: never data, credentials, or
// personal information, so every field can safely appear in a shared URL (R-UX-04).

/** Module routes (ADR 0003). The order is the navigation order. */
export const MODULES = [
  'overview',
  'agriculture',
  'food-security',
  'trade',
  'climate',
  'compare',
  'profile',
  'catalogue',
  'build',
] as const;
export type ModuleId = (typeof MODULES)[number];
export const DEFAULT_MODULE: ModuleId = 'overview';

/** Period policies, used when no explicit period is chosen. */
export const PERIOD_POLICIES = ['latest', 'latest_common'] as const;
export type PeriodPolicy = (typeof PERIOD_POLICIES)[number];

export const MAP_MODES = ['choropleth', 'symbols'] as const;
export type MapMode = (typeof MAP_MODES)[number];

/** Interactive map projection (P-SH-07): flat Web Mercator (default) or native MapLibre globe. */
export const MAP_PROJECTIONS = ['flat', 'globe'] as const;
export type MapProjection = (typeof MAP_PROJECTIONS)[number];

/** Legend scale: fixed breaks for like-for-like comparison, or quantiles of the current view. */
export const SCALES = ['fixed', 'quantile'] as const;
export type Scale = (typeof SCALES)[number];

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 5;

export interface Camera {
  /** Longitude of the centre, -180 to 180. */
  lon: number;
  /** Latitude of the centre, -85 to 85 (Web Mercator limit). */
  lat: number;
  /** Zoom, 0 to 12. */
  zoom: number;
}

/** The second pane in Compare. While linked, both panes use the first pane's view. */
export interface SplitMapState {
  indicator: string;
  linked: boolean;
  period: string | null;
  geography: string | null;
  camera: Camera | null;
}

export type StateLang = 'en' | 'fr';

export const CLIMATE_PRESETS = ['yield-temperature', 'sahel-millet', 'yield-rainfall', 'sorghum-spi', 'irrigation-water-stress', 'cropland-forest-change', 'production-emissions', 'same-indicator-years'] as const;
export type ClimatePresetId = (typeof CLIMATE_PRESETS)[number];

/** Deterministic narrative story presets (M5-05, BUILD_BRIEF 6.3, R-STORY 1 to 5). */
export const STORY_PRESETS = [
  'production-trade-food-security',
  'climate-production',
  'diet-affordability-markets',
  'resource-use-production',
  'trade-exposure',
] as const;
export type StoryPresetId = (typeof STORY_PRESETS)[number];

export const DEFAULT_STORY_REDUCTION_PCT = 25;

export const SCATTER_ALIGNMENTS = ['strict', 'yield_temperature'] as const;
export type ScatterAlignmentMode = (typeof SCATTER_ALIGNMENTS)[number];

/** Cross-sectional scatter view in Compare (M5-03, R-CMP-03). */
export interface ScatterState {
  x: string;
  y: string;
  alignment: ScatterAlignmentMode;
}

export const CATALOGUE_TABS = ['series', 'domains', 'examples', 'glossary'] as const;
export type CatalogueTab = (typeof CATALOGUE_TABS)[number];

export const CATALOGUE_GROUP_BY = ['domain', 'theme'] as const;
export type CatalogueGroupBy = (typeof CATALOGUE_GROUP_BY)[number];

export const CATALOGUE_AVAILABILITIES = [
  'in_agrinexus',
  'at_source_not_integrated',
  'restricted_or_pending',
] as const;
export type CatalogueAvailabilityFilter = (typeof CATALOGUE_AVAILABILITIES)[number];

export const CATALOGUE_COVERAGES = ['high', 'medium', 'low', 'recent'] as const;
export type CatalogueCoverageFilter = (typeof CATALOGUE_COVERAGES)[number];

export const CATALOGUE_METHODOLOGIES = [
  'annual',
  'multi_year',
  'monthly',
  'census_round',
  'survey',
  'experimental',
  'derived',
  'has_uncertainty',
  'has_baseline',
  'emissions',
] as const;
export type CatalogueMethodologyFilter = (typeof CATALOGUE_METHODOLOGIES)[number];

/** Data Catalogue filters & view state stored in the URL (M5-06, R-EXP-01, R-FAO-01). */
export interface CatalogueState {
  tab: CatalogueTab;
  groupBy: CatalogueGroupBy;
  query: string | null;
  theme: string | null;
  domain: string | null;
  item: string | null;
  geography: string | null;
  source: string | null;
  coverage: CatalogueCoverageFilter | null;
  availability: CatalogueAvailabilityFilter | null;
  licence: string | null;
  release: string | null;
  methodology: CatalogueMethodologyFilter | null;
}

export const DEFAULT_CATALOGUE_STATE: Readonly<CatalogueState> = Object.freeze({
  tab: 'series',
  groupBy: 'domain',
  query: null,
  theme: null,
  domain: null,
  item: null,
  geography: null,
  source: null,
  coverage: null,
  availability: null,
  licence: null,
  release: null,
  methodology: null,
});

export interface ViewState {
  module: ModuleId;
  lang: StateLang | null;
  /** Release pin: the AgriNexus release the view was made with. */
  release: string | null;
  geography: string | null;
  /** 2 to 5 distinct geographies, or empty. */
  compare: string[];
  /** Explicit period id; when null, `periodPolicy` applies. */
  period: string | null;
  /** Start period of a change view (P-SH-21): the view shows change from it to the shown period. */
  changeFrom: string | null;
  periodPolicy: PeriodPolicy;
  indicator: string | null;
  commodity: string | null;
  partner: string | null;
  measure: string | null;
  mapMode: MapMode;
  /** Interactive map projection (P-SH-07); simple SVG map and exports always stay Equal Earth. */
  projection: MapProjection;
  /** Legend scale chosen by the reader; null means the default for the mode (`effectiveScale`). */
  scale: Scale | null;
  /** Low-bandwidth mode chosen by the reader (P-SH-16); null follows the browser's Save-Data request. */
  lite: boolean | null;
  camera: Camera | null;
  splitMap: SplitMapState | null;
  preset: ClimatePresetId | null;
  scatter: ScatterState | null;
  /** Active story preset in Compare (M5-05, R-STORY 1 to 5). */
  story: StoryPresetId | null;
  /** Hypothetical supplier-loss percentage (1–100) for story preset 5 (`trade-exposure`); null uses default 25 %. */
  storyReduction: number | null;
  /** Selected series entry in Data Catalogue (`#/catalogue/<series_id>`, M5-06). */
  catalogueSeries: string | null;
  /** Active Data Catalogue tab, grouping, and 9-facet filters (`#/catalogue?...`, M5-06, R-EXP-01). */
  catalogue: CatalogueState | null;
}

export const DEFAULT_VIEW: Readonly<ViewState> = Object.freeze({
  module: DEFAULT_MODULE,
  lang: null,
  release: null,
  geography: null,
  compare: [],
  period: null,
  changeFrom: null,
  periodPolicy: 'latest',
  indicator: null,
  commodity: null,
  partner: null,
  measure: null,
  mapMode: 'choropleth',
  projection: 'flat',
  scale: null,
  lite: null,
  camera: null,
  splitMap: null,
  preset: null,
  scatter: null,
  story: null,
  storyReduction: null,
  catalogueSeries: null,
  catalogue: null,
});

// Identifier patterns follow schemas/common.schema.json (GeoId, PeriodId, SeriesId, ReleaseId),
// with length limits so a link cannot carry large payloads.
export const PATTERNS = {
  geo: /^[a-z][a-z0-9]*:[A-Za-z0-9_-]{1,40}$/,
  period: /^[A-Za-z0-9][A-Za-z0-9_/-]{0,31}$/,
  series: /^[a-z][a-z0-9_]*(\.[A-Za-z0-9_@-]+)+$/,
  release: /^[a-z0-9][a-z0-9._-]{0,63}$/,
  commodity: /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/,
  measure: /^[a-z][a-z0-9_]{0,31}$/,
  theme: /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)?$/,
  domain: /^[A-Z0-9_-]{1,16}$/,
  licence: /^L-[0-9]{2}$/,
  sourceRelease: /^[a-z][a-z0-9_]*:[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+$/,
  sourceFilter: /^[a-z][a-z0-9_]{0,31}$/,
  geoFilter: /^(country|territory|aggregate|historical|custom|[a-z][a-z0-9]*:[A-Za-z0-9_-]{1,40})$/,
} as const;
export const MAX_SERIES_ID_LENGTH = 128;
export const MAX_CATALOGUE_QUERY_LENGTH = 80;

/** Low-bandwidth mode (P-SH-16): the reader's choice, or else the browser's Save-Data request. */
export function lowBandwidthOn(state: Pick<ViewState, 'lite'>, saveData: boolean): boolean {
  return state.lite ?? saveData;
}

/**
 * The legend scale in use. Without a choice it is the fixed scale. In low-bandwidth mode it is the
 * scale of the shown period, so that the map draws from the newest shard alone (R-PERF), unless the
 * release carries the series' fixed-scale classes (M3-01): then the fixed scale needs no older shard.
 */
export function effectiveScale(state: Pick<ViewState, 'scale'>, lite: boolean, fixedInRelease = false): Scale {
  return state.scale ?? (lite && !fixedInRelease ? 'quantile' : 'fixed');
}

/**
 * Effective interactive map projection (P-SH-07, D-132): bilateral flow maps stay flat so
 * antimeridian-split great-circle arcs, bearings, and SVG partner labels stay accurate.
 */
export function effectiveProjection(requested: MapProjection, hasFlows: boolean): MapProjection {
  return hasFlows ? 'flat' : requested;
}
