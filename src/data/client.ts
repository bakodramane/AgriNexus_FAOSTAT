// Data client (R-REL-03): holds one loaded release, keeps the last good release when a reload fails,
// and loads series observations through one bounded shard cache. Framework-free; React bindings are
// in ./react.tsx.
import { loadChecks, type ReleaseChecks } from './checks';
import type { Observation, TradeIndex, TradeObservation, TradeRegions } from '@/core';
import { type LoadedGeometry, loadGeometry } from './geometry';
import { type AreaFile, hasLatestIndex, loadAreaLatest, loadLatestIndex } from './indexes';
import { loadCatalogueExtras, type LoadedRelease, loadRelease } from './release';
import { DEFAULT_LIMITS, type ShardCacheLimits, ShardCache, shardsFor } from './shards';
import { loadTradeIndex, loadTradeRegions, loadTradeShard, reporterFiles, type TradeFile } from './trade';
import { DataError, type DataErrorCode, defaultFetcher, type Fetcher, isAbort } from './verified';

export type ReleaseState =
  | { status: 'loading'; release: null; error: null }
  | { status: 'ready'; release: LoadedRelease; error: null }
  /** The reload failed: the previous release stays in use and the error is reported. */
  | { status: 'stale'; release: LoadedRelease; error: DataErrorCode }
  | { status: 'error'; release: null; error: DataErrorCode };

export type CatalogueExtrasState =
  | { status: 'idle'; error: null }
  | { status: 'loading'; error: null }
  | { status: 'ready'; error: null }
  | { status: 'failed'; error: DataErrorCode };

export interface DataClientOptions {
  fetcher?: Fetcher;
  limits?: ShardCacheLimits;
}

/** One reporter's bilateral rows of a commodity for one decade, with every file of that reporter. */
export interface TradeRowsResult {
  /** The reporter's trade files of the commodity, oldest first; empty when it reports no partner rows. */
  files: TradeFile[];
  /** The file read: the one covering the year asked for, or the newest; null when none covers it. */
  file: TradeFile | null;
  rows: TradeObservation[];
}

export class DataClient {
  private state: ReleaseState = { status: 'loading', release: null, error: null };
  private catalogueExtrasState: CatalogueExtrasState = { status: 'idle', error: null };
  private cache: ShardCache | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly fetcher: Fetcher;
  private readonly limits: ShardCacheLimits;
  private loadSeq = 0;
  private geometryFor: { key: string; promise: Promise<LoadedGeometry | null> } | null = null;
  private checksFor: { key: string; promise: Promise<ReleaseChecks> } | null = null;
  private latestIndexFor: { key: string; promise: Promise<ReadonlyMap<string, AreaFile>> } | null = null;
  private catalogueExtrasFor: { key: string; promise: Promise<CatalogueExtrasState> } | null = null;
  /** Per-area latest values of the current release, most recent last; bounded (they are small). */
  private areaLatest = new Map<string, Promise<ReadonlyMap<string, Observation>>>();
  private static readonly MAX_AREAS = 24;
  /** Trade indexes and shards of the current release, most recent last; bounded (M3-07). */
  private tradeIndexes = new Map<string, Promise<TradeIndex>>();
  private tradeShards = new Map<string, Promise<TradeObservation[]>>();
  private tradeRegionDocs = new Map<string, Promise<TradeRegions>>();
  private static readonly MAX_TRADE_SHARDS = 16;

  constructor(
    readonly base: string,
    options: DataClientOptions = {},
  ) {
    this.fetcher = options.fetcher ?? defaultFetcher;
    this.limits = options.limits ?? DEFAULT_LIMITS;
  }

  getState = (): ReleaseState => this.state;

  getCatalogueExtrasState = (): CatalogueExtrasState => this.catalogueExtrasState;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private notify(): void {
    for (const l of this.listeners) l();
  }

  private set(next: ReleaseState): void {
    this.state = next;
    this.notify();
  }

  private setCatalogueExtras(next: CatalogueExtrasState): void {
    if (this.catalogueExtrasState.status === next.status && this.catalogueExtrasState.error === next.error) return;
    this.catalogueExtrasState = next;
    this.notify();
  }

