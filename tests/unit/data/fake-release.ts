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
export const GEOMETRY_ID = 'fake-boxes';
export const SRID = 'faostat:QCL:2025-12-31_000000000000';

const enc = new TextEncoder();
async function sha(b: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', b);
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

const box = (x: number, y: number) => [[[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10], [x, y]]];

/**
 * A minimal TopoJSON encoding for tests: one arc per ring, nothing shared, scale 0.01 (the boxes
 * have whole-degree corners). The pipeline's encoder (agrinexus.topology) also shares borders.
 */
export function toTopology(collection: { features: Record<string, unknown>[] }): Record<string, unknown> {
  const arcs: [number, number][][] = [];
  const encodeRing = (ring: [number, number][]) => {
    let px = 0;
    let py = 0;
    arcs.push(
      ring.map(([x, y]) => {
        const qx = Math.round(x * 100);
        const qy = Math.round(y * 100);
        const step: [number, number] = [qx - px, qy - py];
        px = qx;
        py = qy;
        return step;
      }),
    );
    return [arcs.length - 1];
  };
  const geometries = collection.features.map((f) => {
    const g = f.geometry as { type: string; coordinates: unknown };
    const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as [number, number][][][];
    const encoded = polys.map((rings) => rings.map(encodeRing));
    return { type: g.type, id: f.id, properties: f.properties, arcs: g.type === 'Polygon' ? encoded[0] : encoded };
  });
  return {
    type: 'Topology',
    transform: { scale: [0.01, 0.01], translate: [0, 0] },
    objects: { boundaries: { type: 'GeometryCollection', geometries } },
    arcs,
  };
}

/** Synthetic boxes: one area with values (m49:854), one without data, one disputed. */
export function fakeBoundaries(): { type: 'FeatureCollection'; features: Record<string, unknown>[] } {
  const feature = (id: string, geoId: string | null, treatment: string, x: number, name?: string) => ({
    type: 'Feature',
    id,
    properties: { geo_id: geoId, treatment, ...(name ? { name: { en: name, fr: `${name} (fr)` } } : {}) },
    geometry: { type: 'Polygon', coordinates: box(x, 0) },
  });
  return {
    type: 'FeatureCollection',
    features: [
      feature('ne:BFA', 'm49:854', 'value', 0),
      feature('ne:ZZA', null, 'no_data', 20, 'Synthetic area without data'),
      feature('ne-brk:B99', null, 'disputed_no_value', 40, 'Synthetic disputed area'),
    ],
  };
}

type Row = unknown[];
export const row = (
  geo: string,
  period: string,
  raw: string | null,
  num: number | null,
  status: string,
  flag = 'A',
  dimensions: Record<string, string> = {},
): Row => [
  geo, period, raw, num, status, null, null, [flag], null, null, null, null, dimensions, SRID, `QCL:x:${period}`, null,
];

export interface FakeOptions {
  releaseId?: string;
  /** Series id of the one series (default SERIES_ID). */
  seriesId?: string;
  /** Dimensions declared on the series (for fixed-dimension or multi-valued tests, contracts 1.15.0). */
  dimensions?: { name: string; values: string[] }[];
  synthetic?: boolean;
  shards?: Record<string, Row[]>; // decade start -> rows
  /** Censored bounds per decade start (contracts 1.5.0): [row index, side, comparator, bound]. */
  boundQualifiers?: Record<string, unknown[][]>;
  familyVersion?: string;
  /** Release id written inside shard files (default: the release's own). */
  shardReleaseId?: string;
  /** Edit the manifest before it is hashed (the pointer still matches it). */
  editManifest?: (manifest: { files: { bytes: number }[] }) => void;
  /** More source releases for the catalogue (each a partial record over the FAOSTAT fixture). */
  extraSources?: Record<string, unknown>[];
  /** Annual periods in the catalogue (default: 2024 only). */
  years?: string[];
  /** Add a boundary file and its catalogue (contracts 1.2.0); `boundary` edits it before hashing. */
  geometry?: boolean;
  /** Publish the boundary file as TopoJSON (contracts 1.3.0), as the pipeline does, instead of GeoJSON. */
  topojson?: boolean;
  /** Edit the TopoJSON body before it is hashed (with `topojson`). */
  editTopology?: (topology: Record<string, unknown>) => void;
  boundary?: (collection: { features: Record<string, unknown>[] }) => void;
  /** Publish validation.json with this body (listed and hashed like any file). */
  validation?: unknown;
  /** Publish a minimal catalogue/domains.json (contracts 1.16.0, deferred catalogue extras). */
  domains?: boolean;
  /** The series' fixed-scale classes, as the release builder writes them (contracts 1.8.0). */
  fixedClasses?: Record<string, unknown>;
  /**
   * Publish the release entry, series indexes, and per-area latest values (contracts 1.9.0, ADR 0006),
   * as the pipeline does (default). False gives a release built before 1.9.0: the manifest only.
   */
  indexed?: boolean;
  /** Edit a series index or an area's latest values before they are hashed (with `indexed`). */
  editIndex?: (path: string, doc: Record<string, unknown>) => void;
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

  const series = {
    ...fixture('series--faostat'),
    series_id: opts.seriesId ?? SERIES_ID,
    themes: [{ id: 'agriculture.production', label: { en: 'Production', fr: 'Production' }, order: 0 }],
    ...(opts.dimensions ? { dimensions: opts.dimensions } : {}),
    ...(opts.fixedClasses ? { fixed_classes: opts.fixedClasses } : {}),
  };
  const source = { ...fixture('source-release--faostat-bulk'), source_release_id: SRID, release_id: id };
  await add('catalogue/series.json', 'catalogue', 'series', [series]);
  await add('catalogue/geographies.json', 'catalogue', 'geography', [fixture('geography--country'), fixture('geography--aggregate')]);
  const years = opts.years ?? ['2024'];
  await add(
    'catalogue/periods.json',
    'catalogue',
    'period',
    years.map((y) => ({ ...fixture('period--annual'), period_id: y, start: `${y}-01-01`, end: `${y}-12-31`, label: { en: y, fr: y } })),
  );
  if (opts.geometry) {
    const collection = fakeBoundaries();
    opts.boundary?.(collection);
    const format = opts.topojson ? 'topojson' : 'geojson';
    const topology = opts.topojson ? toTopology(collection) : null;
    if (topology) opts.editTopology?.(topology);
    await add(`geometry/${GEOMETRY_ID}.json`, 'geometry', format, topology ?? collection);
    const record = {
      geometry_id: GEOMETRY_ID,
      source_url: 'https://example.org/fixture/boxes.geojson',
      boundary_vintage: 'synthetic',
      resolution: '1:50m',
      format,
      checksum: '0'.repeat(64),
      licence_id: 'L-14',
      attribution: { en: 'Synthetic boxes.', fr: 'Boîtes synthétiques.' },
      disclaimer: { en: 'Synthetic shapes, not real borders.', fr: 'Formes synthétiques, pas de vraies frontières.' },
      feature_mapping: collection.features.map((f) => {
        const p = f.properties as { geo_id: string | null; treatment: string };
        return { feature_id: f.id, geo_id: p.geo_id, treatment: p.treatment };
      }),
      notes: [{ geo_id: 'm49:854', text: { en: 'Synthetic note.', fr: 'Note synthétique.' } }],
    };
    await add('catalogue/geometries.json', 'catalogue', 'geometry', [record]);
  }
  const extra = (opts.extraSources ?? []).map((x) => ({ ...fixture('source-release--faostat-bulk'), release_id: id, ...x }));
  await add('catalogue/source-releases.json', 'catalogue', 'source-release', [source, ...extra]);
  if (opts.domains) {
    await add('catalogue/domains.json', 'catalogue', 'domain-inventory', {
      schema_family_version: opts.familyVersion ?? SCHEMA_FAMILY_VERSION,
      release_id: id,
      synthetic,
      catalogue_date: '2026-12-10',
      catalogue_url: 'https://bulks-faostat.fao.org/production/datasets_E.json',
      non_faostat_note: { en: 'Outside FAOSTAT.', fr: 'Hors FAOSTAT.' },
      counts: { total_live_domains: 1, in_agrinexus: 1, at_source_not_integrated: 0, restricted_or_pending: 0 },
      domains: [
        {
          code: 'QCL',
          name: 'Crops and livestock products',
          group: 'Production',
          fao_date: '2025-12-31',
          file_size: '10 MB',
          file_rows: 100,
          availability: 'in_agrinexus',
          series_count: 1,
          experimental: false,
          licence_ids: ['L-14'],
          owner_actions: [],
          decisions: [],
          official_url: 'https://www.fao.org/faostat/en/#data/QCL',
          bulk_url: 'https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip',
          reason: null,
          roadmap: {
            priority: 'integrated',
            reasons: {
              demand: { en: 'Core.', fr: 'Cœur.' },
              coverage: { en: 'Global.', fr: 'Mondial.' },
              quality: { en: 'Official.', fr: 'Officiel.' },
              relevance: { en: 'High.', fr: 'Élevée.' },
              licence: { en: 'Cleared.', fr: 'Validée.' },
              size: { en: 'Fits.', fr: 'Adaptée.' },
            },
          },
        },
      ],
      supplementary_sources: [],
    });
  }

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
    const seriesId = opts.seriesId ?? SERIES_ID;
    const path = `shards/${seriesId}/${start}-${end}.json`;
    const shardId = `${seriesId}@${start}-${end}`;
    await add(path, 'shard', 'shard', {
      shard_id: shardId, release_id: opts.shardReleaseId ?? id, synthetic, series_id: seriesId,
      period_start: `${start}-01-01`, period_end: `${end}-12-31`, columns: [...SHARD_COLUMNS], rows,
      ...(opts.boundQualifiers?.[start] ? { bound_qualifiers: opts.boundQualifiers[start] } : {}),
    });
    shards.push({ shard_id: shardId, path, series_id: seriesId, period_start: `${start}-01-01`, period_end: `${end}-12-31`, rows: rows.length });
  }

  if (opts.validation !== undefined) await add('validation.json', 'report', 'validation-report', opts.validation);
  const indexed = opts.indexed ?? true;
  const familyVersion = opts.familyVersion ?? SCHEMA_FAMILY_VERSION;
  if (indexed) {
    const seriesId = opts.seriesId ?? SERIES_ID;
    const ident = { schema_family_version: familyVersion, release_id: id, synthetic };
    const seriesIndex = { ...ident, series_id: seriesId, files: listed.filter((f) => f.kind === 'shard') };
    const seriesIndexPath = `index/series/${seriesId.toLowerCase()}.json`;
    opts.editIndex?.(seriesIndexPath, seriesIndex);
    await add(seriesIndexPath, 'index', 'series-index', seriesIndex);
    // Latest per area by the app's rule over annual periods, oldest shard first (ADR 0006; 1.15.0 adds
    // single-valued fixed dimensions, while pre-1.15.0 releases leave fixed-dimension rows out).
    const vMatch = /^(\d+)\.(\d+)\.(\d+)$/.exec(familyVersion);
    const includesFixed = vMatch ? Number(vMatch[1]) > 1 || (Number(vMatch[1]) === 1 && Number(vMatch[2]) >= 15) : true;
    const dimsDef = opts.dimensions ?? [];
    const hasMulti = dimsDef.some((d) => d.values.length !== 1);
    const expectedDims: Record<string, string> | null = hasMulti
      ? null
      : includesFixed
        ? Object.fromEntries(dimsDef.map((d) => [d.name, d.values[0] as string]))
        : dimsDef.length === 0
          ? {}
          : null;
    const dimsEqual = (a: Record<string, string>, b: Record<string, string>) => {
      const ak = Object.keys(a);
      const bk = Object.keys(b);
      return ak.length === bk.length && bk.every((k) => a[k] === b[k]);
    };
    const best = new Map<string, { row: Row; quals: unknown[][] }>();
    for (const start of Object.keys(shardRows).sort()) {
      (shardRows[start] as Row[]).forEach((r, i) => {
        if (expectedDims === null || !dimsEqual((r[12] as Record<string, string>) ?? {}, expectedDims)) return;
        const geo = r[0] as string;
        const cur = best.get(geo);
        if (!cur || (r[1] as string) > (cur.row[1] as string)) {
          const quals = (opts.boundQualifiers?.[start] ?? []).filter((q) => q[0] === i).map((q) => q.slice(1));
          best.set(geo, { row: r, quals });
        }
      });
    }
    const areas = [];
    for (const geo of [...best.keys()].sort()) {
      const { row: latestRow, quals } = best.get(geo) as { row: Row; quals: unknown[][] };
      const path = `index/latest/${geo.replace(':', '/').toLowerCase()}.json`;
      const doc: Record<string, unknown> = {
        ...ident, geo_id: geo, columns: [...SHARD_COLUMNS], series_ids: [seriesId], rows: [latestRow],
        ...(quals.length ? { bound_qualifiers: quals.map((q) => [0, ...q]) } : {}),
      };
      opts.editIndex?.(path, doc);
      const bytes = enc.encode(`${JSON.stringify(doc)}\n`);
      files.set(`${BASE}${id}/${path}`, bytes);
      areas.push({ geo_id: geo, path, sha256: await sha(bytes), bytes: bytes.length });
    }
    // Area files are pinned by the latest index, not by the entry; the manifest lists them all.
    const latestIndex = { ...ident, areas };
    const latestBytes = enc.encode(`${JSON.stringify(latestIndex)}\n`);
    files.set(`${BASE}${id}/index/latest.json`, latestBytes);
    listed.push({ path: 'index/latest.json', kind: 'index', schema: 'latest-index', sha256: await sha(latestBytes), bytes: latestBytes.length });
    for (const a of areas) listed.push({ path: a.path, kind: 'index', schema: 'area-latest', sha256: a.sha256, bytes: a.bytes });
  }
  const pinnedByEntry = (f: { path: string; kind: string }) => f.kind !== 'shard' && !f.path.startsWith('index/latest/');
  const manifest = {
    schema_family_version: familyVersion,
    release_id: id,
    synthetic,
    ...(indexed ? { scope: 'complete' } : {}),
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
  let pointerEntry = {};
  if (indexed) {
    // The entry: the manifest's shape, every file but the shards and the area files (ADR 0006).
    const entry = { ...manifest, scope: 'entry', files: listed.filter(pinnedByEntry) };
    opts.editManifest?.(entry);
    const entryBytes = enc.encode(`${JSON.stringify(entry, null, 2)}\n`);
    files.set(`${BASE}${id}/entry.json`, entryBytes);
    const entrySha = await sha(entryBytes);
    manifest.files = [...listed, { path: 'entry.json', kind: 'index', schema: 'release-manifest', sha256: entrySha, bytes: entryBytes.length }];
    pointerEntry = { entry: `${id}/entry.json`, entry_sha256: entrySha };
  }
  opts.editManifest?.(manifest);
  const manifestBytes = enc.encode(`${JSON.stringify(manifest, null, 2)}\n`);
  files.set(`${BASE}${id}/manifest.json`, manifestBytes);
  files.set(
    `${BASE}current.json`,
    enc.encode(
      JSON.stringify({ schema_family_version: manifest.schema_family_version, release_id: id, synthetic, manifest: `${id}/manifest.json`, manifest_sha256: await sha(manifestBytes), ...pointerEntry }),
    ),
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
