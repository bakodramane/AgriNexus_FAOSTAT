// Shared skeleton (UX-02, sized in UX-09): placeholders while content loads. Decorative: aria-hidden, so the
// loading text (one role="status" message per region, see LoadingRegion) stays the only thing announced. The
// shimmer stops under prefers-reduced-motion and the fill gives way to an outline under forced colours (ui.css).
//
// Each block shape holds the height of the box that replaces it, at the same width, so nothing below moves when
// the content arrives (CLS): `map` is the indicator stage (heading, coverage note, controls, and the 16 to 30rem
// canvas), `chart` the trend canvas, `legend` and `area` the panel cards beside the map, `table` the table's scroll
// region, `card` a value card, and `page` the height a module reserves while its code loads. The heights are
// checked against the loaded elements in tests/e2e/states.spec.ts.
import './ui.css';

export type SkeletonShape = 'lines' | 'page' | 'map' | 'chart' | 'card' | 'legend' | 'area' | 'table';

export function Skeleton({ lines = 1, shape = 'lines', className }: { lines?: number; shape?: SkeletonShape; className?: string }) {
  const cls = ['skeleton', shape === 'lines' ? null : `skeleton--${shape}`, className].filter(Boolean).join(' ');
  if (shape !== 'lines') return <div className={cls} aria-hidden="true" data-skeleton={shape} />;
  return (
    <div className={cls} aria-hidden="true" data-skeleton="lines">
      {Array.from({ length: Math.max(1, lines) }, (_, i) => (
        <span key={i} className="skeleton__line" />
      ))}
    </div>
  );
}

/**
 * A region that is loading: the skeleton at its final size, with one polite status message that names what
 * loads. The message sits inside the box (it adds no height), so the region measures what the content will.
 */
export function LoadingRegion({ label, shape, className, 'data-testid': testId }: { label: string; shape: Exclude<SkeletonShape, 'lines'>; className?: string; 'data-testid'?: string }) {
  return (
    <div className={['loading-region', `loading-region--${shape}`, className].filter(Boolean).join(' ')} aria-busy="true" data-testid={testId}>
      <p role="status" className="loading-region__label">
        {label}
      </p>
      <Skeleton shape={shape} />
    </div>
  );
}
