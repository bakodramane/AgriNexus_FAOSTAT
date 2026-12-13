// Hash-patched synthetic climate overlay on top of fixture-0001 for e2e tests of profile climate cards
// and Compare M4-02 comparability rules (M4-07). Synthetic values only — never real statistics.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { E2E_RELEASES } from './data';

const sha = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');
const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(E2E_RELEASES, rel), 'utf8')) as T;

interface OverlaySeriesSpec {
  series_id: string;
  domain: string;
  theme: { id: string; label: { en: string; fr: string } };
  item: { code: string; label: { en: string; fr: string }; taxonomy: string };
  element: { code: string; label: { en: string; fr: string } };
  label: { en: string; fr: string };
  unit: { code: string; label: { en: string; fr: string }; multiplier: number };
  display_precision: number;
  status: 'stable' | 'experimental';
  rank_eligible?: boolean;
  baseline?: { id: string; period: string; provider: string } | null;
  emissions_scope?: 'farm_gate' | 'agrifood_systems';
  gwp_basis?: 'AR5' | 'AR6';
  dimensions?: Record<string, string>;
  rows: { geo_id: string; period_id: string; value: number; flag: string }[];
}

export const OVERLAY_IDS = {
  temperature: 'faostat.et.7020.7271',
  temperatureAlt: 'faostat.et.7020.7271.alt',
  farmGate: 'faostat.gt.6996.723113.source-3050',
  agrifood: 'faostat.gt.6518.723113.source-3050',
  farmGateAr6: 'faostat.gt.6996.723113.ar6',
  waterStress: 'faostat.sdgb.24027-_T.6121',
  irrigation: 'faostat.rl.6690.5110',
  landCover: 'faostat.lc.6974.5007',
} as const;

