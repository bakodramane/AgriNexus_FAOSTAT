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

export type {
  BoundaryCollection,
  BoundaryFeature,
  BoundaryGeometry,
  BoundaryTreatment,
  PolygonCoords,
  Position,
} from './boundary';
export { NUMERIC_STATUSES, SCHEMA_FAMILY_VERSION, SHARD_COLUMNS } from './constants';
export { boundQualifiersByRow, type BoundQualifiers, expandShardRow, ShardRowError } from './shard';
export { decodeBoundaryTopology, TOPOLOGY_OBJECT, TopologyError } from './topology';
