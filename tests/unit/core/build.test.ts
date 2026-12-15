// Unit tests for "Build with FAOSTAT" hub pure metadata (M5-08; R-FAO-03, R-FAO-06,
// R-BRAND-01 to R-BRAND-07, P-BU-01, D-130).
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_BUILD_EXTERNAL_HOSTS,
  BUILD_EXTERNAL_LINKS,
  BUILD_RECIPES,
  CAPACITY_TEMPLATES,
  GALLERY_EXAMPLES,
  isAllowedBuildUrl,
} from '@/core';
import { en } from '@/i18n/messages/en';
import { fr } from '@/i18n/messages/fr';

describe('Build with FAOSTAT pure metadata (M5-08)', () => {
  it('allows only HTTPS URLs on verified FAO hosts', () => {
    expect(ALLOWED_BUILD_EXTERNAL_HOSTS).toEqual(['www.fao.org', 'bulks-faostat.fao.org']);
    expect(isAllowedBuildUrl('https://www.fao.org/faostat/en/')).toBe(true);
    expect(isAllowedBuildUrl('https://bulks-faostat.fao.org/production/datasets_E.json')).toBe(true);
    // Reject HTTP, unverified or login-gated API hosts, arbitrary domains, and invalid URLs.
    expect(isAllowedBuildUrl('http://www.fao.org/faostat/en/')).toBe(false);
    expect(isAllowedBuildUrl('https://faostatservices.fao.org/api/v1/en/')).toBe(false);
    expect(isAllowedBuildUrl('https://example.com/faostat')).toBe(false);
    expect(isAllowedBuildUrl('not a url')).toBe(false);
  });

  it('keeps every external hub link on an allowed, verified FAO host with a checked date and no invented API endpoints', () => {
    expect(BUILD_EXTERNAL_LINKS.faostatDeveloperSignIn.url).toBe('https://www.fao.org/faostat/en/#developer-portal/sign-in');
    for (const [key, link] of Object.entries(BUILD_EXTERNAL_LINKS)) {
      expect(isAllowedBuildUrl(link.url), `${key} must be an allowed HTTPS FAO URL`).toBe(true);
      expect(link.checkedDate, `${key} must record ISO checkedDate`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(link.url).not.toContain('faostatservices.fao.org');
      expect(link.url).not.toContain('/api/v1/');
    }
  });

  it('links every recipe to a valid Example Gallery example and records pinned toolchains and commands', () => {
    const galleryIds = new Set(GALLERY_EXAMPLES.map((ex) => ex.id));
    expect(BUILD_RECIPES.map((r) => r.id)).toEqual(['python', 'r', 'typescript']);
    for (const recipe of BUILD_RECIPES) {
      expect(galleryIds.has(recipe.galleryExampleId), `${recipe.id} galleryExampleId must exist`).toBe(true);
      expect(recipe.pinnedToolchain.length).toBeGreaterThan(10);
      expect(recipe.ciCommand.length).toBeGreaterThan(5);
      expect(recipe.manualCommand.length).toBeGreaterThan(10);
      expect(['tested_in_ci', 'manual', 'blocked']).toContain(recipe.ciStatus);
    }
  });

  it('keeps capacity-development templates strictly data-free (R-FAO-06)', () => {
    expect(CAPACITY_TEMPLATES.map((t) => t.id)).toEqual(['series-register', 'reconciliation-log']);
    const register = CAPACITY_TEMPLATES.find((t) => t.id === 'series-register');
    const csv = CAPACITY_TEMPLATES.find((t) => t.id === 'reconciliation-log');
    expect(register?.skeleton).toContain('null (never 0)');
    expect(register?.skeleton).toContain('<FAOSTAT_DOMAIN_CODE>');
    // CSV template has header row only — zero data rows.
    const csvLines = (csv?.skeleton ?? '').split('\n').filter(Boolean);
    expect(csvLines).toHaveLength(1);
    expect(csvLines[0]).toContain('faostat_flag');
    expect(csvLines[0]).toContain('national_source');
  });

  it('preserves descriptive non-endorsement wording and zero invented API endpoints in EN and FR copy', () => {
    const enText = JSON.stringify(en.build);
    const frText = JSON.stringify(fr.build);
    expect(enText).not.toContain('faostatservices.fao.org');
    expect(frText).not.toContain('faostatservices.fao.org');
    expect(enText).not.toContain('/api/v1/');
    expect(frText).not.toContain('/api/v1/');
    expect(en.build.brand.disclaimer).toContain('independent');
    expect(en.build.brand.disclaimer).toContain('not an official product of FAO');
    expect(fr.build.brand.disclaimer).toContain('indépendant');
    expect(fr.build.brand.disclaimer).toContain('pas un produit officiel de la FAO');
    expect(en.build.api.loginNotice.toLowerCase()).toContain('sign-in');
    expect(fr.build.api.loginNotice.toLowerCase()).toContain('connexion');
  });
});
