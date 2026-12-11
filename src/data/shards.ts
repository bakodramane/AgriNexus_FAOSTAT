// Shard cache (R-REL-04, R-UX-05, R-PERF). Ported from AgriClimate Explorer
// frontend/src/data/loader.ts (ChunkCache) at 91c7983: bounded LRU, request de-duplication, and
// cancellation. Changes over upstream:
// - every shard is hash-checked against the manifest and its rows are checked value by value;
// - the cache is bounded by rows as well as by shard count;
// - aborting stops the network request once no caller still wants it (upstream only stopped
//   waiting, so abandoned downloads kept running);
// - a failed request is never cached, so a retry fetches again.
import { boundQualifiersByRow, expandShardRow, notesByRow, type Observation, ShardRowError } from '@/core';
import { checkShard } from './guards';
import { isIndexed, loadSeriesIndex } from './indexes';
import type { LoadedRelease } from './release';
import { DataError, type Expected, type Fetcher, fetchJson, isAbort, joinPath } from './verified';

export interface ShardEntry {
  shard_id: string;
  path: string;
  series_id: string;
  period_start: string;
  period_end: string;
  rows: number;
}

interface Inflight {
  promise: Promise<Observation[]>;
  controller: AbortController;
  waiters: number;
}

export interface ShardCacheLimits {
  maxShards: number;
  maxRows: number;
}

export const DEFAULT_LIMITS: ShardCacheLimits = { maxShards: 64, maxRows: 250_000 };

export class ShardCache {
  private readonly cache = new Map<string, Observation[]>();
  private readonly inflight = new Map<string, Inflight>();
  /** Series indexes (ADR 0006), one load per series; a failed load is not kept, so a retry refetches. */
  private readonly indexes = new Map<string, Promise<ReadonlyMap<string, Expected>>>();
  private rows = 0;
  /** Network requests started; for tests and diagnostics. */
  requests = 0;

  constructor(
    private readonly release: LoadedRelease,
    private readonly fetcher: Fetcher,
    private readonly limits: ShardCacheLimits = DEFAULT_LIMITS,
  ) {}

  get size(): number {
    return this.cache.size;
  }

  peek(shardId: string): Observation[] | undefined {
    return this.cache.get(shardId);
  }

  get(entry: ShardEntry, signal?: AbortSignal): Promise<Observation[]> {
    if (signal?.aborted) return Promise.reject(new DataError('aborted', `aborted: ${entry.shard_id}`));
    const hit = this.cache.get(entry.shard_id);
    if (hit) {
      this.cache.delete(entry.shard_id); // refresh recency
      this.cache.set(entry.shard_id, hit);
      return Promise.resolve(hit);
    }
    let flight = this.inflight.get(entry.shard_id);
    if (!flight) {
      const controller = new AbortController();
      const promise = this.fetchShard(entry, controller.signal).finally(() => {
        if (this.inflight.get(entry.shard_id)?.controller === controller) this.inflight.delete(entry.shard_id);
      });
      flight = { promise, controller, waiters: 0 };
      this.inflight.set(entry.shard_id, flight);
      promise.catch(() => undefined); // each waiter handles its own rejection
    }
    return this.wait(entry.shard_id, flight, signal);
  }

