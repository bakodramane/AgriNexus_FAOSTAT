// Release-pinned Example Gallery definitions and catalogue validation (M5-07; R-FAO-02, R-BRAND-06,
// R-UX-04, R-STAT-01 to R-STAT-04, D-117, D-123, D-128, D-129).
//
// Pure TypeScript, app-side registry (D-129): holds zero hardcoded figures and zero country-specific
// claims. Every prose string lives in `src/i18n/messages/{en,fr}.ts`, and every displayed figure is
// computed at runtime from the loaded release using existing core functions.
import type {
  DerivedIndicator,
  DomainAvailability,
  DomainEntry,
  DomainInventory,
  Geography,
  LocalisedText,
  Period,
  Series,
  SourceRelease,
} from '../contracts';
import { DEFAULT_VIEW, type ViewState } from '../state/model';
import { serialiseHash } from '../state/url';
import { checkScatterPeriodPair, type ScatterPeriodRejection } from '../statistics/scatter';

export const GALLERY_EXAMPLE_IDS = [
  'production-and-yield',
  'food-security-diet-affordability',
  'bilateral-trade-supplier-concentration',
  'environmental-comparison',
  'cereal-production-trade-food-security',
  'temperature-anomaly-crop-yield',
] as const;

export type GalleryExampleId = (typeof GALLERY_EXAMPLE_IDS)[number];

export type GalleryExampleKind = 'thematic' | 'cross_theme';

export interface GalleryInputSpec {
  seriesId: string;
  /** Expected R-BRAND-06 provenance class (checked against the loaded Series record). */
  expectedProvenance: Series['provenance_class'];
  /** Expected derived method id when `expectedProvenance === 'derived'`. */
  expectedMethodId?: string;
  /** Role identifier for i18n copy (`gallery.inputRoles.<roleKey>`). */
  roleKey: string;
}

export interface GalleryTargetOptions {
  releaseId: string;
  geography: string | null;
  tradeReporter: string | null;
  hasBilateralTrade: boolean;
}

export interface GalleryExampleSpec {
  id: GalleryExampleId;
  kind: GalleryExampleKind;
  /** Official FAOSTAT domain codes (availability resolved from `catalogue/domains.json`). */
  domains: readonly string[];
  /** Subset of `domains` used only for bilateral flows (owner action 12, D-123). */
  bilateralDomains: readonly string[];
  /** Release series IDs used by this example (with expected R-BRAND-06 provenance). */
  inputs: readonly GalleryInputSpec[];
  /** Whether bilateral TM shards power part of the example (degrades cleanly when absent). */
  usesBilateralTrade: boolean;
  /** Commodity item code when bilateral trade is used (default wheat `15`). */
  tradeItemCode: string | null;
  /** Whether the example relies on the explicit D-117 yield–temperature opt-in alignment. */
  requiresD117Alignment: boolean;
  /** Build the target view state pinned to `releaseId` (`r=<release_id>`). */
  buildTarget: (opts: GalleryTargetOptions) => ViewState;
}

/**
 * Six release-pinned examples (R-FAO-02): four thematic (production and yield; food security and
 * diet affordability; bilateral trade and supplier concentration; environmental comparison) and two
 * cross-theme (cereal production, trade exposure, and food security; temperature anomaly and crop
 * yield under D-117).
 */
