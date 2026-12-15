// Data client (P-SH-17, T-DATA-01): one manifest pins every request; hashes are checked; shards are
// cached, de-duplicated, and cancellable; the last good release survives a failed reload.
import { describe, expect, it, vi } from 'vitest';
import { DataClient } from '@/data/client';
import { loadRelease } from '@/data/release';
import { earlierShards, ShardCache, shardsFor } from '@/data/shards';
import { DataError } from '@/data/verified';
import { BASE, buildFakeRelease, fakeServer, row, SERIES_ID } from './fake-release';

async function ready(filesP: Map<string, Uint8Array> | Promise<Map<string, Uint8Array>> = buildFakeRelease()) {
  const files = await filesP;
  const server = fakeServer(files);
  const client = new DataClient(BASE, { fetcher: server.fetcher });
  const state = await client.load();
  return { server, client, state };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (err) {
    return err instanceof DataError ? err.code : `other:${String(err)}`;
  }
  return 'resolved';
}

describe('release loading', () => {
  it('loads the pointer, the release entry, and catalogue, and requests nothing else (ADR 0006)', async () => {
    const { server, state } = await ready();
    expect(state.status).toBe('ready');
    expect(state.release?.manifest.scope).toBe('entry');
    expect(server.requests.sort()).toEqual(
      [
        '/data/current.json',
        '/data/fixture-0001/entry.json',
        '/data/fixture-0001/catalogue/series.json',
        '/data/fixture-0001/catalogue/geographies.json',
        '/data/fixture-0001/catalogue/periods.json',
        '/data/fixture-0001/catalogue/source-releases.json',
      ].sort(),
    );
  });

  it('loads the pointer, manifest, and catalogue of a release built before 1.9.0, and requests nothing else', async () => {
    const { server, state } = await ready(buildFakeRelease({ indexed: false }));
    expect(state.status).toBe('ready');
    expect(state.release?.pointer.release_id).toBe('fixture-0001');
    expect(state.release?.seriesById.has(SERIES_ID)).toBe(true);
    expect(state.release?.geoById.get('fao:5000')?.geo_type).toBe('aggregate');
    expect(server.requests.sort()).toEqual(
      [
        '/data/current.json',
        '/data/fixture-0001/manifest.json',
        '/data/fixture-0001/catalogue/series.json',
        '/data/fixture-0001/catalogue/geographies.json',
        '/data/fixture-0001/catalogue/periods.json',
        '/data/fixture-0001/catalogue/source-releases.json',
      ].sort(),
    );
  });

  it.each([
    ['an entry that differs from the pointer hash (stale cache)', (f: Map<string, Uint8Array>) => {
      const k = '/data/fixture-0001/entry.json';
      f.set(k, new TextEncoder().encode(new TextDecoder().decode(f.get(k)).replace('Synthetic test release', 'Changed')));
    }, 'integrity'],
    ['a missing entry', (f: Map<string, Uint8Array>) => {
      f.delete('/data/fixture-0001/entry.json');
    }, 'http'],
    ['a pointer whose entry path names another release', (f: Map<string, Uint8Array>) => {
      const p = JSON.parse(new TextDecoder().decode(f.get('/data/current.json'))) as Record<string, unknown>;
      f.set('/data/current.json', new TextEncoder().encode(JSON.stringify({ ...p, entry: 'fixture-0002/entry.json' })));
    }, 'invalid'],
    ['a pointer with an entry and no entry hash', (f: Map<string, Uint8Array>) => {
      const p = JSON.parse(new TextDecoder().decode(f.get('/data/current.json'))) as Record<string, unknown>;
      delete p.entry_sha256;
      f.set('/data/current.json', new TextEncoder().encode(JSON.stringify(p)));
    }, 'invalid'],
    ['a complete manifest served as the entry, with a matching pointer hash', (f: Map<string, Uint8Array>) => {
      const m = f.get('/data/fixture-0001/manifest.json') as Uint8Array;
      f.set('/data/fixture-0001/entry.json', m);
      const p = JSON.parse(new TextDecoder().decode(f.get('/data/current.json'))) as Record<string, unknown>;
      f.set('/data/current.json', new TextEncoder().encode(JSON.stringify({ ...p, entry_sha256: p.manifest_sha256 })));
    }, 'invalid'],
  ])('fails closed on %s', async (_name, mutate, code) => {
    const { state } = await ready(buildFakeRelease({ mutate }));
    expect(state.status).toBe('error');
    expect(state.error).toBe(code);
  });

  it.each([
    ['a manifest that differs from the pointer hash (stale cache)', (f: Map<string, Uint8Array>) => {
      const k = '/data/fixture-0001/manifest.json';
      f.set(k, new TextEncoder().encode(new TextDecoder().decode(f.get(k)).replace('Synthetic test release', 'Changed')));
    }, 'integrity'],
    ['a catalogue file changed after the manifest was written', (f: Map<string, Uint8Array>) => {
      f.set('/data/fixture-0001/catalogue/periods.json', new TextEncoder().encode('[]\n'));
    }, 'integrity'],
    ['a missing catalogue file', (f: Map<string, Uint8Array>) => {
      f.delete('/data/fixture-0001/catalogue/series.json');
    }, 'http'],
    ['a missing pointer', (f: Map<string, Uint8Array>) => {
      f.delete('/data/current.json');
    }, 'http'],
    ['a pointer that is not JSON', (f: Map<string, Uint8Array>) => {
      f.set('/data/current.json', new TextEncoder().encode('<html>'));
    }, 'invalid'],
    ['a pointer whose manifest path names another release', (f: Map<string, Uint8Array>) => {
      const p = JSON.parse(new TextDecoder().decode(f.get('/data/current.json'))) as Record<string, unknown>;
      f.set('/data/current.json', new TextEncoder().encode(JSON.stringify({ ...p, manifest: '../x/manifest.json' })));
    }, 'invalid'],
  ])('fails closed on %s (release built before 1.9.0)', async (_name, mutate, code) => {
    const { state } = await ready(buildFakeRelease({ indexed: false, mutate }));
    expect(state.status).toBe('error');
    expect(state.error).toBe(code);
  });

  it('fails closed when a file size differs from the manifest, before hashing', async () => {
    const { state } = await ready(buildFakeRelease({ editManifest: (m) => { const f = m.files[0]; if (f) f.bytes += 1; } }));
    expect(state.error).toBe('integrity');
  });

  it('refuses data built with another major contract version', async () => {
    const { state } = await ready(buildFakeRelease({ familyVersion: '2.0.0' }));
    expect(state.error).toBe('unsupported_version');
  });

  it('accepts a newer minor contract version', async () => {
    const { state } = await ready(buildFakeRelease({ familyVersion: '1.9.0' }));
    expect(state.status).toBe('ready');
  });

  it('detects an entry from another release (mixed release)', async () => {
    const other = await buildFakeRelease({ releaseId: 'fixture-0002' });
    const files = await buildFakeRelease({
      mutate: (f) => {
        // A cache served the other release's entry at this release's path, with a matching pointer hash.
        f.set('/data/fixture-0001/entry.json', other.get('/data/fixture-0002/entry.json') as Uint8Array);
        const p = JSON.parse(new TextDecoder().decode(f.get('/data/current.json'))) as Record<string, unknown>;
        const q = JSON.parse(new TextDecoder().decode(other.get('/data/current.json'))) as Record<string, unknown>;
        f.set('/data/current.json', new TextEncoder().encode(JSON.stringify({ ...p, entry_sha256: q.entry_sha256 })));
      },
    });
    await expect(loadRelease(BASE, fakeServer(files).fetcher)).rejects.toMatchObject({ code: 'mixed_release' });
  });

  it('detects a manifest from another release (mixed release, release built before 1.9.0)', async () => {
    const other = await buildFakeRelease({ releaseId: 'fixture-0002', indexed: false });
    const files = await buildFakeRelease({
      indexed: false,
      mutate: (f) => {
        // A cache served the other release's manifest at this release's path, with a matching pointer hash.
        const m = other.get('/data/fixture-0002/manifest.json') as Uint8Array;
        f.set('/data/fixture-0001/manifest.json', m);
        const p = JSON.parse(new TextDecoder().decode(f.get('/data/current.json'))) as Record<string, unknown>;
        const q = JSON.parse(new TextDecoder().decode(other.get('/data/current.json'))) as Record<string, unknown>;
        f.set('/data/current.json', new TextEncoder().encode(JSON.stringify({ ...p, manifest_sha256: q.manifest_sha256 })));
      },
    });
    await expect(loadRelease(BASE, fakeServer(files).fetcher)).rejects.toMatchObject({ code: 'mixed_release' });
  });

  it('keeps the last good release when a reload fails (R-REL-03)', async () => {
    const { server, client } = await ready();
    server.files.delete('/data/current.json');
    const state = await client.load();
    expect(state.status).toBe('stale');
    expect(state.error).toBe('http');
    expect(state.release?.pointer.release_id).toBe('fixture-0001');
    // Data still loads from the kept release.
    server.files = await buildFakeRelease();
    expect(await client.series(SERIES_ID)).toHaveLength(4);
  });

  it('switches to a new release and drops the old cache', async () => {
    const { server, client } = await ready();
    await client.series(SERIES_ID);
    const next = await buildFakeRelease({ releaseId: 'fixture-0002' });
    for (const [k, v] of next) server.files.set(k, v);
    const state = await client.load();
    expect(state.release?.pointer.release_id).toBe('fixture-0002');
    const obs = await client.series(SERIES_ID);
    expect(server.requests.filter((u) => u.includes('fixture-0002/shards'))).toHaveLength(2);
    expect(obs).toHaveLength(4);
  });

  it('notifies subscribers', async () => {
    const server = fakeServer(await buildFakeRelease());
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    const seen: string[] = [];
    client.subscribe(() => seen.push(client.getState().status));
    await client.load();
    expect(seen).toEqual(['loading', 'ready']);
  });
});