  private started: Promise<ReleaseState> | null = null;

  /**
   * Start the first load once, however many times it is called: the entry point calls it before the
   * first render (R-PERF: the pointer request then overlaps the first render), and the provider again.
   */
  start(): Promise<ReleaseState> {
    this.started ??= this.load();
    return this.started;
  }

  /** Load (or reload) the current release. Never throws; the outcome is in the state. */
  async load(signal?: AbortSignal): Promise<ReleaseState> {
    const seq = ++this.loadSeq;
    const previous = this.state.release;
    if (!previous) this.set({ status: 'loading', release: null, error: null });
    try {
      const release = await loadRelease(this.base, this.fetcher, signal);
      if (seq !== this.loadSeq) return this.state; // a newer load superseded this one
      if (!previous || previous.pointer.manifest_sha256 !== release.pointer.manifest_sha256) {
        this.cache = new ShardCache(release, this.fetcher, this.limits);
        this.catalogueExtrasFor = null;
        this.catalogueExtrasState = release.catalogueExtrasLoaded
          ? { status: 'ready', error: null }
          : { status: 'idle', error: null };
        this.areaLatest = new Map();
        this.tradeIndexes = new Map();
        this.tradeShards = new Map();
        this.tradeRegionDocs = new Map();
      }
      this.set({ status: 'ready', release, error: null });
    } catch (err) {
      if (seq !== this.loadSeq || isAbort(err)) return this.state;
      const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
      this.set(previous ? { status: 'stale', release: previous, error: code } : { status: 'error', release: null, error: code });
    }
    return this.state;
  }

  /**
   * Lazily fetch and verify optional catalogue extras (`domains.json`, `derived-indicators.json`)
   * once per loaded release, enriching the published `LoadedRelease` in place for subscribers.
   * Failures are recorded in `catalogueExtrasState` with their `DataErrorCode` (R-REL-01) and are
   * not cached, so a later retry calls `loadCatalogueExtras` again.
   */
  ensureCatalogueExtras(): Promise<CatalogueExtrasState> {
    const { release } = this.state;
    if (!release) return Promise.resolve(this.catalogueExtrasState);
    if (release.catalogueExtrasLoaded) {
      this.setCatalogueExtras({ status: 'ready', error: null });
      return Promise.resolve(this.catalogueExtrasState);
    }
    const key = release.pointer.manifest_sha256;
    if (this.catalogueExtrasFor?.key === key) return this.catalogueExtrasFor.promise;
    const cache: RequestCache = this.catalogueExtrasState.status === 'failed' ? 'reload' : 'default';
    this.setCatalogueExtras({ status: 'loading', error: null });
    const promise = loadCatalogueExtras(release, this.fetcher, undefined, cache)
      .then(({ domains, derivedIndicators }) => {
        const current = this.state.release;
        if (!current || current.pointer.manifest_sha256 !== key) return this.catalogueExtrasState;
        const enriched: LoadedRelease = {
          ...current,
          domains,
          derivedIndicators,
          derivedBySeriesId: new Map(derivedIndicators.map((d) => [d.output_series_id, d])),
          catalogueExtrasLoaded: true,
        };
        this.catalogueExtrasState = { status: 'ready', error: null };
        if (this.state.status === 'ready') {
          this.set({ status: 'ready', release: enriched, error: null });
        } else if (this.state.status === 'stale') {
          this.set({ status: 'stale', release: enriched, error: this.state.error });
        } else {
          this.notify();
        }
        return this.catalogueExtrasState;
      })
      .catch((err: unknown) => {
        if (this.catalogueExtrasFor?.key === key) this.catalogueExtrasFor = null;
        if (isAbort(err) || this.state.release?.pointer.manifest_sha256 !== key) {
          return this.catalogueExtrasState;
        }
        const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
        this.setCatalogueExtras({ status: 'failed', error: code });
        return this.catalogueExtrasState;
      });
    this.catalogueExtrasFor = { key, promise };
    return promise;
  }

