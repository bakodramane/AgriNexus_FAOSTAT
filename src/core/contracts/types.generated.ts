// GENERATED FILE: do not edit. Source: schemas/*.schema.json.
// Regenerate with `npm run schemas:types`; `npm test` fails if this file is stale.

/**
 * Source, domain, and edition, for example faostat:QCL:2025-12-31.
 */
export type SourceReleaseId = string;
export type HttpsUrl = string;
export type Sha256 = string;
/**
 * Row identifier in docs/LICENCE_REGISTER.md, for example L-01.
 */
export type LicenceId = string;
export type PermissionStatus = "cleared" | "pending" | "restricted";
/**
 * AgriNexus release identifier.
 */
export type ReleaseId = string;
/**
 * A geography with its source codes (R-DATA-05, R-DATA-07). Aggregates are never mapped onto country polygons (R-STAT-05).
 */
export type Geography = {
  geo_id: GeoId;
  /**
   * @minItems 1
   */
  source_codes: [
    {
      namespace: "faostat_area" | "m49" | "iso3" | "unicef" | "natural_earth";
      code: string;
    },
    ...{
      namespace: "faostat_area" | "m49" | "iso3" | "unicef" | "natural_earth";
      code: string;
    }[]
  ];
  iso3: string | null;
  m49: string | null;
  label: LocalisedText;
  geo_type: "country" | "territory" | "aggregate" | "historical" | "custom";
  valid_from: IsoDate | null;
  valid_to: IsoDate | null;
  parent_geo_ids: GeoId[];
  successor_geo_ids: GeoId[];
  boundary: {
    boundary_id: string;
    vintage: string;
  } | null;
  mapping_status: "mapped" | "no_geometry" | "disputed" | "not_mappable_aggregate" | "historical";
};
/**
 * Stable geography identifier: namespace and code, for example m49:854 or fao:5000.
 */
export type GeoId = string;
export type IsoDate = string;
/**
 * A reference period (R-DATA-05). Multi-year periods stay multi-year; annual values never match rolling estimates by label (R-CMP-02).
 */
export type Period = {
  period_id: PeriodId;
  start: IsoDate;
  end: IsoDate;
  frequency: "annual" | "monthly" | "multi_year" | "census_round" | "survey";
  label: LocalisedText;
  reference_year_policy:
    "calendar_year" | "end_year" | "mid_year" | "start_year" | "survey_fieldwork" | "not_applicable";
  /**
   * Length of a multi-year window; null otherwise.
   */
  window_years: number | null;
  calendar: "gregorian" | "meteorological_year" | "split_year" | "crop_season";
  season: {
    name: LocalisedText;
    /**
     * @minItems 1
     * @maxItems 12
     */
    months:
      | [number]
      | [number, number]
      | [number, number, number]
      | [number, number, number, number]
      | [number, number, number, number, number]
      | [number, number, number, number, number, number]
      | [number, number, number, number, number, number, number]
      | [number, number, number, number, number, number, number, number]
      | [number, number, number, number, number, number, number, number, number]
      | [number, number, number, number, number, number, number, number, number, number]
      | [number, number, number, number, number, number, number, number, number, number, number]
      | [number, number, number, number, number, number, number, number, number, number, number, number];
  } | null;
};
/**
 * Period identifier, for example 2024, 2023-2025, 2021-10, or census-2010.
 */
export type PeriodId = string;
/**
 * A statistical series (R-DATA-05). Derived series name their method; supplementary series name their source (R-BRAND-06).
 */
