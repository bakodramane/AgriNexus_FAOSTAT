// Map legend (R-STAT-05, R-UX-06): one swatch per class with its range, then the three states that
// carry no value: no data, reported without a number (hatched), and disputed area (hatched the
// other way). Text uses the text colours; only the swatches carry colour. Notes under the swatches
// (M2-07, P-SH-04) say what a reader could otherwise misread: censored values, a zero-centred scale,
// three-year averages, and areas whose values come from different periods.
import { useId } from 'react';
import { HATCH_DISPUTED, HATCH_REPORTED, PALETTES, type ColourScheme } from './palette';
import { useForcedColors } from './scheme';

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
  /** Short notes shown under the swatches, in order. */
  notes?: readonly string[];
  /** Proportional symbols (P-SH-05): reference circles, largest first, and the swatch of areas with a value. */
  sizes?: readonly { label: string; radius: number }[];
  base?: string | null;
}

function Swatch({
  fill,
  patternId,
  angle,
  classIndex,
  forcedColors,
  scheme,
}: {
  fill?: string;
  patternId?: string;
  angle?: number;
  classIndex?: number;
  forcedColors: boolean;
  scheme: ColourScheme;
}) {
  const palette = PALETTES[scheme];
  const hcId = forcedColors && classIndex !== undefined && fill ? `${patternId ?? 'hc'}-c${classIndex}` : undefined;
  const variant = classIndex !== undefined ? classIndex % 5 : -1;
  // Only the two states without a value pass an angle. A class swatch passes `patternId` as the base
  // of its forced-colours pattern id, and otherwise fills with its map colour.
  const hatchId = angle !== undefined ? patternId : undefined;
  return (
    <svg className="geo-legend__swatch" width="20" height="14" viewBox="0 0 20 14" aria-hidden="true" focusable="false">
      {hatchId && (
        <defs>
          <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
            <rect width="6" height="6" fill={palette.noData} />
            <line x1="0" y1="0" x2="0" y2="6" stroke={forcedColors ? 'CanvasText' : palette.hatch} strokeWidth="1.5" />
          </pattern>
        </defs>
      )}
      {hcId && fill && (
        <defs>
          <pattern id={hcId} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill={fill} />
            {variant === 0 && <circle cx="4" cy="4" r="0.9" fill="CanvasText" />}
            {variant === 1 && (
              <>
                <circle cx="2" cy="2" r="1.1" fill="CanvasText" />
                <circle cx="6" cy="6" r="1.1" fill="CanvasText" />
              </>
            )}
            {variant === 2 && <line x1="0" y1="4" x2="8" y2="4" stroke="CanvasText" strokeWidth="1.2" />}
            {variant === 3 && <line x1="4" y1="0" x2="4" y2="8" stroke="CanvasText" strokeWidth="1.2" />}
            {variant === 4 && (
              <>
                <line x1="0" y1="4" x2="8" y2="4" stroke="CanvasText" strokeWidth="1.2" />
                <line x1="4" y1="0" x2="4" y2="8" stroke="CanvasText" strokeWidth="1.2" />
              </>
            )}
          </pattern>
        </defs>
      )}
      <rect
        x="0.5"
        y="0.5"
        width="19"
        height="13"
        rx="2"
        fill={hcId ? `url(#${hcId})` : hatchId ? `url(#${hatchId})` : fill}
        stroke={forcedColors ? 'CanvasText' : palette.hatch}
        strokeWidth={forcedColors ? '1.2' : '0.5'}
      />
    </svg>
  );
}

export function Legend({ title, classes, scheme, noData, reported, disputed, notes = [], sizes = [], base }: LegendProps) {
  const uid = useId().replace(/:/g, '');
  const palette = PALETTES[scheme];
  const forcedColors = useForcedColors();
  return (
    <figure className="geo-legend" data-testid="map-legend" aria-labelledby={`legend-${uid}`}>
      <figcaption className="geo-legend__title" id={`legend-${uid}`}>
        {title}
      </figcaption>
      {sizes.length > 0 && (
        <ul className="geo-legend__sizes" data-testid="legend-sizes">
          {sizes.map((s) => (
            <li key={s.label}>
              <svg width={2 * s.radius + 2} height={2 * s.radius + 2} aria-hidden="true" focusable="false">
                <circle cx={s.radius + 1} cy={s.radius + 1} r={s.radius} fill={palette.symbol} fillOpacity={0.75} stroke={palette.hatch} strokeWidth={0.5} />
              </svg>
              <span>{s.label}</span>
            </li>
          ))}
        </ul>
      )}
      <ul>
        {base && (
          <li>
            <Swatch fill={palette.symbolBase} forcedColors={forcedColors} scheme={scheme} />
            <span>{base}</span>
          </li>
        )}
        {classes.map((c, idx) => (
          <li key={c.label}>
            <Swatch fill={c.colour} patternId={`hc-${uid}`} classIndex={idx} forcedColors={forcedColors} scheme={scheme} />
            <span>{c.label}</span>
          </li>
        ))}
        <li>
          <Swatch fill={palette.noData} forcedColors={forcedColors} scheme={scheme} />
          <span>{noData}</span>
        </li>
        {reported && (
          <li>
            <Swatch patternId={`${HATCH_REPORTED}-l${uid}`} angle={45} forcedColors={forcedColors} scheme={scheme} />
            <span>{reported}</span>
          </li>
        )}
        {disputed && (
          <li>
            <Swatch patternId={`${HATCH_DISPUTED}-l${uid}`} angle={135} forcedColors={forcedColors} scheme={scheme} />
            <span>{disputed}</span>
          </li>
        )}
      </ul>
      {notes.length > 0 && (
        <ul className="geo-legend__notes" data-testid="legend-notes">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </figure>
  );
}
