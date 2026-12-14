// Every area of a release against the app (M3-02, ADR 0006; M5-02 contracts 1.15.0): the latest value
// of each series that the release builder wrote for an area must be the one the app's own rule (core
// `latestObservation` with `fixedDimensions`) picks from every shard, bit for bit, since the profile
// and the World headline cards now read it instead. Runs on the release folder named by
// AGRINEXUS_E2E_RELEASE (as the real-release e2e does), and checks the fixture release otherwise.
// Reads files, so it runs with the Node types.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  type AreaLatest,
  boundQualifiersByRow,
  expandShardRow,
  fixedDimensions,
  latestObservation,
  type LatestIndex,
  type Observation,
  type Period,
  type ReleaseManifest,
  type Series,
} from '@/core';

function releaseDir(): string | null {
  const named = process.env.AGRINEXUS_E2E_RELEASE;
  if (named) return named;
  const cache = join('node_modules', '.cache', 'agrinexus-e2e', 'releases');
  const dir = existsSync(cache) ? readdirSync(cache).find((d) => d.startsWith('fixture-')) : undefined;
  return dir ? join(cache, dir) : null;
}

function includesFixedDimensions(version: string): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) return false;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  return major > 1 || (major === 1 && minor >= 15);
}

const dir = releaseDir();
const read = (path: string): unknown => JSON.parse(readFileSync(join(dir as string, path), 'utf8'));
// A release built before contracts 1.9.0 (no `scope` in its manifest) has no latest index; one built
// since must have it, so its absence fails below rather than skipping.
const since190 = dir !== null && (read('manifest.json') as { scope?: string }).scope !== undefined;

describe.skipIf(!since190)('latest values in the release', () => {
  it('equal what the app picks from every shard, for every area and series (including fixed-dimension GT)', () => {
    const manifest = read('manifest.json') as ReleaseManifest;
    const periods = new Map((read('catalogue/periods.json') as Period[]).map((p) => [p.period_id, p]));
    const seriesById = new Map((read('catalogue/series.json') as Series[]).map((s) => [s.series_id, s]));
    const withFixed = includesFixedDimensions(manifest.schema_family_version);
    // What the app would pick: core latestObservation over each series' shards, oldest first, per area.
    const want = new Map<string, Map<string, Observation>>();
    const seriesIds = [...new Set(manifest.shards.map((s) => s.series_id))].sort();
    for (const sid of seriesIds) {
      const sdef = seriesById.get(sid);
      if ((sdef?.dimensions ?? []).some((d) => d.values.length !== 1)) continue;
      const fixed = withFixed ? fixedDimensions(sdef) : {};
      const byGeo = new Map<string, Observation[]>();
      const entries = manifest.shards.filter((s) => s.series_id === sid).sort((a, b) => a.period_start.localeCompare(b.period_start));
      for (const entry of entries) {
        const shard = read(entry.path) as { rows: unknown[][]; bound_qualifiers?: unknown };
        const quals = boundQualifiersByRow(shard.bound_qualifiers, shard.rows.length);
        shard.rows.forEach((row, i) => {
          const o = expandShardRow(sid, row, quals.get(i) ?? null);
          const list = byGeo.get(o.geo_id) ?? [];
          list.push(o);
          byGeo.set(o.geo_id, list);
        });
      }
      for (const [geo, obs] of byGeo) {
        const latest = latestObservation(obs, geo, periods, fixed);
        if (!latest) continue;
        const area = want.get(geo) ?? new Map<string, Observation>();
        area.set(sid, latest);
        want.set(geo, area);
      }
    }

    const index = read('index/latest.json') as LatestIndex;
    expect(index.areas.map((a) => a.geo_id)).toEqual([...want.keys()].sort());
    const differ: string[] = [];
    let checked = 0;
    let checkedFixedGt = 0;
    for (const area of index.areas) {
      const doc = read(area.path) as AreaLatest;
      const quals = boundQualifiersByRow(doc.bound_qualifiers, doc.rows.length);
      const got = new Map(doc.rows.map((row, i) => [doc.series_ids[i] as string, expandShardRow(doc.series_ids[i] as string, row, quals.get(i) ?? null)]));
      const expected = want.get(area.geo_id) as Map<string, Observation>;
      if ([...got.keys()].sort().join() !== [...expected.keys()].sort().join()) differ.push(`${area.geo_id}: series differ`);
      for (const [sid, o] of expected) {
        if (JSON.stringify(got.get(sid)) !== JSON.stringify(o)) differ.push(`${area.geo_id} ${sid}`);
        if (sid.startsWith('faostat.gt.') && o.dimensions?.source === '3050') checkedFixedGt += 1;
        checked += 1;
      }
    }
    expect(differ.slice(0, 10)).toEqual([]);
    expect(checked).toBeGreaterThan(0);
    if (withFixed && seriesIds.some((sid) => sid.startsWith('faostat.gt.') && seriesById.get(sid)?.dimensions?.some((d) => d.name === 'source' && d.values.length === 1 && d.values[0] === '3050'))) {
      expect(checkedFixedGt).toBeGreaterThan(0);
    }
  });
});
