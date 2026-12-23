// The agriculture module in the shell (R-MOD-01, R-UX-06, R-STAT-05, R-DATA-10, R-UX-04): map,
// legend, table, trend, and boundary credits from a synthetic release. jsdom has no WebGL, so the SVG
// map is shown, which is the fallback every reader without WebGL gets.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { classColours, PALETTES } from '@/geo';
import { renderAtHash } from '../render';
import { buildFakeRelease, fakeServer, type FakeOptions } from '../data/fake-release';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

async function agricultureAt(hash: string, lang: 'en' | 'fr' = 'en', opts: FakeOptions = {}) {
  const files = await buildFakeRelease({ years: ['2023', '2024'], geometry: true, ...opts });
  const r = renderAtHash(<App />, hash, lang, fakeServer(files).fetcher);
  stops.push(r.stop);
  return r;
}

/** The files sit in the Download menu (UX-05): open it, once, before reaching for one of them. */
const openDownloads = () => {
  const toggle = screen.getByTestId('download-menu-toggle');
  if (toggle.getAttribute('aria-expanded') !== 'true') act(() => toggle.click());
};

describe('agriculture module', () => {
  it('maps the latest year, keeps zero apart from no data, and credits the boundaries', async () => {
    await agricultureAt('#/agriculture?v=1');
    const map = await screen.findByTestId('svg-map', {}, { timeout: 5000 });
    expect(screen.getByTestId('map-keyboard')).toHaveAccessibleName('Map of Cereal production by country, 2024. The table below lists the same values.');
    expect(screen.getByRole('heading', { level: 2, name: 'Cereal production, 2024' })).toBeInTheDocument();
    // Burkina Faso reported 0 in 2024: the first class colour (the fixed scale also holds 900 from
    // 2019, so there are two classes), never the no-data grey.
    const bfa = map.querySelector('[data-feature="ne:BFA"]');
    expect(bfa?.getAttribute('fill')).toBe(classColours(2, 'light')[0]);
    expect(bfa?.getAttribute('fill')).not.toBe(PALETTES.light.noData);
    expect(map.querySelector('[data-feature="ne:ZZA"]')?.getAttribute('fill')).toBe(PALETTES.light.noData);
    expect(map.querySelector('[data-feature="ne-brk:B99"]')?.getAttribute('fill')).toMatch(/^url\(#agrinexus-hatch-disputed/);
    const legend = screen.getByTestId('map-legend');
    expect(legend).toHaveTextContent('tonnes');
    expect(legend).toHaveTextContent('No data');
    expect(legend).toHaveTextContent('Disputed area, no value shown');
    expect(legend).not.toHaveTextContent('Reported without a number');
    expect(screen.getByTestId('boundary-disclaimer')).toHaveTextContent('Synthetic shapes, not real borders.');
    expect(screen.getByTestId('boundary-notes')).toHaveTextContent('Burkina Faso: Synthetic note.');
    expect(screen.getByTestId('synthetic-module-warning')).toBeInTheDocument();
    expect(screen.getByTestId('series-provenance')).toHaveTextContent('Published by FAO in FAOSTAT.');
    expect(screen.queryByTestId('series-definition')).toBeNull();
  });

  it('lists the same values in a table, and aggregates on request', async () => {
    await agricultureAt('#/agriculture?v=1');
    const table = await screen.findByTestId('values-table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('Burkina Faso20240ObservedA');
    act(() => screen.getByRole('radio', { name: 'Regions and groups' }).click());
    expect(within(screen.getByTestId('values-table')).getAllByRole('row')[1]).toHaveTextContent('World20241,101EstimatedE');
  });

  it('selecting an area shows its trend, with a missing year as missing, and puts it in the link', async () => {
    const { store } = await agricultureAt('#/agriculture?v=1');
    const select = await screen.findByRole('button', { name: 'Show the trend for Burkina Faso' });
    act(() => select.click());
    const trendSection = await screen.findByTestId('trend');
    expect(trendSection).toHaveTextContent('Cereal production in Burkina Faso');
    const rows = within(screen.getByTestId('trend-table')).getAllByRole('row');
    expect(rows.map((r) => r.textContent)).toEqual(['PeriodValue (tonnes)StatusFlags', '20240ObservedA', '2023No dataMissingO']);
    expect(store.getState().view.geography).toBe('m49:854');
    await waitFor(() => expect(window.location.hash).toBe('#/agriculture/m49:854?v=1'));
    act(() => screen.getByTestId('clear-selection').click());
    expect(screen.queryByTestId('trend')).toBeNull();
  });

  it('a click on the map selects the area, and hovering describes it', async () => {
    const { store } = await agricultureAt('#/agriculture?v=1');
    const map = await screen.findByTestId('svg-map', {}, { timeout: 5000 });
    const bfa = map.querySelector('[data-feature="ne:BFA"]') as Element;
    fireEvent.pointerMove(bfa, { clientX: 10, clientY: 10 });
    expect(screen.getByTestId('map-tooltip')).toHaveTextContent(/^Burkina Faso: 0\st$/);
    fireEvent.pointerMove(map.querySelector('[data-feature="ne:ZZA"]') as Element, { clientX: 10, clientY: 10 });
    expect(screen.getByTestId('map-tooltip')).toHaveTextContent('Synthetic area without data: no data');
    act(() => fireEvent.click(bfa));
    expect(store.getState().view.geography).toBe('m49:854');
    expect(await screen.findByTestId('map-selected')).toBeInTheDocument();
  });

  it('says when the linked year has no values and shows the latest instead', async () => {
    await agricultureAt('#/agriculture?v=1&p=2023');
    expect(await screen.findByTestId('period-unavailable')).toHaveTextContent('The link asks for 2023, which has no values for this indicator. Showing 2024.');
  });

  it('hatches an area whose value was reported without a number', async () => {
    await agricultureAt('#/agriculture?v=1', 'en', {
      shards: {
        '2020': [
          ['m49:854', '2023', '5', 5, 'observed', null, null, ['A'], null, null, null, null, {}, 'faostat:QCL:2025-12-31_000000000000', 'r', null],
          ['m49:854', '2024', null, null, 'missing', null, null, ['O'], null, null, null, null, {}, 'faostat:QCL:2025-12-31_000000000000', 'r', null],
        ],
      },
      years: ['2023', '2024'],
    });
    // 2024 has no number anywhere, so 2023 is the latest year with values.
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2023' })).toBeInTheDocument();
    // One period with values: the slider has nothing to move between, and the latest is shown.
    expect(screen.getByTestId('period-slider')).toBeDisabled();
    expect(screen.getByTestId('period-value')).toHaveTextContent('2023');
    expect(screen.getByTestId('period-latest')).toBeDisabled();
  });

  it('shows the table without a map when the release has no boundaries', async () => {
    await agricultureAt('#/agriculture?v=1', 'en', { geometry: false });
    expect(await screen.findByTestId('values-table')).toBeInTheDocument();
    expect(screen.queryByTestId('svg-map')).toBeNull();
  });

  it('speaks French', async () => {
    await agricultureAt('#/agriculture?v=1&lang=fr', 'fr');
    expect(await screen.findByRole('heading', { level: 2, name: 'Production de céréales, 2024' })).toBeInTheDocument();
    // The boundaries load separately from the values, so wait for the legend too.
    expect(await screen.findByTestId('map-legend')).toHaveTextContent('Aucune donnée');
    expect(screen.getByRole('radio', { name: 'Identiques pour chaque période' })).toBeChecked();
    expect(screen.getByTestId('theme-select')).toHaveDisplayValue('Production');
  });

  it('the period slider and the latest button update the link (P-SH-08, R-UX-04)', async () => {
    const files = await buildFakeRelease({ years: ['2019', '2023', '2024'], geometry: true });
    const r = renderAtHash(<App />, '#/agriculture?v=1', 'en', fakeServer(files).fetcher);
    stops.push(r.stop);
    const slider = await screen.findByTestId('period-slider');
    await waitFor(() => expect(slider).toBeEnabled());
    expect(slider).toHaveAttribute('aria-valuetext', '2024');
    expect(screen.getByTestId('period-kind')).toHaveTextContent('Period type: Calendar year');
    act(() => {
      fireEvent.change(slider, { target: { value: '0' } });
    });
    expect(r.store.getState().view.period).toBe('2019');
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2019' })).toBeInTheDocument();
    expect(screen.getByTestId('period-value')).toHaveTextContent('2019');
    await waitFor(() => expect(window.location.hash).toBe('#/agriculture?v=1&p=2019'));
    act(() => screen.getByTestId('period-latest').click());
    expect(r.store.getState().view.period).toBeNull();
    act(() => screen.getByRole('radio', { name: 'This period only' }).click());
    expect(r.store.getState().view.scale).toBe('quantile');
  });
});

describe('agriculture module while older years load (R-PERF, newest shard first)', () => {
  async function withOlderShardHeld(hash: string) {
    const files = await buildFakeRelease({ years: ['2019', '2023', '2024'], geometry: true });
    const server = fakeServer(files);
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const fetcher: typeof server.fetcher = async (url, init) => {
      if (url.includes('/shards/') && url.includes('2010-2019')) await gate;
      return server.fetcher(url, init);
    };
    const r = renderAtHash(<App />, hash, 'en', fetcher);
    stops.push(r.stop);
    return { release: () => act(async () => open()) };
  }

  it('with the fixed scale, waits for every year: its classes come from all of them', async () => {
    const { release } = await withOlderShardHeld('#/agriculture?v=1');
    expect(await screen.findByText('Loading values…')).toBeInTheDocument();
    expect(screen.queryByTestId('svg-map')).toBeNull();
    await release();
    const map = await screen.findByTestId('svg-map', {}, { timeout: 5000 });
    // Two classes: 2019's 900 is part of the fixed scale.
    expect(map.querySelector('[data-feature="ne:BFA"]')?.getAttribute('fill')).toBe(classColours(2, 'light')[0]);
  });

  it('with the quantile scale, draws the latest year first and holds back the trend and the full downloads', async () => {
    const { release } = await withOlderShardHeld('#/agriculture/m49:854?v=1&s=quantile');
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2024' })).toBeInTheDocument();
    expect(screen.getByTestId('svg-map')).toBeInTheDocument();
    expect(screen.getByTestId('loading-earlier')).toBeInTheDocument();
    expect(within(screen.getByTestId('trend')).getByRole('status')).toHaveTextContent('Loading the chart');
    openDownloads();
    expect(screen.getByTestId('download-series')).toBeDisabled();
    expect(screen.getByTestId('download-metadata')).toBeDisabled();
    expect(screen.getByTestId('download-year')).toBeEnabled();
    await release();
    await waitFor(() => expect(screen.queryByTestId('loading-earlier')).toBeNull());
    expect(screen.getByTestId('download-series')).toBeEnabled();
    expect(within(screen.getByTestId('trend')).getByTestId('trend-table')).toBeInTheDocument();
  });

  it('waits for a linked year in an older shard instead of calling it unavailable', async () => {
    const { release } = await withOlderShardHeld('#/agriculture?v=1&p=2019&s=quantile');
    expect(await screen.findByText('Loading values…')).toBeInTheDocument();
    expect(screen.queryByTestId('svg-map')).toBeNull();
    expect(screen.queryByTestId('period-unavailable')).toBeNull();
    await release();
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2019' })).toBeInTheDocument();
    expect(screen.queryByTestId('period-unavailable')).toBeNull();
  });
});

describe('low-bandwidth mode (P-SH-16)', () => {
  async function liteAt(hash: string) {
    const files = await buildFakeRelease({ years: ['2019', '2023', '2024'], geometry: true });
    const server = fakeServer(files);
    const requested: string[] = [];
    const fetcher: typeof server.fetcher = async (url, init) => {
      requested.push(url);
      return server.fetcher(url, init);
    };
    const r = renderAtHash(<App />, hash, 'en', fetcher);
    stops.push(r.stop);
    const olderRequested = () => requested.some((u) => u.includes('/shards/') && u.includes('2010-2019'));
    return { r, olderRequested };
  }

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'connection');
  });

  it('draws the latest year with its own classes, and loads earlier years only when asked', async () => {
    const { olderRequested } = await liteAt('#/agriculture/m49:854?v=1&lite=1');
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2024' })).toBeInTheDocument();
    expect(screen.getByTestId('svg-map')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'This period only' })).toBeChecked();
    expect(screen.getByTestId('earlier-held')).toHaveTextContent('the years 2010 to 2019 are not loaded yet');
    expect(screen.getByTestId('earlier-held-trend')).toBeInTheDocument();
    openDownloads();
    expect(screen.getByTestId('download-series')).toBeDisabled();
    expect(olderRequested()).toBe(false);
    act(() => within(screen.getByTestId('earlier-held')).getByTestId('load-earlier').click());
    await waitFor(() => expect(screen.queryByTestId('earlier-held')).toBeNull());
    expect(olderRequested()).toBe(true);
    expect(await within(screen.getByTestId('trend')).findByTestId('trend-table')).toBeInTheDocument();
    expect(screen.getByTestId('download-series')).toBeEnabled();
  });

  it('loads the earlier years at once for a link to an earlier year, or for the fixed scale', async () => {
    const linked = await liteAt('#/agriculture?v=1&lite=1&p=2019');
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2019' })).toBeInTheDocument();
    expect(linked.olderRequested()).toBe(true);
    expect(screen.queryByTestId('earlier-held')).toBeNull();
    linked.r.stop();
    document.body.innerHTML = '';
    const fixed = await liteAt('#/agriculture?v=1&lite=1&s=fixed');
    expect(await screen.findByTestId('svg-map')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Same in every period' })).toBeChecked();
    expect(fixed.olderRequested()).toBe(true);
    expect(screen.queryByTestId('earlier-held')).toBeNull();
  });

  it('the shell switch turns it on and off, and the link keeps the choice', async () => {
    const { r } = await liteAt('#/agriculture?v=1');
    act(() => screen.getByTestId('settings-toggle').click());
    const toggle = await screen.findByTestId('lite-toggle');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('lite-note')).toBeNull();
    act(() => toggle.click());
    expect(r.store.getState().view.lite).toBe(true);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('lite-note')).toHaveTextContent('Low-bandwidth mode is on: maps start as the simple map');
    await waitFor(() => expect(window.location.hash).toBe('#/agriculture?v=1&lite=1'));
    act(() => toggle.click());
    expect(r.store.getState().view.lite).toBe(false);
    await waitFor(() => expect(window.location.hash).toBe('#/agriculture?v=1&lite=0'));
  });

  it("follows the browser's Save-Data request unless the reader chose", async () => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    await liteAt('#/agriculture?v=1');
    act(() => screen.getByTestId('settings-toggle').click());
    expect(await screen.findByTestId('lite-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('lite-note')).toHaveTextContent('because your browser asks to save data');
    expect(await screen.findByTestId('earlier-held')).toBeInTheDocument();
  });
});

