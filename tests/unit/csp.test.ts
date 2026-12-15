// Content Security Policy of the production build (R-SEC-02, T-SEC-01). The browser test in
// tests/e2e/security.spec.ts checks the built page and that nothing violates the policy.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CSP_DIRECTIVES, injectCsp, inlineScripts, policy } from '../../scripts/vite/csp';

const source = readFileSync('index.html', 'utf8');
const content = (html: string) => /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)?.[1] ?? '';
const hashOf = (text: string) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

describe('Content Security Policy injection (T-SEC-01)', () => {
  it('puts the policy before the inline script and allows exactly that script by hash', () => {
    const built = injectCsp(source);
    const [script] = inlineScripts(built);
    expect(script).toContain('agrinexus.theme');
    expect(content(built)).toContain(`script-src 'self' ${hashOf(script as string)};`);
    expect(built.indexOf('Content-Security-Policy')).toBeLessThan(built.indexOf('<script'));
  });

  it('hashes the line endings the browser hashes, so a CRLF checkout gives the same policy', () => {
    const lf = source.replace(/\r\n?/g, '\n');
    const crlf = lf.replace(/\n/g, '\r\n');
    expect(injectCsp(crlf)).toBe(injectCsp(lf));
    expect(injectCsp(crlf)).not.toContain('\r');
  });

  it('changes the hash when the script changes', () => {
    const changed = source.replace("'agrinexus.theme'", "'agrinexus.theme2'");
    expect(changed).not.toBe(source);
    expect(content(injectCsp(changed))).not.toBe(content(injectCsp(source)));
  });

  it('refuses a second inline script and a page without the expected one', () => {
    expect(() => injectCsp(source.replace('</head>', '<script>1</script></head>'))).toThrow(/one inline script/);
    expect(() => injectCsp('<meta charset="UTF-8" />')).toThrow(/one inline script/);
  });

  it('names no external host, wildcard, or unsafe keyword', () => {
    const text = policy([]);
    expect(text).not.toMatch(/unsafe-|\*|https?:|wss?:/);
    for (const [, values] of CSP_DIRECTIVES) for (const v of values) expect(["'self'", "'none'", 'data:', 'blob:']).toContain(v);
    expect(text).toContain("default-src 'self'");
    expect(text).toContain("object-src 'none'");
    expect(text).toContain("base-uri 'self'");
    expect(text).toContain("form-action 'none'");
  });
});
