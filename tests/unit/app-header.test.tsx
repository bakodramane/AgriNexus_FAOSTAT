// The header and navigation (UX-03): the Settings menu, the nine-item navigation and its "Menu"
// disclosure under 80rem, the current page, and the wordmark.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { MODULES } from '@/core';
import { renderAtHash } from './render';

const stops: (() => void)[] = [];
const original = window.matchMedia;
afterEach(() => {
  while (stops.length) stops.pop()?.();
  window.matchMedia = original;
});
const at = (hash: string, lang?: 'en' | 'fr') => {
  const r = renderAtHash(<App />, hash, lang);
  stops.push(r.stop);
  return r;
};
/** A narrow window: nothing matches (min-width queries are false). */
const narrow = () => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
};

describe('Settings menu', () => {
  it('is a disclosure named with the current language, closed to begin with', () => {
    at('#/overview?v=1');
    const trigger = screen.getByRole('button', { name: 'Settings · EN' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-controls', 'shell-settings-panel');
    expect(screen.queryByTestId('lang-fr')).toBeNull();
  });

  it('shows the language in French and holds language, theme, and low-bandwidth mode when open', async () => {
    const user = userEvent.setup();
    at('#/overview?v=1&lang=fr');
    const trigger = screen.getByRole('button', { name: 'Paramètres · FR' });
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const panel = screen.getByTestId('settings-panel');
    expect(within(panel).getByRole('button', { name: 'English' })).toHaveAttribute('lang', 'en');
    expect(within(panel).getByRole('button', { name: 'Français' })).toHaveAttribute('lang', 'fr');
    expect(within(panel).getByRole('group', { name: 'Langue' })).toBeInTheDocument();
    expect(within(panel).getByTestId('theme-switch')).toBeInTheDocument();
    expect(within(panel).getByTestId('lite-toggle')).toHaveTextContent('Mode économie de données');
  });

  it('Escape closes it from inside the panel and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    at('#/overview?v=1');
    const trigger = screen.getByTestId('settings-toggle');
    await user.click(trigger);
    screen.getByTestId('theme-dark').focus();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
    expect(screen.queryByTestId('theme-dark')).toBeNull();
  });

  it('closes when the reader presses or moves focus outside it', async () => {
    const user = userEvent.setup();
    at('#/overview?v=1');
    const trigger = screen.getByTestId('settings-toggle');
    await user.click(trigger);
    await user.click(screen.getByRole('heading', { level: 1 }));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    await user.click(screen.getByTestId('theme-light'));
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('navigation', () => {
  it('has nine flat items in one list, in order, with the current page marked', () => {
    at('#/climate?v=1');
    const nav = screen.getByRole('navigation', { name: 'Modules' });
    const links = within(nav).getAllByRole('link');
    expect(links).toHaveLength(9);
    expect(MODULES).toHaveLength(9);
    expect(links.map((l) => l.textContent)).toEqual([
      'Overview',
      'Agriculture',
      'Food security',
      'Trade',
      'Climate & Resources',
      'Compare',
      'Country profile',
      'Data catalogue',
      'Build with FAOSTAT',
    ]);
    expect(links.filter((l) => l.getAttribute('aria-current') === 'page').map((l) => l.textContent)).toEqual(['Climate & Resources']);
    expect(within(nav).queryByRole('button', { name: 'Menu' })).toBeNull();
  });

  it('keeps the French labels unchanged', () => {
    at('#/overview?v=1&lang=fr');
    const nav = screen.getByRole('navigation', { name: 'Modules' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual([
      'Vue d’ensemble',
      'Agriculture',
      'Sécurité alimentaire',
      'Commerce',
      'Climat et ressources',
      'Comparer',
      'Profil de pays',
      'Catalogue des données',
      'Construire avec FAOSTAT',
    ]);
  });

  it('under 80rem the same items sit in a "Menu" disclosure: aria-expanded, order, current page, Escape', async () => {
    narrow();
    const user = userEvent.setup();
    at('#/trade?v=1');
    const nav = screen.getByRole('navigation', { name: 'Modules' });
    const trigger = within(nav).getByRole('button', { name: 'Menu' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).queryAllByRole('link')).toHaveLength(0);
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const links = within(nav).getAllByRole('link');
    expect(links).toHaveLength(9);
    expect(links[0]).toHaveTextContent('Overview');
    expect(links[8]).toHaveTextContent('Build with FAOSTAT');
    expect(within(nav).getByRole('link', { name: 'Trade' })).toHaveAttribute('aria-current', 'page');
    links[2]?.focus();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('choosing an item in the disclosure goes there and closes it', async () => {
    narrow();
    const user = userEvent.setup();
    at('#/trade?v=1');
    const nav = screen.getByRole('navigation', { name: 'Modules' });
    await user.click(within(nav).getByRole('button', { name: 'Menu' }));
    await user.click(within(nav).getByRole('link', { name: 'Compare' }));
    expect(window.location.hash).toContain('#/compare');
    expect(within(nav).getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('heading', { level: 1, name: 'Compare' })).toHaveFocus();
  });
});

describe('wordmark and brand', () => {
  it('is a link home with the name as text, a decorative mark, and no FAOSTAT in it', () => {
    at('#/trade?v=1');
    const brand = screen.getByRole('link', { name: 'AgriNexus' });
    expect(brand).toHaveAttribute('href', expect.stringContaining('#/overview'));
    expect(brand.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(brand.textContent).toBe('AgriNexus');
  });

  it('leaves the bilingual disclaimer visible without opening any menu (R-BRAND-02)', () => {
    narrow();
    at('#/overview?v=1');
    expect(screen.getByTestId('disclaimer-en')).toBeVisible();
    expect(screen.getByTestId('disclaimer-fr')).toBeVisible();
  });

  it('puts the banner before the navigation and the main region, in focus order', () => {
    at('#/overview?v=1');
    const banner = screen.getByRole('banner');
    const nav = screen.getByRole('navigation', { name: 'Modules' });
    const main = screen.getByRole('main');
    expect(banner.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(nav.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(banner).getByTestId('settings-toggle')).toBeInTheDocument();
    expect(within(banner).getByTestId('universal-search')).toBeInTheDocument();
  });
});
