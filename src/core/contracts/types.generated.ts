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
   * Baseline or scope that limits comparison, for example 1951-1980 (R-STAT-03).
   */
  baseline: string | null;
  display_precision: number;
  citation: string;
  licence_id: LicenceId;
  permission_status: PermissionStatus;
  derived_method_id: string | null;
  status: "stable" | "experimental" | "deprecated";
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
  source_row_ref: string | null;
  transformation_id: string | null;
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

export interface AgriNexusContracts {
  SourceRelease?: SourceRelease;
  Geography?: Geography;
  Period?: Period;
  Series?: Series;
  Observation?: Observation;
  TradeObservation?: TradeObservation;
  DerivedIndicator?: DerivedIndicator;
  Geometry?: Geometry;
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
 * A boundary file and its mapping to geographies (R-DATA-05, R-STAT-05).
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
}
