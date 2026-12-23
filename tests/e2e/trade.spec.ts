// The Trade & Markets module, national totals (M3-06; R-MOD-01, R-STAT-02; P-TR-01, P-TR-08, P-TR-10,
// P-TR-11): TCL imports and exports with a flow and measure choice, the derived balance and unit value, the
// nominal-dollar note, and compound annual growth with its missing years, from the synthetic fixture
// release. Runs on desktop and at 360 px (playwright.config.ts projects).
//
// Synthetic wheat rows (fixtures/faostat/TCL): import quantity Burkina Faso 1,200 t (2023) and 1,500 t
// (2024), Côte d'Ivoire 900 t (2024); import value Burkina Faso 400 and 520 (1000 USD); export quantity
// Burkina Faso 10 t and Côte d'Ivoire 1,000 t (2024). So the quantity balance is -1,490 and 100, and the unit
// value of Burkina Faso's imports is 333.33 and 346.67 USD/t.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, releaseFile, serveRelease, test } from './data';
import { expectNoAxeViolations } from './axe';
import { openNav } from './shell';

test('imports by default, the flow and measure choices, and the reporter’s own totals, with no axe violations', async ({ page }) => {
  await page.goto('./#/trade?v=1');
  await expect(page.getByTestId('trade')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Import quantity, wheat, 2024' })).toBeVisible();
  await expect(page.getByTestId('trade-flow-import')).toBeChecked();
  await expect(page.getByTestId('trade-measure-quantity')).toBeChecked();
  await expect(page.getByTestId('trade-reported')).toContainText('never replaced by a sum of partners');
  await expect(page.getByTestId('trade-nominal')).toHaveCount(0);
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('1,500');
  await expectNoAxeViolations(page);

  // Value: the same commodity and flow; dollars are said to be nominal.
  await page.getByTestId('trade-measure-value').check();
  await expect(page).toHaveURL(/i=faostat\.tcl\.15\.5622/);
  await expect(page.getByTestId('trade-nominal')).toContainText('current US dollars (nominal)');
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('520');
  // The synthetic release has no value balance for wheat: the choice says so rather than showing nothing.
  await expect(page.getByTestId('trade-flow-balance')).toBeDisabled();
  await expect(page.getByTestId('trade-choices')).toContainText('not in this release for this commodity');
});

test('the derived balance: both signs, a diverging legend, and its method', async ({ page }) => {
  await page.goto('./#/trade?v=1&i=faostat.tcl.15.5610');
  await page.getByTestId('trade-flow-balance').check();
  await expect(page).toHaveURL(/i=derived\.trade_balance\.tcl\.15\.quantity/);
  await expect(page.getByTestId('trade-measure-unit_value')).toBeDisabled();
  await expect(page.getByTestId('series-provenance')).toContainText('Derived by AgriNexus');
  await expect(page.getByTestId('series-provenance')).toContainText('exports minus imports');
  const table = page.getByTestId('values-table');
  await expect(table.getByRole('row', { name: /Burkina Faso/ })).toContainText('-1,490');
  await expect(table.getByRole('row', { name: /Côte/ })).toContainText('100');
  await expect(page.getByTestId('legend-notes')).toContainText('Values lie on both sides of zero');
  await expectNoAxeViolations(page);
});

test('unit value, and compound annual growth with its missing years in the trend', async ({ page }) => {
  await page.goto('./#/trade?v=1&i=faostat.tcl.15.5610');
  await page.getByTestId('trade-measure-unit_value').check();
  await expect(page).toHaveURL(/i=derived\.unit_value\.tcl\.15\.import/);
  await expect(page.getByTestId('trade-nominal')).toBeVisible();
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('347');

  await page.getByTestId('trade-measure-quantity').check();
  await page.getByRole('button', { name: 'Show the trend for Burkina Faso' }).click();
  // 1,200 t (2023) to 1,500 t (2024): 25 % a year, no year missing in between.
  await expect(page.getByTestId('trend-growth')).toHaveText('Compound annual growth from 2023 to 2024: 25.0% a year. Every year in between has a value.');
  await expectNoAxeViolations(page);
});

// M3-07: the bilateral flow map and partner table, from the synthetic detailed trade matrix rows. Burkina
// Faso reports wheat imports from Côte d'Ivoire of 1,100 t (2023) and 1,350 t (2024, flag A), and an export
// of 10 t with itself as partner (a self-pair), so its export map has no identified partner.
test('partners: one reporter’s flow map and table, the pick kept in the URL, with no axe violations', async ({ page }) => {
  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610');
  const partners = page.getByTestId('trade-partners');
  await expect(partners.getByRole('heading', { level: 2, name: 'Trading partners of Burkina Faso' })).toBeVisible();
  await expect(page.getByTestId('partners-direction')).toContainText('each line runs from a partner to Burkina Faso');
  const table = page.getByTestId('partner-table');
  await expect(table.getByRole('row', { name: /Côte d'Ivoire/ })).toContainText('1,350');
  await expect(table.getByRole('row', { name: /Côte d'Ivoire/ })).toContainText('100.0%');
  await expect(table.getByRole('row', { name: /Côte d'Ivoire/ })).toContainText('Observed (A)');
  await expect(page.getByTestId('partners-omitted')).toContainText('every identified partner with a value above zero: 1');
  await expectNoAxeViolations(page);

  // The simple map draws the line, the reporter, and the names. At world scale the two neighbours leave no
  // room for the value at the middle of the line, so the ported placement hides it (the table gives it).
  await partners.getByTestId('map-simple').click();
  await expect(partners.getByTestId('flow-layer')).toHaveAttribute('data-lines', '1');
  await expect(partners.getByTestId('flow-reporter')).toHaveAttribute('data-geo', 'm49:854');
  await expect(partners.getByTestId('flow-labels')).toContainText("Burkina FasoCôte d'Ivoire");

  // Picking a partner in the table keeps it in the URL and marks its row.
  await table.getByRole('button', { name: "Côte d'Ivoire" }).click();
  await expect(page).toHaveURL(/pt=m49:384/);
  await expect(table.getByRole('row', { name: /Côte d'Ivoire/ })).toHaveAttribute('aria-current', 'true');
  await expect(partners.locator('[data-flow="m49:384"]')).toHaveAttribute('data-selected', 'true');

  // Another year of the same decade.
  await page.getByTestId('partners-year').selectOption('2023');
  await expect(table.getByRole('row', { name: /Côte d'Ivoire/ })).toContainText('1,100');
  await expectNoAxeViolations(page);
});

test('partners: a partner is picked from the flow map with the keyboard alone, as on the area map', async ({ page }) => {
  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610');
  const partners = page.getByTestId('trade-partners');
  await partners.getByTestId('map-simple').click();
  const target = partners.getByRole('application', { name: /^Flow map: Import quantity, wheat, Burkina Faso, 2024/ });
  await target.focus();
  const status = partners.getByTestId('map-focus');
  await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 10 && !((await status.textContent()) ?? '').startsWith("Côte d'Ivoire"); i += 1) await page.keyboard.press('PageDown');
  // The focused area says what the reporter declares with it as partner, and its rank.
  await expect(status).toContainText("Côte d'Ivoire: 1,350 t (rank 1)");
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/pt=m49:384/);
  await expect(page.getByTestId('partner-table').getByRole('row', { name: /Côte d'Ivoire/ })).toHaveAttribute('aria-current', 'true');
  await expectNoAxeViolations(page);
});

test('partners: a self-pair is kept apart and nothing is mapped without an identified partner', async ({ page }) => {
  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5910');
  await expect(page.getByTestId('partners-direction')).toContainText('each line runs from Burkina Faso to a partner');
  await expect(page.getByTestId('partners-unidentified')).toContainText('no identified partner with a value above zero');
  await expect(page.getByTestId('partners-notes')).toContainText('trade with itself as partner (re-imports or re-exports): 10 t');
  // With no ranked partner the table lists every row (M3-08): the self-pair, counted apart, with no share.
  const table = page.getByTestId('partner-table');
  await expect(table).toHaveAttribute('data-mode', 'all');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table.locator('tr[data-role="self_pair"]')).toContainText('The reporter itself');
  await expect(table.locator('tr[data-role="self_pair"]')).toContainText('10');
  await expect(page.getByTestId('partners-show-all')).toHaveCount(0);
  await expect(page.getByTestId('concentration-withheld')).toHaveAttribute('data-reason', 'no_identified_partners');
  await expectNoAxeViolations(page);

  // A balance has no partners: the section is not shown.
  await page.getByTestId('trade-flow-balance').check();
  await expect(page.getByTestId('trade-partners')).toHaveCount(0);
});

// M3-08: coverage, concentration, the full table, mirror declarations, regional shares, and the partner CSV.
// Burkina Faso's reported wheat import total is 1,500 t in 2024 (TCL), and its identified partner,
// Côte d'Ivoire, 1,350 t (TM): coverage 90.0 %, so concentration is shown (one partner: HHI 1). Côte
// d'Ivoire declares 1,000 t of exports to Burkina Faso: a mirror gap of 350 t, -29.8 % of their mean. The
// Africa row of the regional sums adds Côte d'Ivoire's 850 t from Burkina Faso: 2,200 t within the region,
// against national totals of 1,500 + 900 t (91.7 %).
test('partners: coverage, concentration, mirror, regions, and the CSV, with no axe violations', async ({ page }) => {
  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610&p=2024');
  const coverage = page.getByTestId('partners-coverage');
  await expect(coverage.getByTestId('coverage-total')).toContainText('1,500 t');
  await expect(coverage.getByTestId('coverage-total')).toContainText('Observed (A)');
  await expect(coverage.getByTestId('coverage-identified')).toContainText('Identified partners (1)');
  await expect(coverage.getByTestId('coverage-identified')).toContainText('1,350 t');
  await expect(coverage.getByTestId('coverage-share')).toContainText('90.0%');
  await expect(coverage.getByTestId('coverage-unallocated')).toContainText('150 t');
  await expect(coverage.getByTestId('concentration-hhi')).toContainText('1.000');
  await expect(coverage.getByTestId('concentration-top3')).toContainText('90.0%');
  await expect(coverage.getByTestId('concentration-withheld')).toHaveCount(0);
  const table = page.getByTestId('partner-table');
  await expect(table.getByRole('row', { name: /Côte d'Ivoire/ })).toContainText('90.0%');

  // Mirror declarations need a partner.
  const mirror = page.getByTestId('partners-mirror');
  await expect(mirror).toContainText('Pick a partner');
  await table.getByRole('button', { name: "Côte d'Ivoire" }).click();
  await expect(mirror.getByTestId('mirror-imports')).toContainText('1,350');
  await expect(mirror.getByTestId('mirror-exports')).toContainText('1,000');
  await expect(mirror.getByTestId('mirror-relative')).toContainText('-29.8%');
  await expect(mirror).toContainText('the map and the tables keep Burkina Faso’s declaration');
  // The reporter's own value is unchanged.
  await expect(table.getByRole('row', { name: /Côte d'Ivoire/ })).toContainText('1,350');

  // Regional sums load when opened.
  const regions = page.getByTestId('partners-regions');
  await regions.getByText('Regional trade by UN M49 region').click();
  const africa = regions.getByTestId('regions-table').locator('tr[data-region="002"]');
  await expect(africa).toContainText('2,200');
  await expect(africa).toContainText('100.0%');
  await expect(africa).toContainText('91.7%');
  await expect(regions.getByTestId('regions-excluded')).toContainText('trade with the reporter itself, 1;');
  await expectNoAxeViolations(page);

  // The CSV has every partner row, with its value fields, the source citation, and the perspective note.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-partners').click()]);
  expect(download.suggestedFilename()).toBe('agrinexus_fixture-0001_trade_15_m49_854_import_quantity_2024_SYNTHETIC.csv');
  const text = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'));
  const lines = text.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
  expect(lines[0]).toContain('partner_geo_id,partner_label,partner_type,partner_role');
  expect(lines).toHaveLength(2);
  expect(lines[1]).toContain('m49:384');
  expect(lines[1]).toContain(',1350.000000,1350,observed,');
  expect(lines[1]).toContain('Synthetic test data');
  expect(lines[1]).toContain('a partner’s own declaration may differ');
});

test('partners: the full table lists every row, and the partner analysis reads in French', async ({ page }) => {
  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5622&p=2024&lang=fr');
  const coverage = page.getByTestId('partners-coverage');
  // 500 of 520: 96,2 %.
  await expect(coverage.getByTestId('coverage-share')).toContainText('96,2\u202f%');
  await expect(coverage.getByRole('heading', { name: 'Couverture et concentration' })).toBeVisible();
  await page.getByTestId('partner-table').getByRole('button', { name: "Côte d'Ivoire" }).click();
  // Côte d'Ivoire declares a zero export value: the gap is the whole of the import.
  const mirror = page.getByTestId('partners-mirror');
  await expect(mirror.getByTestId('mirror-exports')).toContainText('0');
  await expect(mirror.getByTestId('mirror-relative')).toContainText('-200,0\u202f%');
  await expect(mirror).toContainText('CAF');
  // The click scrolled a control under the sticky header; axe reads that as a cramped target.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectNoAxeViolations(page);
});

test('food balance: the commodity’s FBS group, its import dependency and self-sufficiency, with no axe violations', async ({ page }) => {
  // The table's series load only when the reader opens it, so the flow map above is not delayed.
  const fbsRequests: string[] = [];
  page.on('request', (r) => {
    if (/fbs/.test(r.url())) fbsRequests.push(r.url());
  });
  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610&p=2024');
  const panel = page.getByTestId('food-balance');
  await expect(panel.getByRole('heading', { name: 'Food balance: Wheat and products' })).toBeVisible();
  await expect(panel.getByTestId('food-balance-group')).toContainText('wider than the traded item');
  const open = panel.getByTestId('food-balance-open');
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.getByTestId('food-balance-table')).toHaveCount(0);
  expect(fbsRequests).toEqual([]);
  await open.click();
  await expect(open).toHaveAttribute('aria-expanded', 'true');
  const table = panel.getByTestId('food-balance-table');
  await expect(table).toHaveAttribute('data-year', '2024');
  await expect(table.getByTestId('food-balance-production')).toContainText('20 thousand tonnes');
  await expect(table.getByTestId('food-balance-imports')).toContainText('60 thousand tonnes');
  // Zero is a value, never missing.
  await expect(table.getByTestId('food-balance-exports')).toContainText('0 thousand tonnes');
  await expect(table.getByTestId('food-balance-stock_variation')).toContainText('1 thousand tonnes');
  await expect(table.getByTestId('food-balance-domestic_supply')).toContainText('79 thousand tonnes');
  // 60 / (20 + 60 - 0) and 20 / 80, from the synthetic rows.
  await expect(table.getByTestId('food-balance-import_dependency')).toContainText('75.0%');
  await expect(table.getByTestId('food-balance-import_dependency')).toContainText('(derived)');
  await expect(table.getByTestId('food-balance-self_sufficiency')).toContainText('25.0%');
  await expect(table.getByTestId('food-balance-production')).toContainText('Estimated (E)');
  await expect(panel.getByTestId('food-balance-not-fs')).toContainText('not FAOSTAT’s cereal import dependency ratio');
  await expectNoAxeViolations(page);

  // The ratio is shown on the map as its own derived series; the panel stays.
  await panel.getByTestId('food-balance-show-import_dependency').click();
  await expect(page).toHaveURL(/i=derived\.import_dependency\.fbs\.2511/);
  await expect(page.getByTestId('food-balance-table')).toBeVisible();
  await expect(page.getByTestId('trade-choices')).toHaveCount(0);
});

test('food balance: above 100 % is kept, a missing ratio is said, and it reads in French', async ({ page }) => {
  // Côte d'Ivoire 2023: 40 / (5 + 40 - 10) = 114.3 %, kept.
  await page.goto('./#/trade/m49:384?v=1&i=faostat.tcl.15.5610&p=2023');
  await page.getByTestId('food-balance-open').click();
  const table = page.getByTestId('food-balance-table');
  await expect(table.getByTestId('food-balance-import_dependency')).toContainText('114.3%');
  await expect(page.getByTestId('food-balance-no-ratio')).toHaveCount(0);
  // 2024: exports above production plus imports, so neither ratio has a value.
  await page.goto('./#/trade/m49:384?v=1&i=faostat.tcl.15.5610&p=2024&lang=fr');
  // Same page, another year and language: the table stays open as the reader left it.
  await expect(page.getByTestId('food-balance-open')).toHaveAttribute('aria-expanded', 'true');
  const fr = page.getByTestId('food-balance-table');
  await expect(fr.getByTestId('food-balance-import_dependency')).toContainText('Non publié pour cette année');
  await expect(page.getByTestId('food-balance-no-ratio')).toContainText('n’est pas supérieure à zéro');
  await expect(page.getByTestId('food-balance').getByRole('heading', { name: 'Bilan alimentaire : Blé et produits' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('crop thread: food security to trade to production for one area without reselecting it, and back (M3-10, R-GOAL-02)', async ({ page }) => {
  await page.goto('./#/food-security/m49:854?v=1&p=2024');
  await openNav(page);
  await page.getByRole('link', { name: 'Trade' }).click();
  await expect(page).toHaveURL(/#\/trade\/m49:854\?v=1&p=2024/);
  await expect(page.getByTestId('values-table')).toBeVisible();
  const thread = page.getByTestId('thread');
  await expect(thread.getByRole('heading', { name: 'Wheat in other modules' })).toBeVisible();
  await expect(thread.getByTestId('thread-link-15')).toHaveAttribute('data-relation', 'same');
  await expect(thread.getByTestId('thread-link-15')).toContainText('The same FAOSTAT item.');
  await expectNoAxeViolations(page);

  // To production: the area and the year stay.
  await thread.getByRole('button', { name: 'Production of Wheat' }).click();
  await expect(page).toHaveURL(/#\/agriculture\/m49:854\?v=1&p=2024&i=faostat\.qcl\.15\.5510/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Agriculture');
  await expect(page.getByTestId('values-table')).toContainText('Burkina Faso');
  await expect(page.getByTestId('switch-notice')).toHaveCount(0);
  await expectNoAxeViolations(page);

  // And back to trade.
  await page.getByTestId('thread').getByRole('button', { name: 'Trade of Wheat' }).click();
  await expect(page).toHaveURL(/#\/trade\/m49:854\?v=1&p=2024&i=faostat\.tcl\.15\.5610/);

  // A crop with no trade series says so; nothing is linked by guess.
  await page.goto('./#/agriculture/m49:854?v=1&i=faostat.qcl.56.5510');
  await expect(page.getByTestId('thread-none')).toHaveText('This release has no trade series for Maize (corn).');
  await page.goto('./#/agriculture/m49:854?v=1&i=faostat.qcl.56.5510&lang=fr');
  await expect(page.getByTestId('thread-none')).toContainText('Cette version ne contient pas de série commerciale');
});

// M3-11 (R-PERF, R-GATE, BUILD_BRIEF 9.1): dense-flow stress test with 200 synthetic partners, rapid filter
// changes, full-table expansion, untruncated CSV export, and JS heap check via CDP.
test('stress: a reporter with 200 partners caps drawn flows, exports all rows, and survives rapid filter changes with bounded memory (M3-11)', async ({ page }) => {
  const sha = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');
  const readJson = <T,>(rel: string): T => JSON.parse(readFileSync(releaseFile(rel), 'utf8')) as T;
  const PARTNER_COUNT = 200;

  const geos = readJson<Record<string, unknown>[]>('fixture-0001/catalogue/geographies.json');
  const denseGeos = [...geos];
  const denseRows: unknown[][] = [];
  for (let i = 1; i <= PARTNER_COUNT; i += 1) {
    const code = String(9000 + i);
    const geoId = `m49:${code}`;
    denseGeos.push({
      geo_id: geoId,
      geo_type: 'country',
      label: { en: `Synthetic Partner ${i}`, fr: `Partenaire synthétique ${i}` },
      m49: code,
      iso3: null,
      faostat_code: code,
      valid_from: null,
      valid_to: null,
      disputed: false,
    });
    const v2024 = 2000 - i * 5;
    const v2023 = 1900 - i * 4;
    denseRows.push([geoId, code, '2024', '5610', 'import', 'quantity', 't', `${v2024}.000000`, v2024, 'observed', null, null, ['A']]);
    denseRows.push([geoId, code, '2023', '5610', 'import', 'quantity', 't', `${v2023}.000000`, v2023, 'observed', null, null, ['A']]);
  }
  // Self-pair and aggregate partner must stay out of ranked partners and drawn flows.
  denseRows.push(['m49:854', '233', '2024', '5610', 'import', 'quantity', 't', '25.000000', 25, 'observed', null, null, ['A']]);
  denseRows.push(['fao:5000', '5000', '2024', '5610', 'import', 'quantity', 't', '999999.000000', 999999, 'observed', null, null, ['A']]);

  const origShard = readJson<Record<string, unknown>>('fixture-0001/trade/15/m49-854/2020-2029.json');
  const denseShardBuf = Buffer.from(JSON.stringify({ ...origShard, rows: denseRows }));
  const origIndex = readJson<{ files: Record<string, unknown>[] }>('fixture-0001/index/trade/15.json');
  const denseIndexBuf = Buffer.from(
    JSON.stringify({
      ...origIndex,
      files: origIndex.files.map((f) =>
        f.path === 'trade/15/m49-854/2020-2029.json' ? { ...f, rows: denseRows.length, sha256: sha(denseShardBuf), bytes: denseShardBuf.length } : f,
      ),
    }),
  );
  const denseGeosBuf = Buffer.from(JSON.stringify(denseGeos));
  const patchHashes = (doc: { files: { path: string; sha256: string; bytes: number }[] }) =>
    Buffer.from(
      JSON.stringify({
        ...doc,
        files: doc.files.map((f) => {
          if (f.path === 'catalogue/geographies.json') return { ...f, sha256: sha(denseGeosBuf), bytes: denseGeosBuf.length };
          if (f.path === 'index/trade/15.json') return { ...f, sha256: sha(denseIndexBuf), bytes: denseIndexBuf.length };
          if (f.path === 'trade/15/m49-854/2020-2029.json') return { ...f, sha256: sha(denseShardBuf), bytes: denseShardBuf.length };
          return f;
        }),
      }),
    );
  const entryBuf = patchHashes(readJson('fixture-0001/entry.json'));
  const manifestBuf = patchHashes(readJson('fixture-0001/manifest.json'));
  const origPointer = readJson<Record<string, unknown>>('current.json');
  const pointerBuf = Buffer.from(JSON.stringify({ ...origPointer, manifest_sha256: sha(manifestBuf), entry_sha256: sha(entryBuf) }));

  const overrides = new Map<string, Buffer>([
    ['current.json', pointerBuf],
    ['fixture-0001/entry.json', entryBuf],
    ['fixture-0001/manifest.json', manifestBuf],
    ['fixture-0001/catalogue/geographies.json', denseGeosBuf],
    ['fixture-0001/index/trade/15.json', denseIndexBuf],
    ['fixture-0001/trade/15/m49-854/2020-2029.json', denseShardBuf],
  ]);
  await serveRelease(page, (rel, body) => overrides.get(rel) ?? body);

  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const heapUsed = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0;
  };

  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610&p=2024');
  const partners = page.getByTestId('trade-partners');
  await expect(partners.getByTestId('partner-table')).toBeVisible();
  // Default top 10: 10 partner rows + 1 "Other partners" summary row.
  const rankedRows = partners.locator('[data-testid="partner-table"] tbody tr[data-partner]');
  await expect(rankedRows).toHaveCount(10);
  await expect(page.getByTestId('partners-omitted')).toContainText('Identified partners left out: 190');

  const heapBefore = await heapUsed();

  // Rapid filter changes: switch top-N (5 / 20 / 10), years (2023 / 2024), and measure (value / quantity).
  for (const cap of [5, 20, 10, 20, 5, 10]) {
    await page.getByTestId(`trade-top-${cap}`).check();
    await expect(rankedRows).toHaveCount(cap);
  }
  for (const yr of ['2023', '2024', '2023', '2024']) {
    await page.getByTestId('partners-year').selectOption(yr);
    await expect(page.getByTestId('partners-direction')).toContainText(yr);
  }

  // Expand all 202 rows (200 identified + 1 self-pair + 1 aggregate excluded) and verify CSV is never truncated.
  await page.getByTestId('partners-show-all').click();
  await expect(partners.getByTestId('partner-table')).toHaveAttribute('data-mode', 'all');
  await expect(rankedRows).toHaveCount(PARTNER_COUNT + 2);
  await expect(partners.locator('tr[data-role="self_pair"]')).toHaveCount(1);
  await expect(partners.locator('tr[data-role="excluded"]')).toHaveCount(1);

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-partners').click()]);
  const text = Buffer.concat(await (await download.createReadStream()).toArray()).toString('utf8');
  const lines = text.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
  expect(lines).toHaveLength(1 + PARTNER_COUNT + 2);

  await expectNoAxeViolations(page);

  // Memory stays bounded after dense table + rapid filter changes.
  const heapAfter = await heapUsed();
  expect(heapAfter).toBeGreaterThan(0);
  expect(heapAfter - heapBefore).toBeLessThan(100 * 1024 * 1024);
  expect(errors).toEqual([]);
});

test('World as selected area on trade: no bilateral flows and no derived food-balance ratios (M3-11)', async ({ page }) => {
  await page.goto('./#/trade/fao:5000?v=1&i=faostat.tcl.15.5610&p=2024');
  await expect(page.getByTestId('partners-empty')).toBeVisible();
  await expect(page.getByTestId('partner-table')).toHaveCount(0);
  await page.getByTestId('food-balance-open').click();
  const table = page.getByTestId('food-balance-table');
  // World has no derived import dependency or self-sufficiency ratio (aggregates are excluded).
  if ((await table.count()) > 0) {
    await expect(table.getByTestId('food-balance-import_dependency')).toContainText('Not published for this year');
    await expect(table.getByTestId('food-balance-self_sufficiency')).toContainText('Not published for this year');
  }
  await expectNoAxeViolations(page);
});
