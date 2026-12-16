// Hover tooltip shared by both map renderers. It repeats what the table shows, so it is aria-hidden:
// screen-reader and keyboard users get the same text from the table below the map.
import { useEffect, useState } from 'react';

export interface TooltipState {
  x: number;
  y: number;
  text: string;
}

export function MapTooltip({ tip }: { tip: TooltipState | null }) {
  // Escape puts the tooltip away without moving the pointer (WCAG 1.4.13); the next move shows it again.
  const [dismissed, setDismissed] = useState<TooltipState | null>(null);
  useEffect(() => {
    if (!tip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDismissed(tip);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tip]);
  if (!tip || tip === dismissed) return null;
  return (
    <div className="geo-tooltip" aria-hidden="true" style={{ left: tip.x, top: tip.y }} data-testid="map-tooltip">
      {tip.text}
    </div>
  );
}