export type Series = {
  series_id: SeriesId;
  provenance_class: ProvenanceClass;
  source_id: string | null;
  domain: string | null;
  item: {
    code: string;
    label: LocalisedText;
    /**
     * Item classification, for example faostat_item_cpc.
     */
    taxonomy: string;
  };
  element: {
    code: string;
    label: LocalisedText;
  } | null;
  label: LocalisedText;
  definition: LocalisedText;
  unit: Unit;
  /**
   * Other units the value may be shown in (M2-03, R-DATA-11): a stored value times factor is the value in that unit. Derived from the units register (same base, exact factor), for display only; shards and exports keep the published value and unit. Optional (from 1.4.0).
   */
  display_units?: {
    code: string;
    label: LocalisedText;
    factor: number;
  }[];
  denominator: LocalisedText | null;
  dimensions: {
    name: string;
    /**
     * @minItems 1
     */
    values: [string, ...string[]];
  }[];
  /**
   * @minItems 1
   */
  allowed_geo_types: [
    "country" | "territory" | "aggregate" | "historical" | "custom",
    ...("country" | "territory" | "aggregate" | "historical" | "custom")[]
  ];
  period_frequency: "annual" | "monthly" | "multi_year" | "census_round" | "survey";
  /**
   * Rates are never summed; prefer publisher aggregates (R-DATA-12).
   */
  aggregation_rule: "sum" | "weighted_mean" | "publisher_aggregates_only" | "none";
  map_eligible: boolean;
  rank_eligible: boolean;
  comparable_series_ids: SeriesId[];
  uncertainty_type: UncertaintyType | null;
  /**
   * Source reference climatology (R-STAT-03). String and null values remain readable for older releases.
   */
  baseline?: ClimateBaseline | string | null;
  emissions_scope?: EmissionsScope;
  gwp_basis?: GwpBasis;
  display_precision: number;
  citation: string;
  licence_id: LicenceId;
  permission_status: PermissionStatus;
  derived_method_id: string | null;
  status: "stable" | "experimental" | "deprecated";
  /**
   * Groups of the indicator picker (config/themes.yaml) with their labels and register position. Since 1.7.0; absent in older releases.
   */
  themes?: {
    id: string;
    label: LocalisedText;
    /**
     * Position in the theme register; the picker lists themes in this order.
     */
    order: number;
  }[];
  /**
   * Legend classes of the fixed scale over every period, computed by the release builder (pipeline/src/agrinexus/breaks.py, the same rule as src/core/statistics/breaks.ts) so the default map can be drawn from the newest shard (M3-01, ADR 0005). From the numbers of mapped areas only (countries, territories, historical areas); absent when the series has none. Since 1.8.0; absent in older releases.
   */
  fixed_classes?: {
    /**
     * The rule; the app uses the classes only for a method it implements.
     */
    method: string;
    /**
     * Classes of a sequential scale.
     */
    max_classes: number;
    /**
     * Classes on each side of the neutral class of a diverging scale.
     */
    diverging_arm_classes: number;
    /**
     * Ascending thresholds; class i holds values from breaks[i-1] (included) to breaks[i] (excluded).
     */
    breaks: number[];
    min: number;
    max: number;
    /**
     * The values lie on both sides of zero, so the classes are zero-centred.
     */
    diverging: boolean;
    /**
     * How many observations set the classes.
     */
    values: number;
  };
};
/**
 * Stable series identifier, for example faostat.qcl.1717.5510 or derived.yield_recomputed.56.
 */
export type SeriesId = string;
/**
 * R-BRAND-06: published FAOSTAT, a named supplementary source, or derived by AgriNexus.
 */
export type ProvenanceClass = "faostat" | "supplementary" | "derived";
/**
 * Confidence intervals and model uncertainty bounds are not interchangeable (R-STAT-01).
 */
export type UncertaintyType = "confidence_interval" | "model_bounds" | "standard_error" | "coefficient_of_variation";
/**
 * Documented boundary of a farm-gate or agrifood-system emissions total.
 */
export type EmissionsScope = "farm_gate" | "agrifood_systems";
/**
 * IPCC assessment basis of the global warming potentials used to report CO2 equivalents.
 */
export type GwpBasis = "AR4" | "AR5" | "AR6";
/**
 * One value of one series (R-DATA-05, R-DATA-10).
 */
export type Observation = ValueFields & {
  series_id: SeriesId;
  geo_id: GeoId;
  period_id: PeriodId;
  dimensions: {
    [k: string]: string | undefined;
  };
  source_release_id: SourceReleaseId;
  lower_bound: number | null;
  upper_bound: number | null;
  uncertainty: {
    type: UncertaintyType;
    level: number | null;
  } | null;
  /**
   * Censored bounds (1.5.0, M2-04): a published bound such as <0.5 has no number, so its side of lower_bound or upper_bound is null and its comparator and bound are kept here. Optional; null or absent when no bound is censored.
   */
  bound_qualifiers?: {
    lower: Qualifier | null;
    upper: Qualifier | null;
  } | null;
  source_row_ref: string | null;
  transformation_id: string | null;
  /**
   * The source row's Note cell as published (1.10.0, M3-04). Absent when the row has none.
   */
  source_note?: string;
};
/**
 * Value semantics shared by observations and trade observations (R-DATA-10). raw_value keeps the published string.
 */
export type ValueFields = {
  raw_value: string | null;
  numeric_value: number | null;
  status: ObservationStatus;
  qualifier: Qualifier | null;
  flags: Flag[];
};
/**
 * Value status (R-DATA-10). A true zero is status observed with numeric_value 0; missing is never zero.
 */
