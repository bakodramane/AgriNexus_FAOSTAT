// Data contracts (R-DATA-05). Types are generated from schemas/*.schema.json; see schemas/README.md.
export type {
  AreaLatest,
  Comparator,
  DerivedIndicator,
  Flag,
  GeoId,
  Geography,
  Geometry,
  LatestIndex,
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
  SeriesIndex,
  Shard,
  SourceRelease,
  SourceReleaseId,
  TradeIndex,
  TradeObservation,
  TradeRegions,
  TradeShard,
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
export { isFixedDimensionLatestVersion, NUMERIC_STATUSES, SCHEMA_FAMILY_VERSION, SHARD_COLUMNS, TRADE_SHARD_COLUMNS } from './constants';
export { boundQualifiersByRow, type BoundQualifiers, expandShardRow, notesByRow, ShardRowError } from './shard';
export { expandTradeRow } from './trade';
export { decodeBoundaryTopology, TOPOLOGY_OBJECT, TopologyError } from './topology';
