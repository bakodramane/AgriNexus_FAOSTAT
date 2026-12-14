// Shared deterministic building blocks for all five story presets (M5-05, refined M5-06; R-STORY 1 to 5).
// Pure TypeScript: enforces missing != 0, censored preservation, M5-04 load states, flag F forecast
// exclusion with non-F fallback (D-111 / owner action 4), exact tie detection, explicit denominators
// (R-STAT-02), distinct native periods, and M4-02 climate comparability gating (R-STAT-03).
// Holds no EN/FR UI prose: all display labels live in src/i18n/messages/.
import type { Geography, Observation, Period, Series, SourceRelease } from '../contracts';
import { compareSeries } from '../statistics/comparability';
import { latestObservation } from '../statistics/latest';
import type { PartnerValue } from '../trade/partners';
import { hasNumber, numericOrNull } from '../values';
import type {
  StoryDenominatorKind,
  StoryFact,
  StoryFactStatus,
  StoryLink,
  StoryLoadState,
  StoryProvenanceTag,
  StorySeriesSlot,
  StoryStatement,
} from './types';

const IDENTIFIED_GEO_TYPES: ReadonlySet<Geography['geo_type']> = new Set(['country', 'territory']);
const TIE_EPSILON = 1e-12;

/** True when an observation is an emissions/statistical forecast carrying flag F (D-110, D-111). */
export function isFlagFForecast(obs: Observation | null | undefined): boolean {
  if (!obs) return false;
  return obs.flags.includes('F');
}

/**
 * Pick the newest observation for `geoId` that does NOT carry flag F (M5-06 review carry-over; D-111).
 * Used when the per-area latest index points at a forecast row (such as 2030 flag F), so stories
 * report the newest non-forecast value with its own period rather than hiding historical data.
 */
export function latestNonForecastObservation(
  observations: readonly Observation[],
  geoId: string,
  periods: ReadonlyMap<string, Period>,
  fixedDims: Readonly<Record<string, string>> = {},
): Observation | null {
  const nonForecast = observations.filter((o) => !isFlagFForecast(o));
  return latestObservation(nonForecast, geoId, periods, fixedDims);
}

/** Map a series' provenance class and source release to its R-BRAND-06 provenance tag. */
export function provenanceTagForSeries(series: Series, source: SourceRelease | null): StoryProvenanceTag {
  if (series.provenance_class === 'derived') {
    return {
      kind: 'derived',
      methodId: series.derived_method_id ?? 'derived',
      formula: series.definition.en,
      inputs: [series.series_id],
    };
  }
  if (series.provenance_class === 'supplementary') {
    return {
      kind: 'supplementary',
      publisher: source?.publisher ?? series.source_id ?? 'supplementary',
    };
  }
  return { kind: 'faostat' };
}

function climateMetaOf(series: Series): StoryFact['climateMeta'] {
  if (!series.baseline && !series.emissions_scope && !series.gwp_basis) return null;
  return {
    baseline: series.baseline ?? null,
    emissionsScope: series.emissions_scope ?? null,
    gwpBasis: series.gwp_basis ?? null,
  };
}

function resolveFactStatus(loadState: StoryLoadState, obs: Observation | null, excludeForecast: boolean): StoryFactStatus {
  if (loadState === 'error') return 'not_loaded_error';
  if (loadState === 'held') return 'not_loaded_held';
  if (!obs) return 'missing';
  if (excludeForecast && isFlagFForecast(obs)) return 'excluded_forecast';
  return obs.status;
}

export interface BuildFactOptions {
  factId: string;
  slot: StorySeriesSlot;
  geography: Geography;
  fallbackSeriesId: string;
  fallbackLabelKey: string;
  fallbackLabelParams?: StoryFact['labelParams'];
  denominator?: StoryDenominatorKind;
  excludeForecast?: boolean;
}

