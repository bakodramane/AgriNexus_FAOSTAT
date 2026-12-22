// Inline icons drawn for this project (UX-02): 20 px, one stroke, currentColor, hidden from assistive
// technology because every icon sits beside a visible word or a text message. No icon font.
import type { ReactElement } from 'react';

export type IconName = 'info' | 'success' | 'warning' | 'danger' | 'empty' | 'withheld' | 'error';

const PATHS: Record<IconName, ReactElement> = {
  info: (
    <>
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5M10 6.2v.1" />
    </>
  ),
  success: (
    <>
      <circle cx="10" cy="10" r="8" />
      <path d="M6.2 10.3l2.6 2.6 5-5.4" />
    </>
  ),
  warning: (
    <>
      <path d="M10 2.5l8 14H2z" />
      <path d="M10 8v4M10 14.2v.1" />
    </>
  ),
  danger: (
    <>
      <path d="M6.5 2.5h7l4 4v7l-4 4h-7l-4-4v-7z" />
      <path d="M10 6.2v4.6M10 13.6v.1" />
    </>
  ),
  empty: (
    <>
      <path d="M2.5 11l2.2-6.5h10.6L17.5 11v5.5h-15z" />
      <path d="M2.5 11h4.2l1 2h4.6l1-2h4.2" />
    </>
  ),
  withheld: (
    <>
      <rect x="4.5" y="9" width="11" height="8" rx="1.5" />
      <path d="M7 9V6.5a3 3 0 016 0V9" />
    </>
  ),
  error: (
    <>
      <circle cx="10" cy="10" r="8" />
      <path d="M7 7l6 6M13 7l-6 6" />
    </>
  ),
};

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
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
      {PATHS[name]}
    </svg>
  );
}
