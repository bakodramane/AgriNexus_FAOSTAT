// Pure story engine data contracts (M5-05, refined M5-06; BUILD_BRIEF 6.3, R-STORY 1 to 5,
// R-STAT-01 to R-STAT-04, R-BRAND-06, R-DATA-10, R-DATA-12). Zero React, browser, or UI copy.
import type {
  Geography,
  LocalisedText,
  Observation,
  Period,
  Series,
  SourceRelease,
  TradeObservation,
} from '../contracts';
import type { ClimatePresetId, ModuleId, ScatterState, StoryPresetId } from '../state/model';

/** Load state carried from the data client (M5-04 D-126): unloaded rows never become `missing`. */
export type StoryLoadState = 'ready' | 'held' | 'error';

/** Fact-level status including M5-04 unloaded states and derived calculations. */
export type StoryFactStatus =
  | Observation['status']
  | 'not_loaded_held'
  | 'not_loaded_error'
  | 'excluded_forecast'
  | 'derived';

export type StoryProvenanceTag =
  | { kind: 'faostat' }
  | { kind: 'supplementary'; publisher: string }
  | { kind: 'derived'; methodId: string; formula: string; inputs: string[] };

export type StoryDenominatorKind =
  | 'reported_total'
  | 'identified_partner_sum'
  | 'domestic_supply_P_plus_M_minus_X'
  | 'total_population'
  | 'none';

/** One traceable, verifiable fact backing a story statement. */
export interface StoryFact {
  factId: string;
  /** Release `series_id`, or a `story.*` identifier for figures calculated only inside a story. */
  seriesId: string;
  /** Release series bilingual label when backed by a catalogue Series; null for story-computed facts. */
  seriesLabel: LocalisedText | null;
  /** i18n label key (under `stories.labels.*`) used when `seriesLabel` is null. */
  labelKey?: string;
  /** Structured interpolation parameters for `labelKey`. */
  labelParams?: {
    commodity?: LocalisedText;
    partner?: LocalisedText;
    reductionPct?: number;
  };
  geoId: string;
  geoLabel: LocalisedText;
  periodId: string | null;
  period: Period | null;
  rawValue: string | null;
  numericValue: number | null;
  unit: Series['unit'];
  displayPrecision: number;
  status: StoryFactStatus;
  loadState: StoryLoadState;
  qualifier: Observation['qualifier'];
  flags: string[];
  sourceReleaseId: string | null;
  sourceEdition: string | null;
  sourcePublisher: string | null;
  sourceCitation: string | null;
  sourceLicenceId: string | null;
  provenance: StoryProvenanceTag;
  denominator: StoryDenominatorKind;
  hypothetical: boolean;
  experimental: boolean;
  climateMeta: {
    baseline: Series['baseline'];
    emissionsScope: Series['emissions_scope'] | null;
    gwpBasis: Series['gwp_basis'] | null;
  } | null;
}

/** Deep link from a story statement to the matching analytical view. */
export interface StoryLink {
  module: ModuleId;
  geography?: string | null;
  indicator?: string | null;
  period?: string | null;
  partner?: string | null;
  commodity?: string | null;
  preset?: ClimatePresetId | null;
  scatter?: ScatterState | null;
  /** Translation key for the action button/link label. */
  labelKey: string;
}

export type StoryStatementKind =
  | 'observation'
  | 'comparison'
  | 'ranking'
  | 'correlation'
  | 'hypothetical'
  | 'notice'
  | 'unavailable';

/** Structured values interpolated into EN/FR statement templates in the UI layer. */
export interface StoryStatementParams {
  area?: LocalisedText;
  commodity?: LocalisedText;
  seriesLabel?: LocalisedText;
  seriesLabelKey?: string;
  secondSeriesLabel?: LocalisedText;
  secondSeriesLabelKey?: string;
  partner?: LocalisedText;
  partners?: LocalisedText[];
  tiedCount?: number;
  partnerCount?: number;
  factId?: string;
  secondFactId?: string;
  periodId?: string;
  secondPeriodId?: string;
  denominator?: StoryDenominatorKind;
  reductionPct?: number;
  coveragePct?: number | null;
  hhi?: number | null;
  withheldReason?: string;
  blockReason?: string;
  n?: number;
  excludedCount?: number;
  pearson?: number | null;
  spearman?: number | null;
  commonYears?: number;
  firstYear?: string;
  lastYear?: string;
  unallocated?: number | null;
  unit?: Series['unit'];
}

/** One rule-generated statement with its typed facts and view link. */
export interface StoryStatement {
  id: string;
  templateKey: string;
  kind: StoryStatementKind;
  params: StoryStatementParams;
  facts: StoryFact[];
  link: StoryLink | null;
  /** True only for static hypothetical arithmetic (Preset 5 supplier-loss exposure). */
  hypothetical: boolean;
}

export interface StoryNote {
  id: string;
  key: string;
  params?: Record<string, string | number>;
}

/** Complete output of a deterministic story preset builder. */
export interface StoryResult {
  presetId: StoryPresetId;
  geoId: string;
  geoLabel: LocalisedText;
  commodity: string | null;
  commodityLabel: LocalisedText | null;
  partnerGeoId: string | null;
  reductionPct: number | null;
  bilateralAvailable: boolean;
  statements: StoryStatement[];
  notes: StoryNote[];
}

/** Loaded observation slot passed from data hooks or unit tests into the pure story engine. */
export interface StorySeriesSlot {
  series: Series | null;
  loadState: StoryLoadState;
  observation: Observation | null;
  period: Period | null;
  source: SourceRelease | null;
}

/** Lookup tables from the active release needed by story builders. */
export interface StoryCatalogueContext {
  releaseId: string;
  geoById: ReadonlyMap<string, Geography>;
  periodById: ReadonlyMap<string, Period>;
  seriesById: ReadonlyMap<string, Series>;
  sourceById: ReadonlyMap<string, SourceRelease>;
}

/** Optional bilateral trade inputs for Presets 1 and 5. */
export interface StoryBilateralInput {
  /** False when the release excludes bilateral TM shards (for example public builds under owner action 12). */
  available: boolean;
  /** Load state of the reporter's trade shard when `available === true`. */
  loadState: StoryLoadState;
  /** Reporter's TM rows for the chosen commodity (filtered inside the engine to the target year & flow). */
  rows: readonly TradeObservation[];
  /** Source release record for the TM shard, if loaded. */
  source: SourceRelease | null;
}
