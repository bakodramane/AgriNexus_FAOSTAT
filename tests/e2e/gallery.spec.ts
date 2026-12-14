// Example Gallery e2e and axe checks (M5-07; R-FAO-02, R-BRAND-06, R-UX-04, R-STAT-01 to R-STAT-04,
// D-117, D-123, D-129): all six release-pinned examples on fixtures (desktop and 360 px, EN and FR),
// series-detail cross-links, and the bilateral-absent path under owner action 12.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';
import { expect, releaseFile, serveRelease, test } from './data';

const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

const EXAMPLE_TARGETS = [
  {
    id: 'production-and-yield',
    hashPattern: /^#\/agriculture\?.*r=fixture-0001.*i=faostat\.qcl\.56\.5412/,
    readyTestId: 'values-table',
  },
  {
    id: 'food-security-diet-affordability',
    hashPattern: /^#\/food-security\?.*r=fixture-0001.*i=faostat\.cahd\.70040\.6226/,
    readyTestId: 'values-table',
  },
  {
    id: 'bilateral-trade-supplier-concentration',
    hashPattern: /^#\/trade\/m49:854\?.*r=fixture-0001.*i=faostat\.tcl\.15\.5610/,
    readyTestId: 'trade',
  },
  {
    id: 'environmental-comparison',
    hashPattern: /^#\/compare\?.*r=fixture-0001.*i=faostat\.rl\.6690\.5110.*i2=faostat\.sdgb\.24027-_T\.6121/,
    readyTestId: 'split-maps',
  },
  {
    id: 'cereal-production-trade-food-security',
    hashPattern: /^#\/compare\/m49:854\?.*r=fixture-0001.*c=15.*story=production-trade-food-security/,
    readyTestId: 'compare-stories',
  },
  {
    id: 'temperature-anomaly-crop-yield',
    hashPattern: /^#\/compare\?.*r=fixture-0001.*sx=faostat\.et\.7020\.7271.*sy=faostat\.qcl\.56\.5412.*sa=yt/,
    readyTestId: 'compare-scatter',
  },
] as const;

test('Example Gallery renders all six examples with live release figures, filters, cross-links, and EN/FR axe compliance (M5-07)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('./#/catalogue/examples?v=1');
  const gallery = page.getByTestId('gallery-module');
  await expect(gallery).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  await expect(page.getByTestId('gallery-pinned-release')).toContainText('r=fixture-0001');
  await expect(gallery.locator('[data-testid^="gallery-example-"]')).toHaveCount(6);

  // Filter buttons separate 4 thematic and 2 cross-theme examples cleanly.
  await page.getByTestId('gallery-filter-thematic').click();
  await expect(gallery.locator('[data-testid^="gallery-example-"]')).toHaveCount(4);
  await page.getByTestId('gallery-filter-cross-theme').click();
  await expect(gallery.locator('[data-testid^="gallery-example-"]')).toHaveCount(2);
  await page.getByTestId('gallery-filter-all').click();
  await expect(gallery.locator('[data-testid^="gallery-example-"]')).toHaveCount(6);

  // Live figures come from the loaded fixture release (no hardcoded statistics):
  await expect(page.getByTestId('gallery-live-yield')).toContainText('2024');
  await expect(page.getByTestId('gallery-live-cahd')).toContainText('3.45');
  await expect(page.getByTestId('gallery-live-hhi')).toContainText('0–1 scale');
  await expect(page.getByTestId('gallery-live-top-partner')).toContainText('share of observed partner imports');
  await expect(page.getByTestId('gallery-live-top-partner')).toContainText('share of official total');
  await expect(page.getByTestId('gallery-live-scope-block')).toContainText('emissions_scope_mismatch');
  await expect(page.getByTestId('gallery-live-story')).toContainText('Story Preset 1');
  await expect(page.getByTestId('gallery-live-d117-strict')).toContainText('calendar_vs_meteorological');

  // Provenance badges (FAOSTAT and Derived) are rendered on input series.
  await expect(page.getByTestId('gallery-prov-derived.share_of_world.qcl.56.5510')).toContainText('Derived');
  await expectNoAxeViolations(page);

  // Series detail entry cross-links back to every example that uses that series.
  await page.goto('./#/catalogue/faostat.qcl.56.5412?v=1');
  await expect(page.getByTestId('detail-examples')).toBeVisible();
  await expect(page.getByTestId('detail-example-production-and-yield')).toBeVisible();
  await expect(page.getByTestId('detail-example-temperature-anomaly-crop-yield')).toBeVisible();
  await page.getByTestId('detail-example-production-and-yield').click();
  await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false');

  // French view passes axe with French typography.
  await page.goto('./#/catalogue/examples?v=1&lang=fr');
  await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('gallery-pinned-release')).toContainText('r=fixture-0001');
  await expect(page.getByTestId('gallery-live-top-partner')).toContainText('part des importations partenaires observées');
  await expect(page.getByTestId('gallery-live-top-partner')).toContainText('part du total officiel');
  await expectNoAxeViolations(page);

  expect(errors).toEqual([]);
});

