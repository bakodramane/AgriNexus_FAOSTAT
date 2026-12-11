// Labels of a flow map (P-TR-15, M3-07): the reporter's name, each partner's name beside its dot, and the
// value at the middle of its line, placed by the ported Food Trade Navigator layout (./labels.ts). The order
// is FTN's: the reporter, then the selected partner, then partners by value, each name before its value; a
// label that cannot be placed is hidden, and the partner table below the map gives every value.
import type { FlowOverlay } from './types';
import { type Box, labelFont, labelLines, type LabelCandidate, labelSize, labelWeight, type Obstacle, placeLabels } from './labels';
import { initialView } from './viewport';

type Project = (lonLat: [number, number]) => [number, number] | null;

/** Dot radii in the units of `project` (FTN map.ts: 3.1 for partners, 10 for the reporter's ring). */
export function flowLabelLayout(flows: FlowOverlay, project: Project, bounds: Box, scale = 1, dotScale = 1) {
  const candidates: LabelCandidate[] = [];
  const obstacles: Obstacle[] = [];
  const origin = project(flows.reporter.lonLat);
  if (origin) {
    candidates.push({ id: `o:${flows.reporter.geoId}`, kind: 'origin', point: origin, lines: labelLines(flows.reporter.name), radius: 10 * dotScale });
    obstacles.push({ id: `o:${flows.reporter.geoId}`, point: origin, radius: 10 * dotScale });
  }
  const ordered = [...flows.lines.filter((l) => l.geoId === flows.selected), ...flows.lines.filter((l) => l.geoId !== flows.selected)];
  for (const line of ordered) {
    const point = project(line.partnerPoint);
    const middle = project(line.middle);
    if (point) {
      obstacles.push({ id: `n:${line.geoId}`, point, radius: 3.1 * dotScale });
      candidates.push({ id: `n:${line.geoId}`, kind: 'name', point, lines: labelLines(line.name), radius: 3.1 * dotScale });
    }
    if (middle) {
      candidates.push({ id: `v:${line.geoId}`, kind: 'value', point: middle, lines: [line.valueText], ...(point ? { requires: `n:${line.geoId}` } : {}) });
    }
  }
  const placements = placeLabels(candidates, obstacles, initialView(), bounds, scale);
  return candidates.map((candidate, i) => ({ candidate, placement: placements[i] ?? null }));
}

const round = (v: number) => Math.round(v * 100) / 100;

export function FlowLabels({
  layout,
  scale,
  selected,
  colours,
}: {
  layout: ReturnType<typeof flowLabelLayout>;
  scale: number;
  selected: string | null;
  colours: { text: string; halo: string; selected: string };
}) {
  return (
    <g className="flow-labels" pointerEvents="none" data-testid="flow-labels" fontFamily={labelFont}>
      {layout.map(({ candidate, placement }) => {
        if (!placement) return null;
        const geoId = candidate.id.slice(2);
        const isSelected = candidate.kind !== 'origin' && geoId === selected;
        return (
          <g
            key={candidate.id}
            transform={`translate(${round(candidate.point[0])} ${round(candidate.point[1])}) scale(${round(scale)})`}
            data-label={candidate.id}
          >
            <text
              fontSize={labelSize[candidate.kind]}
              fontWeight={labelWeight[candidate.kind]}
              textAnchor={placement.anchor}
              fill={isSelected ? colours.selected : colours.text}
              stroke={colours.halo}
              strokeWidth={3}
              strokeLinejoin="round"
              paintOrder="stroke"
              style={{ fontVariantNumeric: candidate.kind === 'value' ? 'tabular-nums' : undefined }}
            >
              {candidate.lines.map((line, row) => (
                <tspan key={row} x={round(placement.dx)} y={round(placement.dy + row * placement.lineHeight)}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </g>
  );
}
