// Vectors from Food Trade Navigator tests/i18n.test.ts ("the language comes from ?lang= and falls
// back to English"), at the SHA pinned in docs/UPSTREAM_AUDIT.md.
import { describe, expect, it } from 'vitest';
import { createI18n, isLang, preferredLang, resolveLang } from '@/i18n';

describe('language resolution', () => {
  it('accepts only supported codes and falls back to English', () => {
    expect(resolveLang('fr')).toBe('fr');
    expect(resolveLang('en')).toBe('en');
    expect(resolveLang('de')).toBe('en');
    expect(resolveLang('toString')).toBe('en');
    expect(resolveLang('__proto__')).toBe('en');
    expect(resolveLang('')).toBe('en');
    expect(resolveLang(null)).toBe('en');
    expect(isLang('FR')).toBe(false);
  });

  it('picks the first supported browser preference by primary subtag', () => {
    expect(preferredLang(['fr-CA', 'en-US'])).toBe('fr');
    expect(preferredLang(['de-DE', 'FR'])).toBe('fr');
    expect(preferredLang(['en-GB', 'fr'])).toBe('en');
    expect(preferredLang(['de', 'es'])).toBe('en');
    expect(preferredLang(undefined)).toBe('en');
  });
});

describe('i18next instance', () => {
  it('initialises synchronously and interpolates without HTML escaping', () => {
    const i18n = createI18n('fr');
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.t('disclaimer.text', { developer: 'A & B' })).toContain('de A & B.');
  });

  it('switches language, and instances do not share state', async () => {
    const a = createI18n('en');
    const b = createI18n('en');
    await a.changeLanguage('fr');
    expect(a.t('value.missing')).toBe('Aucune donnée');
    expect(b.t('value.missing')).toBe('No data');
  });

  it('falls back to English, never to a raw key, if a French key is missing', () => {
    const i18n = createI18n('fr');
    i18n.addResource('en', 'translation', 'probe.only_en', 'English only');
    expect(i18n.t('probe.only_en' as 'value.missing')).toBe('English only');
  });
});
