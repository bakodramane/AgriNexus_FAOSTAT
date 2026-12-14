// Standalone Node 24 TypeScript recipe: load and hash-verify an AgriNexus release shard.
// Independent of AgriNexus application code; zero external dependencies (Node 24 native TS stripping).
// Reads current.json -> entry.json (or manifest.json) -> index/series/<id>.json -> newest shard JSON,
// verifies SHA-256 and byte size at every step, and prints observations keeping missing as null and
// censored thresholds (such as "<2.5") verbatim as text.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

interface PointerDoc {
  schema_family_version: string;
  release_id: string;
  synthetic: boolean;
  manifest: string;
  manifest_sha256: string;
  entry?: string;
  entry_sha256?: string;
}

interface FilePin {
  path: string;
  sha256: string;
  bytes: number;
}

interface SeriesIndexDoc {
  release_id: string;
  series_id: string;
  files: { path: string; sha256: string; bytes: number }[];
}

interface ShardDoc {
  release_id: string;
  series_id: string;
  columns: string[];
  rows: unknown[][];
}

function sha256Hex(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

function assertPin(label: string, buf: Buffer, expectedSha: string, expectedBytes?: number): void {
  const actualSha = sha256Hex(buf);
  if (actualSha !== expectedSha) {
    throw new Error(`${label}: SHA-256 mismatch (expected ${expectedSha}, got ${actualSha})`);
  }
  if (expectedBytes !== undefined && buf.length !== expectedBytes) {
    throw new Error(`${label}: byte size mismatch (expected ${expectedBytes}, got ${buf.length})`);
  }
}

async function readBytes(baseUrl: string | null, rootDir: string | null, relPath: string): Promise<Buffer> {
  if (baseUrl !== null) {
    const url = `${baseUrl.replace(/\/$/, '')}/${relPath.replace(/^\//, '')}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    return Buffer.from(await res.arrayBuffer());
  }
  if (rootDir === null) throw new Error('Pass either --base-url or --releases-dir');
  const full = resolve(rootDir, relPath);
  return readFileSync(full);
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      'base-url': { type: 'string' },
      'releases-dir': { type: 'string' },
      series: { type: 'string', default: 'faostat.fs.210041.6121' },
      limit: { type: 'string', default: '5' },
    },
  });

  const baseUrl = values['base-url'] ?? null;
  const releasesDir = values['releases-dir'] ? resolve(values['releases-dir']) : null;
  const seriesId = values.series ?? 'faostat.fs.210041.6121';
  const limit = Math.max(1, Number.parseInt(values.limit ?? '5', 10));

  // 1. Read current.json pointer.
  const pointerBuf = await readBytes(baseUrl, releasesDir, 'current.json');
  const pointer = JSON.parse(pointerBuf.toString('utf8')) as PointerDoc;
  const releasePrefix = pointer.release_id;

  // 2. Read and hash-verify entry.json (or fall back to manifest.json on pre-1.9.0 releases).
  const rootPath = pointer.entry ?? pointer.manifest;
  const rootPinSha = pointer.entry_sha256 ?? pointer.manifest_sha256;
  const rootBuf = await readBytes(baseUrl, releasesDir, rootPath);
  assertPin(rootPath, rootBuf, rootPinSha);
  const rootDoc = JSON.parse(rootBuf.toString('utf8')) as {
    files: FilePin[];
    shards?: { series_id: string; path: string; period_start: string; period_end: string; rows: number; sha256: string; bytes: number }[];
  };

  // 3. Locate and hash-verify the series index file (or fall back to manifest shards).
  const indexRel = `index/series/${seriesId}.json`;
  const indexPin = rootDoc.files.find((f) => f.path === indexRel) ?? null;

  let verifiedSeriesFiles: { path: string; bytes: number; sha256: string }[] = [];

  let shardMeta: { path: string; sha256: string; bytes: number };
  if (indexPin) {
    const indexFull = join(releasePrefix, indexPin.path).replace(/\\/g, '/');
    const indexBuf = await readBytes(baseUrl, releasesDir, indexFull);
    assertPin(indexFull, indexBuf, indexPin.sha256, indexPin.bytes);
    verifiedSeriesFiles = [...verifiedSeriesFiles, { path: indexPin.path, bytes: indexBuf.length, sha256: indexPin.sha256 }];
    const indexDoc = JSON.parse(indexBuf.toString('utf8')) as SeriesIndexDoc;
    const newest = [...indexDoc.files].sort((a, b) => a.path.localeCompare(b.path)).at(-1);
    if (!newest) throw new Error(`Series ${seriesId} has no shards`);
    shardMeta = newest;
  } else {
    const matching = (rootDoc.shards ?? [])
      .filter((s) => s.series_id === seriesId)
      .sort((a, b) => a.period_start.localeCompare(b.period_start));
    const newest = matching.at(-1);
    if (!newest) throw new Error(`Series ${seriesId} not found in release ${pointer.release_id}`);
    shardMeta = newest;
  }

  // 4. Read and hash-verify the newest shard JSON.
  const shardFull = join(releasePrefix, shardMeta.path).replace(/\\/g, '/');
  const shardBuf = await readBytes(baseUrl, releasesDir, shardFull);
  assertPin(shardFull, shardBuf, shardMeta.sha256, shardMeta.bytes);
  verifiedSeriesFiles = [...verifiedSeriesFiles, { path: shardMeta.path, bytes: shardBuf.length, sha256: shardMeta.sha256 }];

  const shard = JSON.parse(shardBuf.toString('utf8')) as ShardDoc;
  const col = (name: string) => shard.columns.indexOf(name);
  const idxGeo = col('geo_id');
  const idxPeriod = col('period_id');
  const idxRaw = col('raw_value');
  const idxNum = col('numeric_value');
  const idxStatus = col('status');
  const idxFlags = col('flags');
  const idxSource = col('source_release_id');

  const observations = shard.rows.slice(0, limit).map((row) => ({
    geo_id: row[idxGeo] as string,
    period_id: row[idxPeriod] as string,
    raw_value: (row[idxRaw] ?? null) as string | null,
    numeric_value: (row[idxNum] ?? null) as number | null,
    status: row[idxStatus] as string,
    flags: (row[idxFlags] ?? []) as string[],
    source_release_id: row[idxSource] as string,
  }));

  const output: Record<string, unknown> = {
    recipe: 'typescript-release-shard',
    synthetic: pointer.synthetic,
    release_id: pointer.release_id,
    schema_family_version: pointer.schema_family_version,
    root_path: rootPath,
    root_verified: true,
    series_id: seriesId,
    shard_path: shardMeta.path,
    shard_rows: shard.rows.length,
    verified_series_files: verifiedSeriesFiles,
    sample_observations: observations,
  };
  if (pointer.synthetic) {
    output.note = 'Synthetic fixture output - not real FAOSTAT statistics.';
  }
  console.log(JSON.stringify(output, null, 2));
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
