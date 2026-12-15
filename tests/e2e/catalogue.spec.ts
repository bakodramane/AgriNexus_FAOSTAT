// Data Catalogue and Universal Search e2e tests (M5-06; R-FAO-01, R-FAO-05, R-EXP-01, R-UX-01,
// P-CA-01, P-SH-09, P-SH-19). Runs on desktop and 360 px in EN and FR with axe-core checks.
import { expectNoAxeViolations } from './axe';
import { expect, serveRelease, test } from './data';

test('Data Catalogue filters, URL round-trip, series entry, all three domain states, glossary, and FR (M5-06)', async ({ page }) => {
  await page.goto('./#/catalogue?v=1');
  await expect(page.getByTestId('catalogue-module')).toBeVisible();

  // Never implies complete FAOSTAT coverage: exact fixture counts (10 of 13 live domains).
  await expect(page.getByTestId('catalogue-domain-counts')).toContainText('10 of 13 live FAOSTAT domains');
  await expect(page.getByTestId('catalogue-coverage-banner')).toContainText('never implies complete FAOSTAT coverage');
  await expectNoAxeViolations(page);

  // Filter by methodology = experimental & group by theme; confirm URL round-trips across reload.
  await page.getByTestId('catalogue-filter-methodology').selectOption('experimental');
  await page.getByTestId('catalogue-group-theme').click();
  await expect(page).toHaveURL(/#\/catalogue\?v=1&cg=theme&cm=experimental/);
  await expect(page.getByTestId('catalogue-series-faostat.lc.6974.5007')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('catalogue-filter-methodology')).toHaveValue('experimental');
  await expect(page.getByTestId('catalogue-series-faostat.lc.6974.5007')).toBeVisible();

  // Open stable series entry #/catalogue/<series_id> and verify original codes, fixed dimensions, provenance, and links.
  await page.goto('./#/catalogue/faostat.gt.6996.723113.source-3050?v=1');
  const detail = page.getByTestId('catalogue-series-detail');
  await expect(detail).toBeVisible();
  await expect(detail.getByTestId('detail-codes')).toContainText('GT');
  await expect(detail.getByTestId('detail-codes')).toContainText('6996');
  await expect(detail.getByTestId('detail-codes')).toContainText('723113');
  await expect(detail.getByTestId('detail-dimensions')).toContainText('source=3050');
  await expect(detail.getByTestId('detail-provenance-badge')).toHaveText('FAOSTAT');
  await expect(detail.getByTestId('detail-caveat')).toContainText('D-111');
  await expect(detail.getByTestId('detail-open-climate')).toBeVisible();
  await expectNoAxeViolations(page);

  // Switch to Domains & Proposed Roadmap tab and check all three availability states.
  await page.getByTestId('catalogue-back').click();
  await page.getByTestId('catalogue-tab-domains').click();
  await expect(page).toHaveURL(/#\/catalogue\?v=1&cv=domains/);
  await expect(page.getByTestId('catalogue-non-faostat-note')).toContainText('FishStatJ');

  // 1. In AgriNexus (QCL)
  await expect(page.getByTestId('domain-availability-QCL')).toHaveText('In AgriNexus');
  // 2. At source, not yet integrated (PP)
  await expect(page.getByTestId('domain-availability-PP')).toHaveText('At source, not yet integrated');
  // 3. Restricted or pending verification (TM & OEA with reasons and owner actions)
  await expect(page.getByTestId('domain-availability-TM')).toHaveText('Restricted or pending verification');
  await expect(page.getByTestId('domain-reason-TM')).toContainText('owner action 12');
  await expect(page.getByTestId('domain-availability-OEA')).toHaveText('Restricted or pending verification');
  await expect(page.getByTestId('domain-reason-OEA')).toContainText('owner action 8');
  await expectNoAxeViolations(page);

  // Filter domains to restricted_or_pending only.
  await page.getByTestId('catalogue-filter-availability').selectOption('restricted_or_pending');
  await expect(page.getByTestId('catalogue-domain-TM')).toBeVisible();
  await expect(page.getByTestId('catalogue-domain-OEA')).toBeVisible();
  await expect(page.getByTestId('catalogue-domain-QCL')).toHaveCount(0);

  // Glossary & Almanac tab shows flags, statuses, period kinds, climate metadata, and live derived methods.
  await page.getByTestId('catalogue-tab-glossary').click();
  const glossary = page.getByTestId('catalogue-glossary');
  await expect(glossary).toBeVisible();
  await expect(glossary).toContainText('FAOSTAT observation flags');
  await expect(glossary.getByTestId('glossary-derived-methods')).toContainText('share_of_world');
  await expectNoAxeViolations(page);

  // French rendering of Catalogue Domains & Glossary passes axe with French typography.
  await page.goto('./#/catalogue?v=1&lang=fr&cv=domains');
  await expect(page.getByTestId('catalogue-domain-counts')).toContainText('10 domaines FAOSTAT en ligne sur 13');
  await expect(page.getByTestId('domain-availability-TM')).toHaveText('Restreint ou en attente de vérification');
  await expect(page.getByTestId('domain-availability-PP')).toHaveText('À la source, non encore intégré');
  await expectNoAxeViolations(page);
});

test('Universal search works by keyboard only, accent-insensitively in EN and FR, and routes to the right view (M5-06)', async ({ page }) => {
  await page.goto('./#/overview?v=1');
  const input = page.getByTestId('universal-search-input');
  await expect(input).toBeEnabled();

  // 1. Accent-insensitive area search: "cote d'ivoire" -> ArrowDown + Enter opens Profile m49:384.
  await input.focus();
  await input.fill("cote d'ivoire");
  const list = page.getByTestId('universal-search-results');
  await expect(list).toBeVisible();
  await expect(list.locator('li').first()).toContainText("Côte d'Ivoire");
  await page.keyboard.press('ArrowDown');
  await expect(list.locator('li').first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('universal-search-status')).toContainText("Côte d'Ivoire");
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/profile\/m49:384/);
  await expectNoAxeViolations(page);

  // 2. Escape closes the listbox without navigating.
  await input.focus();
  await input.fill('tm');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);

  // 3. Domain search via keyboard (ArrowDown reopens closed combobox) -> Catalogue domains tab filtered to TM.
  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/catalogue(\/m49:384)?\?v=1&cv=domains&cd=TM/);
  await expect(page.getByTestId('catalogue-domain-TM')).toBeVisible();

  // 4. French accent-insensitive commodity/indicator search: "ble" finds Blé (Wheat).
  await page.goto('./#/overview?v=1&lang=fr');
  await expect(input).toBeEnabled();
  await input.focus();
  await input.fill('ble');
  await expect(list).toBeVisible();
  await expect(list).toContainText('Blé');
  await expectNoAxeViolations(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/(agriculture|catalogue)/);
});

