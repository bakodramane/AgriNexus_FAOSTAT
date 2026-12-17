import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// The live smoke test (M6-09, docs/DEPLOYMENT.md): runs tests/e2e/live-smoke.spec.ts against the site named
// by AGRINEXUS_LIVE_URL, for example the deployed Pages URL or a local `vite preview` of the staged build.
// It builds nothing and starts no server; the other e2e specs skip this one when the variable is unset.
const fallback = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const executablePath = process.env.PW_USE_BUNDLED ? undefined : existsSync(fallback) ? fallback : undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: 'live-smoke.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    trace: 'off',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }],
});
