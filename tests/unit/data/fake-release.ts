// In-memory synthetic release for data-client tests (synthetic test data, not real statistics).
// Files are hashed exactly as the pipeline does, so integrity checks run for real.
import { SCHEMA_FAMILY_VERSION, SHARD_COLUMNS } from '@/core';
import type { Fetcher } from '@/data/verified';
import geoAggregate from '../../../fixtures/contracts/valid/geography--aggregate.json';
import geoCountry from '../../../fixtures/contracts/valid/geography--country.json';
import periodAnnual from '../../../fixtures/contracts/valid/period--annual.json';
import seriesFaostat from '../../../fixtures/contracts/valid/series--faostat.json';
import sourceRelease from '../../../fixtures/contracts/valid/source-release--faostat-bulk.json';

const FIXTURES: Record<string, { instance: unknown }> = {
  'geography--aggregate': geoAggregate,
  'geography--country': geoCountry,
  'period--annual': periodAnnual,
  'series--faostat': seriesFaostat,
  'source-release--faostat-bulk': sourceRelease,
};
const fixture = (name: string) => structuredClone(FIXTURES[name]?.instance) as Record<string, unknown>;

export const BASE = '/data/';
export const SERIES_ID = 'faostat.qcl.56.5510';
export const SRID = 'faostat:QCL:2025-12-31_000000000000';

const enc = new TextEncoder();
async function sha(b: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', b);
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

type Row = unknown[];
export const row = (geo: string, period: string, raw: string | null, num: number | null, status: string, flag = 'A'): Row => [
  geo, period, raw, num, status, null, null, [flag], null, null, null, null, {}, SRID, `QCL:x:${period}`, null,
];

export interface FakeOptions {
  releaseId?: string;
  synthetic?: boolean;
  shards?: Record<string, Row[]>; // decade start -> rows
  familyVersion?: string;
  /** Release id written inside shard files (default: the release's own). */
  shardReleaseId?: string;
  /** Edit the manifest before it is hashed (the pointer still matches it). */
  editManifest?: (manifest: { files: { bytes: number }[] }) => void;
  /** Change files after hashing to simulate tampering or a stale cache. */
  mutate?: (files: Map<string, Uint8Array>) => void;
}

export async function buildFakeRelease(opts: FakeOptions = {}): Promise<Map<string, Uint8Array>> {
  const id = opts.releaseId ?? 'fixture-0001';
  const synthetic = opts.synthetic ?? true;
  const files = new Map<string, Uint8Array>();
  const listed: { path: string; kind: string; schema: string; sha256: string; bytes: number }[] = [];
  const add = async (path: string, kind: string, schema: string, doc: unknown) => {
    const bytes = enc.encode(`${JSON.stringify(doc)}\n`);
    files.set(`${BASE}${id}/${path}`, bytes);
    listed.push({ path, kind, schema, sha256: await sha(bytes), bytes: bytes.length });
  };

  const series = { ...fixture('series--faostat'), series_id: SERIES_ID };
  const source = { ...fixture('source-release--faostat-bulk'), source_release_id: SRID, release_id: id };
  await add('catalogue/series.json', 'catalogue', 'series', [series]);
  await add('catalogue/geographies.json', 'catalogue', 'geography', [fixture('geography--country'), fixture('geography--aggregate')]);
  await add('catalogue/periods.json', 'catalogue', 'period', [fixture('period--annual')]);
  await add('catalogue/source-releases.json', 'catalogue', 'source-release', [source]);

  const shardRows = opts.shards ?? {
    '2010': [row('m49:854', '2019', '900', 900, 'observed')],
    '2020': [
      row('m49:854', '2023', null, null, 'missing', 'O'),
      row('m49:854', '2024', '0', 0, 'observed'),
      row('fao:5000', '2024', '1100.5', 1100.5, 'estimated', 'E'),
    ],
  };
  const shards = [];
  for (const [start, rows] of Object.entries(shardRows)) {
    const end = String(Number(start) + 9);
    const path = `shards/${SERIES_ID}/${start}-${end}.json`;
    const shardId = `${SERIES_ID}@${start}-${end}`;
    await add(path, 'shard', 'shard', {
      shard_id: shardId, release_id: opts.shardReleaseId ?? id, synthetic, series_id: SERIES_ID,
      period_start: `${start}-01-01`, period_end: `${end}-12-31`, columns: [...SHARD_COLUMNS], rows,
    });
    shards.push({ shard_id: shardId, path, series_id: SERIES_ID, period_start: `${start}-01-01`, period_end: `${end}-12-31`, rows: rows.length });
  }

  const manifest = {
    schema_family_version: opts.familyVersion ?? SCHEMA_FAMILY_VERSION,
    release_id: id,
    synthetic,
    title: { en: 'Synthetic test release', fr: 'Version de test synthétique' },
    disclaimer: { en: 'Independent project.', fr: 'Projet indépendant.' },
    build: { built_at: '2026-12-10T00:00:00Z', source_date_epoch: null, repository_commit: null, pipeline_version: '0.0.0' },
    upstreams: [],
    sources: [{ source_release_id: SRID, domain: 'QCL', edition: '2025-12-31', retrieval_utc: '2026-12-10T10:00:00Z', licence_id: 'L-14', permission_status: 'cleared', checksum: '0'.repeat(64) }],
    licences: [{ licence_id: 'L-14', licence: 'Apache-2.0', permission_status: 'cleared' }],
    counts: { series: 1, geographies: 2, periods: 1, observations: 4, by_status: {} },
    validation: { path: 'validation.json', errors: 0, warnings: 0 },
    coverage: [],
    files: listed,
    shards,
  };
  opts.editManifest?.(manifest);
  const manifestBytes = enc.encode(`${JSON.stringify(manifest, null, 2)}\n`);
  files.set(`${BASE}${id}/manifest.json`, manifestBytes);
  files.set(
    `${BASE}current.json`,
    enc.encode(JSON.stringify({ schema_family_version: manifest.schema_family_version, release_id: id, synthetic, manifest: `${id}/manifest.json`, manifest_sha256: await sha(manifestBytes) })),
  );
  opts.mutate?.(files);
  return files;
}

export interface FakeServer {
  fetcher: Fetcher;
  requests: string[];
  aborted: string[];
  files: Map<string, Uint8Array>;
  /** Hold responses until release() is called (to test de-duplication and abort). */
  hold: () => void;
  release: () => void;
}

export function fakeServer(files: Map<string, Uint8Array>): FakeServer {
  const requests: string[] = [];
  const aborted: string[] = [];
  let held = false;
  let waiting: (() => void)[] = [];
  const server: FakeServer = {
    files,
    requests,
    aborted,
    hold: () => {
      held = true;
    },
    release: () => {
      held = false;
      const w = waiting;
      waiting = [];
      for (const go of w) go();
    },
    fetcher: (url, init) => {
      requests.push(url);
      return new Promise<Response>((resolve, reject) => {
        const respond = () => {
          if (init.signal?.aborted) return;
          const body = server.files.get(url);
          resolve(body ? new Response(body.slice(), { status: 200 }) : new Response('not found', { status: 404 }));
        };
        init.signal?.addEventListener('abort', () => {
          aborted.push(url);
          reject(new DOMException('aborted', 'AbortError'));
        });
        if (held) waiting.push(respond);
        else queueMicrotask(respond);
      });
    },
  };
  return server;
}