test('all six Example Gallery links open their target views cleanly with release pin r and no errors (M5-07)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  for (const target of EXAMPLE_TARGETS) {
    await page.goto('./#/catalogue/examples?v=1');
    await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
    const link = page.getByTestId(`gallery-open-${target.id}`);
    await expect(link).toBeVisible();
    await link.click();

    await expect.poll(() => page.evaluate(() => window.location.hash)).toMatch(target.hashPattern);
    await expect(page.getByTestId(target.readyTestId)).toBeVisible({ timeout: 20_000 });
    await expectNoAxeViolations(page);
  }

  expect(errors).toEqual([]);
});

test('bilateral trade example degrades cleanly with owner action 12 notice when bilateral shards are absent (M5-07)', async ({ page }) => {
  const origEntry = JSON.parse(readFileSync(releaseFile('fixture-0001/entry.json'), 'utf8')) as Record<string, unknown>;
  const origManifest = JSON.parse(readFileSync(releaseFile('fixture-0001/manifest.json'), 'utf8')) as Record<string, unknown>;
  const origPointer = JSON.parse(readFileSync(releaseFile('current.json'), 'utf8')) as Record<string, unknown>;

  delete origEntry.trade;
  delete origManifest.trade;
  const entryBuf = Buffer.from(JSON.stringify(origEntry), 'utf8');
  const manifestBuf = Buffer.from(JSON.stringify(origManifest), 'utf8');
  const pointerBuf = Buffer.from(
    JSON.stringify({
      ...origPointer,
      entry_sha256: sha256(entryBuf),
      manifest_sha256: sha256(manifestBuf),
    }),
    'utf8',
  );

  await serveRelease(page, (rel, body) => {
    if (rel === 'current.json') return pointerBuf;
    if (rel === 'fixture-0001/entry.json') return entryBuf;
    if (rel === 'fixture-0001/manifest.json') return manifestBuf;
    if (rel.includes('/trade/') || rel.includes('/index/trade/')) return null;
    return body;
  });

  await page.goto('./#/catalogue/examples?v=1');
  await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  const notice = page.getByTestId('gallery-bilateral-absent-bilateral-trade-supplier-concentration');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('owner action 12');
  await expect(notice).toContainText('D-123');
  await expect(notice).toContainText('Restricted or pending verification');

  // TCL totals and FBS import dependency remain intact, and the Trade link stays pinned without bilateral reporter.
  await expect(page.getByTestId('gallery-live-tcl')).toContainText('2024');
  await expect(page.getByTestId('gallery-live-fbs')).toContainText('2024');
  await expect(page.getByTestId('gallery-live-hhi')).toHaveCount(0);
  await expect(page.getByTestId('gallery-open-bilateral-trade-supplier-concentration')).toHaveAttribute(
    'href',
    '#/trade?v=1&r=fixture-0001&i=faostat.tcl.15.5610',
  );
  await expectNoAxeViolations(page);

  // French bilateral-absent notice cites action propriétaire 12, D-123, and TM state.
  await page.goto('./#/catalogue/examples?v=1&lang=fr');
  await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false');
  const frNotice = page.getByTestId('gallery-bilateral-absent-bilateral-trade-supplier-concentration');
  await expect(frNotice).toContainText('action propriétaire 12');
  await expect(frNotice).toContainText('D-123');
  await expect(frNotice).toContainText('Restreint ou en attente de vérification');
  await expectNoAxeViolations(page);
});
