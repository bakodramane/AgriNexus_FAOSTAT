// Public surface of src/data: release loading, verified fetching, the shard cache, and React hooks.
export { type CatalogueExtrasState, DataClient, type DataClientOptions, type ReleaseState, type TradeRowsResult } from './client';
export { regionItems, reporterFiles, type TradeFile, tradeItems } from './trade';
export { asOfDates, type AsOf, CATALOGUE_FILES, loadCatalogueExtras, type LoadedRelease, loadRelease } from './release';
export { DEFAULT_LIMITS, earlierShards, type EarlierShards, ShardCache, type ShardCacheLimits, type ShardEntry, shardsFor } from './shards';
export { DataError, type DataErrorCode, defaultFetcher, type Fetcher, isAbort } from './verified';
export { checkBoundary, checkGeometries, GEOMETRY_CATALOGUE, type LoadedGeometry, loadGeometry } from './geometry';
export { checksFrom, type ReleaseChecks } from './checks';
export { hasFixedDimensionLatestIndex, hasLatestIndex, isIndexed, LATEST_INDEX, seriesIndexPath } from './indexes';
export {
  type ChecksResult,
  DataProvider,
  type GeometryResult,
  type LatestValue,
  type SeriesResult,
  useCatalogueExtras,
  useDataClient,
  useGeometry,
  useLatestValues,
  useReleaseChecks,
  useReleaseState,
  useSeries,
  type TradeRegionsResult,
  type TradeResult,
  useTradeRegions,
  useTradeRows,
} from './react';

/** Where the app finds releases: <base>data/ (served by the deploy step; dev serves releases/). */
export const dataBaseUrl = (appBase: string): string => `${appBase.endsWith('/') ? appBase : `${appBase}/`}data/`;