export type ObservationStatus =
  | "observed"
  | "estimated"
  | "imputed"
  | "modelled"
  | "provisional"
  | "censored"
  | "suppressed"
  | "missing"
  | "not_applicable";
export type Comparator = "<" | "<=" | ">" | ">=";
/**
 * Publisher flag or observation-status code, kept as published (for example A, E, X, Q, RA).
 */
export type Flag = string;
/**
 * A national trade total or a bilateral flow, always from the reporter's perspective (R-DATA-05, R-STAT-02).
 */
export type TradeObservation = ValueFields & {
  record_type: "total" | "bilateral";
  reporter_geo_id: GeoId;
  partner_geo_id: GeoId | null;
  period_id: PeriodId;
  commodity_id: string;
  direction: "import" | "export";
  measure: "quantity" | "value";
  unit: Unit;
  source_release_id: SourceReleaseId;
  original_codes: {
    reporter_code: string;
    partner_code: string | null;
    item_code: string;
    element_code: string;
  };
};
/**
 * Date the FAOSTAT datasets_E.json catalogue was pinned.
 */
export type IsoDate1 = string;
export type DomainEntry = {
  code: string;
  name: string;
  group: string;
  topic: string;
  fao_date: IsoDate;
  official_url: HttpsUrl;
  bulk_url: HttpsUrl;
  file_size: string;
  file_rows: number | null;
  availability: DomainAvailability;
  reason: LocalisedText | null;
  owner_actions: number[];
  decisions: string[];
  series_count: number;
  themes: string[];
  licence_ids: LicenceId[];
  experimental: boolean;
  roadmap: DomainRoadmap;
};
/**
 * Exactly three availability states (R-FAO-01): in AgriNexus, at source (not yet integrated), or restricted/pending verification.
 */
export type DomainAvailability = "in_agrinexus" | "at_source_not_integrated" | "restricted_or_pending";
export type RoadmapPriority = "integrated" | "high" | "medium" | "low" | "deferred";
export type Rows = [
  GeoId,
  PeriodId,
  string | null,
  number | null,
  ObservationStatus,
  Comparator | null,
  number | null,
  Flag[],
  number | null,
  number | null,
  UncertaintyType | null,
  number | null,
  { [k: string]: string },
  SourceReleaseId,
  string | null,
  string | null,
][];
/**
 * Censored bounds of the rows (1.5.0, M2-04), one entry per censored side: [row index, side, comparator, bound]. The row's lower_bound or upper_bound cell is null for that side. Optional; absent when no bound is censored.
 */
export type BoundQualifiers = [number, 'lower' | 'upper', Comparator, number][];
/**
 * Publisher notes on rows (1.10.0, M3-04), one entry per row that has one: [row index, note]. The note is the source file's Note cell as published, for example TCL's "Estimated data using trading partners database". Optional; absent when no row has a note.
 */
export type Notes = [number, string][];
export type TradeRows = [
  GeoId,
  string,
  PeriodId,
  string,
  'import' | 'export',
  'quantity' | 'value',
  string,
  string | null,
  number | null,
  ObservationStatus,
  Comparator | null,
  number | null,
  Flag[],
][];

export interface AgriNexusContracts {
  SourceRelease?: SourceRelease;
  Geography?: Geography;
  Period?: Period;
  Series?: Series;
  Observation?: Observation;
  TradeObservation?: TradeObservation;
  DerivedIndicator?: DerivedIndicator;
  DomainInventory?: DomainInventory;
  Geometry?: Geometry;
  ReleaseManifest?: ReleaseManifest;
  ValidationReport?: ValidationReport;
  ReleasePointer?: ReleasePointer;
  SeriesIndex?: SeriesIndex;
  LatestIndex?: LatestIndex;
  TradeIndex?: TradeIndex;
  TradeRegions?: TradeRegions;
  Shard?: Shard;
  AreaLatest?: AreaLatest;
  TradeShard?: TradeShard;
}
/**
 * One version of one source dataset as retrieved (R-DATA-02, R-DATA-05). Built from the fetch receipt.
 */
export interface SourceRelease {
  source_release_id: SourceReleaseId;
  source_id: string;
  publisher: string;
  /**
   * Publisher domain code, for example QCL; null for sources without domains.
   */
  domain: string | null;
  source_url: HttpsUrl;
  /**
   * Publisher's edition or last-update date.
   */
  edition: string;
  retrieval_utc: string;
  checksum: {
    algorithm: "sha256";
    value: Sha256;
  };
  bytes: number;
  etag: string | null;
  licence_id: LicenceId;
  /**
   * Licence name, for example CC BY 4.0.
   */
  licence: string;
  citation: string;
  permission_status: PermissionStatus;
  methodology_url: HttpsUrl | null;
  release_id: ReleaseId;
}
/**
 * Text in English and French; both are required (R-UX-07).
 */