test('Tampered catalogue/domains.json shows visible alert with retry, keeps maps and search working, and passes axe (R-REL-01, M5-12)', async ({ page }) => {
  let tamper = true;
  await serveRelease(page, (path, body) =>
    tamper && path.endsWith('catalogue/domains.json') ? Buffer.concat([body, Buffer.from(' ')]) : body,
  );

  // 1. Catalogue shows role="alert" verification error with Retry button, and passes axe.
  await page.goto('./#/catalogue?v=1');
  const alert = page.getByTestId('catalogue-extras-error');
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute('role', 'alert');
  await expect(alert).toContainText('checksum');
  await expect(page.getByTestId('catalogue-extras-retry')).toBeVisible();
  await expectNoAxeViolations(page);

  // 2. Example gallery and series detail also show the alert instead of staying on "Loading…".
  await page.goto('./#/catalogue?v=1&cv=examples');
  await expect(alert).toBeVisible();
  await page.goto('./#/catalogue/faostat.qcl.56.5510?v=1');
  await expect(alert).toBeVisible();

  // 3. Universal Search still searches geographies/series and warns that domain results are unavailable.
  const searchInput = page.getByTestId('universal-search-input');
  await searchInput.focus();
  await searchInput.fill("cote d'ivoire");
  await expect(page.getByTestId('universal-search-results')).toContainText("Côte d'Ivoire");
  const searchNote = page.getByTestId('universal-search-domains-error');
  await expect(searchNote).toBeVisible();
  await expect(searchNote).toHaveAttribute('role', 'alert');
  await expect(searchNote).toContainText('domain results');

  // 4. Map pages still work cleanly when catalogue extras fail.
  await page.goto('./#/agriculture?v=1');
  await expect(page.getByTestId('map-legend')).toBeVisible();
  await expect(page.getByTestId('boundary-disclaimer')).toBeVisible();
  await expect(page.getByTestId('catalogue-extras-error')).toHaveCount(0);

  // 5. French Catalogue alert renders in French and passes axe.
  await page.goto('./#/catalogue?v=1&lang=fr');
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('empreinte');
  await expect(page.getByTestId('catalogue-extras-retry')).toHaveText('Réessayer');
  await expectNoAxeViolations(page);

  // 6. Once domains.json is valid again, clicking Retry recovers cleanly.
  tamper = false;
  await page.getByTestId('catalogue-extras-retry').click();
  await expect(page.getByTestId('catalogue-domain-counts')).toBeVisible();
  await expect(alert).toHaveCount(0);
});
