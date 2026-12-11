// Bilateral trade files in the app (M3-07; contracts 1.10.0): the commodity index is pinned by the release
// entry, each shard by the index, and every file is hash-checked before it is parsed. Synthetic rows, not
// real statistics.
import { describe, expect, it } from 'vitest';
import { expandTradeRow, SCHEMA_FAMILY_VERSION, ShardRowError, TRADE_SHARD_COLUMNS, type TradeShard } from '@/core';
import { DataClient, type LoadedRelease } from '@/data';
import { loadTradeIndex, loadTradeShard, reporterFiles } from '@/data/trade';
import type { Fetcher } from '@/data/verified';

const enc = new TextEncoder();
async function sha(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

const RELEASE_ID = 'trade-test-1';
const TM = 'faostat:TM:2025-12-23_000000000000';
const units = {
  t: { code: 't', label: { en: 'tonnes', fr: 'tonnes' }, multiplier: 1 },
  '1000 USD': { code: '1000 USD', label: { en: 'thousand US dollars', fr: 'milliers de dollars des États-Unis' }, multiplier: 1000 },
};

function shard(rows: unknown[][], reporter = 'm49:854', period = ['2020-01-01', '2029-12-31']): Record<string, unknown> {
  return {
    schema_family_version: SCHEMA_FAMILY_VERSION,
    shard_id: `faostat_item:15@${reporter}@2020-2029`,
    release_id: RELEASE_ID,
    synthetic: true,
    record_type: 'bilateral',
    commodity_id: 'faostat_item:15',
    item_code: '15',
    reporter_geo_id: reporter,
    reporter_code: '233',
    source_release_id: TM,
    period_start: period[0],
    period_end: period[1],
    units,
    columns: [...TRADE_SHARD_COLUMNS],
    rows,
  };
}

const ROWS = [
  ['m49:384', '107', '2024', '5610', 'import', 'quantity', 't', '1350.000000', 1350, 'observed', null, null, ['A']],
  ['m49:384', '107', '2024', '5922', 'export', 'value', '1000 USD', null, null, 'missing', null, null, ['A']],
  ['m49:854', '233', '2024', '5910', 'export', 'quantity', 't', '10.000000', 10, 'observed', null, null, ['A']],
];

async function fakeRelease(shardDoc: Record<string, unknown>, opts: { tamper?: boolean; rows?: number } = {}) {
  const shardText = JSON.stringify(shardDoc);
  const path = 'trade/15/m49-854/2020-2029.json';
  const index = {
    schema_family_version: SCHEMA_FAMILY_VERSION,
    release_id: RELEASE_ID,
    synthetic: true,
    commodity_id: 'faostat_item:15',
    item_code: '15',
    source_release_id: TM,
    files: [
      {
        path,
        reporter_geo_id: 'm49:854',
        period_start: '2020-01-01',
        period_end: '2029-12-31',
        rows: opts.rows ?? (shardDoc.rows as unknown[]).length,
        sha256: await sha(opts.tamper ? `${shardText} ` : shardText),
        bytes: enc.encode(shardText).length,
      },
    ],
  };
  const indexText = JSON.stringify(index);
  const files = new Map([
    [`/data/${RELEASE_ID}/index/trade/15.json`, indexText],
    [`/data/${RELEASE_ID}/${path}`, shardText],
  ]);
  const requests: string[] = [];
  const fetcher: Fetcher = async (url) => {
    requests.push(url);
    const body = files.get(url);
    return body === undefined ? new Response('', { status: 404 }) : new Response(body);
  };
  const release = {
    base: '/data/',
    root: `/data/${RELEASE_ID}/`,
    pointer: { schema_family_version: SCHEMA_FAMILY_VERSION, release_id: RELEASE_ID, synthetic: true },
    manifest: { trade: [{ commodity_id: 'faostat_item:15', item_code: '15', index: 'index/trade/15.json', reporters: 1, partitions: 1, rows: 3 }] },
    sourceById: new Map([[TM, {}]]),
    fileByPath: new Map([['index/trade/15.json', { sha256: await sha(indexText), bytes: enc.encode(indexText).length }]]),
  } as unknown as LoadedRelease;
  return { release, fetcher, requests };
}

describe('trade rows', () => {
  it('expand with the shard’s reporter, commodity, unit, and source, missing kept as missing', () => {
    const doc = shard(ROWS) as unknown as TradeShard;
    const [imp, miss, self] = ROWS.map((r) => expandTradeRow(doc, r));
    expect(imp).toMatchObject({ reporter_geo_id: 'm49:854', partner_geo_id: 'm49:384', direction: 'import', measure: 'quantity', numeric_value: 1350, flags: ['A'] });
    expect(imp?.unit.code).toBe('t');
    expect(imp?.original_codes).toEqual({ reporter_code: '233', partner_code: '107', item_code: '15', element_code: '5610' });
    expect(miss).toMatchObject({ status: 'missing', numeric_value: null, raw_value: null });
    expect(self?.partner_geo_id).toBe('m49:854');
  });

  it('refuse a number on a missing value, an unknown unit, and an unknown direction', () => {
    const doc = shard([]) as unknown as TradeShard;
    const bad = (i: number, v: unknown) => ROWS[0]?.map((c, j) => (j === i ? v : c)) ?? [];
    expect(() => expandTradeRow(doc, bad(9, 'missing'))).toThrow(ShardRowError);
    expect(() => expandTradeRow(doc, bad(6, 'kg'))).toThrow(/unit/);
    expect(() => expandTradeRow(doc, bad(4, 're-export'))).toThrow(/direction/);
  });
});

describe('trade files', () => {
  it('read the index pinned by the entry and a shard pinned by the index', async () => {
    const { release, fetcher } = await fakeRelease(shard(ROWS));
    const index = await loadTradeIndex(release, fetcher, '15');
    const files = reporterFiles(index, 'm49:854');
    expect(files).toHaveLength(1);
    const rows = await loadTradeShard(release, fetcher, index, files[0] as (typeof files)[number]);
    expect(rows).toHaveLength(3);
  });

  it('fail closed on a hash that differs from the index', async () => {
    const { release, fetcher } = await fakeRelease(shard(ROWS), { tamper: true });
    const index = await loadTradeIndex(release, fetcher, '15');
    await expect(loadTradeShard(release, fetcher, index, index.files[0])).rejects.toMatchObject({ code: 'integrity' });
  });

  it('refuse a shard of another reporter, or with another row count than its index', async () => {
    const other = await fakeRelease(shard(ROWS, 'm49:384'));
    const index = await loadTradeIndex(other.release, other.fetcher, '15');
    await expect(loadTradeShard(other.release, other.fetcher, index, index.files[0])).rejects.toMatchObject({ code: 'invalid' });
    const short = await fakeRelease(shard(ROWS), { rows: 2 });
    const index2 = await loadTradeIndex(short.release, short.fetcher, '15');
    await expect(loadTradeShard(short.release, short.fetcher, index2, index2.files[0])).rejects.toMatchObject({ code: 'invalid' });
  });

  it('say not_in_release for a commodity without trade files', async () => {
    const { release, fetcher } = await fakeRelease(shard(ROWS));
    await expect(loadTradeIndex(release, fetcher, '56')).rejects.toMatchObject({ code: 'not_in_release' });
  });

  it('the client picks the decade of the year asked for, or the newest, and reads the index once', async () => {
    const { release, fetcher, requests } = await fakeRelease(shard(ROWS));
    const client = new DataClient('/data/', { fetcher });
    (client as unknown as { state: unknown }).state = { status: 'ready', release, error: null };
    const newest = await client.trade('15', 'm49:854', null);
    expect(newest.file?.path).toBe('trade/15/m49-854/2020-2029.json');
    expect(newest.rows).toHaveLength(3);
    const none = await client.trade('15', 'm49:854', 2015);
    expect(none.file).toBeNull();
    expect(none.rows).toEqual([]);
    const absent = await client.trade('15', 'm49:818', null);
    expect(absent.files).toEqual([]);
    expect(requests.filter((u) => u.endsWith('index/trade/15.json'))).toHaveLength(1);
  });
});
