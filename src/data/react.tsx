// React bindings for the data client. Features read data through these hooks (they may import
// src/data, never src/app). A changed request aborts the previous one (R-UX-05), and results are
// tied to the release they came from, so a reload never shows a mix of two releases (R-REL-03).
import { createContext, type ReactNode, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { Observation } from '@/core';
import type { DataClient, ReleaseState } from './client';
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
  | { status: 'ready'; observations: Observation[]; error: null }
  | { status: 'error'; observations: null; error: DataErrorCode };

const IDLE: SeriesResult = { status: 'idle', observations: null, error: null };
const LOADING: SeriesResult = { status: 'loading', observations: null, error: null };

/** Observations of one series in the loaded release; null seriesId means nothing is requested. */
export function useSeries(seriesId: string | null, from?: string, to?: string): SeriesResult {
  const client = useDataClient();
  const { release } = useReleaseState();
  const releaseKey = release?.pointer.manifest_sha256 ?? null;
  const key = seriesId && releaseKey ? `${releaseKey}|${seriesId}|${from ?? ''}|${to ?? ''}` : null;
  const [result, setResult] = useState<{ key: string | null; value: SeriesResult }>({ key: null, value: IDLE });

  useEffect(() => {
    if (!key || !seriesId) return;
    const controller = new AbortController();
    const options = { signal: controller.signal, ...(from ? { from } : {}), ...(to ? { to } : {}) };
    client.series(seriesId, options).then(
      (observations) => setResult({ key, value: { status: 'ready', observations, error: null } }),
      (err: unknown) => {
        if (isAbort(err)) return;
        const code: DataErrorCode = err instanceof DataError ? err.code : 'invalid';
        setResult({ key, value: { status: 'error', observations: null, error: code } });
      },
    );
    return () => controller.abort();
  }, [client, key, seriesId, from, to]);

  if (!key) return IDLE;
  // A result for an earlier request or release is never shown for the current one.
  return result.key === key ? result.value : LOADING;
}