describe('series and shards', () => {
  it('returns observations with value semantics intact', async () => {
    const { client } = await ready();
    const obs = await client.series(SERIES_ID);
    const byKey = new Map(obs.map((o) => [`${o.geo_id}|${o.period_id}`, o]));
    expect(byKey.get('m49:854|2023')).toMatchObject({ status: 'missing', numeric_value: null, raw_value: null, flags: ['O'] });
    expect(byKey.get('m49:854|2024')).toMatchObject({ status: 'observed', numeric_value: 0, raw_value: '0' });
    expect(byKey.get('fao:5000|2024')).toMatchObject({ status: 'estimated', numeric_value: 1100.5, series_id: SERIES_ID });
  });

  it('loads only shards overlapping the requested range', async () => {
    const { server, client } = await ready();
    const obs = await client.series(SERIES_ID, { from: '2020-01-01' });
    expect(obs.every((o) => o.period_id >= '2020')).toBe(true);
    expect(server.requests.filter((u) => u.includes('/shards/'))).toEqual([
      `/data/fixture-0001/shards/${SERIES_ID}/2020-2029.json`,
    ]);
  });

  it('fetches the newest shard first and hands it over before the older ones are requested', async () => {
    const { server, client } = await ready();
    const shards = () => server.requests.filter((u) => u.includes('/shards/'));
    let atNewest: string[] = [];
    let newest: string[] = [];
    const all = await client.series(SERIES_ID, {
      onNewest: (obs) => {
        atNewest = shards();
        newest = obs.map((o) => o.period_id);
      },
    });
    expect(atNewest).toEqual([`/data/fixture-0001/shards/${SERIES_ID}/2020-2029.json`]);
    expect(newest.every((p) => p >= '2020')).toBe(true);
    expect(shards()).toHaveLength(2);
    // Every observation, oldest shard first, the same as without onNewest.
    expect(all.map((o) => `${o.geo_id}|${o.period_id}`)).toEqual((await client.series(SERIES_ID)).map((o) => `${o.geo_id}|${o.period_id}`));
  });

  it('holds the older shards until beforeOlder resolves', async () => {
    const { server, client } = await ready();
    const shards = () => server.requests.filter((u) => u.includes('/shards/'));
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    let newestIn = false;
    const all = client.series(SERIES_ID, { onNewest: () => void (newestIn = true), beforeOlder: () => gate });
    await vi.waitFor(() => expect(newestIn).toBe(true));
    await new Promise((r) => setTimeout(r, 10));
    expect(shards()).toHaveLength(1);
    open();
    expect(await all).toHaveLength(4);
    expect(shards()).toHaveLength(2);
  });

  it('fails closed for a series the release does not contain', async () => {
    const { client } = await ready();
    expect(await codeOf(client.series('faostat.qcl.999.5510'))).toBe('not_in_release');
  });

  it('caches shards and de-duplicates concurrent requests', async () => {
    const { server, client } = await ready();
    server.hold();
    const a = client.series(SERIES_ID);
    const b = client.series(SERIES_ID);
    server.release();
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra).toEqual(rb);
    await client.series(SERIES_ID);
    expect(server.requests.filter((u) => u.includes('/shards/'))).toHaveLength(2);
    expect(client.shardRequests).toBe(2);
  });

  it('stops the download once every caller has aborted (R-UX-05)', async () => {
    const { server, client } = await ready();
    server.hold();
    const one = new AbortController();
    const two = new AbortController();
    const p1 = client.series(SERIES_ID, { from: '2020-01-01', signal: one.signal });
    const p2 = client.series(SERIES_ID, { from: '2020-01-01', signal: two.signal });
    one.abort();
    expect(server.aborted).toEqual([]); // another caller still wants it
    two.abort();
    expect(await codeOf(p1)).toBe('aborted');
    expect(await codeOf(p2)).toBe('aborted');
    expect(server.aborted).toEqual([`/data/fixture-0001/shards/${SERIES_ID}/2020-2029.json`]);
    server.release();
    // Not cached after an abort: the next request fetches again and succeeds.
    expect(await client.series(SERIES_ID, { from: '2020-01-01' })).toHaveLength(3);
  });

  it('a caller that aborts does not cancel the other caller', async () => {
    const { server, client } = await ready();
    server.hold();
    const one = new AbortController();
    const p1 = client.series(SERIES_ID, { signal: one.signal });
    const p2 = client.series(SERIES_ID);
    one.abort();
    server.release();
    expect(await codeOf(p1)).toBe('aborted');
    expect(await p2).toHaveLength(4);
  });

  it('does not cache a failed request', async () => {
    const { server, client } = await ready();
    const path = `/data/fixture-0001/shards/${SERIES_ID}/2010-2019.json`;
    const body = server.files.get(path) as Uint8Array;
    server.files.delete(path);
    expect(await codeOf(client.series(SERIES_ID))).toBe('http');
    server.files.set(path, body);
    expect(await client.series(SERIES_ID)).toHaveLength(4);
  });

  it.each([
    ['a tampered shard', (f: Map<string, Uint8Array>) => {
      const k = `/data/fixture-0001/shards/${SERIES_ID}/2020-2029.json`;
      f.set(k, new TextEncoder().encode(new TextDecoder().decode(f.get(k)).replace('1100.5', '1100.6')));
    }, 'integrity'],
  ])('rejects %s', async (_name, mutate, code) => {
    const { client } = await ready(buildFakeRelease({ mutate }));
    expect(await codeOf(client.series(SERIES_ID))).toBe(code);
  });

  it.each([
    ['missing as zero', row('m49:854', '2024', null, 0, 'missing')],
    ['observed without a number', row('m49:854', '2024', '5', null, 'observed')],
    ['an unknown status', row('m49:854', '2024', '5', 5, 'zero')],
    ['a censored value without its qualifier', row('m49:854', '2024', '<2.5', null, 'censored')],
    ['a source from another release', ['m49:854', '2024', '5', 5, 'observed', null, null, ['A'], null, null, null, null, {}, 'faostat:QCL:other', null, null]],
  ])('rejects a shard row with %s, even when its hash matches', async (_name, bad) => {
    const { client } = await ready(buildFakeRelease({ shards: { '2020': [bad] } }));
    expect(['invalid', 'mixed_release']).toContain(await codeOf(client.series(SERIES_ID)));
  });

  it('detects a shard that belongs to another release, even when its hash matches', async () => {
    const { client } = await ready(buildFakeRelease({ shardReleaseId: 'fixture-0002' }));
    expect(await codeOf(client.series(SERIES_ID))).toBe('mixed_release');
  });

  it('keeps censored values as published', async () => {
    const censored = [...row('m49:854', '2024', '<2.5', null, 'censored', 'E')];
    censored[5] = '<';
    censored[6] = 2.5;
    const { client } = await ready(buildFakeRelease({ shards: { '2020': [censored] } }));
    const [obs] = await client.series(SERIES_ID);
    expect(obs).toMatchObject({ status: 'censored', raw_value: '<2.5', numeric_value: null, qualifier: { comparator: '<', bound: 2.5 } });
  });

  // M2-04: a censored bound (<0.5) arrives as a null cell plus a shard-level qualifier, and is kept.
  const ciRow = (lower: number | null, upper: number | null) => {
    const r = [...row('m49:854', '2024', '0.9', 0.9, 'estimated', 'E')];
    r[8] = lower;
    r[9] = upper;
    r[10] = 'confidence_interval';
    return r;
  };

  it('keeps a censored bound with its qualifier', async () => {
    const files = buildFakeRelease({ shards: { '2020': [ciRow(null, 1.4)] }, boundQualifiers: { '2020': [[0, 'lower', '<', 0.5]] } });
    const { client } = await ready(files);
    const [obs] = await client.series(SERIES_ID);
    expect(obs).toMatchObject({
      lower_bound: null,
      upper_bound: 1.4,
      uncertainty: { type: 'confidence_interval', level: null },
      bound_qualifiers: { lower: { comparator: '<', bound: 0.5 }, upper: null },
    });
  });

  it.each([
    ['a null bound without its qualifier', ciRow(null, 1.4), undefined],
    ['a qualifier for a row that does not exist', ciRow(0.4, 1.4), [[3, 'lower', '<', 0.5]]],
  ])('rejects a shard with %s', async (_name, r, quals) => {
    const { client } = await ready(buildFakeRelease({ shards: { '2020': [r] }, ...(quals ? { boundQualifiers: { '2020': quals } } : {}) }));
    expect(await codeOf(client.series(SERIES_ID))).toBe('invalid');
  });

  it('names what a newest-first load holds back, from the manifest alone (P-SH-16)', async () => {
    const shards: Record<string, ReturnType<typeof row>[]> = {};
    for (const start of ['1990', '2000', '2020']) shards[start] = [row('m49:854', String(Number(start) + 1), '1', 1, 'observed')];
    const { client } = await ready(buildFakeRelease({ shards }));
    const { release } = await client.load();
    if (!release) throw new Error('no release');
    const held = earlierShards(release, SERIES_ID);
    expect(held).toMatchObject({ files: 2 });
    expect(held?.from.slice(0, 4)).toBe('1990');
    expect(held?.to.slice(0, 4)).toBe('2009');
    expect(held?.newestStart.slice(0, 4)).toBe('2020');
    const one = await ready(buildFakeRelease({ shards: { '2020': [row('m49:854', '2021', '1', 1, 'observed')] } }));
    const r1 = (await one.client.load()).release;
    if (!r1) throw new Error('no release');
    expect(earlierShards(r1, SERIES_ID)).toBeNull();
  });

  it('bounds the cache by shards and by rows, evicting the least recently used', async () => {
    const shards: Record<string, ReturnType<typeof row>[]> = {};
    for (const start of ['1990', '2000', '2010', '2020']) shards[start] = [row('m49:854', String(Number(start) + 1), '1', 1, 'observed')];
    const files = await buildFakeRelease({ shards });
    const server = fakeServer(files);
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    const { release } = await client.load();
    if (!release) throw new Error('no release');
    const cache = new ShardCache(release, server.fetcher, { maxShards: 2, maxRows: 100 });
    const [s1990, s2000, s2010] = shardsFor(release, SERIES_ID);
    if (!s1990 || !s2000 || !s2010) throw new Error('shards missing');
    await cache.get(s1990);
    await cache.get(s2000);
    await cache.get(s1990); // 1990 is now most recent
    await cache.get(s2010); // evicts 2000
    expect(cache.size).toBe(2);
    expect(cache.peek(s2000.shard_id)).toBeUndefined();
    expect(cache.peek(s1990.shard_id)).toBeDefined();

    const byRows = new ShardCache(release, server.fetcher, { maxShards: 10, maxRows: 1 });
    await byRows.get(s1990);
    await byRows.get(s2000);
    expect(byRows.size).toBe(1);
  });

  it('refuses unsafe paths from a manifest', async () => {
    const { client, state } = await ready();
    const release = state.release;
    if (!release) throw new Error('no release');
    const cache = new ShardCache(release, fakeServer(new Map()).fetcher);
    const bad = { ...release.manifest.shards[0], path: '../../etc/passwd.json' } as Parameters<ShardCache['get']>[0];
    expect(await codeOf(cache.get(bad))).toBe('invalid');
    void client;
  });
});

