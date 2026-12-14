// Shape checks for release documents (R-SEC-01). The pipeline validates every record against the full
// JSON Schemas before a release is written, and every file is hash-checked against its manifest on
// arrival, so the app checks only what it relies on to stay safe and correct: identities, versions,
// paths, and the shard column order. Full schema validation in the browser would need Ajv's runtime
// code generation, which the planned Content-Security-Policy forbids (decision D-19).
import {
  type AreaLatest,
  type DerivedIndicator,
  type DomainInventory,
  SCHEMA_FAMILY_VERSION,
  SHARD_COLUMNS,
  type Geography,
  type LatestIndex,
  type Period,
  type ReleaseManifest,
  type ReleasePointer,
  type Series,
  type SeriesIndex,
  type Shard,
  type SourceRelease,
  TRADE_SHARD_COLUMNS,
  type TradeIndex,
  type TradeRegions,
  type TradeShard,
} from '@/core';
import { DataError } from './verified';

const RELEASE_ID = /^[a-z0-9][a-z0-9._-]*$/;
const SHA256 = /^[0-9a-f]{64}$/;
const SAFE_PATH = /^(?!.*\.\.)[a-z0-9][a-z0-9._/-]*\.json$/;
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
  // The release entry (contracts 1.9.0, ADR 0006): both fields or neither.
  if (v.entry !== undefined || v.entry_sha256 !== undefined) {
    if (v.entry !== `${id}/entry.json`) fail('current.json', 'entry path does not match release_id');
    if (typeof v.entry_sha256 !== 'string' || !SHA256.test(v.entry_sha256)) fail('current.json', 'bad entry hash');
  }
  return v as unknown as ReleasePointer;
}

/**
 * The manifest, or the release entry when the pointer names one (contracts 1.9.0, ADR 0006): the same
 * shape, with `scope: "entry"` and every file but the shards.
 */
export function checkManifest(v: unknown, pointer: ReleasePointer, scope: 'complete' | 'entry' = 'complete'): ReleaseManifest {
  const what = scope === 'entry' ? 'entry' : 'manifest';
  if (!isRecord(v)) fail(what, 'not an object');
  checkFamilyVersion(v.schema_family_version, what);
  if (v.release_id !== pointer.release_id) {
    throw new DataError('mixed_release', `${what} is ${String(v.release_id)}, pointer names ${pointer.release_id}`);
  }
  if (v.synthetic !== pointer.synthetic) fail(what, 'synthetic flag differs from current.json');
  // A manifest built before 1.9.0 has no scope and is complete.
  if ((v.scope ?? 'complete') !== scope) fail(what, `scope is ${String(v.scope)}, expected ${scope}`);
  for (const key of ['files', 'shards', 'sources', 'licences', 'coverage'] as const) {
    if (!Array.isArray(v[key])) fail(what, `${key} missing`);
  }
  checkFileEntries(v.files as unknown[], what);
  return v as unknown as ReleaseManifest;
}

function checkFileEntries(files: unknown[], what: string): void {
  for (const f of files) {
    if (!isRecord(f) || typeof f.path !== 'string' || typeof f.sha256 !== 'string' || !SHA256.test(f.sha256)) {
      fail(what, 'bad file entry');
    }
    if (typeof f.bytes !== 'number' || !Number.isInteger(f.bytes) || f.bytes < 0) fail(what, 'bad file size');
  }
}

/** The identity every index file carries: contracts major, release, and synthetic flag. */
function checkIndexIdentity(v: unknown, what: string, pointer: ReleasePointer): asserts v is Rec {
  if (!isRecord(v)) fail(what, 'not an object');
  checkFamilyVersion(v.schema_family_version, what);
  if (v.release_id !== pointer.release_id) {
    throw new DataError('mixed_release', `${what} belongs to ${String(v.release_id)}, not ${pointer.release_id}`);
  }
  if (v.synthetic !== pointer.synthetic) fail(what, 'synthetic flag differs from current.json');
}

/** index/series/<series>.json (1.9.0): one series' shard files with their hashes. */
export function checkSeriesIndex(v: unknown, pointer: ReleasePointer, seriesId: string): SeriesIndex {
  const what = `index of ${seriesId}`;
  checkIndexIdentity(v, what, pointer);
  if (v.series_id !== seriesId) fail(what, 'series differs from the one asked for');
  if (!Array.isArray(v.files)) fail(what, 'files missing');
  checkFileEntries(v.files, what);
  return v as unknown as SeriesIndex;
}

