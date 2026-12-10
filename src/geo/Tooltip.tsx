// Hover tooltip shared by both map renderers. It repeats what the table shows, so it is aria-hidden:
// screen-reader and keyboard users get the same text from the table below the map.
export interface TooltipState {
  x: number;
  y: number;
  text: string;
}

export function MapTooltip({ tip }: { tip: TooltipState | null }) {
  if (!tip) return null;
  return (
    <div className="geo-tooltip" aria-hidden="true" style={{ left: tip.x, top: tip.y }} data-testid="map-tooltip">
      {tip.text}
    </div>
  );
}