export const GALLERY_EXAMPLES: readonly GalleryExampleSpec[] = [
  {
    id: 'production-and-yield',
    kind: 'thematic',
    domains: ['QCL'],
    bilateralDomains: [],
    inputs: [
      { seriesId: 'faostat.qcl.56.5510', expectedProvenance: 'faostat', roleKey: 'production' },
      { seriesId: 'faostat.qcl.56.5312', expectedProvenance: 'faostat', roleKey: 'areaHarvested' },
      { seriesId: 'faostat.qcl.56.5412', expectedProvenance: 'faostat', roleKey: 'publishedYield' },
      {
        seriesId: 'derived.share_of_world.qcl.56.5510',
        expectedProvenance: 'derived',
        expectedMethodId: 'share_of_world',
        roleKey: 'shareOfWorld',
      },
    ],
    usesBilateralTrade: false,
    tradeItemCode: null,
    requiresD117Alignment: false,
    buildTarget: ({ releaseId }) => ({
      ...DEFAULT_VIEW,
      module: 'agriculture',
      release: releaseId,
      indicator: 'faostat.qcl.56.5412',
    }),
  },
  {
    id: 'food-security-diet-affordability',
    kind: 'thematic',
    domains: ['FS', 'CAHD'],
    bilateralDomains: [],
    inputs: [
      { seriesId: 'faostat.fs.210041.6121', expectedProvenance: 'faostat', roleKey: 'pou' },
      { seriesId: 'faostat.fs.210401.6121', expectedProvenance: 'faostat', roleKey: 'fiesSevere' },
      { seriesId: 'faostat.cahd.70040.6226', expectedProvenance: 'faostat', roleKey: 'dietCost' },
      { seriesId: 'faostat.cahd.7005.6121', expectedProvenance: 'faostat', roleKey: 'dietUnaffordability' },
    ],
    usesBilateralTrade: false,
    tradeItemCode: null,
    requiresD117Alignment: false,
    buildTarget: ({ releaseId }) => ({
      ...DEFAULT_VIEW,
      module: 'food-security',
      release: releaseId,
      indicator: 'faostat.cahd.70040.6226',
    }),
  },
  {
    id: 'bilateral-trade-supplier-concentration',
    kind: 'thematic',
    domains: ['TCL', 'FBS', 'TM'],
    bilateralDomains: ['TM'],
    inputs: [
      { seriesId: 'faostat.tcl.15.5610', expectedProvenance: 'faostat', roleKey: 'importQuantity' },
      { seriesId: 'faostat.tcl.15.5622', expectedProvenance: 'faostat', roleKey: 'importValue' },
      {
        seriesId: 'derived.trade_balance.tcl.15.quantity',
        expectedProvenance: 'derived',
        expectedMethodId: 'trade_balance',
        roleKey: 'tradeBalance',
      },
      {
        seriesId: 'derived.import_dependency.fbs.2511',
        expectedProvenance: 'derived',
        expectedMethodId: 'fbs_import_dependency',
        roleKey: 'importDependency',
      },
    ],
    usesBilateralTrade: true,
    tradeItemCode: '15',
    requiresD117Alignment: false,
    buildTarget: ({ releaseId, tradeReporter, hasBilateralTrade }) => ({
      ...DEFAULT_VIEW,
      module: 'trade',
      release: releaseId,
      geography: hasBilateralTrade ? tradeReporter : null,
      indicator: 'faostat.tcl.15.5610',
    }),
  },
  {
    id: 'environmental-comparison',
    kind: 'thematic',
    domains: ['RL', 'SDGB', 'GT', 'LC'],
    bilateralDomains: [],
    inputs: [
      { seriesId: 'faostat.rl.6690.5110', expectedProvenance: 'faostat', roleKey: 'irrigation' },
      { seriesId: 'faostat.sdgb.24027-_T.6121', expectedProvenance: 'faostat', roleKey: 'waterStress' },
      { seriesId: 'faostat.gt.6996.723113.source-3050', expectedProvenance: 'faostat', roleKey: 'farmGateEmissions' },
      { seriesId: 'faostat.gt.6518.723113.source-3050', expectedProvenance: 'faostat', roleKey: 'agrifoodEmissions' },
      { seriesId: 'faostat.lc.6974.5007', expectedProvenance: 'faostat', roleKey: 'landCoverModis' },
    ],
    usesBilateralTrade: false,
    tradeItemCode: null,
    requiresD117Alignment: false,
    buildTarget: ({ releaseId }) => ({
      ...DEFAULT_VIEW,
      module: 'compare',
      release: releaseId,
      indicator: 'faostat.rl.6690.5110',
      splitMap: {
        indicator: 'faostat.sdgb.24027-_T.6121',
        linked: true,
        period: null,
        geography: null,
        camera: null,
      },
      preset: 'irrigation-water-stress',
    }),
  },
  {
    id: 'cereal-production-trade-food-security',
    kind: 'cross_theme',
    domains: ['QCL', 'TCL', 'FBS', 'FS', 'TM'],
    bilateralDomains: ['TM'],
    inputs: [
      { seriesId: 'faostat.qcl.15.5510', expectedProvenance: 'faostat', roleKey: 'wheatProduction' },
      { seriesId: 'faostat.qcl.56.5412', expectedProvenance: 'faostat', roleKey: 'publishedYield' },
      { seriesId: 'faostat.tcl.15.5610', expectedProvenance: 'faostat', roleKey: 'importQuantity' },
      {
        seriesId: 'derived.import_dependency.fbs.2511',
        expectedProvenance: 'derived',
        expectedMethodId: 'fbs_import_dependency',
        roleKey: 'importDependency',
      },
      { seriesId: 'faostat.fs.210041.6121', expectedProvenance: 'faostat', roleKey: 'pou' },
      { seriesId: 'faostat.fs.210401.6121', expectedProvenance: 'faostat', roleKey: 'fiesSevere' },
    ],
    usesBilateralTrade: true,
    tradeItemCode: '15',
    requiresD117Alignment: false,
    buildTarget: ({ releaseId, geography }) => ({
      ...DEFAULT_VIEW,
      module: 'compare',
      release: releaseId,
      geography,
      commodity: '15',
      story: 'production-trade-food-security',
    }),
  },
  {
    id: 'temperature-anomaly-crop-yield',
    kind: 'cross_theme',
    domains: ['ET', 'QCL'],
    bilateralDomains: [],
    inputs: [
      { seriesId: 'faostat.et.7020.7271', expectedProvenance: 'faostat', roleKey: 'temperatureChange' },
      { seriesId: 'faostat.qcl.56.5412', expectedProvenance: 'faostat', roleKey: 'publishedYield' },
    ],
    usesBilateralTrade: false,
    tradeItemCode: null,
    requiresD117Alignment: true,
    buildTarget: ({ releaseId }) => ({
      ...DEFAULT_VIEW,
      module: 'compare',
      release: releaseId,
      scatter: {
        x: 'faostat.et.7020.7271',
        y: 'faostat.qcl.56.5412',
        alignment: 'yield_temperature',
      },
    }),
  },
];