/** index/latest.json (1.9.0): the per-area latest-value files with their hashes. */
export function checkLatestIndex(v: unknown, pointer: ReleasePointer): LatestIndex {
  const what = 'index/latest.json';
  checkIndexIdentity(v, what, pointer);
  if (!Array.isArray(v.areas)) fail(what, 'areas missing');
  const seen = new Set<string>();
  for (const a of v.areas as unknown[]) {
    if (!isRecord(a) || typeof a.geo_id !== 'string' || typeof a.path !== 'string' || !SAFE_PATH.test(a.path)) fail(what, 'bad area entry');
    if (typeof a.sha256 !== 'string' || !SHA256.test(a.sha256)) fail(what, 'bad area hash');
    if (typeof a.bytes !== 'number' || !Number.isInteger(a.bytes) || a.bytes < 0) fail(what, 'bad area size');
    if (seen.has(a.geo_id)) fail(what, `area ${a.geo_id} listed twice`);
    seen.add(a.geo_id);
  }
  return v as unknown as LatestIndex;
}

/** index/latest/<area>.json (1.9.0): the latest observation of each series for one area, in shard rows. */
export function checkAreaLatest(v: unknown, pointer: ReleasePointer, geoId: string): AreaLatest {
  const what = `latest values of ${geoId}`;
  checkIndexIdentity(v, what, pointer);
  if (v.geo_id !== geoId) fail(what, 'area differs from the one asked for');
  checkColumnsAndRows(v, what);
  const ids = v.series_ids;
  if (!Array.isArray(ids) || ids.length !== (v.rows as unknown[]).length || ids.some((s) => typeof s !== 'string')) {
    fail(what, 'series_ids do not match the rows');
  }
  if (new Set(ids).size !== ids.length) fail(what, 'a series is named twice');
  if ((v.rows as unknown[][]).some((r) => r[0] !== geoId)) fail(what, 'a row belongs to another area');
  return v as unknown as AreaLatest;
}

function checkColumnsAndRows(v: Rec, what: string): void {
  const columns = v.columns;
  if (
    !Array.isArray(columns) ||
    columns.length !== SHARD_COLUMNS.length ||
    columns.some((c, i) => c !== SHARD_COLUMNS[i])
  ) {
    fail(what, 'column order differs from the contract');
  }
  if (!Array.isArray(v.rows) || v.rows.some((r) => !Array.isArray(r) || r.length !== SHARD_COLUMNS.length)) {
    fail(what, 'rows do not match the columns');
  }
}

/** index/trade/<item>.json (1.10.0): one commodity's trade shards, one per reporter and decade, with hashes. */
export function checkTradeIndex(v: unknown, pointer: ReleasePointer, itemCode: string): TradeIndex {
  const what = `trade index of item ${itemCode}`;
  checkIndexIdentity(v, what, pointer);
  if (v.item_code !== itemCode) fail(what, 'item differs from the one asked for');
  if (!Array.isArray(v.files)) fail(what, 'files missing');
  checkFileEntries(v.files, what);
  for (const f of v.files as Rec[]) {
    if (!SAFE_PATH.test(f.path as string) || typeof f.reporter_geo_id !== 'string') fail(what, 'bad trade file entry');
    if (typeof f.period_start !== 'string' || typeof f.period_end !== 'string') fail(what, 'bad trade file period');
  }
  return v as unknown as TradeIndex;
}

const REGION_CODE = /^[0-9]{3}$/;