/** Build a traceable StoryFact from a release series slot while enforcing load states, censoring, and flag F exclusion. */
export function buildSeriesFact(opts: BuildFactOptions): StoryFact {
  const {
    factId,
    slot,
    geography,
    fallbackSeriesId,
    fallbackLabelKey,
    fallbackLabelParams,
    denominator = 'none',
    excludeForecast = true,
  } = opts;
  const series = slot.series;
  const status = resolveFactStatus(slot.loadState, slot.observation, excludeForecast);
  const usable = slot.loadState === 'ready' && slot.observation !== null && status !== 'excluded_forecast';
  const obs = usable ? slot.observation : null;
  const isCensored = obs?.status === 'censored';
  const numericValue = obs && !isCensored && hasNumber(obs) ? numericOrNull(obs) : null;

  return {
    factId,
    seriesId: series?.series_id ?? fallbackSeriesId,
    seriesLabel: series?.label ?? null,
    ...(!series ? { labelKey: fallbackLabelKey, ...(fallbackLabelParams ? { labelParams: fallbackLabelParams } : {}) } : {}),
    geoId: geography.geo_id,
    geoLabel: geography.label,
    periodId: obs?.period_id ?? null,
    period: obs ? slot.period : null,
    rawValue: obs?.raw_value ?? null,
    numericValue,
    unit: series?.unit ?? { code: '', label: { en: '', fr: '' }, multiplier: 1 },
    displayPrecision: series?.display_precision ?? 1,
    status,
    loadState: slot.loadState,
    qualifier: obs?.qualifier ?? null,
    flags: obs ? [...obs.flags] : [],
    sourceReleaseId: obs?.source_release_id ?? null,
    sourceEdition: obs ? (slot.source?.edition ?? null) : null,
    sourcePublisher: obs ? (slot.source?.publisher ?? null) : null,
    sourceCitation: obs ? (slot.source?.citation ?? series?.citation ?? null) : null,
    sourceLicenceId: obs ? (slot.source?.licence_id ?? series?.licence_id ?? null) : null,
    provenance: series ? provenanceTagForSeries(series, slot.source) : { kind: 'faostat' },
    denominator,
    hypothetical: false,
    experimental: series?.status === 'experimental',
    climateMeta: series ? climateMetaOf(series) : null,
  };
}

export interface BuildDerivedFactOptions {
  factId: string;
  /** Story-computed identifier prefixed with `story.` (never `derived.*` so it stays distinct from release series). */
  seriesId: string;
  labelKey: string;
  labelParams?: StoryFact['labelParams'];
  geography: Geography;
  periodId: string | null;
  period: Period | null;
  numericValue: number | null;
  unit: Series['unit'];
  displayPrecision: number;
  methodId: string;
  formula: string;
  inputs: string[];
  denominator: StoryDenominatorKind;
  source: SourceRelease | null;
  hypothetical?: boolean;
  flags?: string[];
}

/** Build a traceable StoryFact for a documented AgriNexus calculation (share, static exposure, correlation). */
export function buildDerivedFact(opts: BuildDerivedFactOptions): StoryFact {
  const {
    factId,
    seriesId,
    labelKey,
    labelParams,
    geography,
    periodId,
    period,
    numericValue,
    unit,
    displayPrecision,
    methodId,
    formula,
    inputs,
    denominator,
    source,
    hypothetical = false,
    flags = [],
  } = opts;
  return {
    factId,
    seriesId,
    seriesLabel: null,
    labelKey,
    ...(labelParams ? { labelParams } : {}),
    geoId: geography.geo_id,
    geoLabel: geography.label,
    periodId,
    period,
    rawValue: numericValue === null ? null : String(numericValue),
    numericValue,
    unit,
    displayPrecision,
    status: numericValue === null ? 'missing' : 'derived',
    loadState: 'ready',
    qualifier: null,
    flags,
    sourceReleaseId: source?.source_release_id ?? null,
    sourceEdition: source?.edition ?? null,
    sourcePublisher: source?.publisher ?? null,
    sourceCitation: source?.citation ?? null,
    sourceLicenceId: source?.licence_id ?? null,
    provenance: { kind: 'derived', methodId, formula, inputs },
    denominator,
    hypothetical,
    experimental: false,
    climateMeta: null,
  };
}

export interface SeriesStatementOptions {
  id: string;
  factId: string;
  slot: StorySeriesSlot;
  geography: Geography;
  fallbackSeriesId: string;
  fallbackLabelKey: string;
  fallbackLabelParams?: StoryFact['labelParams'];
  valueTemplateKey?: string;
  denominator?: StoryDenominatorKind;
  link: StoryLink | null;
  excludeForecast?: boolean;
}

/**
 * Produce a rule-checked single-series statement. Handles:
 * - series absent from release
 * - held (low-bandwidth) and error (load failure) states (never shown as missing)
 * - flag F forecast exclusion (D-111)
 * - missing / suppressed / not_applicable (never zero)
 * - censored values (raw string kept, never numeric)
 * - reported numeric values with their exact native period, unit, flags, and provenance
 */
