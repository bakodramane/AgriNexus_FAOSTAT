// Shape checks for release documents (R-SEC-01). The pipeline validates every record against the full
// JSON Schemas before a release is written, and every file is hash-checked against its manifest on
// arrival, so the app checks only what it relies on to stay safe and correct: identities, versions,
// paths, and the shard column order. Full schema validation in the browser would need Ajv's runtime
// code generation, which the planned Content-Security-Policy forbids (decision D-19).
import {
  SCHEMA_FAMILY_VERSION,
  SHARD_COLUMNS,
  type Geography,
  type Period,
  type ReleaseManifest,
  type ReleasePointer,
  type Series,
  type Shard,
  type SourceRelease,
} from '@/core';
import { DataError } from './verified';

const RELEASE_ID = /^[a-z0-9][a-z0-9._-]*$/;
const SHA256 = /^[0-9a-f]{64}$/;
const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

type Rec = Record<string, unknown>;
const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function fail(what: string, why: string): never {
  throw new DataError('invalid', `${what}: ${why}`);
}

/** Data built with another major version of the contracts cannot be read safely. */
export function checkFamilyVersion(version: unknown, what: string): void {
  const got = typeof version === 'string' ? VERSION.exec(version) : null;
  const ours = VERSION.exec(SCHEMA_FAMILY_VERSION);
  if (!got || !ours) fail(what, 'schema_family_version missing');
  if (got[1] !== ours[1]) {
    throw new DataError(
      'unsupported_version',
      `${what} uses contracts ${String(version)}; this app reads ${SCHEMA_FAMILY_VERSION}`,
    );
  }
}

export function checkPointer(v: unknown): ReleasePointer {
  if (!isRecord(v)) fail('current.json', 'not an object');
  checkFamilyVersion(v.schema_family_version, 'current.json');
  const id = v.release_id;
  if (typeof id !== 'string' || !RELEASE_ID.test(id)) fail('current.json', 'bad release_id');
  if (v.manifest !== `${id}/manifest.json`) fail('current.json', 'manifest path does not match release_id');
  if (typeof v.manifest_sha256 !== 'string' || !SHA256.test(v.manifest_sha256)) fail('current.json', 'bad hash');
  if (typeof v.synthetic !== 'boolean') fail('current.json', 'synthetic missing');
  return v as unknown as ReleasePointer;
}

export function checkManifest(v: unknown, pointer: ReleasePointer): ReleaseManifest {
  if (!isRecord(v)) fail('manifest', 'not an object');
  checkFamilyVersion(v.schema_family_version, 'manifest');
  if (v.release_id !== pointer.release_id) {
    throw new DataError('mixed_release', `manifest is ${String(v.release_id)}, pointer names ${pointer.release_id}`);
  }
  if (v.synthetic !== pointer.synthetic) fail('manifest', 'synthetic flag differs from current.json');
  for (const key of ['files', 'shards', 'sources', 'licences', 'coverage'] as const) {
    if (!Array.isArray(v[key])) fail('manifest', `${key} missing`);
  }
  for (const f of v.files as unknown[]) {
    if (!isRecord(f) || typeof f.path !== 'string' || typeof f.sha256 !== 'string' || !SHA256.test(f.sha256)) {
      fail('manifest', 'bad file entry');
    }
    if (typeof f.bytes !== 'number' || !Number.isInteger(f.bytes) || f.bytes < 0) fail('manifest', 'bad file size');
  }
  return v as unknown as ReleaseManifest;
}

/** A catalogue file is an array of records, each with its identifier. */
export function checkCatalogue<T>(v: unknown, what: string, idKey: string): T[] {
  if (!Array.isArray(v)) fail(what, 'not an array');
  const seen = new Set<string>();
  for (const rec of v) {
    const id = isRecord(rec) ? rec[idKey] : undefined;
    if (typeof id !== 'string' || id === '') fail(what, `record without ${idKey}`);
    if (seen.has(id)) fail(what, `duplicate ${idKey} ${id}`);
    seen.add(id);
  }
  return v as T[];
}

export const checkSeries = (v: unknown) => checkCatalogue<Series>(v, 'catalogue/series.json', 'series_id');
export const checkGeographies = (v: unknown) => checkCatalogue<Geography>(v, 'catalogue/geographies.json', 'geo_id');
export const checkPeriods = (v: unknown) => checkCatalogue<Period>(v, 'catalogue/periods.json', 'period_id');
export const checkSources = (v: unknown) =>
  checkCatalogue<SourceRelease>(v, 'catalogue/source-releases.json', 'source_release_id');

export function checkShard(v: unknown, releaseId: string, seriesId: string, shardId: string): Shard {
  if (!isRecord(v)) fail(shardId, 'not an object');
  if (v.release_id !== releaseId) {
    throw new DataError('mixed_release', `shard ${shardId} belongs to ${String(v.release_id)}, not ${releaseId}`);
  }
  if (v.shard_id !== shardId || v.series_id !== seriesId) fail(shardId, 'identity differs from the manifest');
  const columns = v.columns;
  if (
    !Array.isArray(columns) ||
    columns.length !== SHARD_COLUMNS.length ||
    columns.some((c, i) => c !== SHARD_COLUMNS[i])
  ) {
    fail(shardId, 'column order differs from the contract');
  }
  if (!Array.isArray(v.rows) || v.rows.some((r) => !Array.isArray(r) || r.length !== SHARD_COLUMNS.length)) {
    fail(shardId, 'rows do not match the columns');
  }
  return v as unknown as Shard;
}
