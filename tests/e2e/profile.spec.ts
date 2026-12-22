// Country profile with the synthetic fixture release (M2-11; R-PROF-01, R-PROF-02, P-PR-01). Runs on
// desktop and at 360 px (playwright.config.ts projects).
import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';
import { openNav } from './shell';

const CLIMATE_IDS = {
  temperature: 'faostat.et.7020.7271',
  farmGate: 'faostat.gt.6996.723113.source-3050',
  agrifood: 'faostat.gt.6518.723113.source-3050',
  waterStress: 'faostat.sdgb.24027-_T.6121',
  irrigation: 'faostat.rl.6690.5110',
  landCover: 'faostat.lc.6974.5007',
} as const;

test('one area across themes: each card with its own period, unit, status, and source, and no axe violations', async ({ page }) => {
  await page.goto('./#/profile/m49:854?v=1');
  await expect(page.getByTestId('profile-heading')).toHaveText('Burkina Faso');
  // Key crops: maize ranks; millet's latest value is not applicable, so it is not ranked.
  const crops = page.getByTestId('profile-section-crops');
  await expect(crops.getByTestId('card-faostat.qcl.56.5510').getByTestId('card-value')).toHaveText('1,100');
  await expect(crops.getByTestId('card-faostat.qcl.56.5510').getByTestId('card-period')).toHaveText('2024');
  await expect(crops.getByTestId('card-faostat.qcl.56.5510').getByTestId('card-flag')).toContainText('Estimated');
  await expect(crops.getByTestId('card-faostat.qcl.79.5510')).toHaveCount(0);
  // Food security: PoU's latest is a three-year average, shown with that period, censored as published.
  const fs = page.getByTestId('profile-section-foodSecurity');
  await expect(fs.getByTestId('card-faostat.fs.210041.6121').getByTestId('card-period')).toHaveText('2023–2025');
  await expect(fs.getByTestId('card-faostat.fs.210041.6121').getByTestId('card-value')).toHaveText('<2.5%');
  // Diet cost is populated from synthetic CAHD (M5-07), while livestock still lists the release gap.
  await expect(page.getByTestId('profile-section-diet').getByTestId('card-faostat.cahd.70040.6226').getByTestId('card-value')).toHaveText('3.45');
  await expect(page.getByTestId('profile-section-livestock').getByTestId('profile-section-status')).toHaveText('This release has no indicator for this section.');
  await expect(page.getByTestId('coming-trade')).toHaveCount(0);
  await expect(page.getByTestId('coming-climate')).toHaveCount(0);
  const climate = page.getByTestId('profile-section-climate');
  const temp = climate.getByTestId('card-faostat.et.7020.7271');
  await expect(temp.getByTestId('card-period')).toHaveText('2024 (Dec to Nov)');
  await expect(temp.getByTestId('card-value')).toHaveText('No data');
  await expect(temp.getByTestId('card-flag')).toContainText('Missing (flags: O)');
  await expect(temp.getByTestId('climate-baseline')).toContainText('1951–1980 (Synthetic fixture)');
  await expect(page.getByTestId('profile-coverage')).toContainText(/^Of the \d+ agriculture and food security indicators on this profile, \d+ have a number for Burkina Faso/);
  await expect(page.getByTestId('synthetic-module-warning')).toBeVisible();
  await expectNoAxeViolations(page);
});

