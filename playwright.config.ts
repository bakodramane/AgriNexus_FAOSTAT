import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
import { PAGES, ROOT } from './tests/e2e/servers.ts';

// Use the browser Playwright installed for this version if present; otherwise fall back to a
// preinstalled Chromium (PW_CHROMIUM_PATH, or the sandbox default). Never downloads a browser.
const fallback = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const executablePath = process.env.PW_USE_BUNDLED ? undefined : existsSync(fallback) ? fallback : undefined;

const port = ROOT.port;

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}/`,
    trace: 'off',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-360', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 } } },
  ],
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${port} --strictPort --bypass-lock`,
      url: `http://localhost:${port}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    // The same source built for the GitHub Pages base, for tests/e2e/security.spec.ts. --bypass-lock:
    // Vite otherwise refuses a second preview of one project.
    {
      command: `npx vite build --outDir ${PAGES.dist} --emptyOutDir && npx vite preview --outDir ${PAGES.dist} --port ${PAGES.port} --strictPort --bypass-lock`,
      url: `http://localhost:${PAGES.port}${PAGES.path}`,
      env: { AGRINEXUS_BASE: PAGES.path },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
