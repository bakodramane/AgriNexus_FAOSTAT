import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Base path: "/" locally, "/AgriNexus_FAOSTAT/" for GitHub Pages (ADR 0003, R-ARCH-04).
const base = process.env.AGRINEXUS_BASE ?? '/';

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2023',
    sourcemap: true,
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
