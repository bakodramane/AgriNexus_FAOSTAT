// Pure helpers for the performance profiles (scripts/perf.mjs): percentiles, request classes, and
// the budget verdicts of BUILD_BRIEF 9.1 (R-PERF). No browser, no file system.

export const KIB = 1024;
export const MIB = 1024 * 1024;

/** Budgets of BUILD_BRIEF 9.1. Change only by ADR. */
export const BUDGETS = Object.freeze({
  shellBytes: 500 * KIB,
  firstMapBytes: 3 * MIB,
  usableMapMs: 5000,
  filterMs: 300,
});

/**
 * Throttling profiles. "mid-tier" uses the values of Lighthouse's mobile "slow 4G" profile
 * (150 ms round trip, 1.6 Mbit/s down, 750 kbit/s up, CPU four times slower than the host).
 */
export const PROFILES = Object.freeze({
  'mid-tier': {
    label: 'Mid-tier phone on slow 4G',
    latencyMs: 150,
    downloadKbps: 1638.4,
    uploadKbps: 750,
    cpuSlowdown: 4,
    viewport: { width: 412, height: 823 },
  },
  desktop: {
    label: 'Desktop, no throttling',
    latencyMs: 0,
    downloadKbps: 0,
    uploadKbps: 0,
    cpuSlowdown: 1,
    viewport: { width: 1280, height: 800 },
  },
});

/** Nearest-rank percentile (p in 0..100) of a list of numbers; null for an empty list. */
export function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

/**
 * Class of a request path for the byte budgets: `shell` (index.html and the files it loads up
 * front), `code` (lazily loaded chunks and the map worker), `geometry` (boundary files), `data`
 * (pointer, manifest, catalogue, and shards), or `other`.
 */
export function classify(pathname, shellAssets) {
  if (pathname.includes('/data/')) return pathname.includes('/geometry/') ? 'geometry' : 'data';
  if (pathname === '/' || pathname.endsWith('/index.html') || shellAssets.has(pathname)) return 'shell';
  if (/\.(m?js|css)$/.test(pathname)) return 'code';
  return 'other';
}

/** Assets index.html loads up front (module script, module preloads, and stylesheets). */
export function shellAssetsOf(html) {
  const refs = new Set();
  for (const re of [
    /<script[^>]+type="module"[^>]+src="([^"]+)"/g,
    /<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g,
    /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g,
  ]) {
    for (const m of html.matchAll(re)) refs.add(m[1]);
  }
  return refs;
}

/** Sums transferred bytes by class. */
export function bytesByClass(requests, shellAssets) {
  const sums = { shell: 0, code: 0, data: 0, geometry: 0, other: 0 };
  for (const r of requests) sums[classify(r.path, shellAssets)] += r.bytes;
  return sums;
}

/** Verdicts against the budgets: pass true or false, or null when the run did not measure it. */
export function verdicts({ shellBytes, firstMapBytes, usableP95Ms, filterP95Ms }) {
  return [
    { budget: 'Initial shell JS + CSS (compressed)', limit: BUDGETS.shellBytes, value: shellBytes, unit: 'bytes' },
    { budget: 'First map: data + geometry (compressed)', limit: BUDGETS.firstMapBytes, value: firstMapBytes, unit: 'bytes' },
    { budget: 'Time to usable map, cold p95', limit: BUDGETS.usableMapMs, value: usableP95Ms, unit: 'ms' },
    { budget: 'Filter response on cached slices, p95 (slower of the two maps)', limit: BUDGETS.filterMs, value: filterP95Ms, unit: 'ms', strict: true },
  ].map((v) => ({ ...v, pass: v.value === null ? null : v.strict ? v.value < v.limit : v.value <= v.limit }));
}
