// The reader's colour scheme, following prefers-color-scheme like the rest of the interface.
import { useSyncExternalStore } from 'react';
import type { ColourScheme } from './palette';

const QUERY = '(prefers-color-scheme: dark)';

function media(): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;
}

function subscribe(onChange: () => void): () => void {
  const m = media();
  m?.addEventListener('change', onChange);
  return () => m?.removeEventListener('change', onChange);
}

const current = (): ColourScheme => (media()?.matches ? 'dark' : 'light');

export function useColourScheme(): ColourScheme {
  return useSyncExternalStore(subscribe, current, () => 'light');
}