export interface LocalisedText {
  en: string;
  fr: string;
}
/**
 * Unit of a value. multiplier converts stored numbers to the base unit (1000 for '1000 t' stored as thousands).
 */
export interface Unit {
  code: string;
  label: LocalisedText;
  multiplier: number;
}
/**
 * Identity, inclusive year range, and provider of the source reference climatology.
 */
export interface ClimateBaseline {
  id: string;
  period: string;
  provider: string;
}
/**
 * Censoring qualifier: the published string <2.5 becomes comparator < and bound 2.5.
 */
export interface Qualifier {
  comparator: Comparator;
  bound: number;
}
/**
 * Method record for a series derived by AgriNexus (R-DATA-05, R-BRAND-06).
 */
export interface DerivedIndicator {
  method_id: string;
  method_version: string;
  output_series_id: SeriesId;
  label: LocalisedText;
  formula: string;
  /**
   * @minItems 1
   */
  inputs: [
    {
      role: string;
      series_id: SeriesId;
      source_release_id: SourceReleaseId;
    },
    ...{
      role: string;
      series_id: SeriesId;
      source_release_id: SourceReleaseId;
    }[]
  ];
  unit_conversions: {
    from_unit: string;
    to_unit: string;
    factor: number;
  }[];
  denominator: LocalisedText | null;
  /**
   * @minItems 1
   */
  validity_checks: [string, ...string[]];
  assumptions: LocalisedText[];
  status: "stable" | "experimental" | "deprecated";
}
/**
 * Live FAOSTAT domain inventory pinned to the fetched datasets_E.json catalogue (1.16.0, M5-06; R-FAO-01, R-FAO-05). Lists every live FAOSTAT domain with its AgriNexus availability state, owner-action/decision caveats, and proposed owner-editable coverage roadmap, plus supplementary non-FAOSTAT sources. Never implies complete FAOSTAT coverage.
 */
export interface DomainInventory {
  schema_family_version: string;
  release_id: ReleaseId;
  synthetic: boolean;
  catalogue_date: IsoDate1;
  catalogue_url: HttpsUrl;
  catalogue_sha256: Sha256;
  /**
   * Coverage roadmap priorities are owner-editable proposals, never computed scores (R-FAO-05).
   */
  roadmap_status: "proposed";
  non_faostat_note: LocalisedText1;
  counts: DomainCounts;
  domains: DomainEntry[];
  supplementary_sources: SupplementarySourceNote[];
}
/**
 * Text in English and French; both are required (R-UX-07).
 */
export interface LocalisedText1 {
  en: string;
  fr: string;
}
export interface DomainCounts {
  total_live: number;
  in_agrinexus: number;
  at_source_not_integrated: number;
  restricted_or_pending: number;
}
export interface DomainRoadmap {
  priority: RoadmapPriority;
  proposed: true;
  reasons: DomainRoadmapReasons;
}
export interface DomainRoadmapReasons {
  demand: LocalisedText;
  coverage: LocalisedText;
  quality: LocalisedText;
  relevance: LocalisedText;
  licence: LocalisedText;
  size: LocalisedText;
}
export interface SupplementarySourceNote {
  source_id: string;
  name: LocalisedText;
  availability: DomainAvailability;
  licence_id: LicenceId;
  official_url: HttpsUrl;
  reason: LocalisedText;
  owner_actions: number[];
  decisions: string[];
}
/**
 * A boundary file and its mapping to geographies (R-DATA-05, R-STAT-05). In a release, catalogue/geometries.json lists these records and each boundary file is either a GeoJSON FeatureCollection whose features carry id = feature_id and properties geo_id and treatment, or (format topojson, from 1.3.0) a TopoJSON Topology with one object, boundaries, a GeometryCollection whose geometries carry the same id and properties.
 */
export interface Geometry {
  geometry_id: string;
  source_url: HttpsUrl;
  boundary_vintage: string;
  resolution: "1:10m" | "1:50m" | "1:110m";
  format: "topojson" | "geojson";
  checksum: Sha256;
  licence_id: LicenceId;
  attribution: LocalisedText;
  disclaimer: LocalisedText;
  /**
   * @minItems 1
   */
  feature_mapping: [
    {
      feature_id: string;
      geo_id: GeoId | null;
      treatment: "value" | "disputed_no_value" | "no_data";
    },
    ...{
      feature_id: string;
      geo_id: GeoId | null;
      treatment: "value" | "disputed_no_value" | "no_data";
    }[]
  ];
  /**
   * Caution notes on polygons whose extent differs from the area they show (R-STAT-05).
   */
  notes?: {
    geo_id: GeoId;
    text: LocalisedText;
  }[];
}
/**
 * Manifest of one immutable data release, releases/<release_id>/manifest.json (R-REL-01). Every file the app may read is listed with its hash and size; nothing outside this list belongs to the release. The same shape also describes the release entry, <release_id>/entry.json (1.9.0, ADR 0006): scope "entry", with every file except the shards, whose hashes are in the per-series indexes.
 */
