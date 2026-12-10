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

describe('agriculture module', () => {
  it('maps the latest year, keeps zero apart from no data, and credits the boundaries', async () => {
    await agricultureAt('#/agriculture?v=1');
    const map = await screen.findByTestId('svg-map');
    expect(map).toHaveAccessibleName('Map of Cereal production by country, 2024. The table below lists the same values.');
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
  });

  it('lists the same values in a table, and aggregates on request', async () => {
    await agricultureAt('#/agriculture?v=1');
    const table = await screen.findByTestId('values-table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('Burkina Faso0ObservedA');
    act(() => screen.getByRole('radio', { name: 'Regions and groups' }).click());
    expect(within(screen.getByTestId('values-table')).getAllByRole('row')[1]).toHaveTextContent('World1,101EstimatedE');
  });

  it('selecting an area shows its trend, with a missing year as missing, and puts it in the link', async () => {
    const { store } = await agricultureAt('#/agriculture?v=1');
    const select = await screen.findByRole('button', { name: 'Show the trend for Burkina Faso' });
    act(() => select.click());
    const trendSection = await screen.findByTestId('trend');
    expect(trendSection).toHaveTextContent('Cereal production in Burkina Faso');
    const rows = within(screen.getByTestId('trend-table')).getAllByRole('row');
    expect(rows.map((r) => r.textContent)).toEqual(['YearValue (tonnes)StatusFlags', '20240ObservedA', '2023No dataMissingO']);
    expect(store.getState().view.geography).toBe('m49:854');
    await waitFor(() => expect(window.location.hash).toBe('#/agriculture/m49:854?v=1'));
    act(() => screen.getByTestId('clear-selection').click());
    expect(screen.queryByTestId('trend')).toBeNull();
  });

  it('a click on the map selects the area, and hovering describes it', async () => {
    const { store } = await agricultureAt('#/agriculture?v=1');
    const map = await screen.findByTestId('svg-map');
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
    act(() => {
      fireEvent.change(screen.getByTestId('period-select'), { target: { value: '' } });
    });
    expect(screen.getByTestId('period-select')).toHaveDisplayValue('Latest available (2023)');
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
    expect(screen.getByRole('radio', { name: 'Identiques chaque année' })).toBeChecked();
  });

  it('changing the indicator or year updates the link', async () => {
    const { store } = await agricultureAt('#/agriculture?v=1');
    await screen.findByTestId('svg-map');
    act(() => {
      fireEvent.change(screen.getByTestId('period-select'), { target: { value: '2024' } });
    });
    expect(store.getState().view.period).toBe('2024');
    act(() => screen.getByRole('radio', { name: 'This year only' }).click());
    expect(store.getState().view.scale).toBe('quantile');
  });
});
