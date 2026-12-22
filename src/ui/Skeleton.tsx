// Shared skeleton (UX-02): placeholder bars while content loads. Decorative: aria-hidden, so the page's
// loading text (a role="status" message) stays the only thing announced. The shimmer stops under
// prefers-reduced-motion (in ui.css).
import './ui.css';

export function Skeleton({ lines = 1, className }: { lines?: number; className?: string }) {
  return (
    <div className={className ? `skeleton ${className}` : 'skeleton'} aria-hidden="true">
      {Array.from({ length: Math.max(1, lines) }, (_, i) => (
        <span key={i} className="skeleton__line" />
      ))}
    </div>
  );
}