export interface ReleaseManifest {
  schema_family_version: string;
  release_id: ReleaseId;
  /**
   * True for fixture releases. Synthetic releases never enter a production build (R-REL-05).
   */
  synthetic: boolean;
  /**
   * 1.9.0 (ADR 0006). "complete": manifest.json, listing every file of the release. "entry": entry.json, listing every file except the shards; each series' shard files and hashes are in index/series/<series_id, lower case>.json, which the entry lists. Absent in releases built before 1.9.0, which are complete.
   */
  scope?: "complete" | "entry";
  title: LocalisedText;
  disclaimer: LocalisedText2;
  build: {
    built_at: string;
    source_date_epoch: number | null;
    repository_commit: string | null;
    pipeline_version: string;
  };
  upstreams: {
    name: string;
    repository: HttpsUrl;
    commit: string;
  }[];
  /**
   * @minItems 1
   */
  sources: [
    {
      source_release_id: SourceReleaseId;
      domain: string | null;
      edition: string;
      retrieval_utc: string;
      licence_id: LicenceId;
      permission_status: PermissionStatus;
      checksum: Sha256;
    },
    ...{
      source_release_id: SourceReleaseId;
      domain: string | null;
      edition: string;
      retrieval_utc: string;
      licence_id: LicenceId;
      permission_status: PermissionStatus;
      checksum: Sha256;
    }[]
  ];
  /**
   * @minItems 1
   */
  licences: [
    {
      licence_id: LicenceId;
      licence: string;
      permission_status: PermissionStatus;
    },
    ...{
      licence_id: LicenceId;
      licence: string;
      permission_status: PermissionStatus;
    }[]
  ];
  counts: {
    series: number;
    geographies: number;
    periods: number;
    observations: number;
    by_status: {
      [k: string]: number | undefined;
    };
    /**
     * Bilateral trade rows in the trade shards (1.10.0, M3-04). Absent in releases without trade.
     */
    trade_observations?: number;
  };
  validation: {
    /**
     * Path relative to the release directory; no parent segments.
     */
    path: string;
    errors: number;
    warnings: number;
  };
  coverage: {
    series_id: SeriesId;
    geographies: number;
    periods: number;
    observations: number;
    first_period: PeriodId | null;
    last_period: PeriodId | null;
  }[];
  /**
   * Every file of the release (complete scope) or every file but the shards (entry scope). Trade shards (1.10.0) have kind shard and schema trade-shard, so the entry leaves them out too; the trade indexes pin them.
   *
   * @minItems 1
   */
  files: [Items, ...Items[]];
  shards: {
    shard_id: string;
    /**
     * Path relative to the release directory; no parent segments.
     */
    path: string;
    series_id: SeriesId;
    period_start: IsoDate;
    period_end: IsoDate;
    rows: number;
  }[];
  /**
   * 1.10.0 (M3-04): the commodities of the bilateral trade shards, each with its index. Absent in releases without trade.
   */
  trade?: {
    commodity_id: string;
    item_code: string;
    index: string;
    reporters: number;
    partitions: number;
    rows: number;
    /**
     * 1.11.0 (M3-08): the commodity's regional sums (TradeRegions), pinned in `files` like the index. Absent when the release has none.
     */
    regions?: string;
    /**
     * 1.12.0 (M3-09): the FAOSTAT food-balance group (FBS) the traded item stands for, the traded items that share it, and the series of the release that describe it (P-TR-07, OV-20). For an item with no group, `group_code` is null and `note` says why. Absent when the release has no food-balance series.
     */
    food_balance?: {
      group_code: string | null;
      items: string[];
      series: {
        [k: string]: string | undefined;
      };
      note: LocalisedText | null;
    };
    /**
     * 1.13.0 (M3-10): how the traded item relates to production (QCL element 5510) for the crop thread (R-PROF-03). `same`: the release publishes production under the item's own FAOSTAT code (`items` holds it). `related`: reviewed production items of other commodities the release carries, with a `note` on how they differ. `none`: no production series to read beside it; `note` says why when the gap was reviewed.
     */
    production?: {
      relation: "same" | "related" | "none";
      items: string[];
      note: LocalisedText | null;
    };
  }[];
}
/**
 * Text in English and French; both are required (R-UX-07).
 */
