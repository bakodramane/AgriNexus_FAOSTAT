// ESLint flat config. Module boundaries (R-ARCH-02, CLAUDE.md "Layout"):
// - src/core is pure TypeScript: no React, no browser globals, no imports from other src modules.
// - src/data, src/geo, src/ui, src/i18n never import from src/app or src/features.
// - src/features/<name> imports core, data, geo, ui, i18n; never another feature or src/app.
import js from '@eslint/js';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { importX } from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export const FEATURES = [
  'agriculture',
  'food-security',
  'trade',
  'climate',
  'compare',
  'catalogue',
  'build',
  'profile',
];

const LOWER_LAYERS = ['data', 'geo', 'ui', 'i18n'];

const zones = [
  {
    target: './src/core',
    from: ['./src/app', './src/features', ...LOWER_LAYERS.map((m) => `./src/${m}`)],
    message: 'src/core is pure and must not import other src modules.',
  },
  ...LOWER_LAYERS.map((m) => ({
    target: `./src/${m}`,
    from: ['./src/app', './src/features'],
    message: `src/${m} must not import src/app or src/features.`,
  })),
  {
    target: './src/features',
    from: './src/app',
    message: 'Features must not import the app shell.',
  },
  ...FEATURES.map((f) => ({
    target: `./src/features/${f}`,
    from: './src/features',
    except: [`./${f}`],
    message: 'Features never import each other; share code through core, data, geo, ui, or i18n.',
  })),
];

const FRAMEWORK_IMPORTS = [
  'react',
  'react-dom',
  'react-dom/client',
  'react/jsx-runtime',
  'maplibre-gl',
  'echarts',
  'zustand',
  'i18next',
  'react-i18next',
];

const BROWSER_GLOBALS = ['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'location', 'fetch'];

export default tseslint.config(
  {
    ignores: ['dist', 'coverage', 'node_modules', 'playwright-report', 'test-results', 'pipeline', 'releases'],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.browser },
    },
    plugins: { 'import-x': importX, 'react-hooks': reactHooks },
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver({ project: './tsconfig.app.json' })],
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'import-x/no-restricted-paths': ['error', { zones }],
      'import-x/no-cycle': 'error',
    },
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: FRAMEWORK_IMPORTS.map((name) => ({
            name,
            message: 'src/core must not depend on UI frameworks or the browser.',
          })),
        },
      ],
      'no-restricted-globals': [
        'error',
        ...BROWSER_GLOBALS.map((name) => ({ name, message: 'src/core must not use browser globals.' })),
      ],
    },
  },
  {
    files: ['src/core/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error', { selector: 'Program', message: 'src/core holds no JSX/TSX files.' }],
    },
  },
  {
    files: ['*.config.{js,ts}', 'scripts/**/*.mjs', 'tests/e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
);