describe('fixed-scale classes from the release (M3-01, ADR 0005)', () => {
  // The release builder's classes for the default fake series: 0 (2024) and 900 (2019) for Burkina Faso.
  const released = { method: 'agrinexus.fixed-classes/1', max_classes: 5, diverging_arm_classes: 2, breaks: [180, 360, 540, 720], min: 0, max: 900, diverging: false, values: 2 };

  async function withOlderBlocked(hash: string, opts: FakeOptions) {
    const files = await buildFakeRelease({ years: ['2019', '2023', '2024'], geometry: true, ...opts });
    const server = fakeServer(files);
    const requested: string[] = [];
    // The older decade never arrives: whatever the map shows was drawn without it.
    const fetcher: typeof server.fetcher = async (url, init) => {
      requested.push(url);
      if (url.includes('/shards/') && url.includes('2010-2019')) return new Promise(() => {});
      return server.fetcher(url, init);
    };
    const r = renderAtHash(<App />, hash, 'en', fetcher);
    stops.push(r.stop);
    return { requested };
  }

  it('draws the fixed-scale map from the newest shard, with the release classes, before the older decades arrive', async () => {
    await withOlderBlocked('#/agriculture/m49:854?v=1', { fixedClasses: released });
    expect(await screen.findByRole('heading', { level: 2, name: 'Cereal production, 2024' })).toBeInTheDocument();
    expect(await screen.findByTestId('svg-map')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Same in every period' })).toBeChecked();
    // The classes span every period (to 900), which the newest shard alone (0) could not give.
    expect(screen.getByTestId('map-legend')).toHaveTextContent('720');
    // Coverage is counted over the loaded years only, and says so until the older decade arrives.
    expect(screen.getByTestId('coverage')).toHaveTextContent('with data in the years loaded so far.');
    expect(screen.getByTestId('coverage')).not.toHaveTextContent('this indicator covers');
  });

  it('without release classes, the fixed-scale map still waits for every shard', async () => {
    await withOlderBlocked('#/agriculture/m49:854?v=1', {});
    expect(await screen.findByRole('heading', { level: 1, name: 'Agriculture' })).toBeInTheDocument();
    await new Promise((ok) => setTimeout(ok, 200));
    expect(screen.queryByTestId('svg-map')).toBeNull();
  });

  it('low-bandwidth mode keeps the fixed scale when the release carries its classes, and still holds the older decades', async () => {
    const { requested } = await withOlderBlocked('#/agriculture/m49:854?v=1&lite=1', { fixedClasses: released });
    expect(await screen.findByTestId('svg-map')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Same in every period' })).toBeChecked();
    expect(screen.getByTestId('earlier-held')).toBeInTheDocument();
    expect(requested.some((u) => u.includes('2010-2019'))).toBe(false);
  });

  it('ignores classes made by another rule or class count, and works them out itself', async () => {
    await withOlderBlocked('#/agriculture/m49:854?v=1', { fixedClasses: { ...released, max_classes: 7 } });
    expect(await screen.findByRole('heading', { level: 1, name: 'Agriculture' })).toBeInTheDocument();
    await new Promise((ok) => setTimeout(ok, 200));
    expect(screen.queryByTestId('svg-map')).toBeNull();
  });
});