export interface LocalisedText2 {
  en: string;
  fr: string;
}
export interface Items {
  /**
   * Path relative to the release directory; no parent segments.
   */
  path: string;
  kind: "catalogue" | "shard" | "report" | "geometry" | "index";
  schema:
    | "series"
    | "geography"
    | "period"
    | "source-release"
    | "shard"
    | "derived-indicator"
    | "validation-report"
    | "geometry"
    | "geojson"
    | "topojson"
    | "release-manifest"
    | "series-index"
    | "latest-index"
    | "area-latest"
    | "trade-shard"
    | "trade-index"
    | "trade-regions"
    | "domain-inventory";
  sha256: Sha256;
  bytes: number;
}
/**
 * releases/<release_id>/validation.json. A release with any error is not written.
 */
export interface ValidationReport {
  release_id: ReleaseId;
  synthetic: boolean;
  errors: {
    code: string;
    message: string;
    count: number;
    /**
     * @maxItems 10
     */
    examples:
      | []
      | [string]
      | [string, string]
      | [string, string, string]
      | [string, string, string, string]
      | [string, string, string, string, string]
      | [string, string, string, string, string, string]
      | [string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string];
  }[];
  warnings: {
    code: string;
    message: string;
    count: number;
    /**
     * @maxItems 10
     */
    examples:
      | []
      | [string]
      | [string, string]
      | [string, string, string]
      | [string, string, string, string]
      | [string, string, string, string, string]
      | [string, string, string, string, string, string]
      | [string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string];
  }[];
  /**
   * Rows deliberately not used (for example items without a series definition); informational.
   */
  skipped: {
    code: string;
    message: string;
    count: number;
    /**
     * @maxItems 10
     */
    examples:
      | []
      | [string]
      | [string, string]
      | [string, string, string]
      | [string, string, string, string]
      | [string, string, string, string, string]
      | [string, string, string, string, string, string]
      | [string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string];
  }[];
  /**
   * Seeded stratified sample of published observations re-read from the source file by an independent reader (R-GATE). Real releases only.
   */
  reconciliation?: {
    method: string;
    seed: number;
    /**
     * Published observations the sample was drawn from.
     */
    population: number;
    sample_size: number;
    strata: {
      stratum: string;
      population: number;
      sampled: number;
    }[];
    /**
     * @minItems 1
     */
    checked_fields: [string, ...string[]];
    mismatches: number;
    /**
     * @maxItems 10
     */
    examples:
      | []
      | [string]
      | [string, string]
      | [string, string, string]
      | [string, string, string, string]
      | [string, string, string, string, string]
      | [string, string, string, string, string, string]
      | [string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string];
  };
  /**
   * Every derived observation recomputed from the published input observations by an independent implementation (1.6.0, M2-06). Present when the release has derived series.
   */
  derived_check?: {
    method: string;
    series: number;
    /**
     * Derived observations recomputed (all of them).
     */
    checked: number;
    mismatches: number;
    /**
     * @maxItems 10
     */
    examples:
      | []
      | [string]
      | [string, string]
      | [string, string, string]
      | [string, string, string, string]
      | [string, string, string, string, string]
      | [string, string, string, string, string, string]
      | [string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string];
  };
  trade_reconciliation?: Reconciliation;
  /**
   * 1.10.0 (M3-04): identified partner sums (TM) against reported totals (TCL) for each reporter, commodity, year, and flow, after Food Trade Navigator's reconcile report. A total is never a sum of partners; this is descriptive (R-STAT-02). `rules` gives the distribution with self-pairs excluded from the identified sum (AgriNexus) and included (Food Trade Navigator), so that the two can be compared.
   */
  trade_coverage?: {
    method: string;
    totals_source_release_id: SourceReleaseId;
    matrix_source_release_id: SourceReleaseId;
    first_year: number;
    /**
     * @minItems 1
     */
    rules: [
      {
        rule: string;
        counts: {
          tcl_country_rows: number;
          tcl_null_or_nonpositive: number;
          positive_tcl_without_identified_tm: number;
          matched_positive_tcl: number;
          below_90: number;
          from_90_to_100: number;
          above_100: number;
          tm_keys_without_tcl_country_row: number;
        };
        median_coverage_pct: number | null;
      },
      ...{
        rule: string;
        counts: {
          tcl_country_rows: number;
          tcl_null_or_nonpositive: number;
          positive_tcl_without_identified_tm: number;
          matched_positive_tcl: number;
          below_90: number;
          from_90_to_100: number;
          above_100: number;
          tm_keys_without_tcl_country_row: number;
        };
        median_coverage_pct: number | null;
      }[]
    ];
    self_pair_rows: number;
    /**
     * Rows with a historical or special partner, outside the identified sum.
     */
    other_partner_rows: number;
    /**
     * @maxItems 120
     */
    examples: {
      key: string;
      identified: number | null;
      total: number | null;
      total_flags: Flag[];
      coverage_pct: number | null;
    }[];
  };
}
/**
 * 1.10.0 (M3-04): the same check for bilateral trade rows, a seeded stratified sample re-read from the TM data file by a reader of its own.
 */
