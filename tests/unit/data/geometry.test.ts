// Boundary loading and guards (R-STAT-05, R-REL-01): the map trusts only a boundary file whose
// features match the release's feature mapping, and loads it once per release.
import { describe, expect, it } from 'vitest';
import type { Geometry } from '@/core';
import { checkBoundary, checkGeometries, DataClient, DataError } from '@/data';
import { BASE, buildFakeRelease, fakeBoundaries, fakeServer, GEOMETRY_ID } from './fake-release';

const record = (features = fakeBoundaries().features): Geometry =>
  ({
    geometry_id: 'g',
    format: 'geojson',
    attribution: { en: 'a', fr: 'a' },
    disclaimer: { en: 'd', fr: 'd' },
    feature_mapping: features.map((f) => {
      const p = f.properties as { geo_id: string | null; treatment: string };
      return { feature_id: f.id, geo_id: p.geo_id, treatment: p.treatment };
    }),
  }) as unknown as Geometry;

const known = new Set(['m49:854', 'fao:5000']);
const invalid = (fn: () => unknown, why: RegExp) => {
  expect(fn).toThrow(DataError);
  expect(fn).toThrow(why);
};

describe('checkGeometries', () => {
  it('accepts GeoJSON and TopoJSON records and refuses other formats or missing parts', () => {
    expect(checkGeometries([record()])).toHaveLength(1);
    expect(checkGeometries([{ ...record(), format: 'topojson' }])).toHaveLength(1);
    invalid(() => checkGeometries([]), /non-empty array/);
    invalid(() => checkGeometries([{ ...record(), format: 'shapefile' }]), /not supported/);
    invalid(() => checkGeometries([{ ...record(), geometry_id: 'Bad Id' }]), /geometry_id/);
    invalid(() => checkGeometries([{ ...record(), feature_mapping: [] }]), /feature mapping/);
    invalid(() => checkGeometries([{ ...record(), disclaimer: null }]), /attribution or disclaimer/);
  });
});

describe('checkBoundary', () => {
  it('returns the collection and the geographies it maps', () => {
    const loaded = checkBoundary(fakeBoundaries(), record(), known);
    expect([...loaded.mapped]).toEqual(['m49:854']);
    expect(loaded.collection.features).toHaveLength(3);
  });

  it('refuses features that differ from the feature mapping', () => {
    const c = fakeBoundaries();
    const r = record();
    (c.features[0]?.properties as { treatment: string }).treatment = 'no_data';
    invalid(() => checkBoundary(c, r, known), /differs from its mapping/);
  });

  it('refuses a feature the mapping does not list, a repeated one, or a missing one', () => {
    const extra = fakeBoundaries();
    extra.features.push({ ...extra.features[0], id: 'ne:XXX' });
    invalid(() => checkBoundary(extra, record(), known), /not in the feature mapping/);
    const twice = fakeBoundaries();
    twice.features.push(twice.features[0] as Record<string, unknown>);
    invalid(() => checkBoundary(twice, record(), known), /appears twice/);
    const short = fakeBoundaries();
    const full = record(short.features);
    short.features.pop();
    invalid(() => checkBoundary(short, full, known), /lists features the file lacks/);
  });

  it('refuses a value feature for an unknown geography, and a geography on a feature without values', () => {
    invalid(() => checkBoundary(fakeBoundaries(), record(), new Set()), /unknown geography/);
    const c = fakeBoundaries();
    (c.features[1]?.properties as { geo_id: string | null }).geo_id = 'm49:854';
    invalid(() => checkBoundary(c, record(c.features), known), /geography but no values/);
  });

  it('refuses rings that are too short or hold non-finite positions, and other geometry types', () => {
    const short = fakeBoundaries();
    (short.features[0] as { geometry: unknown }).geometry = { type: 'Polygon', coordinates: [[[0, 0], [1, 1], [0, 0]]] };
    invalid(() => checkBoundary(short, record(), known), /fewer than four/);
    const nan = fakeBoundaries();
    (nan.features[0] as { geometry: unknown }).geometry = { type: 'Polygon', coordinates: [[[0, 0], [1, Number.NaN], [1, 1], [0, 0]]] };
    invalid(() => checkBoundary(nan, record(), known), /finite numbers/);
    const point = fakeBoundaries();
    (point.features[0] as { geometry: unknown }).geometry = { type: 'Point', coordinates: [0, 0] };
    invalid(() => checkBoundary(point, record(), known), /not a Polygon/);
    invalid(() => checkBoundary({ type: 'Feature' }, record(), known), /not a FeatureCollection/);
  });
});

