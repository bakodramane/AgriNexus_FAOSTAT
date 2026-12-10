// Two-way sync between the view store and location.hash (ADR 0003, R-UX-04).
// - On start, the hash is parsed and rewritten in canonical form, so ignored settings leave the URL.
// - Committed changes push a history entry; camera-only changes replace the current one.
// - Back, forward, and hand-edited hashes (popstate, hashchange) reload the view.
import { onlyCameraChanged, parseHash, serialiseHash } from '@/core';
import type { ViewStore } from './store';

export interface UrlEnv {
  location: Pick<Location, 'hash' | 'pathname' | 'search'>;
  history: Pick<History, 'pushState' | 'replaceState'>;
  addEventListener: Window['addEventListener'];
  removeEventListener: Window['removeEventListener'];
}

/** Start syncing; returns a function that stops it. */
export function startUrlSync(store: ViewStore, env: UrlEnv = window): () => void {
  const urlFor = (hash: string) => `${env.location.pathname}${env.location.search}${hash}`;
  let applying = false;

  const loadFromLocation = () => {
    const { state, issues } = parseHash(env.location.hash);
    applying = true;
    store.getState().load(state, issues);
    applying = false;
    const canonical = serialiseHash(state);
    if (canonical !== env.location.hash) env.history.replaceState(null, '', urlFor(canonical));
  };

  loadFromLocation();

  const unsubscribe = store.subscribe((next, prev) => {
    if (applying || next.view === prev.view) return;
    const hash = serialiseHash(next.view);
    if (hash === env.location.hash) return;
    const replace = next.historyMode === 'replace' || onlyCameraChanged(prev.view, next.view);
    if (replace) env.history.replaceState(null, '', urlFor(hash));
    else env.history.pushState(null, '', urlFor(hash));
  });

  const onNavigate = () => {
    if (env.location.hash !== serialiseHash(store.getState().view)) loadFromLocation();
  };
  env.addEventListener('popstate', onNavigate);
  env.addEventListener('hashchange', onNavigate);

  return () => {
    unsubscribe();
    env.removeEventListener('popstate', onNavigate);
    env.removeEventListener('hashchange', onNavigate);
  };
}
