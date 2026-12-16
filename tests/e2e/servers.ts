// The two production builds the e2e run serves: the root base, and the GitHub Pages base (ADR 0003),
// which tests/e2e/security.spec.ts also checks. Shared with playwright.config.ts.
export const ROOT = { name: 'root base', port: 4173, path: '/', dist: 'dist' } as const;
export const PAGES = { name: 'Pages base', port: 4174, path: '/AgriNexus_FAOSTAT/', dist: 'node_modules/.cache/agrinexus-e2e/dist-pages' } as const;
