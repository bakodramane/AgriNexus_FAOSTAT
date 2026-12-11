// Data client (R-REL-03): holds one loaded release, keeps the last good release when a reload fails,
// and loads series observations through one bounded shard cache. Framework-free; React bindings are
// in ./react.tsx.
import { loadChecks, type ReleaseChecks } from './checks';
import type { Observation } from '@/core';
import { type LoadedGeometry, loadGeometry } from './geometry';
import { type LoadedRelease, loadRelease } from './release';
import { DEFAULT_LIMITS, type ShardCacheLimits, ShardCache, shardsFor } from './shards';
import { DataError, type DataErrorCode, defaultFetcher, type Fetcher, isAbort } from './verified';

export type ReleaseState =
  | { status: 'loading'; release: null; error: null }
  | { status: 'ready'; release: LoadedRelease; error: null }
  /** The reload failed: the previous release stays in use and the error is reported. */
  | { status: 'stale'; release: LoadedRelease; error: DataErrorCode }
  | { status: 'error'; release: null; error: DataErrorCode };

export interface DataClientOptions {
  fetcher?: Fetcher;
  limits?: ShardCacheLimits;
}

export class DataClient {
  private state: ReleaseState = { status: 'loading', release: null, error: null };
  private cache: ShardCache | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly fetcher: Fetcher;
  private readonly limits: ShardCacheLimits;
  private loadSeq = 0;
  private geometryFor: { key: string; promise: Promise<LoadedGeometry | null> } | null = null;
  private checksFor: { key: string; promise: Promise<ReleaseChecks> } | null = null;

  constructor(
    readonly base: string,
    options: DataClientOptions = {},
  ) {
    this.fetcher = options.fetcher ?? defaultFetcher;
    this.limits = options.limits ?? DEFAULT_LIMITS;
  }

  getState = (): ReleaseState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: ReleaseState): void {
    this.state = next;
    for (const l of this.listeners) l();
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

  /** Shard requests sent so far (diagnostics and tests). */
  get shardRequests(): number {
    return this.cache?.requests ?? 0;
  }
}
