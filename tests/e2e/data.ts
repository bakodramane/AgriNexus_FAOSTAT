// Serves the fixture release to the page at <base>data/ (the deploy step's location), by routing
// requests in the browser: the preview server itself never serves release data.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { type Page, test as base } from '@playwright/test';

export const E2E_RELEASES = resolve('node_modules/.cache/agrinexus-e2e/releases');
export const REAL_RELEASE_DIR = process.env.AGRINEXUS_E2E_RELEASE ? resolve(process.env.AGRINEXUS_E2E_RELEASE) : null;

export function getRealReleaseId(): string | null {
  if (!REAL_RELEASE_DIR) return null;
  const manifestPath = resolve(REAL_RELEASE_DIR, 'manifest.json');
  if (!existsSync(manifestPath)) return null;
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { release_id: string };
  return manifest.release_id;
}

/**
 * Serve a locally built real release (named by AGRINEXUS_E2E_RELEASE) over `**\/data\/**`,
 * synthesising `current.json` from its manifest and entry hashes just as `scripts/perf.mjs` does.
 */
export async function serveRealRelease(page: Page, { entry = true }: { entry?: boolean } = {}) {
  if (!REAL_RELEASE_DIR) return;
  const root = dirname(REAL_RELEASE_DIR);
  const manifestBytes = readFileSync(resolve(REAL_RELEASE_DIR, 'manifest.json'));
  const manifest = JSON.parse(manifestBytes.toString('utf8')) as {
    schema_family_version: string;
    release_id: string;
    synthetic: boolean;
  };
  const entryPath = resolve(REAL_RELEASE_DIR, 'entry.json');
  const entryFields =
    entry && existsSync(entryPath)
      ? {
          entry: `${manifest.release_id}/entry.json`,
          entry_sha256: createHash('sha256').update(readFileSync(entryPath)).digest('hex'),
        }
      : {};
  const pointer = JSON.stringify({
    schema_family_version: manifest.schema_family_version,
    release_id: manifest.release_id,
    synthetic: manifest.synthetic,
    manifest: `${manifest.release_id}/manifest.json`,
    manifest_sha256: createHash('sha256').update(manifestBytes).digest('hex'),
    ...entryFields,
  });
  await page.route('**/data/**', async (route) => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname.replace(/^.*?\/data\//, ''));
    if (rel === 'current.json') return route.fulfill({ status: 200, contentType: 'application/json', body: pointer });
    const file = resolve(root, rel);
    if (!file.startsWith(REAL_RELEASE_DIR + sep) || !existsSync(file) || !statSync(file).isFile()) {
      return route.fulfill({ status: 404, body: 'not found' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: readFileSync(file) });
  });
}

export async function serveRelease(page: Page, mutate?: (path: string, body: Buffer) => Buffer | null) {
  await page.route('**/data/**', async (route) => {
    const url = new URL(route.request().url());
    const rel = decodeURIComponent(url.pathname.replace(/^.*?\/data\//, ''));
    const file = resolve(E2E_RELEASES, rel);
    if (!file.startsWith(E2E_RELEASES + sep) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    const body = mutate ? mutate(rel, readFileSync(file)) : readFileSync(file);
    if (body === null) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
}

export async function serveNothing(page: Page) {
  await page.route('**/data/**', (route) => route.fulfill({ status: 404, body: 'not found' }));
}

/** Every test page gets the fixture release unless a test routes data itself first. */
export const test = base.extend<{ withRelease: null }>({
  withRelease: [
    async ({ page }, use) => {
      await serveRelease(page);
      await use(null);
    },
    { auto: true },
  ],
});

export const releaseFile = (rel: string) => join(E2E_RELEASES, rel);
export { expect } from '@playwright/test';

/** Types a name in the table's "Filter by name" field (UX-08), as a reader would, so the row is in the window. */
export async function filterTable(page: Page, name: string) {
  await page.getByTestId('table-filter').first().fill(name);
}

/**
 * UX-10: below 48 rem the indicator filters (series, show, scale, map mode) are in a bottom sheet behind a
 * "Filters" button. This runs `fn` with the sheet open and closes it afterwards ("Done"); from 48 rem the
 * filters are on the page and it only runs `fn`.
 */
export async function inFilters<T>(page: Page, fn: () => Promise<T>): Promise<T> {
  if ((page.viewportSize()?.width ?? 1280) >= 768) return fn();
  await page.getByTestId('filters-button').click();
  await page.getByTestId('filters-sheet').waitFor({ state: 'visible' });
  try {
    return await fn();
  } finally {
    await page.getByTestId('filters-done').click();
    await page.getByTestId('filters-sheet').waitFor({ state: 'hidden' });
  }
}
