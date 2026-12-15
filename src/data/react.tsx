// React bindings for the data client. Features read data through these hooks (they may import
// src/data, never src/app). A changed request aborts the previous one (R-UX-05), and results are
// tied to the release they came from, so a reload never shows a mix of two releases (R-REL-03).
import { createContext, type ReactNode, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { fixedDimensions, latestObservation, type Observation, type TradeRegions } from '@/core';
import type { CatalogueExtrasState, DataClient, ReleaseState, TradeRowsResult } from './client';
import type { ReleaseChecks } from './checks';
import type { LoadedGeometry } from './geometry';
import { hasFixedDimensionLatestIndex, hasLatestIndex } from './indexes';
import { earlierShards } from './shards';
import { DataError, type DataErrorCode, isAbort } from './verified';

const ClientContext = createContext<DataClient | null>(null);

export function DataProvider({ client, children }: { client: DataClient; children: ReactNode }) {
  useEffect(() => {
    void client.start();
  }, [client]);
  return <ClientContext.Provider value={client}>{children}</ClientContext.Provider>;
}

export function useDataClient(): DataClient {
  const client = useContext(ClientContext);
  if (!client) throw new Error('useDataClient must be used inside DataProvider');
  return client;
}

export function useReleaseState(): ReleaseState {
  const client = useDataClient();
  return useSyncExternalStore(client.subscribe, client.getState, client.getState);
}

/**
 * Subscribes to the deferred catalogue extras (`catalogue/domains.json`, `catalogue/derived-indicators.json`)
 * load state (`idle` | `loading` | `ready` | `failed`). When `load` is true (default), triggers
 * `ensureCatalogueExtras()` while the state is `idle` (never auto-retrying on failure; callers retry explicitly).
 */
export function useCatalogueExtras(load = true): CatalogueExtrasState {
  const client = useDataClient();
  const { release } = useReleaseState();
  const extras = useSyncExternalStore(
    client.subscribe,
    client.getCatalogueExtrasState,
    client.getCatalogueExtrasState,
  );
  useEffect(() => {
    if (load && release && !release.catalogueExtrasLoaded && extras.status === 'idle') {
      void client.ensureCatalogueExtras();
    }
  }, [client, load, release, extras.status]);
  return extras;
}

export type SeriesResult =
  | { status: 'idle'; observations: null; error: null }
  | { status: 'loading'; observations: null; error: null }
  /** Only the newest shard has arrived (see `useSeries`); older periods are still loading. */
  | { status: 'partial'; observations: Observation[]; error: null }
  | { status: 'ready'; observations: Observation[]; error: null }
  | { status: 'error'; observations: null; error: DataErrorCode };

const IDLE: SeriesResult = { status: 'idle', observations: null, error: null };
const LOADING: SeriesResult = { status: 'loading', observations: null, error: null };

export interface SeriesOrder {
  /** Fetch the newest shard first and report `partial` once it is in, then `ready`. */
  newestFirst: boolean;
  /** With `newestFirst`: hold the older shards back while this is true (for example until the map is drawn). */
  holdOlder?: boolean;
}

/**
 * Observations of one series in the loaded release; null seriesId means nothing is requested. See
 * `SeriesOrder` for loading the newest shard first.
 */
export function useSeries(seriesId: string | null, from?: string, to?: string, order?: SeriesOrder): SeriesResult {
  const newestFirst = order?.newestFirst ?? false;
  const holdOlder = order?.holdOlder ?? false;
  const gate = useRef<{ open: () => void } | null>(null);
  const held = useRef(holdOlder);
  // Read when a request starts: changing the order later does not restart a request under way.
  const ordered = useRef(newestFirst);
  useEffect(() => {
    ordered.current = newestFirst;
    held.current = holdOlder;
    if (!holdOlder) gate.current?.open();
  }, [newestFirst, holdOlder]);
  const client = useDataClient();
  const { release } = useReleaseState();
  const releaseKey = release?.pointer.manifest_sha256 ?? null;
  const key = seriesId && releaseKey ? `${releaseKey}|${seriesId}|${from ?? ''}|${to ?? ''}` : null;
  const [result, setResult] = useState<{ key: string | null; value: SeriesResult }>({ key: null, value: IDLE });

  useEffect(() => {
    if (!key || !seriesId) return;
    const controller = new AbortController();
    const onNewest = (observations: Observation[]) => setResult({ key, value: { status: 'partial', observations, error: null } });
    let open: () => void = () => undefined;
    const opened = new Promise<void>((resolve) => {
      open = resolve;
    });
    gate.current = { open };
    if (!held.current) open();
    const beforeOlder = () => opened;
    const options = {
      signal: controller.signal,
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(ordered.current ? { onNewest, beforeOlder } : {}),
    };
    client.series(seriesId, options).then(
      (observations) => setResult({ key, value: { status: 'ready', observations, error: null } }),
      (err: unknown) => {
        if (isAbort(err)) return;
        const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
        setResult({ key, value: { status: 'error', observations: null, error: code } });
      },
    );
    return () => {
      controller.abort();
      open(); // an abandoned wait ends: the older shards then refuse the aborted signal
    };
  }, [client, key, seriesId, from, to]);

  if (!key) return IDLE;
  // A result for an earlier request or release is never shown for the current one.
  return result.key === key ? result.value : LOADING;
}

export type GeometryResult =
  | { status: 'idle' | 'loading'; geometry: null; error: null }
  | { status: 'ready'; geometry: LoadedGeometry | null; error: null }
  | { status: 'error'; geometry: null; error: DataErrorCode };

const GEOMETRY_LOADING: GeometryResult = { status: 'loading', geometry: null, error: null };
const GEOMETRY_IDLE: GeometryResult = { status: 'idle', geometry: null, error: null };

/** The loaded release's boundaries; `ready` with null geometry means the release has none. */
export function useGeometry(enabled = true): GeometryResult {
  const client = useDataClient();
  const { release } = useReleaseState();
  const key = enabled && release ? release.pointer.manifest_sha256 : null;
  const [result, setResult] = useState<{ key: string | null; value: GeometryResult }>({ key: null, value: GEOMETRY_IDLE });

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    client.geometry(controller.signal).then(
      (geometry) => setResult({ key, value: { status: 'ready', geometry, error: null } }),
      (err: unknown) => {
        if (isAbort(err)) return;
        const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
        setResult({ key, value: { status: 'error', geometry: null, error: code } });
      },
    );
    return () => controller.abort();
  }, [client, key]);

  if (!key) return GEOMETRY_IDLE;
  return result.key === key ? result.value : GEOMETRY_LOADING;
}