export interface GalleryContext {
  releaseId: string;
  seriesById: ReadonlyMap<string, Series>;
  sourceById: ReadonlyMap<string, SourceRelease>;
  derivedBySeriesId: ReadonlyMap<string, DerivedIndicator>;
  geographies: readonly Geography[];
  periods: readonly Period[];
  domains: DomainInventory | null;
  tradeItems: readonly { item_code: string; reporters: number; rows: number }[];
  /** Optional bilateral reporter geo_id resolved from `index/trade/15.json`. */
  tradeReporter?: string | null;
  /** Optional preferred country geo_id (defaults via `pickGalleryGeography`). */
  geography?: string | null;
}

export interface EvaluatedGalleryInput {
  spec: GalleryInputSpec;
  series: Series | null;
  present: boolean;
  provenanceClass: Series['provenance_class'];
  /** Publisher name when `provenanceClass === 'supplementary'`. */
  publisher: string | null;
  /** Derived method id when `provenanceClass === 'derived'`. */
  methodId: string | null;
  experimental: boolean;
  provenanceMatches: boolean;
}

export interface EvaluatedGalleryDomain {
  code: string;
  name: string;
  availability: DomainAvailability | 'unknown';
  reason: LocalisedText | null;
  ownerActions: readonly number[];
  officialUrl: string | null;
  isBilateralOnly: boolean;
}

export interface D117AlignmentAudit {
  strictRejectedReason: ScatterPeriodRejection | null;
  optInAllowed: boolean;
}

export type GalleryExampleStatus = 'ready' | 'partial_bilateral_absent' | 'blocked';

