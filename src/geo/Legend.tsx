// Map legend (R-STAT-05, R-UX-06): one swatch per class with its range, then the three states that
// carry no value: no data, reported without a number (hatched), and disputed area (hatched the
// other way). Text uses the text colours; only the swatches carry colour.
import { useId } from 'react';
import { HATCH_DISPUTED, HATCH_REPORTED, PALETTES, type ColourScheme } from './palette';

export interface LegendClass {
  colour: string;
  label: string;
}

export interface LegendProps {
  title: string;
  classes: readonly LegendClass[];
  scheme: ColourScheme;
  noData: string;
  reported?: string | null;
  disputed?: string | null;
}

function Swatch({ fill, patternId, angle, scheme }: { fill?: string; patternId?: string; angle?: number; scheme: ColourScheme }) {
  const palette = PALETTES[scheme];
  return (
    <svg className="geo-legend__swatch" width="20" height="14" viewBox="0 0 20 14" aria-hidden="true" focusable="false">
      {patternId && (
        <defs>
          <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle ?? 45})`}>
            <rect width="6" height="6" fill={palette.noData} />
            <line x1="0" y1="0" x2="0" y2="6" stroke={palette.hatch} strokeWidth="1.5" />
          </pattern>
        </defs>
      )}
      <rect x="0.5" y="0.5" width="19" height="13" rx="2" fill={patternId ? `url(#${patternId})` : fill} stroke={palette.hatch} strokeWidth="0.5" />
    </svg>
  );
}

export function Legend({ title, classes, scheme, noData, reported, disputed }: LegendProps) {
  const uid = useId().replace(/:/g, '');
  const palette = PALETTES[scheme];
  return (
    <figure className="geo-legend" data-testid="map-legend" aria-labelledby={`legend-${uid}`}>
      <figcaption className="geo-legend__title" id={`legend-${uid}`}>
        {title}
      </figcaption>
      <ul>
        {classes.map((c) => (
          <li key={c.label}>
            <Swatch fill={c.colour} scheme={scheme} />
            <span>{c.label}</span>
          </li>
        ))}
        <li>
          <Swatch fill={palette.noData} scheme={scheme} />
          <span>{noData}</span>
        </li>
        {reported && (
          <li>
            <Swatch patternId={`${HATCH_REPORTED}-l${uid}`} angle={45} scheme={scheme} />
            <span>{reported}</span>
          </li>
        )}
        {disputed && (
          <li>
            <Swatch patternId={`${HATCH_DISPUTED}-l${uid}`} angle={135} scheme={scheme} />
            <span>{disputed}</span>
          </li>
        )}
      </ul>
    </figure>
  );
}
