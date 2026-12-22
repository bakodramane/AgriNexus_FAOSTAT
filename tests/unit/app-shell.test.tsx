import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { renderAtHash, renderWithI18n } from './render';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});
const at = (hash: string, lang?: 'en' | 'fr') => {
  const r = renderAtHash(<App />, hash, lang);
  stops.push(r.stop);
  return r;
};

describe('app shell', () => {
  it('shows the bilingual independent-project disclaimer with the developer credit (R-BRAND-02, D-11)', () => {
    renderWithI18n(<App />);
    const en = screen.getByTestId('disclaimer-en');
    const fr = screen.getByTestId('disclaimer-fr');
    expect(en).toHaveAttribute('lang', 'en');
    expect(en).toHaveTextContent('independent open-source project by Dramane Bako');
    expect(en).toHaveTextContent('not endorsed');
    expect(fr).toHaveAttribute('lang', 'fr');
    expect(fr).toHaveTextContent('projet indépendant et open source de Dramane Bako');
  });

  it('states that no data is loaded rather than showing placeholder statistics (R-GOAL-03)', async () => {
    renderWithI18n(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading the data release');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No data release is available yet'));
    expect(screen.queryByTestId('release-panel')).toBeNull();
  });

  it('links prominently to the official FAOSTAT portal (R-BRAND-01)', () => {
    renderWithI18n(<App />);
    expect(screen.getByRole('link', { name: 'FAOSTAT' })).toHaveAttribute('href', 'https://www.fao.org/faostat/en/');
  });
});

describe('routing and navigation (R-UX-01, ADR 0003)', () => {
  it('opens the module and geography in a deep link', () => {
    at('#/climate/m49:854?v=1');
    expect(screen.getByRole('heading', { level: 1, name: 'Climate & Resources' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Climate & Resources' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText(/This module is not built yet/)).toBeNull();
  });

  it('module links keep the current selections and lead to the module', async () => {
    const user = userEvent.setup();
    at('#/overview?v=1&lang=en&p=2023');
    const link = screen.getByRole('link', { name: 'Food security' });
    expect(link).toHaveAttribute('href', '#/food-security?v=1&lang=en&p=2023');
    await user.click(link);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Food security'));
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(window.location.hash).toBe('#/food-security?v=1&lang=en&p=2023');
  });

  it('the skip link moves focus to the page heading without changing the route', async () => {
    const user = userEvent.setup();
    at('#/climate?v=1');
    await user.click(screen.getByRole('link', { name: 'Skip to main content' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Climate & Resources' })).toHaveFocus();
    expect(window.location.hash).toBe('#/climate?v=1');
  });
});

describe('ignored link settings (R-UX-04)', () => {
  it('lists what was ignored, and can be dismissed', async () => {
    const user = userEvent.setup();
    at('#/overview?v=1&cmp=m49:1&token=abc');
    expect(screen.getByRole('alert')).toHaveTextContent('have been ignored: token, cmp.');
    expect(screen.getByRole('alert')).not.toHaveTextContent('abc');
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('explains a link made for another version', () => {
    at('#/overview?v=9&lang=fr');
    expect(screen.getByRole('alert')).toHaveTextContent('made for a different version');
  });

  it('shows no notice for a clean link', () => {
    at('#/overview?v=1');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

// The language, theme, and low-bandwidth controls sit in the Settings menu (UX-03): open it first.
const openSettings = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByTestId('settings-toggle'));

describe('language switch (R-UX-07)', () => {
  it('switches the interface to French and back, keeping the disclaimer bilingual', async () => {
    const user = userEvent.setup();
    at('#/overview');
    await openSettings(user);
    const toFrench = screen.getByRole('button', { name: 'Français' });
    expect(toFrench).toHaveAttribute('lang', 'fr');
    expect(toFrench).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No data release is available yet'));
    await user.click(toFrench);
    expect(screen.getByRole('status')).toHaveTextContent('Aucune publication de données n’est encore disponible');
    // The menu stays open after a choice, so the group is still there; its trigger names the language.
    expect(screen.getByRole('group', { name: 'Langue' })).toBeInTheDocument();
    expect(screen.getByTestId('settings-toggle')).toHaveTextContent('Paramètres · FR');
    expect(screen.getByRole('navigation', { name: 'Modules' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'FAOSTAT' })).toHaveAttribute('href', 'https://www.fao.org/faostat/fr/');
    expect(document.documentElement.lang).toBe('fr');
    expect(document.title).toBe('Vue d’ensemble · AgriNexus — Explorer le potentiel des données FAOSTAT');
    expect(window.location.hash).toBe('#/overview?v=1&lang=fr');
    expect(screen.getByTestId('disclaimer-en')).toHaveTextContent('independent open-source project');
    expect(screen.getByTestId('disclaimer-fr')).toHaveTextContent('projet indépendant');

    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByRole('status')).toHaveTextContent('No data release is available yet');
    expect(document.documentElement.lang).toBe('en');
    expect(window.location.hash).toBe('#/overview?v=1&lang=en');
  });

  it('the language in the link wins over the given default', async () => {
    at('#/overview?v=1&lang=fr', 'en');
    // Raw textContent: toHaveTextContent collapses no-break spaces, which French typography needs.
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('disponible\u202f; aucune donnée'));
    expect(document.documentElement.lang).toBe('fr');
  });

  it('starts in the language it is given when the link has none', () => {
    renderWithI18n(<App />, 'fr');
    expect(screen.getByRole('heading', { level: 1, name: 'Vue d’ensemble' })).toBeInTheDocument();
  });

  it('follows a language change made outside the switch', async () => {
    const user = userEvent.setup();
    const { i18n } = renderWithI18n(<App />);
    await act(() => i18n.changeLanguage('fr'));
    await openSettings(user);
    expect(screen.getByRole('button', { name: 'Français' })).toHaveAttribute('aria-pressed', 'true');
  });
});
