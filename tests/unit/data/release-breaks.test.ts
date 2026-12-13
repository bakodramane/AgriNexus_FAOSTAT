// Every series of a real release against the app (M3-01, ADR 0005): the fixed-scale classes the release
// builder wrote must equal what the app works out from every shard, bit for bit, since the app now uses
// them instead. Runs on the release folder named by AGRINEXUS_E2E_RELEASE (as the real-release e2e
// does), and checks the fixture release otherwise. Reads files, so it runs with the Node types.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { boundQualifiersByRow, expandShardRow, type Geography, type Observation, type Series } from '@/core';
import { MAX_CLASSES } from '@/geo/palette';
import { isTemperatureAnomaly, mapClasses, releaseFixedClasses } from '@/ui/indicator/model';

interface ShardEntry {
  path: string;
  series_id: string;
}

function releaseDir(): string | null {
  const named = process.env.AGRINEXUS_E2E_RELEASE;
  if (named) return named;
  const cache = join('node_modules', '.cache', 'agrinexus-e2e', 'releases');
  const dir = existsSync(cache) ? readdirSync(cache).find((d) => d.startsWith('fixture-')) : undefined;
  return dir ? join(cache, dir) : null;
}

const dir = releaseDir();
const read = (path: string): unknown => JSON.parse(readFileSync(join(dir as string, path), 'utf8'));

describe.skipIf(dir === null)('fixed-scale classes in the release', () => {
  it('equal the classes the app works out from every shard, for every series that has them', () => {
    const manifest = read('manifest.json') as { shards: ShardEntry[] };
    const series = read('catalogue/series.json') as Series[];
    const geos = read('catalogue/geographies.json') as Geography[];
    const geoById = new Map(geos.map((g) => [g.geo_id, g]));
    const differ: string[] = [];
    let checked = 0;
    for (const s of series) {
      const released = releaseFixedClasses(s, MAX_CLASSES);
      if (s.map_eligible && s.fixed_classes === undefined) {
        // Absent only when no mapped area has a number.
        const all = observationsOf(s.series_id, manifest.shards);
        const own = mapClasses(all, [], 'fixed', geoById, MAX_CLASSES, isTemperatureAnomaly(s));
        if (own.count !== 0) differ.push(`${s.series_id}: no classes in the release`);
        continue;
      }
      if (released === null) continue;
      const own = mapClasses(observationsOf(s.series_id, manifest.shards), [], 'fixed', geoById, MAX_CLASSES, isTemperatureAnomaly(s));
      if (JSON.stringify(own) !== JSON.stringify(released)) {
        differ.push(`${s.series_id}: app ${JSON.stringify(own.breaks)} release ${JSON.stringify(released.breaks)}`);
      }
      checked += 1;
    }
    expect(differ).toEqual([]);
    // Every series that carries classes was compared: none skipped for an unknown method or count.
    expect(checked).toBe(series.filter((s) => s.fixed_classes !== undefined).length);
    expect(checked).toBeGreaterThan(0);
  });
});

function observationsOf(seriesId: string, shards: readonly ShardEntry[]): Observation[] {
  const out: Observation[] = [];
  for (const entry of shards.filter((e) => e.series_id === seriesId)) {
    const shard = read(entry.path) as { rows: unknown[][]; bound_qualifiers?: unknown };
    const quals = boundQualifiersByRow(shard.bound_qualifiers, shard.rows.length);
    shard.rows.forEach((row, i) => out.push(expandShardRow(seriesId, row, quals.get(i) ?? null)));
  }
  return out;
}