  private wait(id: string, flight: Inflight, signal?: AbortSignal): Promise<Observation[]> {
    flight.waiters += 1;
    return new Promise<Observation[]>((resolve, reject) => {
      let settled = false;
      const leave = () => {
        signal?.removeEventListener('abort', onAbort);
      };
      const onAbort = () => {
        if (settled) return;
        settled = true;
        leave();
        flight.waiters -= 1;
        if (flight.waiters === 0) {
          flight.controller.abort();
          if (this.inflight.get(id) === flight) this.inflight.delete(id);
        }
        reject(new DataError('aborted', `aborted: ${id}`));
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      flight.promise.then(
        (obs) => {
          if (settled) return;
          settled = true;
          leave();
          flight.waiters -= 1;
          resolve(obs);
        },
        (err: unknown) => {
          if (settled) return;
          settled = true;
          leave();
          flight.waiters -= 1;
          reject(err);
        },
      );
    });
  }

  /**
   * The size and hash a shard must have: from the file list of a complete manifest, or from its series
   * index when the release was loaded from its entry (ADR 0006). The index is requested at once and the
   * shard alongside it, so it adds no round trip; the shard is not parsed until both agree.
   */
  private expected(entry: ShardEntry): Expected | Promise<Expected> {
    const listed = this.release.fileByPath.get(entry.path);
    if (listed) return listed;
    if (!isIndexed(this.release)) throw new DataError('not_in_release', `${entry.path} is not listed in the manifest`);
    let index = this.indexes.get(entry.series_id);
    if (!index) {
      const loading = loadSeriesIndex(this.release, this.fetcher, entry.series_id).catch((err: unknown) => {
        if (this.indexes.get(entry.series_id) === loading) this.indexes.delete(entry.series_id);
        throw err;
      });
      index = loading;
      this.indexes.set(entry.series_id, index);
    }
    const pin = index.then((files) => {
      const found = files.get(entry.path);
      if (!found) throw new DataError('not_in_release', `${entry.path} is not listed in its series index`);
      return found;
    });
    pin.catch(() => undefined); // fetchJson awaits it once the shard's bytes are in
    return pin;
  }

  private async fetchShard(entry: ShardEntry, signal: AbortSignal): Promise<Observation[]> {
    const { release } = this;
    this.requests += 1;
    const { json } = await fetchJson(this.fetcher, joinPath(release.root, entry.path), this.expected(entry), signal);
    const shard = checkShard(json, release.pointer.release_id, entry.series_id, entry.shard_id);
    if (shard.rows.length !== entry.rows) throw new DataError('invalid', `${entry.shard_id}: row count differs`);
    let obs: Observation[];
    try {
      const quals = boundQualifiersByRow(shard.bound_qualifiers, shard.rows.length);
      const notes = notesByRow(shard.notes, shard.rows.length);
      obs = shard.rows.map((row, i) =>
        expandShardRow(entry.series_id, row, quals.get(i) ?? null, notes.get(i) ?? null),
      );
    } catch (err) {
      if (err instanceof ShardRowError) throw new DataError('invalid', `${entry.shard_id}: ${err.message}`);
      throw err;
    }
    for (const o of obs) {
      if (!release.sourceById.has(o.source_release_id)) {
        throw new DataError('mixed_release', `${entry.shard_id}: unknown source ${o.source_release_id}`);
      }
    }
    if (signal.aborted) throw new DataError('aborted', `aborted: ${entry.shard_id}`);
    this.store(entry.shard_id, obs);
    return obs;
  }

  private store(id: string, obs: Observation[]): void {
    this.cache.set(id, obs);
    this.rows += obs.length;
    while (this.cache.size > 1 && (this.cache.size > this.limits.maxShards || this.rows > this.limits.maxRows)) {
      const oldest = this.cache.keys().next().value as string;
      this.rows -= this.cache.get(oldest)?.length ?? 0;
      this.cache.delete(oldest);
    }
  }
}

/** Shards of one series whose periods start within [from, to] (ISO dates; either end open). */
export function shardsFor(release: LoadedRelease, seriesId: string, from?: string, to?: string): ShardEntry[] {
  if (!release.seriesById.has(seriesId)) {
    // Fail closed (R-REL-03): a series the release does not contain is never guessed at.
    throw new DataError('not_in_release', `${seriesId} is not in release ${release.pointer.release_id}`);
  }
  return release.manifest.shards
    .filter((s) => s.series_id === seriesId)
    .filter((s) => (from === undefined || s.period_end >= from) && (to === undefined || s.period_start <= to))
    .sort((a, b) => a.period_start.localeCompare(b.period_start));
}

/** What a newest-shard-first load holds back for one series (low-bandwidth mode, P-SH-16). */
export interface EarlierShards {
  /** Start of the newest shard: periods that start before it are in the earlier shards. */
  newestStart: string;
  /** First and last date the earlier shards cover. */
  from: string;
  to: string;
  files: number;
}

/** The earlier shards of a series, or null when it has one shard or none. */
export function earlierShards(release: LoadedRelease, seriesId: string): EarlierShards | null {
  const entries = release.manifest.shards
    .filter((s) => s.series_id === seriesId)
    .sort((a, b) => a.period_start.localeCompare(b.period_start));
  const newest = entries.at(-1);
  if (!newest || entries.length < 2) return null;
  const earlier = entries.slice(0, -1);
  return {
    newestStart: newest.period_start,
    from: (earlier[0] as ShardEntry).period_start,
    to: earlier.reduce((m, s) => (s.period_end > m ? s.period_end : m), ''),
    files: earlier.length,
  };
}

export { isAbort };
