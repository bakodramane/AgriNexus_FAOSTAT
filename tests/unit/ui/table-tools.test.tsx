// Table tools (UX-08) on the ranking table: the filter, "Show all", ranks that never change, the bar rules, and
// the empty and live-region texts, in English and French.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Geography, Observation, Period, Series } from '@/core';
import type { LoadedRelease } from '@/data';
import { TableSection } from '@/ui/indicator/IndicatorView';
import geoCountry from '../../../fixtures/contracts/valid/geography--country.json';
import seriesFaostat from '../../../fixtures/contracts/valid/series--faostat.json';
import { renderWithI18n } from '../render';

const baseSeries = seriesFaostat.instance as unknown as Series;
const baseGeo = geoCountry.instance as unknown as Geography;

function geo(i: number, name: string): Geography {
  return { ...baseGeo, geo_id: `m49:${i}`, m49: String(i), iso3: `X${i}`, label: { en: name, fr: name } };
}
function obs(g: Geography, v: number | null, extra: Partial<Observation> = {}): Observation {
  return {
    series_id: baseSeries.series_id,
    geo_id: g.geo_id,
    period_id: '2024',
    raw_value: v === null ? null : String(v),
    numeric_value: v,
    status: v === null ? 'missing' : 'observed',
    qualifier: null,
    flags: [],
    source_release_id: 'sr',
    lower_bound: null,
    upper_bound: null,
    ...extra,
  } as unknown as Observation;
}

const names = ['Côte d’Ivoire', 'São Tomé and Príncipe', 'Chad'];
const areas: Geography[] = Array.from({ length: 60 }, (_, i) => geo(100 + i, i < names.length ? (names[i] as string) : `Area ${String(i).padStart(2, '0')}`));

function setup(values: (number | null)[], over: Partial<Series> = {}, lang: 'en' | 'fr' = 'en', extra: (i: number) => Partial<Observation> = () => ({})) {
  const shown = areas.slice(0, values.length).map((g, i) => obs(g, values[i] ?? null, extra(i)));
  const release = {
    geoById: new Map(areas.map((g) => [g.geo_id, g])),
    periodById: new Map([['2024', { period_id: '2024', label: { en: '2024', fr: '2024' }, kind: 'annual', start: '2024-01-01', end: '2024-12-31' } as unknown as Period]]),
  } as unknown as LoadedRelease;
  const series = { ...baseSeries, ...over } as Series;
  return renderWithI18n(<TableSection release={release} series={series} shown={shown} caption="Cap" unit="tonnes" onSelect={() => undefined} />, lang);
}

const table = () => screen.getByTestId('values-table');
const bodyRows = () => within(table()).getAllByRole('row').slice(1);
const ranks = () =>
  within(table())
    .getAllByTestId('rank-cell')
    .map((c) => c.textContent);
const desc = Array.from({ length: 60 }, (_, i) => 1000 - i * 10); // already largest first, no ties

