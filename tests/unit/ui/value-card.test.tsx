// The value card (UX-07): the value and unit lead as one line; the period and the status badge share a line;
// the source line is short; every field the card showed before is still in the DOM (in a native <details>
// that opens for print); and a change appears only where the card holds a comparable earlier observation.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Observation } from '@/core';
import { type LatestValue, useReleaseState } from '@/data';
import { ValueCard } from '@/ui';
import { buildFakeRelease, fakeServer, SERIES_ID, SRID } from '../data/fake-release';
import { renderWithI18n } from '../render';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

const obs = (over: Partial<Record<string, unknown>> = {}) =>
  ({
    series_id: SERIES_ID,
    geo_id: 'm49:854',
    period_id: '2024',
    raw_value: '1100.5',
    numeric_value: 1100.5,
    status: 'estimated',
    qualifier: null,
    flags: ['E'],
    source_release_id: SRID,
    lower_bound: null,
    upper_bound: null,
    ...over,
  }) as unknown as Observation;
const ready = (observation: Observation | null): LatestValue => ({ status: 'ready', observation });

function Cards({ latest, earlier, showArea = true }: { latest: Observation | null; earlier?: Observation | null; showArea?: boolean }) {
  const { release } = useReleaseState();
  if (!release) return null;
  const series = release.seriesById.get(SERIES_ID);
  if (!series) return null;
  return <ValueCard series={series} release={release} geoId="m49:854" latest={ready(latest)} noValue="No value" showArea={showArea} earlier={earlier ?? null} />;
}

async function card(latest: Observation | null, earlier?: Observation | null, lang: 'en' | 'fr' = 'en') {
  const files = await buildFakeRelease({ years: ['2022', '2023', '2024'] });
  const r = renderWithI18n(<Cards latest={latest} earlier={earlier ?? null} />, lang, fakeServer(files).fetcher);
  await screen.findByTestId('card-details').catch(() => screen.findByTestId('card-status'));
  return r;
}

describe('ValueCard layout', () => {
  it('puts value and unit on one line, period and badge on the next, and a short source line', async () => {
    await card(obs());
    const line = screen.getByTestId('card-value').parentElement as HTMLElement;
    expect(line.textContent).toBe('1,101 tonnes');
    const meta = screen.getByTestId('card-period').parentElement as HTMLElement;
    expect(within(meta).getByTestId('card-flag')).toHaveClass('badge');
    expect(screen.getByTestId('card-flag')).toHaveTextContent('Estimated (flags: E)');
    expect(screen.getByTestId('card-source')).toHaveTextContent('FAO QCL, edition 2025-12-31');
  });

  it('gives the flag letters an accessible expansion from the glossary, and none for an unknown letter', async () => {
    await card(obs({ flags: ['E', 'ZZ'] }));
    const meta = screen.getByTestId('card-period').parentElement as HTMLElement;
    expect(meta).toHaveTextContent('E: Estimated value published by FAO.');
    expect(meta).not.toHaveTextContent('ZZ:');
    expect(screen.getByTestId('card-flags')).toHaveTextContent('E: Estimated value published by FAO. ZZ');
  });

  it('keeps a censored value verbatim, and a missing value empty', async () => {
    await card(obs({ raw_value: '<3', numeric_value: null, status: 'censored', qualifier: { comparator: '<', bound: 3 }, flags: [] }));
    expect(screen.getByTestId('card-value')).toHaveTextContent('<3');
    expect(screen.queryByTestId('card-flags')).toBeNull();
  });

  it('shows the card text without a value when the release has none', async () => {
    await card(null);
    expect(screen.getByTestId('card-status')).toHaveTextContent('No value');
    expect(screen.queryByTestId('card-details')).toBeNull();
  });
});

describe('every field the card showed before is still in the DOM', () => {
  it('area, period, unit, status, flags, source, plus release, licence, and citation, in a native details', async () => {
    await card(obs());
    const details = screen.getByTestId('card-details');
    expect(details.tagName).toBe('DETAILS');
    expect(details.querySelector('summary')).toHaveTextContent('Provenance and details');
    const text = details.textContent as string;
    for (const part of [
      'Area',
      'Burkina Faso',
      'Period',
      '2024',
      'Unit',
      'tonnes',
      'Status',
      'Estimated',
      'Flags',
      'E: Estimated value published by FAO.',
      'Source',
      'FAO QCL, edition 2025-12-31',
      'Release',
      'Licence',
      'L-01',
      'Citation',
    ]) {
      expect(text).toContain(part);
    }
    expect(screen.getByTestId('card-release')).not.toBeEmpty();
    expect(screen.getByTestId('card-citation')).not.toBeEmpty();
  });

  it('reads in French with the same fields', async () => {
    await card(obs(), null, 'fr');
    const text = screen.getByTestId('card-details').textContent as string;
    for (const part of ['Zone', 'Période', 'Unité', 'Statut', 'Symboles', 'Source', 'Publication', 'Licence', 'Citation']) expect(text).toContain(part);
    expect(screen.getByTestId('card-flags').textContent).toMatch(/^E\u202f: /);
  });
});

describe('the change indicator', () => {
  it('is absent without an earlier observation', async () => {
    await card(obs());
    expect(screen.queryByTestId('card-change')).toBeNull();
  });

  it('is worked out by the core rule from a comparable earlier period', async () => {
    await card(obs({ numeric_value: 1100, raw_value: '1100' }), obs({ period_id: '2023', numeric_value: 1000, raw_value: '1000' }));
    expect(screen.getByTestId('card-change')).toHaveTextContent('Change since 2023: +10 %');
  });

  it.each([
    ['a censored earlier value', { period_id: '2023', numeric_value: null, raw_value: '<2.5', status: 'censored' }],
    ['a missing earlier value', { period_id: '2023', numeric_value: null, raw_value: null, status: 'missing' }],
    ['the same period', { period_id: '2024' }],
    ['a later period', { period_id: '2025' }],
    ['another area', { period_id: '2023', geo_id: 'm49:818' }],
    ['another series', { period_id: '2023', series_id: 'faostat.qcl.15.5510' }],
    ['a zero base (no percentage from nothing)', { period_id: '2023', numeric_value: 0, raw_value: '0' }],
  ])('is absent with %s', async (_name, over) => {
    await card(obs(), obs(over));
    expect(screen.queryByTestId('card-change')).toBeNull();
  });

  it('is absent when the latest value is censored', async () => {
    await card(obs({ numeric_value: null, raw_value: '<2.5', status: 'censored', flags: [] }), obs({ period_id: '2023' }));
    expect(screen.queryByTestId('card-change')).toBeNull();
  });
});
