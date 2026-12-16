// Map building blocks (R-UX-06, R-STAT-05): palette steps, winding for d3-geo, hatch tiles, the SVG
// map's fills and selection, and the legend's entries. Synthetic shapes only.
import { geoArea } from 'd3-geo';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { BoundaryCollection, BoundaryFeature } from '@/core';
import { classColours, divergingColours, hatchImage, Legend, MAX_CLASSES, PALETTES, rewindForD3, SvgMap, symbolPoints, webglAvailable } from '@/geo';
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
      expect(divergingColours(5, scheme)).not.toContain(PALETTES[scheme].noData);
    }
  });

  it('diverging classes run red to blue through a neutral grey; other counts fall back to the ramp', () => {
    expect(divergingColours(5, 'light')).toEqual(['#8f1d1a', '#d94a48', '#abada8', '#2f7fd6', '#0e3d7e']);
    expect(divergingColours(5, 'dark')).toEqual(['#f19a98', '#b83535', '#626764', '#2370cd', '#84b9f3']);
    expect(divergingColours(1, 'light')).toEqual(classColours(1, 'light'));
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

function svgMap(onSelect = vi.fn(), symbols: ReadonlyMap<string, number> | null = null) {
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
        symbols={symbols}
        text={{ help: 'Keyboard help', zoomIn: 'Zoom in', zoomOut: 'Zoom out', move: 'Move', moveLeft: 'Left', moveUp: 'Up', moveDown: 'Down', moveRight: 'Right' }}
      />
    </I18nProvider>,
  );
  return { onSelect };
}

describe('SvgMap', () => {
  it('hatches a reported value, outlines the selection, and selects only areas with values', () => {
    const { onSelect } = svgMap();
    const map = screen.getByTestId('svg-map');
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

  it('draws one circle per geography with a radius, at its largest polygon, and none without (P-SH-05)', () => {
    svgMap(vi.fn(), new Map([['m49:854', 12]]));
    const circles = screen.getByTestId('map-symbols').querySelectorAll('circle');
    expect(circles).toHaveLength(1);
    expect(circles[0]?.getAttribute('r')).toBe('12');
    expect(circles[0]?.getAttribute('data-geo')).toBe('m49:854');
    expect(circles[0]?.getAttribute('fill')).toBe(PALETTES.dark.symbol);
  });

  it('draws no symbol layer without symbols', () => {
    svgMap();
    expect(screen.queryByTestId('map-symbols')).toBeNull();
  });

  it('places circles largest first, so small ones stay visible on top', () => {
    expect(symbolPoints([{ geoId: 'a', lon: 0, lat: 0 }, { geoId: 'b', lon: 1, lat: 1 }, { geoId: 'a', lon: 5, lat: 5 }, { geoId: null, lon: 2, lat: 2 }], new Map([['a', 2], ['b', 9]]))).toEqual([
      { geoId: 'b', lon: 1, lat: 1, radius: 9 },
      { geoId: 'a', lon: 0, lat: 0, radius: 2 },
    ]);
  });

  it('draws disputed areas last, over the areas they overlap', () => {
    svgMap();
    const ids = [...screen.getByTestId('svg-map').querySelectorAll('path[data-feature]')].map((p) => p.getAttribute('data-feature'));
    expect(ids.at(-1)).toBe('ne-brk:B99');
  });
});

describe('SvgMap from the keyboard', () => {
  it('is one tab stop that moves between areas, announces them, and selects only areas with values', async () => {
    const user = userEvent.setup();
    const { onSelect } = svgMap();
    const target = screen.getByRole('application', { name: 'Test map' });
    expect(target).toHaveAccessibleDescription('Keyboard help');
    await user.tab();
    expect(target).toHaveFocus();
    expect(screen.getByTestId('map-focus')).toHaveTextContent('');
    // First arrow: the selected area.
    await user.keyboard('{ArrowRight}');
    expect(screen.getByTestId('map-focus')).toHaveTextContent('about ne:BFA');
    expect(screen.getByTestId('map-focused')).toHaveAttribute('data-focused', 'ne:BFA');
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('m49:854');
    await user.keyboard('{ArrowRight}');
    expect(screen.getByTestId('map-focus')).toHaveTextContent('about ne:ZZA');
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledTimes(1);
    await user.keyboard('{End}');
    expect(screen.getByTestId('map-focus')).toHaveTextContent('about ne-brk:B99');
    await user.keyboard('{Escape}');
    expect(screen.getByTestId('map-focus')).toHaveTextContent('');
    expect(screen.queryByTestId('map-focused')).toBeNull();
    await user.keyboard('{Home}');
    expect(screen.getByTestId('map-focus')).toHaveTextContent('about ne:BFA');
    await user.tab();
    expect(target).not.toHaveFocus();
    expect(screen.getByTestId('map-focus')).toHaveTextContent('');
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
    expect(screen.queryByTestId('legend-notes')).toBeNull();
  });

  const swatchFills = () =>
    screen.getAllByRole('listitem').map((li) => li.querySelector('.geo-legend__swatch > rect')?.getAttribute('fill'));
  const twoLegends = (
    <>
      {['a', 'b'].map((key) => (
        <Legend key={key} title={key} classes={[{ colour: '#9dc8f7', label: 'Low' }, { colour: '#0e3d7e', label: 'High' }]} scheme="light" noData="No data" reported="Reported" disputed="Disputed" />
      ))}
    </>
  );

  it('fills each class swatch with its map colour and hatches only reported and disputed (R-STAT-05)', () => {
    render(twoLegends);
    const one = [
      '#9dc8f7',
      '#0e3d7e',
      PALETTES.light.noData,
      expect.stringMatching(/^url\(#agrinexus-hatch-reported-/),
      expect.stringMatching(/^url\(#agrinexus-hatch-disputed-/),
    ];
    expect(swatchFills()).toEqual([...one, ...one]);
  });

  it('patterns class swatches over their colour in forced colours, with a unique id per swatch', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(forced-colors: active)', addEventListener: () => {}, removeEventListener: () => {} }));
    try {
      const { container } = render(twoLegends);
      const ids = [...container.querySelectorAll('pattern')].map((p) => p.id);
      expect(ids).toHaveLength(8); // two classes, reported and disputed, in each of two legends
      expect(new Set(ids).size).toBe(ids.length);
      const colours = swatchFills()
        .slice(0, 2)
        .map((fill) => container.querySelector(`[id="${fill?.slice(5, -1)}"] rect`)?.getAttribute('fill'));
      expect(colours).toEqual(['#9dc8f7', '#0e3d7e']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('shows reference circles and the swatch of areas with a value under symbols (P-SH-05)', () => {
    render(<Legend title="tonnes" classes={[]} scheme="light" noData="No data" sizes={[{ label: '400', radius: 20 }, { label: '100', radius: 10 }]} base="Area with a value" />);
    const sizes = screen.getByTestId('legend-sizes');
    expect([...sizes.querySelectorAll('circle')].map((c) => c.getAttribute('r'))).toEqual(['20', '10']);
    expect(sizes).toHaveTextContent('400100');
    expect(screen.getByRole('figure')).toHaveTextContent('Area with a valueNo data');
  });

  it('keeps the colour of areas with a value under symbols apart from no data', () => {
    expect(PALETTES.light.symbolBase).not.toBe(PALETTES.light.noData);
    expect(PALETTES.dark.symbolBase).not.toBe(PALETTES.dark.noData);
  });

  it('writes its notes under the swatches, in order (P-SH-04)', () => {
    render(<Legend title="%" classes={[]} scheme="light" noData="No data" notes={['Censored: 1.', 'Three-year averages.']} />);
    const notes = screen.getByTestId('legend-notes');
    expect([...notes.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Censored: 1.', 'Three-year averages.']);
  });
});
