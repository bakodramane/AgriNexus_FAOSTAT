// True below 48 rem, where filters move into a bottom sheet (UX-10). Where matchMedia is missing
// (jsdom), the fallback is used.
import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 47.999rem)';

export function useNarrow(fallback = false): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
        return () => undefined;
      const list = window.matchMedia(QUERY);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () =>
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia(QUERY).matches
        : fallback,
    () => fallback,
  );
}
