// Data client (R-REL-03): holds one loaded release, keeps the last good release when a reload fails,
// and loads series observations through one bounded shard cache. Framework-free; React bindings are
// in ./react.tsx.
import type { Observation } from '@/core';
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
   */
  async series(seriesId: string, options: { from?: string; to?: string; signal?: AbortSignal } = {}): Promise<Observation[]> {
    const { release } = this.state;
    if (!release || !this.cache) throw new DataError('not_in_release', 'no release is loaded');
    const cache = this.cache;
    const entries = shardsFor(release, seriesId, options.from, options.to);
    const parts = await Promise.all(entries.map((e) => cache.get(e, options.signal)));
    return parts.flat();
  }

  /** Shard requests sent so far (diagnostics and tests). */
  get shardRequests(): number {
    return this.cache?.requests ?? 0;
  }
}