export interface Reconciliation {
  method: string;
  seed: number;
  /**
   * Published observations the sample was drawn from.
   */
  population: number;
  sample_size: number;
  strata: {
    stratum: string;
    population: number;
    sampled: number;
  }[];
  /**
   * @minItems 1
   */
  checked_fields: [string, ...string[]];
  mismatches: number;
  /**
   * @maxItems 10
   */
  examples:
    | []
    | [string]
    | [string, string]
    | [string, string, string]
    | [string, string, string, string]
    | [string, string, string, string, string]
    | [string, string, string, string, string, string]
    | [string, string, string, string, string, string, string]
    | [string, string, string, string, string, string, string, string]
    | [string, string, string, string, string, string, string, string, string]
    | [string, string, string, string, string, string, string, string, string, string];
}
/**
 * releases/current.json: names the release the app loads. The app reads the release entry at <release_id>/entry.json when the pointer names one (1.9.0, ADR 0006), and otherwise the manifest at <release_id>/manifest.json, and checks its hash before trusting it (R-REL-01, R-REL-03).
 */
export interface ReleasePointer {
  schema_family_version: string;
  release_id: ReleaseId;
  synthetic: boolean;
  /**
   * Path relative to the releases directory.
   */
  manifest: string;
  manifest_sha256: Sha256;
  /**
   * Path of the release entry relative to the releases directory (1.9.0). Optional; with it, entry_sha256 is required.
   */
  entry?: string;
  entry_sha256?: Sha256;
}
/**
 * index/series/<series_id, lower case>.json (1.9.0, ADR 0006): the shard files of one series with their hashes and sizes. The release entry pins it; the app checks each shard against it before parsing.
 */
export interface SeriesIndex {
  schema_family_version: string;
  release_id: ReleaseId;
  synthetic: boolean;
  series_id: SeriesId;
  /**
   * @minItems 1
   */
  files: [Items, ...Items[]];
}
/**
 * index/latest.json (1.9.0, ADR 0006): the per-area latest-value files, each with its hash and size. The release entry pins it. An area that is not listed has no observation in the release.
 */
export interface LatestIndex {
  schema_family_version: string;
  release_id: ReleaseId;
  synthetic: boolean;
  areas: {
    geo_id: GeoId;
    /**
     * Path relative to the release directory; no parent segments.
     */
    path: string;
    sha256: Sha256;
    bytes: number;
  }[];
}
/**
 * index/trade/<item code>.json (1.10.0, M3-04): one commodity's bilateral trade shards, one per reporter and decade, with their hashes and sizes. The release entry pins it; a reader checks each trade shard against it before parsing.
 */
export interface TradeIndex {
  schema_family_version: string;
  release_id: ReleaseId;
  synthetic: boolean;
  commodity_id: string;
  item_code: string;
  source_release_id: SourceReleaseId;
  /**
   * @minItems 1
   */
  files: [
    {
      path: string;
      reporter_geo_id: GeoId;
      period_start: IsoDate;
      period_end: IsoDate;
      rows: number;
      sha256: Sha256;
      bytes: number;
    },
    ...{
      path: string;
      reporter_geo_id: GeoId;
      period_start: IsoDate;
      period_end: IsoDate;
      rows: number;
      sha256: Sha256;
      bytes: number;
    }[]
  ];
}
/**
 * index/trade/<item code>-regions.json (1.11.0, M3-08): one commodity's bilateral trade summed by the five main UN M49 regions, from the reporter's perspective only (P-TR-09). Each flow row sums the numeric values that reporters in one region declare with partners in another (or the same) region; self-pairs, missing values, historical partners, and areas with no region are left out and counted. Each total row sums the reported national totals (TCL) of the region's countries. Descriptive: no figure here replaces a reported value.
 */