export type LatestValue =
  | { status: 'loading'; observation: null }
  | { status: 'error'; observation: null }
  /** `observation` is null when the release has no observation of the area in the series. */
  | { status: 'ready'; observation: Observation | null }
  /** No observation of the area in the newest shard, and the older shards were held back (P-SH-16). */
  | { status: 'held'; observation: null };

const LATEST_LOADING: LatestValue = { status: 'loading', observation: null };

/**
 * The latest observation of one area in each of several series (M2-10 headline cards, M2-11 profile;
 * R-PROF-02), from core `latestObservation`. Each series' newest shard is read on its own; the older
 * shards only when the area has no observation there (R-PERF). Series the release lacks are left out of
 * the result: callers say so. A changed area or list aborts the earlier requests. With `holdOlder`
 * (low-bandwidth mode), the older shards are not read: such series are `held`.
 */
export function useLatestValues(seriesIds: readonly string[], geoId: string | null, holdOlder = false): ReadonlyMap<string, LatestValue> {
  const client = useDataClient();
  const { release } = useReleaseState();
  const ids = release ? seriesIds.filter((id) => release.seriesById.has(id)) : [];
  const key = release && geoId ? `${release.pointer.manifest_sha256}|${geoId}|${holdOlder ? 'held' : 'all'}|${ids.join(',')}` : null;
  const [result, setResult] = useState<{ key: string | null; values: Map<string, LatestValue> }>({ key: null, values: new Map() });

  useEffect(() => {
    if (!key || !release || !geoId) return;
    const controller = new AbortController();
    // Every series starts as loading; each result replaces its own entry.
    const values = new Map<string, LatestValue>(ids.map((id) => [id, LATEST_LOADING]));
    const set = (id: string, v: LatestValue) => {
      values.set(id, v);
      setResult({ key, values: new Map(values) });
    };
    const loadFromShards = (targetIds: readonly string[]) => {
      for (const id of targetIds) {
        const newest = release.manifest.shards
          .filter((s) => s.series_id === id)
          .reduce<string | null>((m, s) => (m === null || s.period_start > m ? s.period_start : m), null);
        const fixed = fixedDimensions(release.seriesById.get(id));
        const latestIn = (obs: Observation[]) => latestObservation(obs, geoId, release.periodById, fixed);
        client
          .series(id, { signal: controller.signal, ...(newest ? { from: newest } : {}) })
          .then(async (first): Promise<Observation | null | 'held'> => {
            const found = latestIn(first);
            if (found || !newest) return found;
            if (holdOlder && earlierShards(release, id)) return 'held';
            return latestIn(await client.series(id, { signal: controller.signal }));
          })
          .then(
            (observation) => set(id, observation === 'held' ? { status: 'held', observation: null } : { status: 'ready', observation }),
            (err: unknown) => {
              if (!isAbort(err)) set(id, { status: 'error', observation: null });
            },
          );
      }
    };
    if (hasLatestIndex(release)) {
      // One small file for the area holds every series' latest value (ADR 0006), including single-valued
      // fixed-dimension series from contracts 1.15.0 (M5-02). Pre-1.15.0 releases (1.9.0 to 1.14.x, such as
      // local -14) omit fixed-dimension rows from area files, so keep the shard fallback for those releases
      // only; 1.15.0+ releases never fall back to shards and show an absent series as missing.
      const includesFixed = hasFixedDimensionLatestIndex(release);
      client.latest(geoId, controller.signal).then(
        (found) => {
          const fallback: string[] = [];
          for (const id of ids) {
            const obs = found?.get(id) ?? null;
            if (!obs && !includesFixed && Object.keys(fixedDimensions(release.seriesById.get(id))).length > 0) {
              fallback.push(id);
            } else {
              values.set(id, { status: 'ready', observation: obs });
            }
          }
          setResult({ key, values: new Map(values) });
          if (fallback.length > 0) loadFromShards(fallback);
        },
        (err: unknown) => {
          if (isAbort(err)) return;
          for (const id of ids) values.set(id, { status: 'error', observation: null });
          setResult({ key, values: new Map(values) });
        },
      );
      return () => controller.abort();
    }
    loadFromShards(ids);
    return () => controller.abort();
    // `ids` is part of `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, key]);

  if (!key) return new Map();
  return result.key === key ? result.values : new Map(ids.map((id) => [id, LATEST_LOADING]));
}

export type ChecksResult =
  | { status: 'idle' | 'loading'; checks: null; error: null }
  | { status: 'ready'; checks: ReleaseChecks; error: null }
  | { status: 'error'; checks: null; error: DataErrorCode };

const CHECKS_IDLE: ChecksResult = { status: 'idle', checks: null, error: null };
const CHECKS_LOADING: ChecksResult = { status: 'loading', checks: null, error: null };

/** The loaded release's quality checks, read only while `enabled` (for example once a panel is open). */
export function useReleaseChecks(enabled: boolean): ChecksResult {
  const client = useDataClient();
  const { release } = useReleaseState();
  const key = enabled && release ? release.pointer.manifest_sha256 : null;
  const [result, setResult] = useState<{ key: string | null; value: ChecksResult }>({ key: null, value: CHECKS_IDLE });

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    client.checks(controller.signal).then(
      (checks) => setResult({ key, value: { status: 'ready', checks, error: null } }),
      (err: unknown) => {
        if (isAbort(err)) return;
        const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
        setResult({ key, value: { status: 'error', checks: null, error: code } });
      },
    );
    return () => controller.abort();
  }, [client, key]);

  if (!key) return CHECKS_IDLE;
  return result.key === key ? result.value : CHECKS_LOADING;
}

