// The shell with a loaded release (R-REL-03, R-REL-05, R-UX-04, P-SH-11), and the useSeries hook
// (R-UX-05): stale requests are aborted and results never cross releases.
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { DataClient, DataProvider, useSeries } from '@/data';
import { renderAtHash } from '../render';
import { BASE, buildFakeRelease, fakeServer, SERIES_ID } from './fake-release';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

async function appAt(hash: string, lang: 'en' | 'fr' = 'en', files?: Map<string, Uint8Array>) {
  const server = fakeServer(files ?? (await buildFakeRelease()));
  const r = renderAtHash(<App />, hash, lang, server.fetcher);
  stops.push(r.stop);
  return { ...r, server };
}

describe('shell with a release', () => {
  it('shows the release, its contents, per-source as-of dates, and the synthetic warning', async () => {
    await appAt('#/overview?v=1');
    const panel = await screen.findByTestId('release-panel');
    expect(panel).toHaveTextContent('fixture-0001');
    expect(panel).toHaveTextContent('Synthetic test release');
    expect(panel).toHaveTextContent('Built10 December 2026');
    expect(panel).toHaveTextContent('1 series, 2 geographies, 4 observations');
    expect(screen.getByTestId('as-of')).toHaveTextContent('QCL: edition 2025-12-31, retrieved 10 December 2026, licence CC BY 4.0');
    expect(screen.getByTestId('synthetic-warning')).toHaveTextContent('Its figures are not real statistics');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('names sources readably, boundaries included', async () => {
    const ne = (layer: string) => ({
      source_release_id: `natural_earth:${layer}:v5.1.2`,
      source_id: 'natural_earth',
      domain: null,
      publisher: 'Natural Earth',
      edition: 'v5.1.2',
    });
    const files = await buildFakeRelease({ extraSources: [ne('admin0-countries'), ne('admin0-disputed')] });
    await appAt('#/overview?v=1', 'en', files);
    const asOf = await screen.findByTestId('as-of');
    expect(asOf).toHaveTextContent('FAOSTAT QCL: edition 2025-12-31');
    expect(asOf).toHaveTextContent('Natural Earth boundaries (countries): edition v5.1.2');
    expect(asOf).toHaveTextContent('Natural Earth boundaries (disputed areas): edition v5.1.2');
  });

  it('shows the panel in French with French typography', async () => {
    await appAt('#/overview?v=1&lang=fr', 'fr');
    const asOf = await screen.findByTestId('as-of');
    expect(asOf.textContent).toContain('QCL\u00a0: édition 2025-12-31, récupérée le 10 décembre 2026');
    expect(screen.getByRole('heading', { level: 2, name: 'Publication de données' })).toBeInTheDocument();
  });

  it('warns when the link is pinned to a release that is not available', async () => {
    await appAt('#/overview?v=1&r=2025-06');
    const notice = await screen.findByTestId('pin-notice');
    expect(notice).toHaveTextContent('data release 2025-06, which is not available. Showing release fixture-0001 instead');
    act(() => screen.getByRole('button', { name: 'Dismiss' }).click());
    expect(screen.queryByTestId('pin-notice')).toBeNull();
  });

  it('says nothing when the pin matches the loaded release', async () => {
    await appAt('#/overview?v=1&r=fixture-0001');
    await screen.findByTestId('release-panel');
    expect(screen.queryByTestId('pin-notice')).toBeNull();
  });

  it('drops link settings the release does not contain, and says so (R-UX-04)', async () => {
    const { store } = await appAt('#/agriculture/m49:999?v=1&i=faostat.qcl.56.5510&p=1999');
    await waitFor(() => expect(screen.getByTestId('link-notice')).toBeInTheDocument());
    expect(screen.getByTestId('link-notice')).toHaveTextContent('geography, p');
    const { view } = store.getState();
    expect(view.geography).toBeNull();
    expect(view.period).toBeNull();
    expect(view.indicator).toBe('faostat.qcl.56.5510');
    expect(window.location.hash).toBe('#/agriculture?v=1&i=faostat.qcl.56.5510');
  });

  it('keeps settings the release contains', async () => {
    const { store } = await appAt('#/climate/m49:854?v=1&p=2024');
    await screen.findByText(/This module is not built yet/);
    await waitFor(() => expect(store.getState().view.geography).toBe('m49:854'));
    expect(screen.queryByTestId('link-notice')).toBeNull();
  });

  it('explains an integrity failure and shows no data', async () => {
    const files = await buildFakeRelease({
      mutate: (f) => f.set('/data/fixture-0001/catalogue/periods.json', new TextEncoder().encode('[]\n')),
    });
    await appAt('#/overview?v=1', 'en', files);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('did not match its published checksum'));
    expect(screen.queryByTestId('release-panel')).toBeNull();
  });

  it('keeps showing the last good release when a reload fails', async () => {
    const { data, server } = await appAt('#/overview?v=1');
    await screen.findByTestId('release-panel');
    server.files.delete('/data/current.json');
    await act(() => data.load());
    expect(screen.getByTestId('stale-release')).toHaveTextContent('Still showing release fixture-0001');
    expect(screen.getByTestId('release-panel')).toBeInTheDocument();
  });
});

function Probe({ seriesId, from }: { seriesId: string | null; from?: string }) {
  const r = useSeries(seriesId, from);
  return <p data-testid="probe">{r.status === 'ready' ? `ready:${r.observations.length}` : `${r.status}:${r.error ?? ''}`}</p>;
}

describe('useSeries', () => {
  async function mount(ui: (client: DataClient) => React.ReactElement) {
    const server = fakeServer(await buildFakeRelease());
    const client = new DataClient(BASE, { fetcher: server.fetcher });
    const view = render(<DataProvider client={client}>{ui(client)}</DataProvider>);
    return { server, client, view };
  }

  it('loads a series once the release is ready', async () => {
    await mount(() => <Probe seriesId={SERIES_ID} />);
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('ready:4'));
  });

  it('is idle without a series, and fails closed for one the release lacks', async () => {
    const { view, client } = await mount(() => <Probe seriesId={null} />);
    expect(screen.getByTestId('probe')).toHaveTextContent('idle:');
    view.rerender(
      <DataProvider client={client}>
        <Probe seriesId="faostat.qcl.1.1" />
      </DataProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('error:not_in_release'));
  });

  it('never shows the previous result while a new request is pending', async () => {
    const { server, client, view } = await mount(() => <Probe seriesId={SERIES_ID} />);
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('ready:4'));
    server.hold();
    view.rerender(
      <DataProvider client={client}>
        <Probe seriesId={SERIES_ID} from="2020-01-01" />
      </DataProvider>,
    );
    // The 4-row result belongs to the previous selection: it must not stand in for the new one.
    expect(screen.getByTestId('probe')).toHaveTextContent('loading:');
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('ready:3'));
  });

  it('aborts the previous request when the selection changes (R-UX-05)', async () => {
    const { server, client, view } = await mount(() => <Probe seriesId={SERIES_ID} from="2020-01-01" />);
    await waitFor(() => expect(client.getState().status).toBe('ready'));
    server.hold();
    view.rerender(
      <DataProvider client={client}>
        <Probe seriesId={SERIES_ID} from="2010-01-01" />
      </DataProvider>,
    );
    await waitFor(() => expect(server.requests.some((u) => u.endsWith('2010-2019.json'))).toBe(true));
    view.rerender(
      <DataProvider client={client}>
        <Probe seriesId={SERIES_ID} from="2025-01-01" />
      </DataProvider>,
    );
    await waitFor(() => expect(server.aborted.some((u) => u.endsWith('2010-2019.json'))).toBe(true));
    server.release();
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('ready:3'));
  });
});