/** index/trade/<item>-regions.json (1.11.0, M3-08): one commodity's bilateral trade summed by M49 region. */
export function checkTradeRegions(v: unknown, pointer: ReleasePointer, itemCode: string): TradeRegions {
  const what = `regional trade of item ${itemCode}`;
  checkIndexIdentity(v, what, pointer);
  if (v.item_code !== itemCode) fail(what, 'item differs from the one asked for');
  if (typeof v.source_release_id !== 'string') fail(what, 'source release missing');
  if (!Array.isArray(v.regions) || !Array.isArray(v.flows) || !Array.isArray(v.totals) || !isRecord(v.excluded)) fail(what, 'parts missing');
  const codes = new Set<string>();
  for (const r of v.regions as Rec[]) {
    if (typeof r.code !== 'string' || !REGION_CODE.test(r.code) || !isRecord(r.label)) fail(what, 'bad region');
    codes.add(r.code);
  }
  const flowOk = (f: Rec) =>
    typeof f.period_id === 'string' &&
    (f.direction === 'import' || f.direction === 'export') &&
    (f.measure === 'quantity' || f.measure === 'value') &&
    codes.has(f.reporter_region as string) &&
    codes.has(f.partner_region as string) &&
    typeof f.value === 'number' &&
    Number.isFinite(f.value) &&
    Number.isInteger(f.reporters) &&
    Number.isInteger(f.negative_rows);
  if (!(v.flows as unknown[]).every((f) => isRecord(f) && flowOk(f))) fail(what, 'bad regional flow');
  const totalOk = (t: Rec) =>
    typeof t.period_id === 'string' &&
    (t.direction === 'import' || t.direction === 'export') &&
    (t.measure === 'quantity' || t.measure === 'value') &&
    codes.has(t.region as string) &&
    (t.value === null || (typeof t.value === 'number' && Number.isFinite(t.value))) &&
    Number.isInteger(t.reporters) &&
    Number.isInteger(t.matrix_reporters);
  if (!(v.totals as unknown[]).every((t) => isRecord(t) && totalOk(t))) fail(what, 'bad regional total');
  return v as unknown as TradeRegions;
}

/** trade/<item>/<reporter>/<decade>.json (1.10.0): bilateral rows of one commodity, reporter, and decade. */
export function checkTradeShard(v: unknown, pointer: ReleasePointer, itemCode: string, reporterGeoId: string, path: string): TradeShard {
  const what = `trade shard ${path}`;
  checkIndexIdentity(v, what, pointer);
  if (v.record_type !== 'bilateral') fail(what, 'not bilateral rows');
  if (v.item_code !== itemCode || v.reporter_geo_id !== reporterGeoId) fail(what, 'identity differs from its index');
  if (typeof v.commodity_id !== 'string' || typeof v.reporter_code !== 'string' || typeof v.source_release_id !== 'string') {
    fail(what, 'identity fields missing');
  }
  if (!isRecord(v.units)) fail(what, 'units missing');
  const columns = v.columns;
  if (!Array.isArray(columns) || columns.length !== TRADE_SHARD_COLUMNS.length || columns.some((c, i) => c !== TRADE_SHARD_COLUMNS[i])) {
    fail(what, 'column order differs from the contract');
  }
  if (!Array.isArray(v.rows) || v.rows.some((r) => !Array.isArray(r) || r.length !== TRADE_SHARD_COLUMNS.length)) {
    fail(what, 'rows do not match the columns');
  }
  return v as unknown as TradeShard;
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
export const checkDerivedIndicators = (v: unknown) =>
  checkCatalogue<DerivedIndicator>(v, 'catalogue/derived-indicators.json', 'output_series_id');

const VALID_AVAIL = new Set(['in_agrinexus', 'at_source_not_integrated', 'restricted_or_pending']);

/** catalogue/domains.json (1.16.0, M5-06): live FAOSTAT domain inventory and proposed roadmap. */
export function checkDomainInventory(v: unknown, pointer: ReleasePointer): DomainInventory {
  const what = 'catalogue/domains.json';
  checkIndexIdentity(v, what, pointer);
  if (typeof v.catalogue_date !== 'string' || typeof v.catalogue_url !== 'string') {
    fail(what, 'catalogue metadata missing');
  }
  if (!isRecord(v.counts) || !Array.isArray(v.domains) || !Array.isArray(v.supplementary_sources)) {
    fail(what, 'counts, domains, or supplementary_sources missing');
  }
  const seen = new Set<string>();
  for (const d of v.domains as unknown[]) {
    if (!isRecord(d) || typeof d.code !== 'string' || !d.code || typeof d.name !== 'string') {
      fail(what, 'bad domain entry');
    }
    if (typeof d.availability !== 'string' || !VALID_AVAIL.has(d.availability)) {
      fail(what, `bad availability on ${d.code}`);
    }
    if (seen.has(d.code)) fail(what, `duplicate domain ${d.code}`);
    seen.add(d.code);
  }
  return v as unknown as DomainInventory;
}

export function checkShard(v: unknown, releaseId: string, seriesId: string, shardId: string): Shard {
  if (!isRecord(v)) fail(shardId, 'not an object');
  if (v.release_id !== releaseId) {
    throw new DataError('mixed_release', `shard ${shardId} belongs to ${String(v.release_id)}, not ${releaseId}`);
  }
  if (v.shard_id !== shardId || v.series_id !== seriesId) fail(shardId, 'identity differs from the manifest');
  checkColumnsAndRows(v, shardId);
  return v as unknown as Shard;
}
