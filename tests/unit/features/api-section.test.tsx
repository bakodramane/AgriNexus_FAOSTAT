// The FAOSTAT API section of the Overview (Part C): bilingual, links to the portal and the Terms of Use,
// placeholders only, community libraries described as community-driven, the disclaimer beside it, and none
// of the wording or credentials that the brief forbids.
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import ApiSection from '@/features/overview/ApiSection';
import { en } from '@/i18n/messages/en';
import { fr } from '@/i18n/messages/fr';
import { renderWithI18n } from '../render';

function strings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (node && typeof node === 'object') return Object.values(node).flatMap(strings);
  return [];
}

describe('FAOSTAT API section', () => {
  it('en: names the portal and the Terms of Use, shows placeholders, and keeps the disclaimer beside it', () => {
    renderWithI18n(<ApiSection />, 'en');
    const section = screen.getByTestId('api-section');
    expect(within(section).getByRole('heading', { level: 2, name: 'Get the data yourself: the FAOSTAT API' })).toBeTruthy();
    expect(within(section).getAllByRole('heading', { level: 3 }).length).toBe(2); // order: h2, then h3
    expect(screen.getByTestId('api-portal-link').getAttribute('href')).toBe('https://www.fao.org/faostat/en/#developer-portal');
    expect(screen.getByTestId('api-terms-link').getAttribute('href')).toBe('https://www.fao.org/contact-us/terms/db-terms-of-use/en/');
    expect(screen.getByTestId('api-example-data').textContent).toContain('area=106&item=15&element=2510&year=2022');
    expect(screen.getByTestId('api-example-data').textContent).toContain('<YOUR_ACCESS_TOKEN>');
    expect(section.textContent).toContain('60 minutes');
    expect(section.textContent).toContain('community-driven');
    const disclaimer = screen.getByTestId('api-disclaimer').textContent ?? '';
    expect(disclaimer).toMatch(/independent open-source project/);
    expect(disclaimer).toMatch(/not an official product of the Food and Agriculture Organization/);
  });

  it('fr: the same section in French, with the French portal and terms links', () => {
    renderWithI18n(<ApiSection />, 'fr');
    expect(screen.getByRole('heading', { level: 2, name: 'Accéder vous-même aux données\u202f: l’API FAOSTAT' })).toBeTruthy();
    expect(screen.getByTestId('api-portal-link').getAttribute('href')).toBe('https://www.fao.org/faostat/fr/#developer-portal');
    expect(screen.getByTestId('api-terms-link').getAttribute('href')).toBe('https://www.fao.org/contact-us/terms/db-terms-of-use/fr/');
    expect(screen.getByTestId('api-section').textContent).toContain('développées par la communauté');
    expect(screen.getByTestId('api-disclaimer').textContent).toMatch(/projet open source indépendant|indépendant/);
  });

  it('links to the three community libraries, each marked external, with link text that names it', () => {
    renderWithI18n(<ApiSection />, 'en');
    const names = ['api-lib-python', 'api-lib-r', 'api-lib-mcp'].map((id) => screen.getByTestId(id));
    expect(names.map((a) => a.textContent)).toEqual(['Python package faostat (PyPI)', 'R package FAOSTAT (CRAN)', 'faostat-mcp (GitHub)']);
    for (const a of [...names, screen.getByTestId('api-portal-link'), screen.getByTestId('api-terms-link')]) {
      expect(a.getAttribute('rel')).toBe('noopener noreferrer');
      expect(a.parentElement?.textContent).toMatch(/external site/);
    }
  });

  it.each([
    ['en', en],
    ['fr', fr],
  ])('%s: no wording that implies endorsement, and no credential, token, or e-mail address', (_name, dict) => {
    const copy = strings((dict as { overview: { api: unknown } }).overview.api).join('\n');
    expect(copy).not.toMatch(/official|officiel|partner|partenaire|powered by|propulsé|endorsed by FAO|logo/i);
    expect(copy).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/); // no e-mail address
    expect(copy).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/); // no token
  });

  it('shows only placeholders in the examples', () => {
    renderWithI18n(<ApiSection />, 'en');
    const text = (screen.getByTestId('api-example-signin').textContent ?? '') + (screen.getByTestId('api-example-data').textContent ?? '');
    expect(text).toContain('<YOUR_ACCOUNT_EMAIL>');
    expect(text).toContain('<YOUR_PASSWORD>');
    expect(text).not.toMatch(/@/);
  });
});