const SPECS: OverlaySeriesSpec[] = [
  {
    series_id: OVERLAY_IDS.farmGate,
    domain: 'GT',
    theme: { id: 'climate.emissions', label: { en: 'Emissions', fr: 'Émissions' } },
    item: { code: '6996', label: { en: 'Farm gate', fr: 'À la ferme' }, taxonomy: 'faostat_item' },
    element: { code: '723113', label: { en: 'Emissions (CO2eq) (AR5)', fr: 'Émissions (équivalent CO2) (AR5)' } },
    label: { en: 'Farm-gate emissions (CO2 equivalent, AR5)', fr: 'Émissions à la ferme (équivalent CO2, AR5)' },
    unit: { code: 'kt', label: { en: 'kilotonnes', fr: 'kilotonnes' }, multiplier: 1000 },
    display_precision: 1,
    status: 'stable',
    emissions_scope: 'farm_gate',
    gwp_basis: 'AR5',
    dimensions: { source: '3050' },
    rows: [
      { geo_id: 'm49:384', period_id: '2024', value: 9876.5, flag: 'E' },
      { geo_id: 'm49:854', period_id: '2024', value: 12345.6, flag: 'E' },
    ],
  },
  {
    series_id: OVERLAY_IDS.agrifood,
    domain: 'GT',
    theme: { id: 'climate.emissions', label: { en: 'Emissions', fr: 'Émissions' } },
    item: { code: '6518', label: { en: 'Agrifood systems', fr: 'Systèmes agroalimentaires' }, taxonomy: 'faostat_item' },
    element: { code: '723113', label: { en: 'Emissions (CO2eq) (AR5)', fr: 'Émissions (équivalent CO2) (AR5)' } },
    label: { en: 'Agrifood-system emissions (CO2 equivalent, AR5)', fr: 'Émissions des systèmes agroalimentaires (équivalent CO2, AR5)' },
    unit: { code: 'kt', label: { en: 'kilotonnes', fr: 'kilotonnes' }, multiplier: 1000 },
    display_precision: 1,
    status: 'stable',
    emissions_scope: 'agrifood_systems',
    gwp_basis: 'AR5',
    dimensions: { source: '3050' },
    rows: [
      { geo_id: 'm49:384', period_id: '2024', value: 19876.5, flag: 'E' },
      { geo_id: 'm49:854', period_id: '2024', value: 25432.1, flag: 'E' },
    ],
  },
  {
    series_id: OVERLAY_IDS.farmGateAr6,
    domain: 'GT',
    theme: { id: 'climate.emissions', label: { en: 'Emissions', fr: 'Émissions' } },
    item: { code: '6996', label: { en: 'Farm gate', fr: 'À la ferme' }, taxonomy: 'faostat_item' },
    element: { code: '723113', label: { en: 'Emissions (CO2eq) (AR6)', fr: 'Émissions (équivalent CO2) (AR6)' } },
    label: { en: 'Farm-gate emissions (CO2 equivalent, AR6)', fr: 'Émissions à la ferme (équivalent CO2, AR6)' },
    unit: { code: 'kt', label: { en: 'kilotonnes', fr: 'kilotonnes' }, multiplier: 1000 },
    display_precision: 1,
    status: 'stable',
    emissions_scope: 'farm_gate',
    gwp_basis: 'AR6',
    rows: [{ geo_id: 'm49:854', period_id: '2024', value: 12500.0, flag: 'E' }],
  },
  {
    series_id: OVERLAY_IDS.waterStress,
    domain: 'SDGB',
    theme: { id: 'climate.water', label: { en: 'Water', fr: 'Eau' } },
    item: { code: '24027-_T', label: { en: 'Level of water stress', fr: 'Niveau de stress hydrique' }, taxonomy: 'faostat_item' },
    element: { code: '6121', label: { en: 'Value', fr: 'Valeur' } },
    label: { en: 'Level of water stress (SDG 6.4.2)', fr: 'Niveau de stress hydrique (ODD 6.4.2)' },
    unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 },
    display_precision: 1,
    status: 'stable',
    rows: [
      { geo_id: 'm49:384', period_id: '2023', value: 5.4, flag: 'E' },
      { geo_id: 'm49:854', period_id: '2023', value: 112.9, flag: 'E' },
    ],
  },
  {
    series_id: OVERLAY_IDS.irrigation,
    domain: 'RL',
    theme: { id: 'climate.land_and_irrigation', label: { en: 'Land and irrigation', fr: 'Terres et irrigation' } },
    item: { code: '6690', label: { en: 'Land area equipped for irrigation', fr: 'Superficie équipée pour l’irrigation' }, taxonomy: 'faostat_item' },
    element: { code: '5110', label: { en: 'Area', fr: 'Superficie' } },
    label: { en: 'Land area equipped for irrigation', fr: 'Superficie équipée pour l’irrigation' },
    unit: { code: '1000 ha', label: { en: 'thousand hectares', fr: 'milliers d’hectares' }, multiplier: 1000 },
    display_precision: 1,
    status: 'stable',
    // Côte d'Ivoire intentionally has no observation: missing is not zero.
    rows: [{ geo_id: 'm49:854', period_id: '2023', value: 55.0, flag: 'E' }],
  },
  {
    series_id: OVERLAY_IDS.landCover,
    domain: 'LC',
    theme: { id: 'climate.land_and_irrigation', label: { en: 'Land and irrigation', fr: 'Terres et irrigation' } },
    item: { code: '6974', label: { en: 'Tree-covered areas', fr: 'Surfaces couvertes d’arbres' }, taxonomy: 'faostat_item' },
    element: { code: '5007', label: { en: 'Area from MODIS', fr: 'Superficie MODIS' } },
    label: { en: 'Tree-covered area, MODIS (experimental)', fr: 'Surface couverte d’arbres, MODIS (expérimental)' },
    unit: { code: '1000 ha', label: { en: 'thousand hectares', fr: 'milliers d’hectares' }, multiplier: 1000 },
    display_precision: 1,
    status: 'experimental',
    rank_eligible: false,
    rows: [
      { geo_id: 'm49:384', period_id: '2024', value: 8100.0, flag: 'E' },
      { geo_id: 'm49:854', period_id: '2024', value: 4200.0, flag: 'E' },
    ],
  },
  {
    series_id: OVERLAY_IDS.temperatureAlt,
    domain: 'ET',
    theme: { id: 'climate.temperature', label: { en: 'Temperature change', fr: 'Variation de température' } },
    item: { code: '7020', label: { en: 'Meteorological year', fr: 'Année météorologique' }, taxonomy: 'faostat_item' },
    element: { code: '7271', label: { en: 'Temperature change', fr: 'Variation de température' } },
    label: { en: 'Temperature change (1991–2020 baseline)', fr: 'Variation de température (référence 1991–2020)' },
    unit: { code: '°C', label: { en: 'degrees Celsius', fr: 'degrés Celsius' }, multiplier: 1 },
    display_precision: 2,
    status: 'stable',
    baseline: { id: 'synthetic-1991-2020', period: '1991-2020', provider: 'Synthetic alt' },
    rows: [{ geo_id: 'm49:854', period_id: 'met-2023', value: 0.85, flag: 'E' }],
  },
];

