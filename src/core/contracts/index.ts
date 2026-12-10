// Data contracts (R-DATA-05). Types are generated from schemas/*.schema.json; see schemas/README.md.
export type {
  Comparator,
  DerivedIndicator,
  Flag,
  GeoId,
  Geography,
  Geometry,
  LocalisedText,
  Observation,
  ObservationStatus,
  Period,
  PeriodId,
  ProvenanceClass,
  Qualifier,
  Series,
  SeriesId,
  SourceRelease,
  SourceReleaseId,
  TradeObservation,
  UncertaintyType,
  Unit,
  ValueFields,
} from './types.generated';

/** Version of the schema family in schemas/ (semantic versioning; see schemas/README.md). */
export const SCHEMA_FAMILY_VERSION = '1.0.0';

/** Statuses that carry a numeric value. All others have numeric_value null: missing is not zero. */
export const NUMERIC_STATUSES = ['observed', 'estimated', 'imputed', 'modelled', 'provisional'] as const;
