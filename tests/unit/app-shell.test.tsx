import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '@/app/App';

describe('app shell (M1-01)', () => {
  it('shows the bilingual independent-project disclaimer with the developer credit (R-BRAND-02, D-11)', () => {
    render(<App />);
    const en = screen.getByTestId('disclaimer-en');
    const fr = screen.getByTestId('disclaimer-fr');
    expect(en).toHaveTextContent('independent open-source project by Dramane Bako');
    expect(en).toHaveTextContent('not endorsed');
    expect(fr).toHaveAttribute('lang', 'fr');
    expect(fr).toHaveTextContent('projet indépendant et open source de Dramane Bako');
  });

  it('states that no data is loaded rather than showing placeholder statistics (R-GOAL-03)', () => {
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('no data release is loaded');
  });

  it('links prominently to the official FAOSTAT portal (R-BRAND-01)', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'FAOSTAT' })).toHaveAttribute('href', 'https://www.fao.org/faostat/en/');
  });
});