export type TradeResult =
  | { status: 'idle' | 'loading'; trade: null; error: null }
  | { status: 'ready'; trade: TradeRowsResult; error: null }
  | { status: 'error'; trade: null; error: DataErrorCode };

const TRADE_IDLE: TradeResult = { status: 'idle', trade: null, error: null };
const TRADE_LOADING: TradeResult = { status: 'loading', trade: null, error: null };

/**
 * One reporter's bilateral trade rows of a commodity for the decade covering `year` (the newest when
 * null); null item or reporter means nothing is requested (M3-07).
 */
export function useTradeRows(itemCode: string | null, reporterGeoId: string | null, year: number | null): TradeResult {
  const client = useDataClient();
  const { release } = useReleaseState();
  const releaseKey = release?.pointer.manifest_sha256 ?? null;
  const key = itemCode && reporterGeoId && releaseKey ? `${releaseKey}|${itemCode}|${reporterGeoId}|${year ?? ''}` : null;
  const [result, setResult] = useState<{ key: string | null; value: TradeResult }>({ key: null, value: TRADE_IDLE });

  useEffect(() => {
    if (!key || !itemCode || !reporterGeoId) return;
    const controller = new AbortController();
    client.trade(itemCode, reporterGeoId, year, controller.signal).then(
      (trade) => setResult({ key, value: { status: 'ready', trade, error: null } }),
      (err: unknown) => {
        if (isAbort(err)) return;
        const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
        setResult({ key, value: { status: 'error', trade: null, error: code } });
      },
    );
    return () => controller.abort();
  }, [client, key, itemCode, reporterGeoId, year]);

  if (!key) return TRADE_IDLE;
  return result.key === key ? result.value : TRADE_LOADING;
}

