// Bilateral trade files (contracts 1.10.0, M3-04; read from M3-07). The release entry pins one index per
// commodity (index/trade/<item>.json); the index pins each shard of one reporter and one decade with its
// hash and size, and every shard is hash-checked against it before it is parsed (R-REL-01, ADR 0006).
// Rows stay in the reporter's perspective, with their status, flags, and source (R-DATA-10).
import { expandTradeRow, ShardRowError, type TradeIndex, type TradeObservation, type TradeRegions } from '@/core';
import { checkTradeIndex, checkTradeRegions, checkTradeShard } from './guards';
import { expectedFor, type LoadedRelease } from './release';
import { DataError, type Fetcher, fetchJson, joinPath } from './verified';

/** The commodities with bilateral trade files in a release, by item code (absent before 1.10.0). */
export function tradeItems(release: LoadedRelease): ReadonlyMap<string, string> {
  return new Map((release.manifest.trade ?? []).map((t) => [t.item_code, t.index]));
}

export async function loadTradeIndex(release: LoadedRelease, fetcher: Fetcher, itemCode: string, signal?: AbortSignal): Promise<TradeIndex> {
  const path = tradeItems(release).get(itemCode);
  if (!path) throw new DataError('not_in_release', `no trade files for item ${itemCode}`);
  const { json } = await fetchJson(fetcher, joinPath(release.root, path), expectedFor(release.fileByPath, path), signal);
  return checkTradeIndex(json, release.pointer, itemCode);
}

/** The commodities with regional sums (1.11.0, M3-08), by item code: path pinned in the release files. */
export function regionItems(release: LoadedRelease): ReadonlyMap<string, string> {
  return new Map((release.manifest.trade ?? []).flatMap((t) => (t.regions ? [[t.item_code, t.regions] as const] : [])));
}

/** One commodity's bilateral trade summed by M49 region, hash-checked against the release files. */
export async function loadTradeRegions(release: LoadedRelease, fetcher: Fetcher, itemCode: string, signal?: AbortSignal): Promise<TradeRegions> {
  const path = regionItems(release).get(itemCode);
  if (!path) throw new DataError('not_in_release', `no regional sums for item ${itemCode}`);
  const { json } = await fetchJson(fetcher, joinPath(release.root, path), expectedFor(release.fileByPath, path), signal);
  const doc = checkTradeRegions(json, release.pointer, itemCode);
  if (!release.sourceById.has(doc.source_release_id)) throw new DataError('mixed_release', `${path}: unknown source ${doc.source_release_id}`);
  return doc;
}

export type TradeFile = TradeIndex['files'][number];

/** One reporter's trade files of a commodity, oldest first. */
export function reporterFiles(index: TradeIndex, reporterGeoId: string): TradeFile[] {
  return index.files.filter((f) => f.reporter_geo_id === reporterGeoId).sort((a, b) => a.period_start.localeCompare(b.period_start));
}

/** Every row of one trade shard, checked against its index entry and expanded. */
export async function loadTradeShard(
  release: LoadedRelease,
  fetcher: Fetcher,
  index: TradeIndex,
  file: TradeFile,
  signal?: AbortSignal,
): Promise<TradeObservation[]> {
  const { json } = await fetchJson(fetcher, joinPath(release.root, file.path), { sha256: file.sha256, bytes: file.bytes }, signal);
  const shard = checkTradeShard(json, release.pointer, index.item_code, file.reporter_geo_id, file.path);
  if (shard.rows.length !== file.rows) throw new DataError('invalid', `trade shard ${file.path}: row count differs from its index`);
  if (!release.sourceById.has(shard.source_release_id)) {
    throw new DataError('mixed_release', `trade shard ${file.path}: unknown source ${shard.source_release_id}`);
  }
  try {
    return shard.rows.map((row) => expandTradeRow(shard, row));
  } catch (err) {
    if (err instanceof ShardRowError) throw new DataError('invalid', `trade shard ${file.path}: ${err.message}`);
    throw err;
  }
}
