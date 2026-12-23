// Page layout (UX-05): reading and focus order are the DOM order, so the map and panel stylesheets never
// use the CSS order property or reverse a flex or grid direction; the panel is 22 rem above 64 rem.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', '..', 'src');
const read = (rel: string) => readFileSync(join(SRC, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('map and panel layout', () => {
  it.each(['ui/indicator/indicator.css', 'geo/geo.css', 'ui/ui.css'])('%s does not reorder or reverse anything', (file) => {
    const css = read(file);
    expect(css).not.toMatch(/(^|[;{\s])order\s*:/);
    expect(css).not.toMatch(/-reverse/);
  });

  it('the panel is a 22 rem column from 64 rem, and one column below', () => {
    const css = read('ui/indicator/indicator.css');
    expect(css).toMatch(/@media \(min-width: 64rem\)\s*\{\s*\.indicator__workspace\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) 22rem/);
    expect(css).toMatch(/\.indicator__workspace\s*\{[^}]*flex-direction:\s*column/);
  });

  it('the page column is 80 rem, as wide as the header band', () => {
    const css = read('app/app.css');
    expect(css).toMatch(/\.shell__column\s*\{[^}]*max-width:\s*80rem/);
  });
});