export function buildSeriesStatement(opts: SeriesStatementOptions): StoryStatement {
  const {
    id,
    factId,
    slot,
    geography,
    fallbackSeriesId,
    fallbackLabelKey,
    fallbackLabelParams,
    valueTemplateKey = 'stories.statements.seriesValue',
    denominator = 'none',
    link,
    excludeForecast = true,
  } = opts;

  if (!slot.series) {
    return {
      id,
      templateKey: 'stories.statements.seriesNotInRelease',
      kind: 'unavailable',
      params: {
        area: geography.label,
        seriesLabelKey: fallbackLabelKey,
        ...(fallbackLabelParams?.commodity ? { commodity: fallbackLabelParams.commodity } : {}),
      },
      facts: [],
      link: null,
      hypothetical: false,
    };
  }

  const fact = buildSeriesFact({
    factId,
    slot,
    geography,
    fallbackSeriesId,
    fallbackLabelKey,
    ...(fallbackLabelParams ? { fallbackLabelParams } : {}),
    denominator,
    excludeForecast,
  });

  const labelParams = fact.seriesLabel
    ? { seriesLabel: fact.seriesLabel }
    : { seriesLabelKey: fallbackLabelKey };

  if (fact.status === 'not_loaded_held') {
    return {
      id,
      templateKey: 'stories.statements.seriesHeld',
      kind: 'notice',
      params: { area: geography.label, ...labelParams, factId },
      facts: [fact],
      link,
      hypothetical: false,
    };
  }
  if (fact.status === 'not_loaded_error') {
    return {
      id,
      templateKey: 'stories.statements.seriesError',
      kind: 'notice',
      params: { area: geography.label, ...labelParams, factId },
      facts: [fact],
      link,
      hypothetical: false,
    };
  }
  if (fact.status === 'excluded_forecast') {
    return {
      id,
      templateKey: 'stories.statements.excludedForecast',
      kind: 'notice',
      params: { area: geography.label, ...labelParams, factId },
      facts: [fact],
      link,
      hypothetical: false,
    };
  }
  if (fact.status === 'censored') {
    return {
      id,
      templateKey: 'stories.statements.seriesCensored',
      kind: 'observation',
      params: {
        area: geography.label,
        ...labelParams,
        factId,
        ...(fact.periodId ? { periodId: fact.periodId } : {}),
        denominator,
      },
      facts: [fact],
      link,
      hypothetical: false,
    };
  }
  if (fact.numericValue === null || fact.status === 'missing' || fact.status === 'suppressed' || fact.status === 'not_applicable') {
    return {
      id,
      templateKey: 'stories.statements.seriesMissing',
      kind: 'observation',
      params: { area: geography.label, ...labelParams, factId },
      facts: [fact],
      link,
      hypothetical: false,
    };
  }

  return {
    id,
    templateKey: valueTemplateKey,
    kind: 'observation',
    params: {
      area: geography.label,
      ...labelParams,
      factId,
      ...(fact.periodId ? { periodId: fact.periodId } : {}),
      denominator,
    },
    facts: [fact],
    link,
    hypothetical: false,
  };
}

export interface RankedPartner {
  partner_geo_id: string;
  value: number;
}

/**
 * Identify ALL identified partners tied for the largest strictly positive value.
 * Excludes self-pairs, historical, aggregate, custom, null, zero, and negative rows.
 * Never picks an arbitrary "largest" partner when two or more share the top value.
 */
export function topTiedPartners(reporterGeoId: string, partners: readonly PartnerValue[]): {
  topValue: number | null;
  leaders: RankedPartner[];
  ranked: RankedPartner[];
} {
  const ranked = partners
    .filter(
      (p): p is PartnerValue & { value: number } =>
        IDENTIFIED_GEO_TYPES.has(p.geo_type) &&
        p.partner_geo_id !== reporterGeoId &&
        p.value !== null &&
        Number.isFinite(p.value) &&
        p.value > 0,
    )
    .map((p) => ({ partner_geo_id: p.partner_geo_id, value: p.value }))
    .sort((a, b) => b.value - a.value || a.partner_geo_id.localeCompare(b.partner_geo_id));

  const first = ranked[0];
  if (!first) return { topValue: null, leaders: [], ranked: [] };
  const leaders = ranked.filter((p) => Math.abs(p.value - first.value) <= TIE_EPSILON);
  return { topValue: first.value, leaders, ranked };
}

/**
 * Enforce M4-02 climate comparability (`compareSeries`) before two climate series are ever compared
 * or combined in a story statement. Returns a blocked statement when metadata disagrees.
 */
export function climateComparisonBlockedStatement(
  id: string,
  a: Series,
  b: Series,
  geography: Geography,
): StoryStatement | null {
  const verdict = compareSeries(a, b);
  if (verdict.kind !== 'blocked') return null;
  return {
    id,
    templateKey: 'stories.statements.climateBlocked',
    kind: 'notice',
    params: {
      area: geography.label,
      seriesLabel: a.label,
      secondSeriesLabel: b.label,
      blockReason: verdict.reason,
    },
    facts: [],
    link: null,
    hypothetical: false,
  };
}
