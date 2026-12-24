// The three kinds of state message at real call sites (UX-09). `withheld`: the release holds back values for a
// licence reason, and says so in words with a link to check it. `empty`: a gap, never a withholding. `error`: a
// load failure, named in plain words. Each kind carries its own icon and class, and never shares a call site with
// another kind's wording.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_VIEW, TRADE_SCOPE_ITEMS, type Observation } from '@/core';
import { type LatestValue, useReleaseState } from '@/data';
import { Partners } from '@/features/trade/PartnersSection';
import { LoadingRegion, Skeleton, ValueCard } from '@/ui';
import { buildFakeRelease, fakeServer, SERIES_ID } from '../data/fake-release';
import { renderWithI18n } from '../render';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

function PartnersFor({ item }: { item: string }) {
  const { release } = useReleaseState();
  if (!release) return null;
  const series = release.seriesById.get(SERIES_ID);
  if (!series) return null;
  return <Partners release={release} series={series} item={item} direction="import" measure="value" view={{ ...DEFAULT_VIEW, module: 'trade', geography: 'm49:854' }} update={() => undefined} />;
}

async function partners(item: string, lang: 'en' | 'fr' = 'en') {
  const files = await buildFakeRelease({ years: ['2023', '2024'] });
  renderWithI18n(<PartnersFor item={item} />, lang, fakeServer(files).fetcher);
}

describe('withheld: the release holds values back for a licence reason', () => {
  it('merges the withheld parts of the trade partner section into one message that names each part', async () => {
    await partners(TRADE_SCOPE_ITEMS[0] as string);
    const box = await screen.findByTestId('partners-bilateral-absent');
    expect(box).toHaveClass('state-message', 'state-message--withheld');
    expect(screen.getAllByTestId('partners-bilateral-absent')).toHaveLength(1);
    const names = ['partners-flow-map-absent', 'partners-table-absent', 'partners-regions-absent', 'partners-csv-absent'].map((id) => within(box).getByTestId(id));
    expect(names.map((n) => n.tagName)).toEqual(['LI', 'LI', 'LI', 'LI']);
    expect(names.map((n) => n.textContent)).toEqual(['Flow map', 'Partner table', 'Regional trade shares', 'Partner CSV']);
  });

  it('says why in plain words, with no internal id, and links to where the reason can be checked', async () => {
    await partners(TRADE_SCOPE_ITEMS[0] as string);
    const box = await screen.findByTestId('partners-bilateral-absent');
    const reason = within(box).getByTestId('withheld-reason');
    expect(reason).toHaveTextContent('third-party terms are not yet confirmed');
    expect(reason).toHaveTextContent('UNSD (UN Comtrade) and Eurostat');
    expect(box.textContent).not.toMatch(/owner action|\bD-\d+|\bL-\d+/i);
    const link = within(box).getByTestId('withheld-licence-link');
    expect(link).toHaveAttribute('href', expect.stringContaining('#/catalogue'));
    expect(link.getAttribute('href')).toContain('cv=domains');
    expect(link.getAttribute('href')).toContain('cd=TM');
  });

  it('says the same in French, with the narrow no-break space before the colon', async () => {
    await partners(TRADE_SCOPE_ITEMS[0] as string, 'fr');
    const box = await screen.findByTestId('partners-bilateral-absent');
    expect(box.textContent).toContain('Ces éléments ne sont pas affichés\u202f:');
    expect(within(box).getByTestId('withheld-reason')).toHaveTextContent('conditions tierces');
    expect(within(box).getByTestId('partners-csv-absent')).toHaveTextContent('CSV des partenaires');
  });
});

describe('empty: a gap in the data, not a withholding', () => {
  it('shows an item outside the release as empty', async () => {
    await partners('no-such-item');
    const box = await screen.findByTestId('partners-none');
    expect(box).toHaveClass('state-message--empty');
    expect(box).not.toHaveClass('state-message--withheld');
    expect(screen.queryByTestId('partners-bilateral-absent')).toBeNull();
  });
});

describe('error: a load failure, named in plain words', () => {
  it('shows a card whose value could not be loaded as an error with the alert role', async () => {
    const files = await buildFakeRelease({ years: ['2023', '2024'] });
    const failed: LatestValue = { status: 'error', observation: null as unknown as Observation | null } as LatestValue;
    function Card() {
      const { release } = useReleaseState();
      const series = release?.seriesById.get(SERIES_ID);
      if (!release || !series) return null;
      return <ValueCard series={series} release={release} geoId="m49:854" latest={failed} noValue="No value" />;
    }
    renderWithI18n(<Card />, 'en', fakeServer(files).fetcher);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveClass('state-message--error');
    expect(alert).toHaveTextContent('The value could not be loaded.');
    expect(alert.textContent).not.toMatch(/https?:|\bat \w+\.tsx?:\d|Error:/);
  });
});

describe('loading: skeletons are decorative and the region has one status message', () => {
  it('hides every skeleton shape from assistive technology', () => {
    const { container } = renderWithI18n(
      <>
        {(['page', 'map', 'chart', 'card', 'legend', 'area', 'table'] as const).map((s) => (
          <Skeleton key={s} shape={s} />
        ))}
      </>,
    );
    const all = container.querySelectorAll('.skeleton');
    expect(all).toHaveLength(7);
    all.forEach((el) => expect(el).toHaveAttribute('aria-hidden', 'true'));
  });

  it('gives a loading region one polite status message and a hidden skeleton', () => {
    renderWithI18n(<LoadingRegion shape="map" label="Loading values…" data-testid="r" />);
    const region = screen.getByTestId('r');
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(within(region).getAllByRole('status')).toHaveLength(1);
    expect(region.querySelector('[data-skeleton="map"]')).toHaveAttribute('aria-hidden', 'true');
  });
});
