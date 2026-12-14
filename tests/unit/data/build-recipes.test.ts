// Filesystem verification for standalone recipes under `recipes/` (M5-08; R-FAO-03, P-BU-01, D-130).
// Runs under `tests/unit/data/` where Node types are available; inspects only committed files in
// `recipes/`, so it works identically in CI without building a local release first.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUILD_RECIPES } from '@/core';

describe('recipes/ directory matches Build with FAOSTAT hub metadata (M5-08)', () => {
  it('matches the subdirectories of recipes/ 1-to-1 with zero stale or undocumented entries', () => {
    const dirsOnDisk = readdirSync('recipes', { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    const dirsInHub = BUILD_RECIPES.map((r) => r.id).sort();
    expect(dirsOnDisk).toEqual(dirsInHub);
  });

  it('every recipe entry file, bilingual README, and synthetic expected JSON exists on disk', () => {
    for (const recipe of BUILD_RECIPES) {
      expect(existsSync(recipe.folder), `${recipe.folder} missing`).toBe(true);
      expect(existsSync(recipe.entryFile), `${recipe.entryFile} missing`).toBe(true);
      expect(existsSync(recipe.expectedFile), `${recipe.expectedFile} missing`).toBe(true);
      expect(existsSync(recipe.readmeEn), `${recipe.readmeEn} missing`).toBe(true);
      expect(existsSync(recipe.readmeFr), `${recipe.readmeFr} missing`).toBe(true);

      const expected = JSON.parse(readFileSync(recipe.expectedFile, 'utf8')) as {
        synthetic?: boolean;
      };
      expect(expected.synthetic, `${recipe.expectedFile} must carry synthetic: true`).toBe(true);

      // Recipes must be standalone and must never import AgriNexus application or pipeline code.
      const source = readFileSync(recipe.entryFile, 'utf8');
      expect(source).not.toMatch(/from\s+['"]@\/|import\s+agrinexus|from\s+agrinexus|pipeline\/src/);
    }
  });

  it('pins toolchains and lock/manifest files for every language recipe', () => {
    expect(existsSync(join('recipes', 'python', 'pyproject.toml'))).toBe(true);
    expect(existsSync(join('recipes', 'python', 'uv.lock'))).toBe(true);
    expect(existsSync(join('recipes', 'r', 'DESCRIPTION'))).toBe(true);
    expect(existsSync(join('recipes', 'typescript', 'package.json'))).toBe(true);
  });
});