describe('DataClient.geometry', () => {
  it('is null for a release without boundaries', async () => {
    const server = fakeServer(await buildFakeRelease());
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    await client.load();
    await expect(client.geometry()).resolves.toBeNull();
  });

  it('loads the boundaries once per release, verified against the manifest', async () => {
    const server = fakeServer(await buildFakeRelease({ geometry: true }));
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    await client.load();
    const [a, b] = await Promise.all([client.geometry(), client.geometry()]);
    expect(a).toBe(b);
    expect(a?.record.geometry_id).toBe(GEOMETRY_ID);
    expect(server.requests.filter((u) => u.includes('/geometry/'))).toHaveLength(1);
  });

  it('decodes a TopoJSON boundary file to the same features as its GeoJSON form', async () => {
    const load = async (topojson: boolean) => {
      const client = new DataClient(BASE, { fetcher: fakeServer(await buildFakeRelease({ geometry: true, topojson })).fetcher });
      await client.load();
      return client.geometry();
    };
    const [topo, geo] = await Promise.all([load(true), load(false)]);
    expect(topo?.record.format).toBe('topojson');
    expect(topo?.collection).toEqual(geo?.collection);
    expect([...(topo?.mapped ?? [])]).toEqual([...(geo?.mapped ?? [])]);
  });

  it('refuses a TopoJSON file it cannot decode, even when its hash matches', async () => {
    const files = await buildFakeRelease({ geometry: true, topojson: true, editTopology: (t) => void (t.arcs = []) });
    const client = new DataClient(BASE, { fetcher: fakeServer(files).fetcher });
    await client.load();
    await expect(client.geometry()).rejects.toMatchObject({ code: 'invalid', message: expect.stringContaining('arc 0 does not exist') });
  });

  it('fetches the boundary file the manifest names alongside its record, and refuses a disagreement', async () => {
    const server = fakeServer(await buildFakeRelease({ geometry: true }));
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    await client.load();
    await client.geometry();
    const order = server.requests.filter((u) => u.includes('geometr'));
    expect(order).toEqual([`${BASE}fixture-0001/catalogue/geometries.json`, `${BASE}fixture-0001/geometry/${GEOMETRY_ID}.json`]);

    const unlisted = await buildFakeRelease({
      geometry: true,
      editManifest: (m) => {
        for (const f of m.files as unknown as { kind: string }[]) if (f.kind === 'geometry') f.kind = 'catalogue';
      },
    });
    const c2 = new DataClient(BASE, { fetcher: fakeServer(unlisted).fetcher });
    await c2.load();
    await expect(c2.geometry()).rejects.toMatchObject({ code: 'invalid', message: expect.stringContaining('lists 0 boundary files') });
  });

  it('refuses a tampered boundary file and retries on the next call', async () => {
    const files = await buildFakeRelease({
      geometry: true,
      mutate: (f) => {
        const path = `${BASE}fixture-0001/geometry/${GEOMETRY_ID}.json`;
        f.set(path, new TextEncoder().encode(new TextDecoder().decode(f.get(path)).replace('"value"', '"no_data"')));
      },
    });
    const server = fakeServer(files);
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    await client.load();
    await expect(client.geometry()).rejects.toMatchObject({ code: 'integrity' });
    await expect(client.geometry()).rejects.toMatchObject({ code: 'integrity' });
    expect(server.requests.filter((u) => u.includes('/geometry/'))).toHaveLength(2);
  });

  it('an aborted caller does not cancel the shared load', async () => {
    const server = fakeServer(await buildFakeRelease({ geometry: true }));
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    await client.load();
    const controller = new AbortController();
    const first = client.geometry(controller.signal);
    controller.abort();
    await expect(first).rejects.toMatchObject({ code: 'aborted' });
    await expect(client.geometry()).resolves.not.toBeNull();
    expect(server.requests.filter((u) => u.includes('/geometry/'))).toHaveLength(1);
  });

  it('refuses a boundary request before a release is loaded', async () => {
    const client = new DataClient(BASE, { fetcher: fakeServer(new Map()).fetcher });
    await expect(client.geometry()).rejects.toMatchObject({ code: 'not_in_release' });
  });
});
