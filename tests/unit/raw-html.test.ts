// R-SEC-01 (T-SEC-04): release text is rendered as text. The app has no raw-HTML sink of its own; the
// only HTML it hands to a library is ECharts tooltip strings, which pass through escapeHtml
// (tests/unit/ui/trend-chart.test.ts). A new sink must be a decision, with its input source reviewed.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SINK = /dangerouslySetInnerHTML|\.(inner|outer)HTML\b|insertAdjacentHTML|createContextualFragment|document\.write|\bsrcdoc\b|\beval\(|new Function\(/;

// Not module-boundaries.test.ts's probe modules: it creates and removes them under src/ while this runs.
const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('__boundary_probe__.ts'));

describe('raw HTML in application code (R-SEC-01)', () => {
  it('uses no raw-HTML or string-evaluation sink', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter((f) => SINK.test(readFileSync(join('src', f), 'utf8')))).toEqual([]);
  });

  it('escapes every value an ECharts tooltip formatter returns as HTML', () => {
    const formatters = files.filter((f) => /tooltip:\s*\{[\s\S]{0,400}formatter:/.test(readFileSync(join('src', f), 'utf8')));
    expect(formatters.length).toBe(3);
    for (const f of formatters) expect(readFileSync(join('src', f), 'utf8'), f).toContain('escapeHtml(');
  });
});