  /**
   * Observations of one series, optionally limited to periods starting within [from, to] (ISO dates).
   * Rejects with DataError 'not_in_release' for a series the release lacks, and 'aborted' on abort.
   *
   * With `onNewest`, the newest shard is fetched first, on its own, and handed over as soon as it
   * arrives (R-PERF: the first map needs only the latest year); the older shards follow together,
   * once `beforeOlder` (if given) resolves, so they do not compete with what the first map needs.
   * The promise still resolves with every observation, oldest shard first.
   */
  async series(
    seriesId: string,
    options: {
      from?: string;
      to?: string;
      signal?: AbortSignal;
      onNewest?: (observations: Observation[]) => void;
      beforeOlder?: () => Promise<void>;
    } = {},
  ): Promise<Observation[]> {
    const { release } = this.state;
    if (!release || !this.cache) throw new DataError('not_in_release', 'no release is loaded');
    const cache = this.cache;
    const entries = shardsFor(release, seriesId, options.from, options.to);
    const newest = entries.at(-1);
    if (options.onNewest && newest && entries.length > 1) {
      const first = await cache.get(newest, options.signal);
      options.onNewest(first);
      await options.beforeOlder?.();
      const older = await Promise.all(entries.slice(0, -1).map((e) => cache.get(e, options.signal)));
      return [...older.flat(), ...first];
    }
    const parts = await Promise.all(entries.map((e) => cache.get(e, options.signal)));
    return parts.flat();
  }