describe('the filter and "Show all"', () => {
  it('shows 25 rows, says so, and shows every row on "Show all", keeping focus on the button', () => {
    setup(desc);
    expect(bodyRows()).toHaveLength(25);
    expect(screen.getByTestId('table-count')).toHaveTextContent('Showing 25 of 60 rows');
    const button = screen.getByRole('button', { name: 'Show all 60 rows' });
    button.focus();
    fireEvent.click(button);
    expect(bodyRows()).toHaveLength(60);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Show first 25' }));
    expect(screen.getByTestId('table-count')).toHaveTextContent('Showing 60 of 60 rows');
  });

  it('reads the whole table, not only the first 25, and ignores case and accents', () => {
    setup(desc);
    const input = screen.getByLabelText('Filter by name');
    fireEvent.change(input, { target: { value: 'sao tome' } });
    expect(bodyRows()).toHaveLength(1);
    expect(bodyRows()[0]).toHaveTextContent('São Tomé and Príncipe');
    fireEvent.change(input, { target: { value: "COTE D'IVOIRE" } });
    expect(bodyRows()).toHaveLength(1);
    fireEvent.change(input, { target: { value: 'area 5' } }); // rows 50 to 59: past the first 25
    expect(bodyRows()).toHaveLength(10);
    expect(screen.getByTestId('table-count')).toHaveTextContent('Showing 10 of 60 rows');
  });

  it("keeps each row's rank and the order when filtering and when showing all", () => {
    setup(desc);
    fireEvent.change(screen.getByLabelText('Filter by name'), { target: { value: 'area 5' } });
    expect(ranks()).toEqual(['50', '51', '52', '53', '54', '55', '56', '57', '58', '59'].map((r) => String(Number(r) + 1)));
    fireEvent.change(screen.getByLabelText('Filter by name'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show all 60 rows' }));
    expect(ranks().slice(36, 38)).toEqual(['37', '38']);
  });

  it('says so with the empty state when no row matches, and names the download as the full table', () => {
    setup(desc);
    fireEvent.change(screen.getByLabelText('Filter by name'), { target: { value: 'zzz' } });
    expect(screen.getByTestId('table-empty')).toHaveTextContent('No row matches “zzz”.');
    expect(screen.queryByTestId('values-table')).toBeNull();
    expect(screen.getByTestId('table-export-note')).toHaveTextContent('Downloads include all 60 rows');
  });

  it('has a visible label, a polite live region, and French typography', () => {
    setup(desc, {}, 'fr');
    expect(screen.getByLabelText('Filtrer par nom')).toBeVisible();
    const count = screen.getByTestId('table-count');
    expect(count).toHaveAttribute('aria-live', 'polite');
    expect(count).toHaveTextContent('25 lignes affichées sur 60');
    expect(screen.getByRole('button', { name: 'Afficher les 60 lignes' })).toBeVisible();
    fireEvent.change(screen.getByLabelText('Filtrer par nom'), { target: { value: 'chad' } });
    expect(screen.getByTestId('table-count')).toHaveTextContent('1 ligne affichée sur 60');
    fireEvent.change(screen.getByLabelText('Filtrer par nom'), { target: { value: 'zzz' } });
    expect(screen.getByTestId('table-empty').textContent).toBe('Aucune ligne ne correspond à «\u202fzzz\u202f».');
  });

  it('a short table has no "Show all" button', () => {
    setup(desc.slice(0, 10));
    expect(screen.queryByTestId('table-show-all')).toBeNull();
    expect(bodyRows()).toHaveLength(10);
  });
});

describe('proportional bars in a ranking table', () => {
  const bars = () => [...table().querySelectorAll('.table-bar')] as HTMLElement[];

  it('draws a hidden, full-table-scaled bar for each number', () => {
    setup([200, 100, 50]);
    expect(bars().map((b) => b.style.width)).toEqual(['100%', '50%', '25%']);
    expect(bars().every((b) => b.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('does not rescale when the table is filtered', () => {
    setup([200, 100, 50]);
    fireEvent.change(screen.getByLabelText('Filter by name'), { target: { value: 'chad' } });
    expect(bars().map((b) => b.style.width)).toEqual(['25%']);
  });

  it('gives a row without a number no bar and keeps its text verbatim', () => {
    setup([200, null, 100], {}, 'en', (i) => (i === 1 ? { raw_value: '<2.5', numeric_value: null, status: 'censored' } : {}));
    expect(bars()).toHaveLength(2);
    expect(table()).toHaveTextContent('<2.5');
  });

  it('draws no bar when a value is negative', () => {
    setup([200, -5, 100]);
    expect(bars()).toHaveLength(0);
  });

  it('draws no bar when the series is not a ranking', () => {
    setup([200, 100], { rank_eligible: false });
    expect(bars()).toHaveLength(0);
  });
});

describe('table styles', () => {
  it('make the header sticky and give the rows tabular numerals', () => {
    const css = readFileSync(join(__dirname, '..', '..', '..', 'src', 'ui', 'ui.css'), 'utf8');
    expect(css).toMatch(/\.table-scroll thead th \{[^}]*position: sticky;[^}]*top: 0;/);
    expect(css).toMatch(/\.table-scroll td \{[^}]*font-variant-numeric: tabular-nums/);
    expect(css).toMatch(/@media \(forced-colors: active\) \{[^@]*\.table-bar \{[^}]*CanvasText/);
  });
});
