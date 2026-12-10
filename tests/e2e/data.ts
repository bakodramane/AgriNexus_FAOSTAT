// Serves the fixture release to the page at <base>data/ (the deploy step's location), by routing
// requests in the browser: the preview server itself never serves release data.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { type Page, test as base } from '@playwright/test';

export const E2E_RELEASES = resolve('node_modules/.cache/agrinexus-e2e/releases');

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