export interface TradeRegions {
  schema_family_version: string;
  release_id: ReleaseId;
  synthetic: boolean;
  commodity_id: string;
  item_code: string;
  source_release_id: SourceReleaseId;
  /**
   * The release of the national totals (TCL); null when the release has none.
   */
  totals_source_release_id: SourceReleaseId | null;
  method: string;
  /**
   * @minItems 1
   */
  regions: [
    {
      code: string;
      label: LocalisedText;
    },
    ...{
      code: string;
      label: LocalisedText;
    }[]
  ];
  flows: {
    period_id: PeriodId;
    direction: "import" | "export";
    measure: "quantity" | "value";
    reporter_region: string;
    partner_region: string;
    value: number;
    /**
     * Reporters in the reporter region with at least one row in this sum.
     */
    reporters: number;
    /**
     * Rows in this sum with a negative value; shares are not meaningful when any is.
     */
    negative_rows: number;
  }[];
  totals: {
    period_id: PeriodId;
    direction: "import" | "export";
    measure: "quantity" | "value";
    region: string;
    /**
     * Sum of the numeric national totals of the region's countries; null when none has one (or the release has no totals).
     */
    value: number | null;
    /**
     * Countries whose numeric national total is in the sum.
     */
    reporters: number;
    /**
     * Reporters in the region with at least one row in this year's flow sums (any partner region).
     */
    matrix_reporters: number;
  }[];
  excluded: {
    self_pair_rows: number;
    missing_value_rows: number;
    historical_partner_rows: number;
    no_region_rows: number;
    no_region_geo_ids: GeoId[];
  };
}
/**
 * Observations of one series in one period range (R-REL-04), in compact row form. Each row expands to one Observation (observation.schema.json) using the series_id and the column names.
 */
export interface Shard {
  shard_id: string;
  release_id: ReleaseId;
  synthetic: boolean;
  series_id: SeriesId;
  period_start: IsoDate;
  period_end: IsoDate;
  columns: [
    "geo_id",
    "period_id",
    "raw_value",
    "numeric_value",
    "status",
    "comparator",
    "bound",
    "flags",
    "lower_bound",
    "upper_bound",
    "uncertainty_type",
    "uncertainty_level",
    "dimensions",
    "source_release_id",
    "source_row_ref",
    "transformation_id"
  ];
  rows: Rows;
  bound_qualifiers?: BoundQualifiers;
  notes?: Notes;
}
/**
 * index/latest/<area>.json (1.9.0, ADR 0006; fixed dimensions added in 1.15.0, M5-02): for one area, the latest observation of each series, in shard row form with every column. series_ids[i] names the series of rows[i]. Each row is the one the app's rule picks from all of the series' shards: dimensions equal to the series' single-valued fixed dimensions (empty when the series has none; series with multi-valued dimensions are excluded); latest period start, then latest end; the first in shard order on a tie. Series without an observation of the area are absent.
 */
export interface AreaLatest {
  schema_family_version: string;
  release_id: ReleaseId;
  synthetic: boolean;
  geo_id: GeoId;
  columns: [
    "geo_id",
    "period_id",
    "raw_value",
    "numeric_value",
    "status",
    "comparator",
    "bound",
    "flags",
    "lower_bound",
    "upper_bound",
    "uncertainty_type",
    "uncertainty_level",
    "dimensions",
    "source_release_id",
    "source_row_ref",
    "transformation_id"
  ];
  series_ids: SeriesId[];
  rows: Rows;
  bound_qualifiers?: BoundQualifiers;
  notes?: Notes;
}
/**
 * Bilateral trade rows of one commodity, one reporter, and the periods starting in one decade (1.10.0, M3-04, R-REL-04), in compact row form. Each row expands to one TradeObservation (trade-observation.schema.json) with record_type bilateral, the reporter, commodity, source release, and reporter and item codes from the shard, and the rest from the row; the row's unit column is a code, expanded from the shard's `units`. Rows are always from the reporter's perspective: an import row is what the reporter says it imported from the partner.
 */
export interface TradeShard {
  schema_family_version: string;
  shard_id: string;
  release_id: ReleaseId;
  synthetic: boolean;
  record_type: "bilateral";
  commodity_id: string;
  item_code: string;
  reporter_geo_id: GeoId;
  reporter_code: string;
  source_release_id: SourceReleaseId;
  period_start: IsoDate;
  period_end: IsoDate;
  /**
   * The unit records the rows name by code.
   */
  units: {
    [k: string]: Unit | undefined;
  };
  columns: [
    "partner_geo_id",
    "partner_code",
    "period_id",
    "element_code",
    "direction",
    "measure",
    "unit",
    "raw_value",
    "numeric_value",
    "status",
    "comparator",
    "bound",
    "flags"
  ];
  rows: TradeRows;
}
