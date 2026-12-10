// React bindings for the data client. Features read data through these hooks (they may import
// src/data, never src/app). A changed request aborts the previous one (R-UX-05), and results are
// tied to the release they came from, so a reload never shows a mix of two releases (R-REL-03).
import { createContext, type ReactNode, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Observation } from '@/core';
import type { DataClient, ReleaseState } from './client';
import type { LoadedGeometry } from './geometry';
import { DataError, type DataErrorCode, isAbort } from './verified';

const ClientContext = createContext<DataClient | null>(null);

export function DataProvider({ client, children }: { client: DataClient; children: ReactNode }) {
  useEffect(() => {
    const controller = new AbortController();
    void client.load(controller.signal);
    return () => controller.abort();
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
