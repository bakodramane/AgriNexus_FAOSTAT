import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import contentSecurityPolicy from './scripts/vite/csp.ts';
import { devData } from './scripts/vite/dev-data.ts';
import thirdPartyNotices from './scripts/vite/notices.ts';

// Base path: "/" locally, "/AgriNexus_FAOSTAT/" for GitHub Pages (ADR 0003, R-ARCH-04).
const base = process.env.AGRINEXUS_BASE ?? '/';

export default defineConfig({
  base,
  // devData applies to `vite` (dev server) only; builds never include release data (R-REL-05).
  plugins: [react(), contentSecurityPolicy(), thirdPartyNotices(), devData('releases', base)],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2023',
    sourcemap: true,
    rolldownOptions: {
      treeshake: {
        // src/core is pure TypeScript enforced by module-boundaries.test.ts; allow Rolldown to
        // split feature-only core modules into their lazy feature chunks instead of the shell.
        moduleSideEffects: (id) => !id.replace(/\\/g, '/').includes('/src/core/'),
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/setup.ts'],
    restoreMocks: true,
    // The boundary test runs ESLint with type-aware resolution; allow it time on a cold start.
    testTimeout: 30_000,
  },
});
