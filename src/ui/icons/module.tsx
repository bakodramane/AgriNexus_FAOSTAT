// One inline icon per module (UX-04), drawn for this project: generic motifs (a sprout, a bowl, two
// arrows, a thermometer, and so on). Decorative: hidden from assistive technology, because every icon
// sits beside the module's visible name. They use currentColor and carry no text. None borrows from an
// FAO or UN emblem (R-BRAND-03; see docs/BRANDING_REVIEW.md section 4).
import type { ReactElement } from 'react';
import type { ModuleId } from '@/core';

const PATHS: Record<ModuleId, ReactElement> = {
  // Four tiles: the overview of everything.
  overview: (
    <>
      <rect x="3" y="3" width="6" height="6" rx="1.2" />
      <rect x="11" y="3" width="6" height="6" rx="1.2" />
      <rect x="3" y="11" width="6" height="6" rx="1.2" />
      <rect x="11" y="11" width="6" height="6" rx="1.2" />
    </>
  ),
  // A sprout: a stem and two leaves.
  agriculture: (
    <>
      <path d="M10 17.5V9.5" />
      <path d="M10 11.5C10 7.8 7.2 5.8 3.5 6c0 3.6 2.6 5.5 6.5 5.5z" />
      <path d="M10 9.5c0-3.6 2.5-5.7 6.5-6 0 3.7-2.6 5.8-6.5 6z" />
    </>
  ),
  // A bowl with steam.
  'food-security': (
    <>
      <path d="M2.8 9.5h14.4c0 4.2-3.2 7.2-7.2 7.2s-7.2-3-7.2-7.2z" />
      <path d="M7 3.2c-.9 1.1.9 1.8 0 3M12.8 3.2c-.9 1.1.9 1.8 0 3" />
    </>
  ),
  // Two arrows, one each way.
  trade: (
    <>
      <path d="M3 7h13M12.8 3.8L16 7l-3.2 3.2" />
      <path d="M17 13H4M7.2 9.8L4 13l3.2 3.2" />
    </>
  ),
  // A thermometer with two scale ticks.
  climate: (
    <>
      <path d="M7.5 11.3V4.5a2.5 2.5 0 015 0v6.8a4 4 0 11-5 0z" />
      <path d="M10 8v6" />
      <path d="M14.8 5h2M14.8 8h2" />
    </>
  ),
  // Two columns of different height on one baseline.
  compare: (
    <>
      <rect x="3.5" y="9" width="5" height="8" rx="1" />
      <rect x="11.5" y="3.5" width="5" height="13.5" rx="1" />
      <path d="M2.5 17.5h15" />
    </>
  ),
  // A place marker.
  profile: (
    <>
      <path d="M10 18s5.8-5 5.8-9.2a5.8 5.8 0 10-11.6 0C4.2 13 10 18 10 18z" />
      <circle cx="10" cy="8.8" r="2" />
    </>
  ),
  // A list: bullets and lines.
  catalogue: (
    <>
      <path d="M7.5 5h9.5M7.5 10h9.5M7.5 15h9.5" />
      <path d="M3.5 5h.1M3.5 10h.1M3.5 15h.1" />
    </>
  ),
  // Brackets: something you assemble.
  build: (
    <>
      <path d="M7 5.5L2.5 10 7 14.5" />
      <path d="M13 5.5l4.5 4.5-4.5 4.5" />
      <path d="M11.2 3.5L8.8 16.5" />
    </>
  ),
};

export function ModuleIcon({ module, className }: { module: ModuleId; className?: string }) {
  return (
    <svg
      className={className ? `icon module-icon ${className}` : 'icon module-icon'}
      data-module-icon={module}
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[module]}
    </svg>
  );
}