export async function serveClimateOverlay(page: Page) {
  const seriesList = readJson<Record<string, unknown>[]>('fixture-0001/catalogue/series.json');
  const template = seriesList.find((s) => s.series_id === OVERLAY_IDS.temperature);
  if (!template) throw new Error('Expected faostat.et.7020.7271 in fixture-0001');
  const templateShard = readJson<{
    columns: string[];
    rows: unknown[][];
    release_id: string;
    synthetic: boolean;
  }>('fixture-0001/shards/faostat.et.7020.7271/2020-2029.json');
  const sourceReleaseId = templateShard.rows[0]?.[13] as string;
  const entryDoc = readJson<{
    schema_family_version: string;
    release_id: string;
    synthetic: boolean;
    shards: Record<string, unknown>[];
    files: { path: string; kind: string; schema: string; sha256: string; bytes: number }[];
  }>('fixture-0001/entry.json');
  const manifestDoc = readJson<typeof entryDoc>('fixture-0001/manifest.json');
  const latestIndex = readJson<{
    schema_family_version: string;
    release_id: string;
    synthetic: boolean;
    areas: { geo_id: string; path: string; sha256: string; bytes: number }[];
  }>('fixture-0001/index/latest.json');

  const overrides = new Map<string, Buffer>();
  const addedSeries: Record<string, unknown>[] = [];
  const addedShards: Record<string, unknown>[] = [];
  const addedIndexPins: { path: string; kind: string; schema: string; sha256: string; bytes: number }[] = [];
  const addedShardPins: { path: string; kind: string; schema: string; sha256: string; bytes: number }[] = [];
  const latestAdditions = new Map<string, { series_id: string; row: unknown[] }[]>();

  for (const spec of SPECS) {
    const rec: Record<string, unknown> = {
      ...template,
      series_id: spec.series_id,
      domain: spec.domain,
      themes: [spec.theme],
      item: spec.item,
      element: spec.element,
      label: spec.label,
      unit: spec.unit,
      display_precision: spec.display_precision,
      status: spec.status,
      rank_eligible: spec.rank_eligible ?? true,
      baseline: spec.baseline ?? null,
      dimensions: spec.dimensions ? Object.entries(spec.dimensions).map(([name, v]) => ({ name, values: [v] })) : [],
    };
    delete rec.emissions_scope;
    delete rec.gwp_basis;
    if (spec.emissions_scope) rec.emissions_scope = spec.emissions_scope;
    if (spec.gwp_basis) rec.gwp_basis = spec.gwp_basis;
    addedSeries.push(rec);

    const shardRows = spec.rows.map((r) => [
      r.geo_id,
      r.period_id,
      r.value.toFixed(spec.display_precision),
      r.value,
      'estimated',
      null,
      null,
      [r.flag],
      null,
      null,
      null,
      null,
      spec.dimensions ?? {},
      sourceReleaseId,
      `${spec.domain}:${r.geo_id}:${r.period_id}`,
      null,
    ]);
    if (!spec.dimensions) {
      for (const row of shardRows) {
        const geoId = row[0] as string;
        const list = latestAdditions.get(geoId) ?? [];
        list.push({ series_id: spec.series_id, row });
        latestAdditions.set(geoId, list);
      }
    }

    const shardRel = `shards/${spec.series_id.toLowerCase()}/2020-2029.json`;
    const shardBuf = Buffer.from(
      JSON.stringify({
        shard_id: `${spec.series_id}@2020-2029`,
        release_id: entryDoc.release_id,
        synthetic: true,
        series_id: spec.series_id,
        period_start: '2020-01-01',
        period_end: '2029-12-31',
        columns: templateShard.columns,
        rows: shardRows,
      }),
    );
    overrides.set(`fixture-0001/${shardRel}`, shardBuf);
    const shardPin = { path: shardRel, kind: 'shard', schema: 'shard', sha256: sha(shardBuf), bytes: shardBuf.length };
    addedShardPins.push(shardPin);
    addedShards.push({
      shard_id: `${spec.series_id}@2020-2029`,
      path: shardRel,
      series_id: spec.series_id,
      period_start: '2020-01-01',
      period_end: '2029-12-31',
      rows: shardRows.length,
    });

    const indexRel = `index/series/${spec.series_id.toLowerCase()}.json`;
    const indexBuf = Buffer.from(
      JSON.stringify({
        schema_family_version: entryDoc.schema_family_version,
        release_id: entryDoc.release_id,
        synthetic: true,
        series_id: spec.series_id,
        files: [shardPin],
      }),
    );
    overrides.set(`fixture-0001/${indexRel}`, indexBuf);
    addedIndexPins.push({ path: indexRel, kind: 'index', schema: 'series-index', sha256: sha(indexBuf), bytes: indexBuf.length });
  }

  const nextSeriesBuf = Buffer.from(JSON.stringify([...seriesList, ...addedSeries]));
  overrides.set('fixture-0001/catalogue/series.json', nextSeriesBuf);

  const areaHashes = new Map<string, { sha256: string; bytes: number }>();
  for (const area of latestIndex.areas) {
    const extra = latestAdditions.get(area.geo_id);
    if (!extra) continue;
    const doc = readJson<{ series_ids: string[]; rows: unknown[][] }>(`fixture-0001/${area.path}`);
    const nextBuf = Buffer.from(
      JSON.stringify({
        ...doc,
        series_ids: [...doc.series_ids, ...extra.map((e) => e.series_id)],
        rows: [...doc.rows, ...extra.map((e) => e.row)],
      }),
    );
    overrides.set(`fixture-0001/${area.path}`, nextBuf);
    areaHashes.set(area.path, { sha256: sha(nextBuf), bytes: nextBuf.length });
  }

  const nextLatestIndexBuf = Buffer.from(
    JSON.stringify({
      ...latestIndex,
      areas: latestIndex.areas.map((a) => ({ ...a, ...(areaHashes.get(a.path) ?? {}) })),
    }),
  );
  overrides.set('fixture-0001/index/latest.json', nextLatestIndexBuf);

  const patchDoc = (doc: typeof entryDoc, includeShards: boolean) =>
    Buffer.from(
      JSON.stringify({
        ...doc,
        shards: [...doc.shards, ...addedShards],
        files: [
          ...doc.files.map((f) => {
            if (f.path === 'catalogue/series.json') return { ...f, sha256: sha(nextSeriesBuf), bytes: nextSeriesBuf.length };
            if (f.path === 'index/latest.json') return { ...f, sha256: sha(nextLatestIndexBuf), bytes: nextLatestIndexBuf.length };
            const area = areaHashes.get(f.path);
            return area ? { ...f, ...area } : f;
          }),
          ...addedIndexPins,
          ...(includeShards ? addedShardPins : []),
        ],
      }),
    );

  const entryBuf = patchDoc(entryDoc, false);
  const manifestBuf = patchDoc(manifestDoc, true);
  const pointer = readJson<Record<string, unknown>>('current.json');
  const pointerBuf = Buffer.from(JSON.stringify({ ...pointer, manifest_sha256: sha(manifestBuf), entry_sha256: sha(entryBuf) }));

  overrides.set('fixture-0001/entry.json', entryBuf);
  overrides.set('fixture-0001/manifest.json', manifestBuf);
  overrides.set('current.json', pointerBuf);

  await page.route('**/data/**', async (route) => {
    const url = new URL(route.request().url());
    const rel = decodeURIComponent(url.pathname.replace(/^.*?\/data\//, ''));
    const body = overrides.get(rel);
    if (body) return route.fulfill({ status: 200, contentType: 'application/json', body });
    return route.fallback();
  });
}
