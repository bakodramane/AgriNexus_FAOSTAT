// Release loading (R-REL-01, R-REL-03). One chain of hashes pins every request: current.json names the
// release and the hash of its entry (contracts 1.9.0, ADR 0006) or, for older releases, its manifest;
// that document names every file the page may read with its hash, the shards through per-series
// indexes; nothing outside the chain is ever requested.
import type {
  DerivedIndicator,
  DomainInventory,
  Geography,
  Period,
  ReleaseManifest,
  ReleasePointer,
  Series,
  SourceRelease,
} from '@/core';
import {
  checkDerivedIndicators,
  checkDomainInventory,
  checkGeographies,
  checkManifest,
  checkPeriods,
  checkPointer,
  checkSeries,
  checkSources,
} from './guards';
import { DataError, type Expected, type Fetcher, fetchJson, joinPath } from './verified';

export interface LoadedRelease {
  /** URL of the releases directory, ending in "/". */
  base: string;
  /** URL of this release's directory, ending in "/". */
  root: string;
  pointer: ReleasePointer;
  /** The release entry (`scope: "entry"`) when the pointer names one, otherwise the complete manifest. */
  manifest: ReleaseManifest;
  series: Series[];
  geographies: Geography[];
  periods: Period[];
  sources: SourceRelease[];
  /** Live FAOSTAT domain inventory (contracts 1.16.0); null on older releases. */
  domains: DomainInventory | null;
  /** Derived indicator method records (contracts 1.6.0); empty when absent. */
  derivedIndicators: DerivedIndicator[];
  seriesById: ReadonlyMap<string, Series>;
  geoById: ReadonlyMap<string, Geography>;
  periodById: ReadonlyMap<string, Period>;
  sourceById: ReadonlyMap<string, SourceRelease>;
  derivedBySeriesId: ReadonlyMap<string, DerivedIndicator>;
  coverageBySeriesId: ReadonlyMap<string, ReleaseManifest['coverage'][number]>;
  /** File entries by path, for hash checks on every later request; shards come from series indexes. */
  fileByPath: ReadonlyMap<string, Expected>;
}

export const CATALOGUE_FILES = {
  series: 'catalogue/series.json',
  geographies: 'catalogue/geographies.json',
  periods: 'catalogue/periods.json',
  sources: 'catalogue/source-releases.json',
  domains: 'catalogue/domains.json',
  derived: 'catalogue/derived-indicators.json',
} as const;

export function expectedFor(fileByPath: ReadonlyMap<string, Expected>, path: string): Expected {
  const entry = fileByPath.get(path);
  if (!entry) throw new DataError('not_in_release', `${path} is not listed in the manifest`);
  return entry;
}

/**
 * Load the release named by `<base>current.json`. The pointer is fetched without the HTTP cache so a
 * new deployment is noticed; release files are immutable and may come from cache, because their
 * hashes are checked anyway.
 */
export async function loadRelease(base: string, fetcher: Fetcher, signal?: AbortSignal): Promise<LoadedRelease> {
  const { json: pointerJson } = await fetchJson(fetcher, `${base}current.json`, null, signal, 'no-cache');
  const pointer = checkPointer(pointerJson);
  const root = `${base}${pointer.release_id}/`;
  // The entry when the pointer names one: the manifest's shape without the shard hashes (ADR 0006).
  const scope = pointer.entry ? 'entry' : 'complete';
  const docPath = pointer.entry ?? pointer.manifest;
  const hash = pointer.entry ? pointer.entry_sha256 : pointer.manifest_sha256;
  const { json: manifestJson } = await fetchJson(fetcher, joinPath(base, docPath), null, signal).then((r) => {
    if (r.sha256 !== hash) {
      throw new DataError('integrity', `${scope === 'entry' ? 'entry' : 'manifest'} hash differs from current.json (stale cache or partial deployment)`);
    }
    return r;
  });
  const manifest = checkManifest(manifestJson, pointer, scope);
  const fileByPath = new Map(manifest.files.map((f) => [f.path, { sha256: f.sha256, bytes: f.bytes }]));

  const get = async (path: string) =>
    (await fetchJson(fetcher, joinPath(root, path), expectedFor(fileByPath, path), signal)).json;
  const [series, geographies, periods, sources, domains, derivedIndicators] = await Promise.all([
    get(CATALOGUE_FILES.series).then(checkSeries),
    get(CATALOGUE_FILES.geographies).then(checkGeographies),
    get(CATALOGUE_FILES.periods).then(checkPeriods),
    get(CATALOGUE_FILES.sources).then(checkSources),
    fileByPath.has(CATALOGUE_FILES.domains)
      ? get(CATALOGUE_FILES.domains).then((v) => checkDomainInventory(v, pointer))
      : Promise.resolve(null),
    fileByPath.has(CATALOGUE_FILES.derived)
      ? get(CATALOGUE_FILES.derived).then(checkDerivedIndicators)
      : Promise.resolve<DerivedIndicator[]>([]),
  ]);
  for (const s of sources) {
    if (s.release_id !== pointer.release_id) {
      throw new DataError('mixed_release', `source ${s.source_release_id} belongs to ${s.release_id}`);
    }
  }
  return {
    base,
    root,
    pointer,
    manifest,
    series,
    geographies,
    periods,
    sources,
    domains,
    derivedIndicators,
    seriesById: new Map(series.map((s) => [s.series_id, s])),
    geoById: new Map(geographies.map((g) => [g.geo_id, g])),
    periodById: new Map(periods.map((p) => [p.period_id, p])),
    sourceById: new Map(sources.map((s) => [s.source_release_id, s])),
    derivedBySeriesId: new Map(derivedIndicators.map((d) => [d.output_series_id, d])),
    coverageBySeriesId: new Map(manifest.coverage.map((c) => [c.series_id, c])),
    fileByPath,
  };
}

/** Per-source as-of dates for display (R-REL-03): edition and retrieval date of each source. */
export interface AsOf {
  sourceReleaseId: string;
  sourceId: string;
  domain: string | null;
  edition: string;
  retrieved: string;
  licence: string;
}

export function asOfDates(release: LoadedRelease): AsOf[] {
  return release.sources.map((s) => ({
    sourceReleaseId: s.source_release_id,
    sourceId: s.source_id,
    domain: s.domain,
    edition: s.edition,
    retrieved: s.retrieval_utc,
    licence: s.licence,
  }));
}