describe('series indexes and latest values (contracts 1.9.0, ADR 0006)', () => {
  const INDEX = `/data/fixture-0001/index/series/${SERIES_ID}.json`;
  const SHARD = `/data/fixture-0001/shards/${SERIES_ID}/2020-2029.json`;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  it('checks each shard against its series index, which is requested with it, not before it', async () => {
    const files = await buildFakeRelease();
    const server = fakeServer(files);
    // The index answers only once the shard has been asked for: a client that waited for the index
    // before requesting the shard would never finish.
    let shardAsked: () => void = () => undefined;
    const shardRequested = new Promise<void>((ok) => (shardAsked = ok));
    const fetcher: typeof server.fetcher = async (url, init) => {
      if (url === SHARD) shardAsked();
      if (url === INDEX) await shardRequested;
      return server.fetcher(url, init);
    };
    const client = new DataClient(BASE, { fetcher });
    await client.load();
    const obs = await client.series(SERIES_ID, { from: '2020-01-01' });
    expect(obs.map((o) => o.period_id)).toEqual(['2023', '2024', '2024']);
    expect(server.requests.filter((u) => u.endsWith('/manifest.json'))).toEqual([]);
    // One index request for the series, whatever the number of shards.
    await client.series(SERIES_ID);
    expect(server.requests.filter((u) => u === INDEX)).toHaveLength(1);
  });

  it.each([
    ['a shard changed after its index was written', (f: Map<string, Uint8Array>) => {
      f.set(SHARD, enc.encode(dec.decode(f.get(SHARD)).replace('1100.5', '1100.6')));
    }, 'integrity'],
    ['a series index changed after the entry was written', (f: Map<string, Uint8Array>) => {
      f.set(INDEX, enc.encode(`${dec.decode(f.get(INDEX))} `));
    }, 'integrity'],
    ['a missing series index', (f: Map<string, Uint8Array>) => {
      f.delete(INDEX);
    }, 'http'],
  ])('fails closed on %s', async (_name, mutate, code) => {
    const { client } = await ready(buildFakeRelease({ mutate }));
    expect(await codeOf(client.series(SERIES_ID))).toBe(code);
  });

  it.each([
    ['from another release', (_p: string, d: Record<string, unknown>) => void (d.release_id = 'fixture-0002'), 'mixed_release'],
    ['of another series', (_p: string, d: Record<string, unknown>) => void (d.series_id = 'faostat.qcl.15.5510'), 'invalid'],
    ['without one of the shards', (p: string, d: Record<string, unknown>) => {
      if (p.startsWith('index/series/')) d.files = (d.files as { path: string }[]).filter((f) => !f.path.includes('2010'));
    }, 'not_in_release'],
  ])('refuses a series index %s, though its hash matches the entry', async (_name, edit, code) => {
    const { client } = await ready(buildFakeRelease({ editIndex: (p, d) => p.startsWith('index/series/') && edit(p, d) }));
    expect(await codeOf(client.series(SERIES_ID))).toBe(code);
  });

  it('a failed index load is not kept, so a retry fetches it again', async () => {
    const files = await buildFakeRelease();
    const server = fakeServer(files);
    const body = files.get(INDEX) as Uint8Array;
    files.delete(INDEX);
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    await client.load();
    expect(await codeOf(client.series(SERIES_ID))).toBe('http');
    files.set(INDEX, body);
    expect((await client.series(SERIES_ID)).length).toBe(4);
  });

  it('reads the latest value of each series for an area from one file, keeping its status and flags', async () => {
    // A censored value as published: raw string, comparator, and bound kept, no number.
    const censored = row('m49:854', '2019', '<0.5', null, 'censored');
    censored[5] = '<';
    censored[6] = 0.5;
    const files = await buildFakeRelease({
      shards: { '2010': [censored], '2020': [row('fao:5000', '2024', '1100.5', 1100.5, 'estimated', 'E')] },
    });
    const { server, client } = await ready(files);
    const latest = await client.latest('m49:854');
    const o = latest?.get(SERIES_ID);
    expect(o).toMatchObject({ period_id: '2019', status: 'censored', raw_value: '<0.5', numeric_value: null, qualifier: { comparator: '<', bound: 0.5 }, flags: ['A'] });
    expect((await client.latest('fao:5000'))?.get(SERIES_ID)).toMatchObject({ numeric_value: 1100.5, status: 'estimated', flags: ['E'] });
    // An area the release has no observation of: no value, not zero.
    expect((await client.latest('m49:999'))?.size).toBe(0);
    expect(server.requests.filter((u) => u.includes('/shards/'))).toEqual([]);
    expect(server.requests.filter((u) => u.endsWith('/index/latest.json'))).toHaveLength(1);
  });

  it('has no latest values for a release built before 1.9.0: the caller reads shards', async () => {
    const { client } = await ready(buildFakeRelease({ indexed: false }));
    expect(await client.latest('m49:854')).toBeNull();
  });

  it.each([
    ['an area file changed after the latest index was written', { mutate: (f: Map<string, Uint8Array>) => {
      const k = '/data/fixture-0001/index/latest/m49/854.json';
      f.set(k, enc.encode(dec.decode(f.get(k)).replace('"0"', '"1"')));
    } }, 'integrity'],
    ['a latest index changed after the entry was written', { mutate: (f: Map<string, Uint8Array>) => {
      const k = '/data/fixture-0001/index/latest.json';
      f.set(k, enc.encode(`${dec.decode(f.get(k))} `));
    } }, 'integrity'],
    ['an area file with another area’s rows', { editIndex: (p: string, d: Record<string, unknown>) => {
      if (p.endsWith('/m49/854.json')) ((d.rows as unknown[][])[0] as unknown[])[0] = 'fao:5000';
    } }, 'invalid'],
    ['an area file from another release', { editIndex: (p: string, d: Record<string, unknown>) => {
      if (p.endsWith('/m49/854.json')) d.release_id = 'fixture-0002';
    } }, 'mixed_release'],
    ['an area file naming a series the release lacks', { editIndex: (p: string, d: Record<string, unknown>) => {
      if (p.endsWith('/m49/854.json')) d.series_ids = ['faostat.qcl.15.5510'];
    } }, 'invalid'],
    ['an area file row with unexpected dimensions on a zero-dimension series', { editIndex: (p: string, d: Record<string, unknown>) => {
      if (p.endsWith('/m49/854.json')) ((d.rows as unknown[][])[0] as unknown[])[12] = { source: '3050' };
    } }, 'invalid'],
  ])('fails closed on %s', async (_name, opts, code) => {
    const { client } = await ready(buildFakeRelease(opts));
    expect(await codeOf(client.latest('m49:854'))).toBe(code);
  });

  it('accepts area-latest rows carrying the series fixed dimensions and refuses mismatched or multi-valued dimensions (M5-02)', async () => {
    const gtId = 'faostat.gt.6996.723113.source-3050';
    const files = await buildFakeRelease({
      seriesId: gtId,
      dimensions: [{ name: 'source', values: ['3050'] }],
      shards: { '2020': [row('m49:854', '2024', '12345.6', 12345.6, 'estimated', 'E', { source: '3050' })] },
    });
    const { server, client } = await ready(files);
    const latest = await client.latest('m49:854');
    expect(latest?.get(gtId)).toMatchObject({ numeric_value: 12345.6, dimensions: { source: '3050' } });
    expect(server.requests.filter((u) => u.includes('/shards/'))).toEqual([]);

    // Mismatched dimension value is refused.
    const mismatched = await ready(
      buildFakeRelease({
        seriesId: gtId,
        dimensions: [{ name: 'source', values: ['3050'] }],
        shards: { '2020': [row('m49:854', '2024', '12345.6', 12345.6, 'estimated', 'E', { source: '3050' })] },
        editIndex: (p, d) => {
          if (p.endsWith('/m49/854.json')) ((d.rows as unknown[][])[0] as unknown[])[12] = { source: '3051' };
        },
      }),
    );
    expect(await codeOf(mismatched.client.latest('m49:854'))).toBe('invalid');

    // A series with multi-valued dimensions is omitted from area files by the builder, and refused if injected.
    const multi = await ready(
      buildFakeRelease({
        seriesId: gtId,
        dimensions: [{ name: 'sex', values: ['F', 'M'] }],
        shards: { '2020': [row('m49:854', '2024', '1', 1, 'estimated', 'E', { sex: 'F' })] },
      }),
    );
    expect((await multi.client.latest('m49:854'))?.size).toBe(0);

    const injected = await ready(
      buildFakeRelease({
        seriesId: gtId,
        dimensions: [{ name: 'source', values: ['3050'] }],
        shards: { '2020': [row('m49:854', '2024', '1', 1, 'estimated', 'E', { source: '3050' })] },
      }),
    );
    const s = injected.client.getState().release?.seriesById.get(gtId) as { dimensions: { name: string; values: string[] }[] };
    s.dimensions = [{ name: 'sex', values: ['F', 'M'] }];
    expect(await codeOf(injected.client.latest('m49:854'))).toBe('invalid');
  });
});