  /**
   * The release's boundaries (loaded once per release, on first use), or null when it has none. A
   * failed or aborted load is not cached, so the next map retries.
   */
  geometry(signal?: AbortSignal): Promise<LoadedGeometry | null> {
    const { release } = this.state;
    if (!release) return Promise.reject(new DataError('not_in_release', 'no release is loaded'));
    const key = release.pointer.manifest_sha256;
    if (this.geometryFor?.key === key) return this.geometryFor.promise;
    // One shared load: it is not tied to the caller's signal, so one unmounting map cannot cancel it.
    const promise = loadGeometry(release, this.fetcher).catch((err: unknown) => {
      if (this.geometryFor?.promise === promise) this.geometryFor = null;
      throw err;
    });
    this.geometryFor = { key, promise };
    if (!signal) return promise;
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(new DataError('aborted', 'geometry request aborted'));
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
      promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
    });
  }

  /** The release's quality checks (validation.json), read once per release on first use. */
  checks(signal?: AbortSignal): Promise<ReleaseChecks> {
    const { release } = this.state;
    if (!release) return Promise.reject(new DataError('not_in_release', 'no release is loaded'));
    const key = release.pointer.manifest_sha256;
    if (this.checksFor?.key !== key) {
      const promise = loadChecks(release, this.fetcher).catch((err: unknown) => {
        if (this.checksFor?.promise === promise) this.checksFor = null;
        throw err;
      });
      this.checksFor = { key, promise };
    }
    const promise = this.checksFor.promise;
    if (!signal) return promise;
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(new DataError('aborted', 'checks request aborted'));
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
      promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
    });
  }

  /**
   * The latest observation of each series for one area (contracts 1.9.0, ADR 0006), by series id; a
   * series without an observation of the area is absent. Resolves to null when the release has no
   * latest index (built before 1.9.0): the caller then reads shards. One small file per area, pinned by
   * the latest index, which is read once per release.
   */
  async latest(geoId: string, signal?: AbortSignal): Promise<ReadonlyMap<string, Observation> | null> {
    const { release } = this.state;
    if (!release) throw new DataError('not_in_release', 'no release is loaded');
    if (!hasLatestIndex(release)) return null;
    const key = release.pointer.manifest_sha256;
    if (this.latestIndexFor?.key !== key) {
      const promise = loadLatestIndex(release, this.fetcher).catch((err: unknown) => {
        if (this.latestIndexFor?.promise === promise) this.latestIndexFor = null;
        throw err;
      });
      this.latestIndexFor = { key, promise };
    }
    const index = await withSignal(this.latestIndexFor.promise, signal, 'latest index');
    const file = index.get(geoId);
    if (!file) return new Map(); // no observation of the area in the release
    let area = this.areaLatest.get(geoId);
    if (area) {
      this.areaLatest.delete(geoId); // refresh recency
    } else {
      const loading = loadAreaLatest(release, this.fetcher, geoId, file).catch((err: unknown) => {
        if (this.areaLatest.get(geoId) === loading) this.areaLatest.delete(geoId);
        throw err;
      });
      area = loading;
    }
    this.areaLatest.set(geoId, area);
    while (this.areaLatest.size > DataClient.MAX_AREAS) this.areaLatest.delete(this.areaLatest.keys().next().value as string);
    return withSignal(area, signal, `latest values of ${geoId}`);
  }

  /**
   * One reporter's bilateral trade rows of a commodity (contracts 1.10.0, M3-07): the decade file that
   * covers `year`, or the newest file when `year` is null. The commodity's index is read once per
   * release; each shard is checked against it. Rejects with 'not_in_release' when the release has no
   * trade files for the commodity.
   */
  async trade(itemCode: string, reporterGeoId: string, year: number | null, signal?: AbortSignal): Promise<TradeRowsResult> {
    const { release } = this.state;
    if (!release) throw new DataError('not_in_release', 'no release is loaded');
    let index = this.tradeIndexes.get(itemCode);
    if (!index) {
      const loading = loadTradeIndex(release, this.fetcher, itemCode).catch((err: unknown) => {
        if (this.tradeIndexes.get(itemCode) === loading) this.tradeIndexes.delete(itemCode);
        throw err;
      });
      index = loading;
      this.tradeIndexes.set(itemCode, index);
    }
    const loaded = await withSignal(index, signal, `trade index of ${itemCode}`);
    const files = reporterFiles(loaded, reporterGeoId);
    const file =
      year === null
        ? (files.at(-1) ?? null)
        : (files.find((f) => Number(f.period_start.slice(0, 4)) <= year && year <= Number(f.period_end.slice(0, 4))) ?? null);
    if (!file) return { files, file: null, rows: [] };
    let rows = this.tradeShards.get(file.path);
    if (rows) {
      this.tradeShards.delete(file.path); // refresh recency
    } else {
      const loading = loadTradeShard(release, this.fetcher, loaded, file).catch((err: unknown) => {
        if (this.tradeShards.get(file.path) === loading) this.tradeShards.delete(file.path);
        throw err;
      });
      rows = loading;
    }
    this.tradeShards.set(file.path, rows);
    while (this.tradeShards.size > DataClient.MAX_TRADE_SHARDS) this.tradeShards.delete(this.tradeShards.keys().next().value as string);
    return { files, file, rows: await withSignal(rows, signal, `trade rows of ${file.path}`) };
  }

  /**
   * One commodity's bilateral trade summed by M49 region (contracts 1.11.0, M3-08), read once per release.
   * Rejects with 'not_in_release' when the release has no regional sums for it.
   */
  async tradeRegions(itemCode: string, signal?: AbortSignal): Promise<TradeRegions> {
    const { release } = this.state;
    if (!release) throw new DataError('not_in_release', 'no release is loaded');
    let doc = this.tradeRegionDocs.get(itemCode);
    if (!doc) {
      const loading = loadTradeRegions(release, this.fetcher, itemCode).catch((err: unknown) => {
        if (this.tradeRegionDocs.get(itemCode) === loading) this.tradeRegionDocs.delete(itemCode);
        throw err;
      });
      doc = loading;
      this.tradeRegionDocs.set(itemCode, doc);
    }
    return withSignal(doc, signal, `regional trade of ${itemCode}`);
  }

  /** Shard requests sent so far (diagnostics and tests). */
  get shardRequests(): number {
    return this.cache?.requests ?? 0;
  }
}

/** A shared load that one caller's abort must not cancel: the caller stops waiting, the load goes on. */
function withSignal<T>(promise: Promise<T>, signal: AbortSignal | undefined, what: string): Promise<T> {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new DataError('aborted', `${what} request aborted`));
    if (signal.aborted) return onAbort();
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}
