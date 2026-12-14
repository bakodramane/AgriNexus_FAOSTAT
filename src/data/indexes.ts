// Release indexes (contracts 1.9.0, ADR 0006). When the pointer names a release entry, the entry pins
// the catalogues, the boundaries, and the index files, but not the shards: each series' shard hashes are
// in its own index, fetched alongside its first shard, and each area's latest values are in one small
// file pinned by the latest index. Every file is still hash-checked against its pin before it is read.
import {
  boundQualifiersByRow,
  expandShardRow,
  fixedDimensions,
  matchesFixedDimensions,
  notesByRow,
  type Observation,
  ShardRowError,
} from '@/core';
import { checkAreaLatest, checkLatestIndex, checkSeriesIndex } from './guards';
import { expectedFor, type LoadedRelease } from './release';
import { DataError, type Expected, type Fetcher, fetchJson, joinPath } from './verified';

export const LATEST_INDEX = 'index/latest.json';
const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

/** Where a series' shard index lives: the release builder writes it at this path (lower case). */
export function seriesIndexPath(seriesId: string): string {
  return `index/series/${seriesId.toLowerCase()}.json`;
}

/** The release was loaded from its entry, so shards are pinned by series indexes. */
export function isIndexed(release: LoadedRelease): boolean {
  return release.manifest.scope === 'entry';
}

/** The latest index lists the per-area files (it is absent from releases built before 1.9.0). */
export function hasLatestIndex(release: LoadedRelease): boolean {
  return isIndexed(release) && release.fileByPath.has(LATEST_INDEX);
}

/**
 * Per-area latest files include single-valued fixed-dimension series (such as FAOSTAT GT `source: '3050'`)
 * from contracts 1.15.0 (M5-02). Earlier indexed releases (1.9.0 to 1.14.x) omit them.
 */
export function hasFixedDimensionLatestIndex(release: LoadedRelease): boolean {
  if (!hasLatestIndex(release)) return false;
  const m = VERSION.exec(release.manifest.schema_family_version);
  if (!m) return false;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  return major > 1 || (major === 1 && minor >= 15);
}

/** One series' shard files with their hashes, by path. */
export async function loadSeriesIndex(release: LoadedRelease, fetcher: Fetcher, seriesId: string): Promise<ReadonlyMap<string, Expected>> {
  const path = seriesIndexPath(seriesId);
  const { json } = await fetchJson(fetcher, joinPath(release.root, path), expectedFor(release.fileByPath, path));
  const index = checkSeriesIndex(json, release.pointer, seriesId);
  return new Map(index.files.map((f) => [f.path, { sha256: f.sha256, bytes: f.bytes }]));
}

export interface AreaFile extends Expected {
  path: string;
}

/** The per-area latest-value files with their hashes, by area. */
export async function loadLatestIndex(release: LoadedRelease, fetcher: Fetcher): Promise<ReadonlyMap<string, AreaFile>> {
  const { json } = await fetchJson(fetcher, joinPath(release.root, LATEST_INDEX), expectedFor(release.fileByPath, LATEST_INDEX));
  const index = checkLatestIndex(json, release.pointer);
  return new Map(index.areas.map((a) => [a.geo_id, { path: a.path, sha256: a.sha256, bytes: a.bytes }]));
}

/**
 * The latest observation of each series for one area, by series id, as the release builder chose it
 * with the app's own rule (`latestObservation`). Every value keeps its status, flags, bounds, and source.
 */
export async function loadAreaLatest(
  release: LoadedRelease,
  fetcher: Fetcher,
  geoId: string,
  file: AreaFile,
  signal?: AbortSignal,
): Promise<ReadonlyMap<string, Observation>> {
  const { json } = await fetchJson(fetcher, joinPath(release.root, file.path), file, signal);
  const doc = checkAreaLatest(json, release.pointer, geoId);
  const what = `latest values of ${geoId}`;
  let obs: Observation[];
  try {
    const quals = boundQualifiersByRow(doc.bound_qualifiers, doc.rows.length);
    const notes = notesByRow(doc.notes, doc.rows.length);
    obs = doc.rows.map((row, i) =>
      expandShardRow(doc.series_ids[i] as string, row, quals.get(i) ?? null, notes.get(i) ?? null),
    );
  } catch (err) {
    if (err instanceof ShardRowError) throw new DataError('invalid', `${what}: ${err.message}`);
    throw err;
  }
  for (const o of obs) {
    const series = release.seriesById.get(o.series_id);
    if (!series) throw new DataError('invalid', `${what}: unknown series ${o.series_id}`);
    if (!release.sourceById.has(o.source_release_id)) {
      throw new DataError('mixed_release', `${what}: unknown source ${o.source_release_id}`);
    }
    if ((series.dimensions ?? []).some((d) => d.values.length !== 1)) {
      throw new DataError('invalid', `${what}: series ${o.series_id} has multi-valued dimensions`);
    }
    if (!matchesFixedDimensions(o, fixedDimensions(series))) {
      throw new DataError('invalid', `${what}: row dimensions do not match ${o.series_id}`);
    }
  }
  return new Map(obs.map((o) => [o.series_id, o]));
}
