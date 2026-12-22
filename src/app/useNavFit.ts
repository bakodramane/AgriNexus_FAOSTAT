// Chooses between the flat navigation row and the "Menu" disclosure by measuring (UX-03, D-151).
// A hidden copy of the row (the probe) gives the row's natural width; the band is the room it has.
// Below 48rem the answer is always the menu. Where ResizeObserver is missing, or before anything has
// been measured, the 80rem rule of the first version applies.
import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { type NavMode, navFits } from './navFit';
import { useMediaQuery } from './useMediaQuery';

export function useNavFit(band: RefObject<HTMLElement | null>, probe: RefObject<HTMLElement | null>, remeasureOn: readonly unknown[]): NavMode {
  const above48 = useMediaQuery('(min-width: 48rem)', true);
  const wide80 = useMediaQuery('(min-width: 80rem)', true);
  const [measured, setMeasured] = useState<NavMode | null>(null);
  const canObserve = typeof ResizeObserver !== 'undefined';
  const start: NavMode = wide80 ? 'flat' : 'menu';

  // The latest measuring function, for the observer and the font events below.
  const measure = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    measure.current = () => {
      const b = band.current;
      const p = probe.current;
      if (!b || !p) return;
      const needed = p.getBoundingClientRect().width;
      const available = b.clientWidth;
      setMeasured((current) => navFits(needed, available, current ?? start));
    };
  });

  // Before paint, so the first frame already has the right row; again when the language, the page
  // (the current item is bold), or the window class changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- measuring the DOM is the point; the list is the caller's triggers
  useLayoutEffect(() => measure.current(), [above48, wide80, ...remeasureOn]);

  useLayoutEffect(() => {
    const el = band.current;
    if (!canObserve || !el) return;
    const run = () => measure.current();
    const observer = new ResizeObserver(run);
    observer.observe(el);
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    void fonts?.ready.then(run);
    fonts?.addEventListener?.('loadingdone', run);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener?.('loadingdone', run);
    };
  }, [canObserve, band]);

  if (!above48) return 'menu';
  if (!canObserve) return start;
  return measured ?? start;
}
