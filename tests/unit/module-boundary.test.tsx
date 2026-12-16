import { screen } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModuleBoundary } from '@/app/ModuleBoundary';
import type { Lang } from '@/i18n';
import { lazyModule } from '@/ui/lazyModule';
import { renderWithI18n } from './render';

const COPY = {
  en: { load: 'This section could not be loaded', render: 'This section stopped because of an error', connection: 'Check your connection', reload: 'Reload the page' },
  fr: { load: 'Cette section n’a pas pu être chargée', render: 'Cette section s’est arrêtée à cause d’une erreur', connection: 'Vérifiez votre connexion', reload: 'Recharger la page' },
} as const;

function Broken(): never {
  throw new TypeError('Failed to fetch dynamically imported module'); // a bug, whatever its wording
}

// React reports every caught error on the console.
beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe.each(['en', 'fr'] as Lang[])('ModuleBoundary (%s)', (lang) => {
  it('tells the reader to check the connection when the section’s code cannot be downloaded', async () => {
    const Section = lazyModule(() => Promise.reject(new Error('Unable to preload CSS')));
    renderWithI18n(
      <ModuleBoundary>
        <Suspense fallback={null}>
          <Section />
        </Suspense>
      </ModuleBoundary>,
      lang,
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(COPY[lang].load);
    expect(alert).toHaveTextContent(COPY[lang].connection);
    expect(screen.getByRole('button', { name: COPY[lang].reload })).toBeInTheDocument();
  });

  it('does not blame the connection when a section throws while rendering', () => {
    renderWithI18n(
      <ModuleBoundary>
        <Broken />
      </ModuleBoundary>,
      lang,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(COPY[lang].render);
    expect(alert).not.toHaveTextContent(COPY[lang].connection);
    expect(screen.getByRole('button', { name: COPY[lang].reload })).toBeInTheDocument();
  });
});
