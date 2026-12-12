// Regional trade sums in the app (M3-08; contracts 1.11.0): the file is pinned in the release files and
// hash-checked before it is parsed; its shape is checked. Synthetic figures, not real statistics.
import { describe, expect, it } from 'vitest';
import { SCHEMA_FAMILY_VERSION } from '@/core';
import { DataClient, type LoadedRelease } from '@/data';
import { loadTradeRegions, regionItems } from '@/data/trade';
import type { Fetcher } from '@/data/verified';

const enc = new TextEncoder();
async function sha(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

const RELEASE_ID = 'trade-test-1';
const TM = 'faostat:TM:2025-12-23_000000000000';
const PATH = 'index/trade/15-regions.json';

function regionsDoc(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schema_family_version: SCHEMA_FAMILY_VERSION,
    release_id: RELEASE_ID,
    synthetic: true,
    commodity_id: 'faostat_item:15',
    item_code: '15',
    source_release_id: TM,
    totals_source_release_id: null,
    method: 'Synthetic.',
    regions: [
      { code: '002', label: { en: 'Africa', fr: 'Afrique' } },
      { code: '150', label: { en: 'Europe', fr: 'Europe' } },
    ],
    flows: [
      { period_id: '2024', direction: 'import', measure: 'quantity', reporter_region: '002', partner_region: '002', value: 300, reporters: 2, negative_rows: 0 },
      { period_id: '2024', direction: 'import', measure: 'quantity', reporter_region: '002', partner_region: '150', value: 100, reporters: 1, negative_rows: 0 },
    ],
    totals: [{ period_id: '2024', direction: 'import', measure: 'quantity', region: '002', value: 500, reporters: 3, matrix_reporters: 2 }],
    excluded: { self_pair_rows: 1, missing_value_rows: 0, historical_partner_rows: 0, no_region_rows: 0, no_region_geo_ids: [] },
    ...overrides,
  };
}

async function fakeRelease(doc: Record<string, unknown>, opts: { tamper?: boolean; listed?: boolean } = {}) {
  const text = JSON.stringify(doc);
  const requests: string[] = [];
  const fetcher: Fetcher = async (url) => {
    requests.push(url);
    return url === `/data/${RELEASE_ID}/${PATH}` ? new Response(text) : new Response('', { status: 404 });
  };
  const entry = { commodity_id: 'faostat_item:15', item_code: '15', index: 'index/trade/15.json', reporters: 1, partitions: 1, rows: 3 };
  const release = {
    base: '/data/',
    root: `/data/${RELEASE_ID}/`,
    pointer: { schema_family_version: SCHEMA_FAMILY_VERSION, release_id: RELEASE_ID, synthetic: true },
    manifest: { trade: [opts.listed === false ? entry : { ...entry, regions: PATH }] },
    sourceById: new Map([[TM, {}]]),
    fileByPath: new Map([[PATH, { sha256: await sha(opts.tamper ? `${text} ` : text), bytes: enc.encode(text).length }]]),
  } as unknown as LoadedRelease;
  return { release, fetcher, requests };
}

describe('regional trade file', () => {
  it('is read when the release lists it, and only then', async () => {
    const listed = await fakeRelease(regionsDoc());
    expect(regionItems(listed.release).get('15')).toBe(PATH);
    const doc = await loadTradeRegions(listed.release, listed.fetcher, '15');
    expect(doc.flows).toHaveLength(2);
    const older = await fakeRelease(regionsDoc(), { listed: false });
    expect(regionItems(older.release).size).toBe(0);
    await expect(loadTradeRegions(older.release, older.fetcher, '15')).rejects.toMatchObject({ code: 'not_in_release' });
  });

  it('fails closed on a hash that differs from the release files', async () => {
    const { release, fetcher } = await fakeRelease(regionsDoc(), { tamper: true });
    await expect(loadTradeRegions(release, fetcher, '15')).rejects.toMatchObject({ code: 'integrity' });
  });

  it('refuses a flow without a number, a region outside the list, and another item', async () => {
    const flow = { period_id: '2024', direction: 'import', measure: 'quantity', reporter_region: '002', partner_region: '002', value: null, reporters: 1, negative_rows: 0 };
    for (const bad of [
      regionsDoc({ flows: [flow] }),
      regionsDoc({ flows: [{ ...flow, value: 1, partner_region: '019' }] }),
      regionsDoc({ item_code: '56' }),
      regionsDoc({ source_release_id: 'faostat:TM:other' }),
    ]) {
      const { release, fetcher } = await fakeRelease(bad);
      await expect(loadTradeRegions(release, fetcher, '15')).rejects.toBeDefined();
    }
  });

  it('is read once per release by the client', async () => {
    const { release, fetcher, requests } = await fakeRelease(regionsDoc());
    const client = new DataClient('/data/', { fetcher });
    (client as unknown as { state: unknown }).state = { status: 'ready', release, error: null };
    await client.tradeRegions('15');
    await client.tradeRegions('15');
    expect(requests).toHaveLength(1);
  });
});