export interface EvaluatedGalleryExample {
  spec: GalleryExampleSpec;
  status: GalleryExampleStatus;
  inputs: readonly EvaluatedGalleryInput[];
  domains: readonly EvaluatedGalleryDomain[];
  missingSeriesIds: readonly string[];
  /** Non-bilateral domains that are not `in_agrinexus` (blocks execution). */
  blockedDomains: readonly EvaluatedGalleryDomain[];
  /** True when bilateral trade shards for `tradeItemCode` are present in the release. */
  bilateralAvailable: boolean;
  /** Bilateral TM domain entry from `catalogue/domains.json` when applicable. */
  bilateralDomain: EvaluatedGalleryDomain | null;
  /** D-117 period-alignment check for the cross-theme temperature–yield example. */
  d117Audit: D117AlignmentAudit | null;
  /** Validated target view state pinned to `r=<releaseId>`, or null when blocked. */
  targetState: ViewState | null;
  /** Canonical hash URL built with `serialiseHash` (always carries `r=<releaseId>`), or null when blocked. */
  targetHash: string | null;
}

const PREFERRED_COUNTRIES = ['m49:854', 'm49:818', 'm49:384'] as const;

/** Pick a representative country from the loaded release without hardcoding country-specific claims. */
export function pickGalleryGeography(geographies: readonly Geography[]): string | null {
  const byId = new Set(geographies.filter((g) => g.geo_type === 'country').map((g) => g.geo_id));
  for (const candidate of PREFERRED_COUNTRIES) {
    if (byId.has(candidate)) return candidate;
  }
  return geographies.find((g) => g.geo_type === 'country')?.geo_id ?? null;
}

/** Pick a representative bilateral reporter from the loaded trade index. */
export function pickGalleryTradeReporter(reporters: readonly string[]): string | null {
  const set = new Set(reporters);
  for (const candidate of PREFERRED_COUNTRIES) {
    if (set.has(candidate)) return candidate;
  }
  return reporters[0] ?? null;
}

function publisherForSeries(series: Series, sourceById: ReadonlyMap<string, SourceRelease>): string | null {
  if (series.provenance_class !== 'supplementary') return null;
  for (const src of sourceById.values()) {
    if (series.source_id && src.source_id === series.source_id) return src.publisher;
  }
  return series.source_id ?? null;
}

function resolveDomain(
  code: string,
  domainsByCode: ReadonlyMap<string, DomainEntry>,
  isBilateralOnly: boolean,
): EvaluatedGalleryDomain {
  const entry = domainsByCode.get(code.toUpperCase());
  if (!entry) {
    return {
      code,
      name: code,
      availability: 'unknown',
      reason: null,
      ownerActions: [],
      officialUrl: null,
      isBilateralOnly,
    };
  }
  return {
    code: entry.code,
    name: entry.name,
    availability: entry.availability,
    reason: entry.reason ?? null,
    ownerActions: entry.owner_actions,
    officialUrl: entry.official_url,
    isBilateralOnly,
  };
}

/**
 * Validate one gallery example against the loaded release catalogue (`series.json`, `domains.json`,
 * and `manifest.trade`). Never returns a broken link when required inputs are missing or blocked.
 */
