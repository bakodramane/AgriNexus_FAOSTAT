// Content Security Policy for the production build (R-SEC-02; docs/SECURITY.md). GitHub Pages sends no
// response headers of ours, so the policy is a <meta> element. It is added at build time only: the dev
// server needs inline styles and a WebSocket that the published app must not be allowed.
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

/** Directives in order. `script-src` also gets the hash of the one inline script. */
export const CSP_DIRECTIVES: readonly (readonly [string, readonly string[]])[] = [
  ['default-src', ["'self'"]],
  ['script-src', ["'self'"]],
  ['style-src', ["'self'"]],
  // data: for MapLibre's control icons in its stylesheet; blob: for drawing an SVG export to PNG.
  ['img-src', ["'self'", 'data:', 'blob:']],
  ['font-src', ["'self'"]],
  ['connect-src', ["'self'"]],
  // MapLibre starts its worker from a same-origin asset URL (src/geo/MapLibreMap.tsx), so no blob:.
  ['worker-src', ["'self'"]],
  ['object-src', ["'none'"]],
  ['base-uri', ["'self'"]],
  ['form-action', ["'none'"]],
];

/** The text of every script element with no `src`, exactly as it stands in `html`. */
export function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => !/\ssrc\s*=/i.test(m[1] ?? '')).map((m) => m[2] ?? '');
}

export const scriptHash = (source: string): string => `'sha256-${createHash('sha256').update(source, 'utf8').digest('base64')}'`;

export function policy(hashes: readonly string[]): string {
  return CSP_DIRECTIVES.map(([name, values]) => [name, ...values, ...(name === 'script-src' ? hashes : [])].join(' ')).join('; ');
}

/**
 * Add the policy to a built index.html, straight after the charset declaration so that it covers every
 * later element. Line endings become LF first: the HTML parser does the same before it hashes a script.
 */
export function injectCsp(html: string): string {
  const lf = html.replace(/\r\n?/g, '\n');
  const scripts = inlineScripts(lf);
  // One inline script is expected (the pre-paint theme script, D-132). Another one must be a decision,
  // not something that gets hashed into the policy unnoticed.
  if (scripts.length !== 1) throw new Error(`csp: expected one inline script in index.html, found ${scripts.length}`);
  const charset = /<meta charset="UTF-8" \/>/i;
  if (!charset.test(lf)) throw new Error('csp: charset declaration not found in index.html');
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy(scripts.map(scriptHash))}" />`;
  return lf.replace(charset, (found) => `${found}\n    ${meta}`);
}

export default function contentSecurityPolicy(): Plugin {
  return { name: 'agrinexus-csp', apply: 'build', transformIndexHtml: { order: 'post', handler: injectCsp } };
}