export type TradeRegionsResult =
  | { status: 'idle' | 'loading'; regions: null; error: null }
  | { status: 'ready'; regions: TradeRegions; error: null }
  | { status: 'error'; regions: null; error: DataErrorCode };

const REGIONS_IDLE: TradeRegionsResult = { status: 'idle', regions: null, error: null };
const REGIONS_LOADING: TradeRegionsResult = { status: 'loading', regions: null, error: null };

/** One commodity's bilateral trade summed by M49 region (M3-08); null item means nothing is requested. */
export function useTradeRegions(itemCode: string | null): TradeRegionsResult {
  const client = useDataClient();
  const { release } = useReleaseState();
  const releaseKey = release?.pointer.manifest_sha256 ?? null;
  const key = itemCode && releaseKey ? `${releaseKey}|${itemCode}` : null;
  const [result, setResult] = useState<{ key: string | null; value: TradeRegionsResult }>({ key: null, value: REGIONS_IDLE });

  useEffect(() => {
    if (!key || !itemCode) return;
    const controller = new AbortController();
    client.tradeRegions(itemCode, controller.signal).then(
      (regions) => setResult({ key, value: { status: 'ready', regions, error: null } }),
      (err: unknown) => {
        if (isAbort(err)) return;
        const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
        setResult({ key, value: { status: 'error', regions: null, error: code } });
      },
    );
    return () => controller.abort();
  }, [client, key, itemCode]);

  if (!key) return REGIONS_IDLE;
  return result.key === key ? result.value : REGIONS_LOADING;
}
