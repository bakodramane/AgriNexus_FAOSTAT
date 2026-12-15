// Lazy Equal Earth SVG map generator for SVG and PNG export (M5-09; R-EXP-04, R-STAT-05, P-SH-13,
// D-131). Reuses SvgMap's d3-geo Equal Earth projection, palette, hatch patterns, proportional
// symbols, and trade-flow arcs so map export works identically whether MapLibre or SVG is active,
// without turning on WebGL preserveDrawingBuffer. Loaded dynamically only when the user clicks export.
import {
  type BoundaryCollection,
  type BoundaryFeature,
  composeCaptionedSvg,
  type ComposedSvg,
  escapeXml,
  type ExportLegendSpec,
} from '@/core';
import { flowLabelLayout } from './FlowLabels';
import { labelSize, labelWeight } from './labels';
import { areaAnchors } from './keyboard';
import { PALETTES, type ColourScheme, type MapFill } from './palette';
import { projectEqualEarth, SVG_HEIGHT, SVG_WIDTH } from './SvgMap';
import { featureColour, type FlowOverlay, isReported, symbolPoints } from './types';

export interface RenderMapExportInput {
  collection: BoundaryCollection;
  fills: ReadonlyMap<string, MapFill>;
  colours: readonly string[];
  scheme: ColourScheme;
  selected?: string | null;
  symbols?: ReadonlyMap<string, number> | null;
  flows?: FlowOverlay | null;
  title: string;
  subtitle?: string;
  legend?: ExportLegendSpec;
  captionLines: readonly string[];
}

/** Build a complete, standalone, captioned Equal Earth SVG document for any choropleth, symbol, or flow map. */
export function renderExportMapSvg(input: RenderMapExportInput): ComposedSvg {
  const { collection, fills, colours, scheme, selected, symbols, flows, title, subtitle, legend, captionLines } = input;
  const palette = PALETTES[scheme];
  const { shapes, evenOdd, point, line } = projectEqualEarth(collection);
  const circles = symbols ? symbolPoints(areaAnchors(collection), symbols) : [];

  const fillProps = { fills, colours };
  const fillOf = (f: BoundaryFeature): string => {
    if (f.properties.treatment === 'disputed_no_value') return 'url(#agrinexus-export-hatch-disputed)';
    if (isReported(f, fills)) return 'url(#agrinexus-export-hatch-reported)';
    return featureColour(f, fillProps) ?? palette.noData;
  };

  const ordered = [
    ...shapes.filter((s) => s.feature.properties.treatment !== 'disputed_no_value'),
    ...shapes.filter((s) => s.feature.properties.treatment === 'disputed_no_value'),
  ];
  const chosen = selected ? shapes.filter((s) => s.feature.properties.geo_id === selected) : [];

  const parts: string[] = [];
  parts.push(`<rect x="0" y="0" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" fill="${palette.surface}"/>`);

  for (const { feature: f, d } of ordered) {
    if (!d) continue;
    const fillRule = evenOdd ? ' fill-rule="evenodd"' : '';
    parts.push(`<path d="${d}" fill="${fillOf(f)}"${fillRule} stroke="${palette.outline}" stroke-width="0.5"/>`);
  }

  if (circles.length > 0) {
    parts.push('<g data-export-layer="symbols">');
    for (const c of circles) {
      const xy = point(c.lon, c.lat);
      if (xy) {
        parts.push(
          `<circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="${c.radius.toFixed(1)}" fill="${palette.symbol}" fill-opacity="0.75" stroke="${palette.surface}" stroke-width="1"/>`,
        );
      }
    }
    parts.push('</g>');
  }

  if (flows && flows.lines.length > 0) {
    const scale = 1;
    const projectPt = (p: readonly [number, number]) => point(p[0], p[1]);
    const layout = flowLabelLayout(flows, projectPt, { left: 2, top: 2, right: SVG_WIDTH - 2, bottom: SVG_HEIGHT - 2 }, scale, scale);
    const origin = projectPt(flows.reporter.lonLat);
    parts.push('<defs>');
    parts.push(
      `<marker id="export-flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto" markerUnits="userSpaceOnUse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${palette.flow}"/></marker>`,
    );
    parts.push(
      `<marker id="export-flow-arrow-sel" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto" markerUnits="userSpaceOnUse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${palette.flowSelected}"/></marker>`,
    );
    parts.push('</defs>');
    parts.push('<g data-export-layer="flows">');
    for (const l of [...flows.lines].reverse()) {
      const isSelected = l.geoId === flows.selected;
      const stroke = isSelected ? palette.flowSelected : palette.flow;
      const marker = isSelected ? 'url(#export-flow-arrow-sel)' : 'url(#export-flow-arrow)';
      const width = (l.width * (isSelected ? 1.3 : 1)).toFixed(2);
      l.parts.forEach((part, idx) => {
        const d = line(part);
        if (!d) return;
        const end = idx === l.parts.length - 1 ? ` marker-end="${marker}"` : '';
        parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="0.82" stroke-linecap="round" stroke-width="${width}"${end}/>`);
      });
    }
    for (const l of flows.lines) {
      const xy = projectPt(l.partnerPoint);
      if (xy) {
        const fill = l.geoId === flows.selected ? palette.flowSelected : palette.flow;
        parts.push(`<circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="3.1" fill="${fill}" stroke="${palette.surface}" stroke-width="1.2"/>`);
      }
    }
    if (origin) {
      parts.push(`<circle cx="${origin[0].toFixed(1)}" cy="${origin[1].toFixed(1)}" r="10" fill="${palette.surface}" fill-opacity="0.6" stroke="${palette.selected}" stroke-width="1"/>`);
      parts.push(`<circle cx="${origin[0].toFixed(1)}" cy="${origin[1].toFixed(1)}" r="5.6" fill="${palette.selected}" stroke="${palette.surface}" stroke-width="1.2"/>`);
    }
    for (const { candidate, placement } of layout) {
      if (!placement) continue;
      const geoId = candidate.id.slice(2);
      const isSelected = candidate.kind !== 'origin' && geoId === flows.selected;
      const fill = isSelected ? palette.flowSelected : palette.selected;
      const tspans = candidate.lines
        .map(
          (lineText, row) =>
            `<tspan x="${(placement.dx).toFixed(1)}" y="${(placement.dy + row * placement.lineHeight).toFixed(1)}">${escapeXml(lineText)}</tspan>`,
        )
        .join('');
      parts.push(
        `<g transform="translate(${candidate.point[0].toFixed(1)} ${candidate.point[1].toFixed(1)})"><text font-size="${labelSize[candidate.kind]}" font-weight="${labelWeight[candidate.kind]}" text-anchor="${placement.anchor}" fill="${fill}" stroke="${palette.surface}" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${tspans}</text></g>`,
      );
    }
    parts.push('</g>');
  }

  for (const { d } of chosen) {
    if (d) {
      parts.push(`<path d="${d}" fill="none" stroke="${palette.selected}" stroke-width="2"/>`);
    }
  }

  const innerSvg = `<svg viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" width="${SVG_WIDTH}" height="${SVG_HEIGHT}">${parts.join('\n')}</svg>`;
  return composeCaptionedSvg({
    innerSvg,
    innerWidth: SVG_WIDTH,
    innerHeight: SVG_HEIGHT,
    title,
    subtitle,
    scheme,
    legend,
    captionLines,
  });
}
