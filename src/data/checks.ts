// The release's own quality checks (R-GATE, reconciliation): validation.json, listed in the manifest
// and verified by its hash like every other file. Read only when a reader opens the checks, and
// reduced to counts: the sample's size and mismatches, the derived recomputation, and the warnings by
// code. Nothing here claims more than the sample shows.
import { type LoadedRelease, expectedFor } from './release';
import { DataError, type Fetcher, fetchJson, joinPath } from './verified';

export interface ReleaseChecks {
  /** Path of validation.json in the release, for a link to the full report. */
  path: string;
  errors: number;
  warnings: { code: string; count: number }[];
  /** Seeded stratified sample re-read from the source files; null for synthetic releases. */
  reconciliation: { seed: number; population: number; sampled: number; strata: number; mismatches: number } | null;
  /** Every derived observation recomputed independently; null when the release has no derived series. */
  derived: { series: number; checked: number; mismatches: number } | null;
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads the counts out of a validation report; anything malformed is refused, never guessed. */
export function checksFrom(report: unknown, path: string): ReleaseChecks {
  const bad = (what: string): never => {
    throw new DataError('invalid', `validation report: ${what}`);
  };
  if (!isRecord(report) || !Array.isArray(report.errors) || !Array.isArray(report.warnings)) return bad('errors and warnings');
  const warnings = report.warnings.map((w) => {
    if (!isRecord(w) || typeof w.code !== 'string' || !isCount(w.count)) return bad('warning');
    return { code: w.code, count: w.count };
  });
  let reconciliation: ReleaseChecks['reconciliation'] = null;
  if (report.reconciliation !== undefined) {
    const r = report.reconciliation;
    if (!isRecord(r) || !isCount(r.seed) || !isCount(r.population) || !isCount(r.sample_size) || !isCount(r.mismatches) || !Array.isArray(r.strata)) {
      return bad('reconciliation');
    }
    reconciliation = { seed: r.seed, population: r.population, sampled: r.sample_size, strata: r.strata.length, mismatches: r.mismatches };
  }
  let derived: ReleaseChecks['derived'] = null;
  if (report.derived_check !== undefined) {
    const d = report.derived_check;
    if (!isRecord(d) || !isCount(d.series) || !isCount(d.checked) || !isCount(d.mismatches)) return bad('derived_check');
    derived = { series: d.series, checked: d.checked, mismatches: d.mismatches };
  }
  return { path, errors: report.errors.length, warnings, reconciliation, derived };
}

export async function loadChecks(release: LoadedRelease, fetcher: Fetcher, signal?: AbortSignal): Promise<ReleaseChecks> {
  const path = release.manifest.validation.path;
  const { json } = await fetchJson(fetcher, joinPath(release.root, path), expectedFor(release.fileByPath, path), signal);
  return checksFrom(json, path);
}
