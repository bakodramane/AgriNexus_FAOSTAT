import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { renderWithI18n } from './render';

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

  it('states that no data is loaded rather than showing placeholder statistics (R-GOAL-03)', () => {
    renderWithI18n(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('no data release is loaded');
  });

  it('links prominently to the official FAOSTAT portal (R-BRAND-01)', () => {
    renderWithI18n(<App />);
    expect(screen.getByRole('link', { name: 'FAOSTAT' })).toHaveAttribute('href', 'https://www.fao.org/faostat/en/');
  });
});

describe('language switch (R-UX-07)', () => {
  it('switches the interface to French and back, keeping the disclaimer bilingual', async () => {
    const user = userEvent.setup();
    renderWithI18n(<App />);
    const toFrench = screen.getByRole('button', { name: 'Français' });
    expect(toFrench).toHaveAttribute('lang', 'fr');
    expect(toFrench).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(toFrench);
    expect(screen.getByRole('status')).toHaveTextContent('aucune publication de données n’est encore chargée');
    expect(screen.getByRole('group', { name: 'Langue' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'FAOSTAT' })).toHaveAttribute('href', 'https://www.fao.org/faostat/fr/');
    expect(document.documentElement.lang).toBe('fr');
    expect(document.title).toBe('AgriNexus — Explorer le potentiel des données FAOSTAT');
    expect(screen.getByTestId('disclaimer-en')).toHaveTextContent('independent open-source project');
    expect(screen.getByTestId('disclaimer-fr')).toHaveTextContent('projet indépendant');

    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByRole('status')).toHaveTextContent('no data release is loaded');
    expect(document.documentElement.lang).toBe('en');
  });

  it('starts in the language it is given', () => {
    renderWithI18n(<App />, 'fr');
    // Raw textContent: toHaveTextContent collapses no-break spaces, which French typography needs.
    expect(screen.getByRole('status').textContent).toContain('En construction\u00a0: aucune publication');
    expect(document.documentElement.lang).toBe('fr');
  });

  it('follows a language change made outside the switch', async () => {
    const { i18n } = renderWithI18n(<App />);
    await act(() => i18n.changeLanguage('fr'));
    expect(screen.getByRole('button', { name: 'Français' })).toHaveAttribute('aria-pressed', 'true');
  });
});
