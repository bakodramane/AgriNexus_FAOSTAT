// Dev-only data serving (R-REL-05): `npm run dev` serves the local releases/ directory (built by
// `agrinexus release --fixtures`) at <base>data/. The plugin applies to the dev server only, so a
// production build never contains release data; data reaches dist/ only through the deploy step,
// which `npm run check:dist` guards. Never put release data in public/.
import { realpathSync, statSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

const SAFE = /^\/[A-Za-z0-9][A-Za-z0-9._@/-]*\.json$/;

export function resolveDataPath(root: string, url: string): string | null {
  const path = decodeURIComponent(url.split('?')[0] ?? '');
  if (!SAFE.test(path) || path.split('/').some((s) => s === '..' || s.startsWith('.'))) return null;
  const full = resolve(root, `.${path}`);
  if (!full.startsWith(root + sep)) return null;
  try {
    const real = realpathSync(full);
    const realRoot = realpathSync(root);
    if (!real.startsWith(realRoot + sep) || !statSync(real).isFile()) return null;
    return real;
  } catch {
    return null;
  }
}

export function devData(releasesDir: string, base: string): Plugin {
  const root = resolve(releasesDir);
  return {
    name: 'agrinexus-dev-data',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(`${base}data`, (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        let file: string | null;
        try {
          file = resolveDataPath(root, req.url ?? '');
        } catch {
          file = null; // malformed percent-encoding
        }
        if (!file) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
      });
    },
  };
}
