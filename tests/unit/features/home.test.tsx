// The map-first home (UX-06, D-150): the cereal production map for the latest well covered period, the five
// World headlines in the panel exactly as the Overview showed them, four theme cards that are links, the
// API section in view, and an honest empty state where the release lacks the series. jsdom has no WebGL, so
// the simple map stands in, as it does for a reader in low-bandwidth mode.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { HOME_MAP_SERIES_ID } from '@/features/overview/headlines';
import { renderAtHash } from '../render';
import { buildFakeRelease, fakeServer, type FakeOptions } from '../data/fake-release';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

async function homeAt(hash: string, lang: 'en' | 'fr' = 'en', opts: FakeOptions = {}) {
  const files = await buildFakeRelease({ seriesId: HOME_MAP_SERIES_ID, years: ['2023', '2024'], geometry: true, ...opts });
  const r = renderAtHash(<App />, hash, lang, fakeServer(files).fetcher);
  stops.push(r.stop);
  return r;
}

/**
 * What the headline cards showed on the Overview of main (before UX-06) for this synthetic release, captured by
 * running the old module on it. Cards the release lacks read the same still; the cereals card keeps every fact
 * (UX-07 moved some into the provenance disclosure and put the value and unit on one line).
 */
const ABSENT_BEFORE = [
  ['headline-pou', 'Food securityPrevalence of undernourishmentThis indicator is not in this release.'],
  ['headline-fies', 'Food securityPrevalence of moderate or severe food insecurityThis indicator is not in this release.'],
  ['headline-diet', 'Food securityPeople unable to afford a healthy diet (share)This indicator is not in this release.'],
  ['headline-stunting', 'Food securityStunting among children under 5This indicator is not in this release.'],
];
const CEREALS_FACTS_BEFORE = ['Cereal production', '1,101', 'World', '2024', 'tonnes', 'Estimated (flags: E)', 'FAO QCL, edition 2025-12-31', 'Open in Agriculture'];

describe('map-first home', () => {
  it('opens on the cereal production map for the latest well covered period, from the release', async () => {
    await homeAt('#/overview?v=1');
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2024' }, { timeout: 5000 })).toBeInTheDocument();
    expect(await screen.findByTestId('svg-map')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Overview');
    expect(screen.getByTestId('map-legend')).toHaveTextContent('tonnes');
    expect(screen.getByTestId('boundary-disclaimer')).toBeInTheDocument();
    expect(screen.getByTestId('home-coverage')).toHaveTextContent('a number for 1 of the 1 countries');
    expect(screen.getByTestId('home-map-note')).toHaveTextContent('90%');
  });

  it('keeps the five World headlines as the Overview showed them, in a labelled group in the panel', async () => {
    await homeAt('#/overview?v=1');
    await screen.findByTestId('svg-map');
    await screen.findByTestId('card-value', {}, { timeout: 5000 });
    const group = screen.getByRole('group', { name: 'World headlines' });
    expect(within(screen.getByTestId('home-panel')).getByTestId('headlines')).toBe(group);
    const facts = [...group.querySelectorAll('[data-testid^="headline-"]:not([data-testid="headline-open"])')].map((e) => [e.getAttribute('data-testid'), e.textContent]);
    // D-154: cereal production moves first; the other four keep their order.
    expect(facts[0]?.[0]).toBe('headline-cereals');
    for (const fact of CEREALS_FACTS_BEFORE) expect(facts[0]?.[1]).toContain(fact);
    expect(facts.slice(1)).toEqual(ABSENT_BEFORE);
  });

  it('shows three headlines in full and keeps the last two, complete, in a "More headlines (2)" disclosure', async () => {
    await homeAt('#/overview?v=1');
    await screen.findByTestId('svg-map');
    const more = screen.getByTestId('headlines-more');
    expect(more.tagName).toBe('DETAILS');
    expect(more).not.toHaveAttribute('open');
    expect(more.querySelector('summary')).toHaveTextContent('More headlines (2)');
    const inside = [...more.querySelectorAll('[data-testid^="headline-"]:not([data-testid="headline-open"])')].map((e) => e.getAttribute('data-testid'));
    expect(inside).toEqual(['headline-diet', 'headline-stunting']);
    const outside = [...screen.getByTestId('headlines').querySelectorAll('[data-testid^="headline-"]:not([data-testid="headline-open"])')]
      .filter((e) => !more.contains(e))
      .map((e) => e.getAttribute('data-testid'));
    expect(outside).toEqual(['headline-cereals', 'headline-pou', 'headline-fies']);
  });

  it('puts the legend first in the panel, then the selected area, then the headlines', async () => {
    await homeAt('#/overview?v=1');
    await screen.findByTestId('svg-map');
    const panel = screen.getByTestId('home-panel');
    const order = ['map-legend', 'home-area', 'headlines'].map((id) => [...panel.querySelectorAll('[data-testid]')].findIndex((e) => e.getAttribute('data-testid') === id));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(panel.firstElementChild).toBe(screen.getByTestId('map-legend'));
  });

  it('lists four theme cards as links that name where they go, in EN and FR', async () => {
    await homeAt('#/overview?v=1');
    const list = await screen.findByTestId('home-cards');
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    const names = within(list)
      .getAllByRole('link')
      .map((a) => [a.getAttribute('href'), a.textContent]);
    expect(names).toEqual([
      ['#/agriculture?v=1', 'Open Agriculture: crop and livestock maps by country'],
      ['#/food-security?v=1', 'Open Food security: hunger and nutrition indicators'],
      ['#/trade?v=1', 'Open Trade: imports, exports, and partners by commodity'],
      ['#/climate?v=1', 'Open Climate and resources: temperature, emissions, and resources'],
    ]);
    expect(list.textContent).not.toMatch(/\d/); // no number in a card
  });

  it('shows the cards and the API section in French, with the independent-project disclaimer', async () => {
    await homeAt('#/overview?v=1&lang=fr');
    const list = await screen.findByTestId('home-cards');
    expect(within(list).getByRole('link', { name: /Ouvrir Commerce\u202f:/ })).toBeInTheDocument();
    expect(screen.getByTestId('api-section')).toBeVisible();
    expect(screen.getByTestId('api-section').querySelector('details')).toBeNull();
    expect(screen.getByTestId('disclaimer-en')).toBeVisible();
    expect(screen.getByTestId('disclaimer-fr')).toBeVisible();
  });

  it('says so, and shows no other series, when the release lacks the cereal production series', async () => {
    await homeAt('#/overview?v=1', 'en', { seriesId: 'faostat.qcl.56.5510' });
    expect(await screen.findByTestId('home-map-empty')).toHaveTextContent('does not include the cereal production series');
    expect(screen.queryByTestId('svg-map')).toBeNull();
    expect(screen.queryByTestId('map-legend')).toBeNull();
    expect(screen.getByTestId('headlines')).toBeInTheDocument();
    expect(screen.getByTestId('api-section')).toBeVisible();
  });

  it('selecting an area writes the usual parameter and offers the map in Agriculture', async () => {
    const { store } = await homeAt('#/overview?v=1');
    const map = await screen.findByTestId('svg-map');
    (map.querySelector('[data-feature="ne:BFA"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(await screen.findByTestId('home-area-value')).toHaveTextContent('0');
    expect(store.getState().view.geography).toBe('m49:854');
    expect(screen.getByTestId('home-open-map')).toBeEnabled();
  });
});