export function evaluateGalleryExample(
  spec: GalleryExampleSpec,
  ctx: GalleryContext,
): EvaluatedGalleryExample {
  const domainsByCode = new Map<string, DomainEntry>();
  for (const d of ctx.domains?.domains ?? []) {
    domainsByCode.set(d.code.toUpperCase(), d);
  }
  const bilateralSet = new Set(spec.bilateralDomains.map((d) => d.toUpperCase()));

  const inputs: EvaluatedGalleryInput[] = spec.inputs.map((inp) => {
    const series = ctx.seriesById.get(inp.seriesId) ?? null;
    if (!series) {
      return {
        spec: inp,
        series: null,
        present: false,
        provenanceClass: inp.expectedProvenance,
        publisher: null,
        methodId: inp.expectedMethodId ?? null,
        experimental: false,
        provenanceMatches: false,
      };
    }
    const derived = ctx.derivedBySeriesId.get(series.series_id);
    const methodId = derived?.method_id ?? series.derived_method_id ?? null;
    const provenanceMatches =
      series.provenance_class === inp.expectedProvenance &&
      (!inp.expectedMethodId || methodId === inp.expectedMethodId);
    return {
      spec: inp,
      series,
      present: true,
      provenanceClass: series.provenance_class,
      publisher: publisherForSeries(series, ctx.sourceById),
      methodId,
      experimental: series.status === 'experimental',
      provenanceMatches,
    };
  });

  const domains: EvaluatedGalleryDomain[] = spec.domains.map((code) =>
    resolveDomain(code, domainsByCode, bilateralSet.has(code.toUpperCase())),
  );

  const missingSeriesIds = inputs.filter((i) => !i.present).map((i) => i.spec.seriesId);
  const blockedDomains = domains.filter(
    (d) =>
      !d.isBilateralOnly &&
      (d.availability === 'restricted_or_pending' || d.availability === 'at_source_not_integrated'),
  );

  const bilateralAvailable =
    spec.usesBilateralTrade && spec.tradeItemCode !== null
      ? ctx.tradeItems.some((t) => t.item_code === spec.tradeItemCode && t.rows > 0)
      : false;
  const bilateralDomain = domains.find((d) => d.isBilateralOnly) ?? null;

  let d117Audit: D117AlignmentAudit | null = null;
  if (spec.requiresD117Alignment) {
    const xSeries = ctx.seriesById.get('faostat.et.7020.7271') ?? null;
    const ySeries = ctx.seriesById.get('faostat.qcl.56.5412') ?? null;
    if (xSeries && ySeries) {
      // Find a meteorological-year and calendar-year pair ending in the same year (D-117).
      const metByEndYear = new Map<string, Period>();
      for (const p of ctx.periods) {
        if (p.frequency === 'annual' && p.calendar === 'meteorological_year') {
          metByEndYear.set(p.end.slice(0, 4), p);
        }
      }
      let metPeriod: Period | null = null;
      let calPeriod: Period | null = null;
      for (const p of ctx.periods) {
        if (p.frequency === 'annual' && p.calendar === 'gregorian') {
          const matchedMet = metByEndYear.get(p.end.slice(0, 4));
          if (matchedMet) {
            metPeriod = matchedMet;
            calPeriod = p;
          }
        }
      }
      if (metPeriod && calPeriod) {
        const strict = checkScatterPeriodPair(metPeriod, calPeriod, xSeries, ySeries, 'strict');
        const optIn = checkScatterPeriodPair(metPeriod, calPeriod, xSeries, ySeries, 'yield_temperature');
        d117Audit = {
          strictRejectedReason: strict,
          optInAllowed: optIn === null,
        };
      } else {
        d117Audit = { strictRejectedReason: 'no_common_period', optInAllowed: false };
      }
    } else {
      d117Audit = { strictRejectedReason: null, optInAllowed: false };
    }
  }

  const d117Blocked = spec.requiresD117Alignment && (!d117Audit?.optInAllowed || d117Audit.strictRejectedReason === null);
  let status: GalleryExampleStatus;
  if (missingSeriesIds.length > 0 || blockedDomains.length > 0 || d117Blocked) {
    status = 'blocked';
  } else if (spec.usesBilateralTrade && !bilateralAvailable) {
    status = 'partial_bilateral_absent';
  } else {
    status = 'ready';
  }

  const geography = ctx.geography ?? pickGalleryGeography(ctx.geographies);
  const tradeReporter = ctx.tradeReporter ?? geography;
  const targetState =
    status === 'blocked'
      ? null
      : spec.buildTarget({
          releaseId: ctx.releaseId,
          geography,
          tradeReporter,
          hasBilateralTrade: bilateralAvailable,
        });
  const targetHash = targetState ? serialiseHash(targetState) : null;

  return {
    spec,
    status,
    inputs,
    domains,
    missingSeriesIds,
    blockedDomains,
    bilateralAvailable,
    bilateralDomain,
    d117Audit,
    targetState,
    targetHash,
  };
}

/** All gallery examples that reference `seriesId` (for cross-links from `#/catalogue/<series_id>`). */
export function examplesForSeries(seriesId: string): GalleryExampleSpec[] {
  return GALLERY_EXAMPLES.filter((ex) => ex.inputs.some((i) => i.seriesId === seriesId));
}