test('the area comes from the link and stays when moving between modules (R-PROF-01)', async ({ page }) => {
  await page.goto('./#/profile?v=1');
  await expect(page.getByTestId('profile-choose')).toBeVisible();
  await page.getByTestId('profile-area').selectOption({ label: "Côte d'Ivoire" });
  await expect(page).toHaveURL(/#\/profile\/m49:384\?v=1$/);
  await expect(page.getByTestId('profile-heading')).toHaveText("Côte d'Ivoire");
  // Opening a card's series keeps the area.
  await page.getByTestId('card-faostat.qcl.56.5510').getByRole('button', { name: 'Open in Agriculture' }).click();
  await expect(page).toHaveURL(/#\/agriculture\/m49:384\?v=1&i=faostat\.qcl\.56\.5510$/);
  await openNav(page);
  await page.getByRole('link', { name: 'Country profile' }).click();
  await expect(page.getByTestId('profile-heading')).toHaveText("Côte d'Ivoire");
});

test('French profile, and an aggregate says its values are published aggregates', async ({ page }) => {
  await page.goto('./#/profile/fao:5000?v=1&lang=fr');
  await expect(page.getByTestId('profile-heading')).toHaveText('Monde');
  await expect(page.getByText('ses valeurs sont les agrégats publiés par la source')).toBeVisible();
  await expect(page.getByTestId('profile-coverage')).toContainText('Sur les');
  await expectNoAxeViolations(page);
});

test('trade in the profile: one commodity’s cards, each with its own year, and its main suppliers with shares of the reported total (M3-10)', async ({ page }) => {
  await page.goto('./#/profile/m49:854?v=1');
  const trade = page.getByTestId('profile-section-trade');
  await expect(trade.getByRole('heading', { name: 'Trade', exact: true })).toBeVisible();
  // Wheat is the only commodity of the synthetic release, so it is shown first.
  await expect(trade.getByTestId('profile-trade-item')).toHaveValue('15');
  await expect(trade.getByText('the commodity with the largest latest import value for Burkina Faso')).toBeVisible();
  const cards = trade.locator('.value-card');
  // Import and export quantity and value from TCL, then wheat's food-balance ratios (the value balance is not
  // in the synthetic release, so it has no card).
  await expect(cards).toHaveCount(6);
  await expect(cards.nth(0)).toContainText('1,500');
  await expect(cards.nth(1)).toContainText('520');
  await expect(cards.nth(1)).toContainText('2024');
  // An empty source value stays missing, never zero.
  await expect(cards.nth(3)).not.toContainText(/\b0 thousand/);
  await expect(cards.nth(4)).toContainText('75.0%');
  await expect(trade.getByText('wider than the traded item')).toBeVisible();

  // Côte d'Ivoire is the only identified supplier: 500 of the 520 Burkina Faso reports for 2024 (96.2 %).
  const suppliers = trade.getByTestId('profile-suppliers-table');
  await expect(suppliers).toHaveAttribute('data-year', '2024');
  await expect(suppliers.getByTestId('profile-supplier-m49:384')).toContainText("Côte d'Ivoire");
  await expect(suppliers.getByTestId('profile-supplier-m49:384')).toContainText('500');
  await expect(suppliers.getByTestId('profile-supplier-m49:384')).toContainText('96.2%');
  await expect(trade.getByTestId('profile-suppliers-note')).toContainText('Identified partners account for 96.2% of that total.');
  await expectNoAxeViolations(page);

  // A card opens its series in Trade for the same area.
  await cards.nth(1).getByRole('button', { name: 'Open in Trade' }).click();
  await expect(page).toHaveURL(/#\/trade\/m49:854\?v=1&i=faostat\.tcl\.15\.5622/);
});

test('climate in the profile: temperature, separate emissions scopes, water stress, irrigation, experimental land cover, missing values, and zero GT shard requests (M4-07, M5-02)', async ({ page }) => {
  const shardRequests: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/\/data\/[^/]+\/shards\//.test(url)) shardRequests.push(url);
  });

  await page.goto('./#/profile/m49:854?v=1');
  const climate = page.getByTestId('profile-section-climate');
  await expect(climate.getByRole('heading', { name: 'Climate and resources', exact: true })).toBeVisible();
  await expect(climate).toHaveAttribute('aria-busy', 'false');

  const temp = climate.getByTestId(`card-${CLIMATE_IDS.temperature}`);
  await expect(temp.getByTestId('card-period')).toHaveText('2024 (Dec to Nov)');
  await expect(temp.getByTestId('climate-baseline')).toContainText('1951–1980 (Synthetic fixture)');

  const farmGate = climate.getByTestId(`card-${CLIMATE_IDS.farmGate}`);
  await expect(farmGate.getByTestId('card-value')).toHaveText('12,346');
  await expect(farmGate.getByTestId('card-period')).toHaveText('2024');
  await expect(farmGate.getByTestId('card-flag')).toContainText('flags: E');
  await expect(farmGate.getByTestId('climate-emissions-scope')).toContainText('Farm gate');
  await expect(farmGate.getByTestId('climate-gwp')).toContainText('AR5');

  const agrifood = climate.getByTestId(`card-${CLIMATE_IDS.agrifood}`);
  await expect(agrifood.getByTestId('card-value')).toHaveText('25,432');
  await expect(agrifood.getByTestId('climate-emissions-scope')).toContainText('Agrifood systems');
  await expect(agrifood.getByTestId('climate-gwp')).toContainText('AR5');
  await expect(climate.getByTestId('profile-climate-scopes')).toContainText('Adding the two totals would count those emissions twice.');

  const water = climate.getByTestId(`card-${CLIMATE_IDS.waterStress}`);
  await expect(water.getByTestId('card-value')).toHaveText('112.9%');
  await expect(water.getByTestId('card-period')).toHaveText('2023');

  const irrigation = climate.getByTestId(`card-${CLIMATE_IDS.irrigation}`);
  await expect(irrigation.getByTestId('card-value')).toHaveText('55');

  const lc = climate.getByTestId(`card-${CLIMATE_IDS.landCover}`);
  await expect(lc.getByTestId('card-value')).toHaveText('4,200');
  await expect(lc.getByTestId('climate-experimental')).toHaveText('Experimental indicator');

  // Contracts 1.15.0: fixed-dimension GT series come from index/latest/<area>.json with zero shard requests.
  expect(shardRequests.filter((u) => u.includes('/faostat.gt.'))).toEqual([]);
  expect(shardRequests).toEqual([]);
  await expectNoAxeViolations(page);

  // An area without data says so (missing is not zero), still making zero GT shard requests, and a card opens in Climate & Resources.
  await page.goto('./#/profile/m49:384?v=1');
  await expect(climate).toHaveAttribute('aria-busy', 'false');
  await expect(climate.getByTestId(`card-${CLIMATE_IDS.irrigation}`).getByTestId('card-status')).toHaveText('No value for this area in this release.');
  await expect(climate.getByTestId(`card-${CLIMATE_IDS.irrigation}`)).not.toContainText(/\b0\.0\b/);
  expect(shardRequests.filter((u) => u.includes('/faostat.gt.'))).toEqual([]);
  await climate.getByTestId(`card-${CLIMATE_IDS.waterStress}`).getByRole('button', { name: 'Open in Climate & Resources' }).click();
  await expect(page).toHaveURL(/#\/climate\/m49:384\?v=1&i=faostat\.sdgb\.24027-_T\.6121/);

  // French profile climate labels and metadata.
  await page.goto('./#/profile/m49:854?v=1&lang=fr');
  await expect(climate.getByRole('heading', { name: 'Climat et ressources', exact: true })).toBeVisible();
  await expect(climate.getByTestId(`card-${CLIMATE_IDS.landCover}`).getByTestId('climate-experimental')).toHaveText('Indicateur expérimental');
  await expect(climate.getByTestId(`card-${CLIMATE_IDS.farmGate}`).getByTestId('climate-emissions-scope')).toContainText('À la ferme');
  await expectNoAxeViolations(page);
});

test('regional comparison, full profile CSV export, and print-friendly country brief (M5-04; R-PROF-04, R-DATA-12, P-PR-02, P-SH-14)', async ({ page }) => {
  const shardRequests: string[] = [];
  page.on('request', (req) => {
    if (/\/data\/[^/]+\/shards\//.test(req.url())) shardRequests.push(req.url());
  });

  await page.goto('./#/profile/m49:854?v=1');
  await expect(page.getByTestId('profile')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('profile-section-climate')).toHaveAttribute('aria-busy', 'false');

  // Regional comparison uses published aggregates only, loaded on demand from index/latest with zero shards.
  const regional = page.getByTestId('profile-section-regional');
  await expect(regional.getByTestId('profile-regional-note')).toContainText('never averages country rates or sums countries');
  await regional.getByTestId('profile-region-quick').click();
  const regTable = regional.getByTestId('profile-regional-table');
  await expect(regTable).toHaveAttribute('data-region', 'fao:5000');
  await expect(regTable.locator('tr[data-series="faostat.qcl.56.5510"]')).toContainText('1,100');
  await expect(regTable.locator('tr[data-series="faostat.qcl.56.5510"]')).toContainText('9,999');
  await expect(regTable.locator('tr[data-series="faostat.sdgb.24027-_T.6121"]')).toContainText('112.9%');
  await expect(regTable.locator('tr[data-series="faostat.sdgb.24027-_T.6121"]')).toContainText('18.2%');
  await expect(regTable.locator('tr[data-series="faostat.fs.210041.6121"]')).toContainText('<2.5%');
  await expect(regTable.locator('tr[data-series="faostat.fs.210041.6121"]')).toContainText('Not reported');
  expect(shardRequests).toEqual([]);
  // The sticky header covers what a click scrolled to the top edge; axe reads the page as it stands.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectNoAxeViolations(page);

  // Full profile CSV export covers all themes plus the active regional aggregate, with provenance.
  const csvButton = page.getByTestId('download-profile-csv');
  await expect(csvButton).toBeEnabled();
  const [download] = await Promise.all([page.waitForEvent('download'), csvButton.click()]);
  expect(download.suggestedFilename()).toMatch(/fixture-0001_m49_854_profile_SYNTHETIC\.csv$/);
  const csv = readFileSync((await download.path()) as string, 'utf8');
  expect(csv).toContain('release_id,section,role,periods_differ,series_id,series_label,');
  expect(csv).toContain('fixture-0001,crops,subject,,faostat.qcl.56.5510,');
  expect(csv).toContain('fixture-0001,foodSecurity,subject,,faostat.fs.210041.6121,');
  expect(csv).toContain(',<2.5,,censored,<,2.5,');
  expect(csv).toContain('fixture-0001,trade,subject,,faostat.tcl.15.5610,');
  expect(csv).toContain('fixture-0001,climate,subject,,faostat.gt.6996.723113.source-3050,');
  expect(csv).toContain(',farm_gate,AR5,stable');
  expect(csv).toContain(',experimental');
  expect(csv).toContain('fixture-0001,regional_comparison,regional_aggregate,false,faostat.qcl.56.5510,');
  expect(csv).toContain(',fao:5000,World,aggregate,');

  // Brief metadata header and source-cited footer carry codes, release id, citations, and boundary disclaimer.
  await expect(page.getByTestId('profile-brief-header')).toContainText('ISO3: BFA');
  await expect(page.getByTestId('profile-brief-header')).toContainText('Release: fixture-0001');
  await expect(page.getByTestId('profile-brief-citations').getByRole('listitem').first()).toBeVisible();
  await expect(page.getByTestId('profile-brief-boundary')).not.toBeEmpty();

  // Print media emulation hides interactive chrome while preserving cards, periods, regional table, and citations.
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.shell__nav')).toBeHidden();
  await expect(page.getByTestId('profile-actions')).toBeHidden();
  await expect(page.getByTestId('profile-area')).toBeHidden();
  await expect(page.getByTestId('profile-brief-disclaimer')).toBeVisible();
  await expect(page.getByTestId('profile-heading')).toBeVisible();
  await expect(regTable).toBeVisible();
  await expect(page.getByTestId('profile-brief-footer')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await expectNoAxeViolations(page);

  // French regional comparison (active selection kept across language switch), CSV label, and brief footer pass axe.
  await page.goto('./#/profile/m49:854?v=1&lang=fr');
  await expect(page.getByTestId('download-profile-csv')).toHaveText('Profil complet (CSV)');
  await expect(page.getByTestId('print-profile')).toHaveText('Imprimer la fiche pays');
  await expect(page.getByTestId('profile-regional-table')).toContainText('Monde');
  await expect(page.getByTestId('profile-brief-footer')).toContainText('Sources et notes de la fiche');
  await expectNoAxeViolations(page);
});

test('failed latest-index fetch marks unloaded rows as not_loaded_error in CSV and shows the accessible note (M5-04)', async ({ page }) => {
  // Registered after the fixture route so it intercepts Burkina Faso's per-area latest file with HTTP 500.
  await page.route('**/data/fixture-0001/index/latest/m49/854.json', (route) =>
    route.fulfill({ status: 500, contentType: 'text/plain', body: 'server error' }),
  );
  await page.goto('./#/profile/m49:854?v=1');
  const note = page.getByTestId('profile-csv-error-note');
  await expect(note).toBeVisible();
  await expect(note).toHaveText('Some values could not be loaded; they are marked in the CSV.');
  const csvButton = page.getByTestId('download-profile-csv');
  await expect(csvButton).toBeEnabled();
  await expect(csvButton).toHaveAttribute('aria-describedby', 'profile-csv-error-note');
  const [download] = await Promise.all([page.waitForEvent('download'), csvButton.click()]);
  const csv = readFileSync((await download.path()) as string, 'utf8');
  expect(csv).toContain('fixture-0001,foodSecurity,subject,,faostat.fs.210041.6121,');
  expect(csv).toContain(',not_loaded_error,');
  expect(csv).not.toContain(',missing,');
  await expectNoAxeViolations(page);

  // French error note uses French typography and remains associated with the button.
  await page.goto('./#/profile/m49:854?v=1&lang=fr');
  await expect(page.getByTestId('profile-csv-error-note')).toHaveText(
    'Certaines valeurs n’ont pas pu être chargées\u202f; elles sont signalées dans le CSV.',
  );
  await expectNoAxeViolations(page);
});
