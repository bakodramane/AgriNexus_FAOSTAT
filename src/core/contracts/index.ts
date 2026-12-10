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
  ReleaseManifest,
  ReleasePointer,
  Series,
  SeriesId,
  Shard,
  SourceRelease,
  SourceReleaseId,
  TradeObservation,
  UncertaintyType,
  Unit,
  ValidationReport,
  ValueFields,
} from './types.generated';

/** Version of the schema family in schemas/ (semantic versioning; see schemas/README.md). */
export const SCHEMA_FAMILY_VERSION = '1.1.0';

/** Statuses that carry a numeric value. All others have numeric_value null: missing is not zero. */
export const NUMERIC_STATUSES = ['observed', 'estimated', 'imputed', 'modelled', 'provisional'] as const;

/** Column order of shard rows (schemas/shard.schema.json `columns`). Readers check it before decoding. */
export const SHARD_COLUMNS = [
  'geo_id',
  'period_id',
  'raw_value',
  'numeric_value',
  'status',
  'comparator',
  'bound',
  'flags',
  'lower_bound',
  'upper_bound',
  'uncertainty_type',
  'uncertainty_level',
  'dimensions',
  'source_release_id',
  'source_row_ref',
  'transformation_id',
] as const;