describe('deferred catalogue extras (R-REL-01, R-PERF)', () => {
  const DOMAINS = '/data/fixture-0001/catalogue/domains.json';
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  it('records integrity failure on a tampered domains.json, recovers on retry, and clears on a new release load', async () => {
    const validFiles = await buildFakeRelease({ domains: true });
    const validDomains = validFiles.get(DOMAINS) as Uint8Array;
    const tampered = new Map(validFiles);
    tampered.set(DOMAINS, enc.encode(dec.decode(validDomains).replace('Crops and livestock products', 'Tampered')));

    const server = fakeServer(tampered);
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    const statuses: string[] = [];
    client.subscribe(() => statuses.push(client.getCatalogueExtrasState().status));

    const loaded = await client.load();
    expect(loaded.status).toBe('ready');
    expect(loaded.release?.catalogueExtrasLoaded).toBe(false);
    expect(client.getCatalogueExtrasState()).toEqual({ status: 'idle', error: null });
    // Cold release load does not request catalogue/domains.json.
    expect(server.requests).not.toContain(DOMAINS);

    // 1. Hash mismatch puts extras into failed state with integrity code; release stays usable.
    const failed = await client.ensureCatalogueExtras();
    expect(failed).toEqual({ status: 'failed', error: 'integrity' });
    expect(client.getCatalogueExtrasState()).toEqual({ status: 'failed', error: 'integrity' });
    expect(client.getState().status).toBe('ready');
    expect(client.getState().release?.catalogueExtrasLoaded).toBe(false);
    expect(statuses).toContain('loading');
    expect(statuses).toContain('failed');

    // 2. Restoring the valid file and retrying succeeds and enriches the release.
    server.files.set(DOMAINS, validDomains);
    const recovered = await client.ensureCatalogueExtras();
    expect(recovered).toEqual({ status: 'ready', error: null });
    expect(client.getCatalogueExtrasState()).toEqual({ status: 'ready', error: null });
    expect(client.getState().release?.catalogueExtrasLoaded).toBe(true);
    expect(client.getState().release?.domains?.domains.map((d) => d.code)).toEqual(['QCL']);

    // 3. Loading a new release with extras clears the old state back to idle.
    const nextWithExtras = await buildFakeRelease({ releaseId: 'fixture-0002', domains: true });
    for (const [k, v] of nextWithExtras) server.files.set(k, v);
    await client.load();
    expect(client.getState().release?.pointer.release_id).toBe('fixture-0002');
    expect(client.getCatalogueExtrasState()).toEqual({ status: 'idle', error: null });

    // 4. Failing on release 2 then loading release 3 (without extras) clears the failed state to ready.
    const domains2 = '/data/fixture-0002/catalogue/domains.json';
    server.files.delete(domains2);
    expect(await client.ensureCatalogueExtras()).toEqual({ status: 'failed', error: 'http' });
    const nextWithoutExtras = await buildFakeRelease({ releaseId: 'fixture-0003', domains: false });
    for (const [k, v] of nextWithoutExtras) server.files.set(k, v);
    await client.load();
    expect(client.getState().release?.pointer.release_id).toBe('fixture-0003');
    expect(client.getCatalogueExtrasState()).toEqual({ status: 'ready', error: null });
  });
});
