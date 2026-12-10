// Map building blocks (R-UX-06, R-STAT-05): palette steps, winding for d3-geo, hatch tiles, the SVG
// map's fills and selection, and the legend's entries. Synthetic shapes only.
import { geoArea } from 'd3-geo';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BoundaryCollection, BoundaryFeature } from '@/core';
import { classColours, hatchImage, Legend, MAX_CLASSES, PALETTES, rewindForD3, SvgMap, webglAvailable } from '@/geo';
import { createI18n, I18nProvider } from '@/i18n';
import { fakeBoundaries } from '../data/fake-release';

describe('palette', () => {
  it('uses the whole ramp for five classes and spread steps for fewer', () => {
    expect(classColours(MAX_CLASSES, 'light')).toEqual([...PALETTES.light.ramp]);
    expect(classColours(2, 'light')).toEqual([PALETTES.light.ramp[0], PALETTES.light.ramp[4]]);
    expect(classColours(1, 'dark')).toEqual([PALETTES.dark.ramp[2]]);
    expect(classColours(0, 'light')).toEqual([]);
    expect(classColours(9, 'light')).toHaveLength(MAX_CLASSES);
  });

  it('keeps no data apart from every class colour', () => {
    for (const scheme of ['light', 'dark'] as const) {
      expect(PALETTES[scheme].ramp).not.toContain(PALETTES[scheme].noData);
    }
  });
});

describe('rewindForD3', () => {
  const ring: [number, number][] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ];
  it('turns a polygon d3 would read as the whole world minus the box into the box', () => {
    const outside = geoArea({ type: 'Polygon', coordinates: [ring] });
    const inside = geoArea({ type: 'Polygon', coordinates: [[...ring].reverse()] });
    const small = Math.min(outside, inside);
    for (const coords of [ring, [...ring].reverse()]) {
      const fixed = rewindForD3({ type: 'Polygon', coordinates: [coords] });
      expect(geoArea(fixed as never)).toBeCloseTo(small, 6);
    }
    const multi = rewindForD3({ type: 'MultiPolygon', coordinates: [[ring], [[...ring].reverse()]] });
    expect(geoArea(multi as never)).toBeCloseTo(2 * small, 6);
  });
});

describe('hatchImage', () => {
  it('draws lines of the hatch colour on the no-data grey', () => {
    const img = hatchImage('#eeeeea', '#767b77', true);
    expect(img.width).toBe(16);
    expect(img.data).toHaveLength(16 * 16 * 4);
    expect([...img.data.slice(0, 4)]).toEqual([0x76, 0x7b, 0x77, 255]);
    expect([...img.data.slice(8, 12)]).toEqual([0xee, 0xee, 0xea, 255]);
  });
});

describe('webglAvailable', () => {
  it('is false in jsdom, so the SVG map is used', () => {
    expect(webglAvailable()).toBe(false);
  });
});

function svgMap(onSelect = vi.fn()) {
  const collection = fakeBoundaries() as unknown as BoundaryCollection;
  render(
    <I18nProvider i18n={createI18n('en')}>
      <SvgMap
        collection={collection}
        fills={new Map([['m49:854', { kind: 'reported' as const }]])}
        colours={[]}
        scheme="dark"
        selected="m49:854"
        onSelect={onSelect}
        describe={(f: BoundaryFeature) => `about ${f.id}`}
        label="Test map"
      />
    </I18nProvider>,
  );
  return { onSelect };
}

describe('SvgMap', () => {
  it('hatches a reported value, outlines the selection, and selects only areas with values', () => {
    const { onSelect } = svgMap();
    const map = screen.getByRole('img', { name: 'Test map' });
    expect(map.querySelector('[data-feature="ne:BFA"]')?.getAttribute('fill')).toMatch(/^url\(#agrinexus-hatch-reported/);
    expect(map.querySelector('[data-feature="ne:ZZA"]')?.getAttribute('fill')).toBe(PALETTES.dark.noData);
    expect(screen.getByTestId('map-selected')).toBeInTheDocument();
    for (const path of map.querySelectorAll('path[data-feature]')) expect(path.getAttribute('d')).toMatch(/^M/);
    act(() => fireEvent.click(map.querySelector('[data-feature="ne:ZZA"]') as Element));
    act(() => fireEvent.click(map.querySelector('[data-feature="ne-brk:B99"]') as Element));
    expect(onSelect).not.toHaveBeenCalled();
    act(() => fireEvent.click(map.querySelector('[data-feature="ne:BFA"]') as Element));
    expect(onSelect).toHaveBeenCalledWith('m49:854');
  });

  it('draws disputed areas last, over the areas they overlap', () => {
    svgMap();
    const ids = [...screen.getByRole('img').querySelectorAll('path[data-feature]')].map((p) => p.getAttribute('data-feature'));
    expect(ids.at(-1)).toBe('ne-brk:B99');
  });
});

describe('Legend', () => {
  it('lists the classes, no data, and the hatched states only when they appear', () => {
    const { rerender } = render(
      <Legend title="tonnes" classes={[{ colour: '#9dc8f7', label: 'Under 10' }]} scheme="light" noData="No data" reported="Reported" disputed={null} />,
    );
    expect(screen.getByRole('figure', { name: 'tonnes' })).toHaveTextContent('Under 10No dataReported');
    rerender(<Legend title="tonnes" classes={[]} scheme="light" noData="No data" />);
    expect(screen.getByRole('figure')).toHaveTextContent(/^tonnesNo data$/);
  });
});
