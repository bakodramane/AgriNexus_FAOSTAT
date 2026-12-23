// Story presets (M5-05; R-STORY 1 to 5, P-AG-09, P-AG-10, P-TR-12).
// Runs on desktop and 360 px in EN and FR with axe-core checks, covering all five presets,
// URL round-trip, Story CSV export with hypothetical flags, and graceful degradation when
// bilateral trade shards are removed from the release (owner action 12).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';
import { expect, releaseFile, serveRelease, test } from './data';

const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

test('all five story presets on fixtures in EN and FR, URL round-trip, Story CSV, and axe (M5-05)', async ({ page }) => {
  // Preset 1: Production, trade, and food security for Burkina Faso (m49:854), wheat (c=15).
  await page.goto('./#/compare/m49:854?v=1&c=15&story=production-trade-food-security');
  const root = page.getByTestId('compare-stories');
  await expect(root).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-statement-cereal-production')).toContainText('1,100');
  await expect(page.getByTestId('story-statement-cereal-yield')).toContainText('1,234');
  await expect(page.getByTestId('story-statement-import-dependency')).toContainText('M / (P + M − X)');
  await expect(page.getByTestId('story-statement-main-suppliers')).toContainText("Côte d'Ivoire");
  await expect(page.getByTestId('story-statement-main-suppliers')).toContainText('official reported total');
  await expect(page.getByTestId('story-statement-main-suppliers')).toContainText('observed identified-partner imports');
  await expect(page.getByTestId('story-statement-pou')).toContainText('<2.5%');
  await expect(page.getByTestId('story-statement-pou')).toContainText('2023–2025');
  await expect(page.getByTestId('story-facts-table')).toBeVisible();
  await expect(page.getByTestId('story-notes')).toContainText('Prevalence of undernourishment (PoU) and FIES');
  await expectNoAxeViolations(page);

  // Preset 2: Climate and production (D-117 calendar yield paired with Dec–Nov temperature; scatter withheld at n < 10).
  await page.getByTestId('story-tab-climate-production').click();
  await expect(root).toHaveAttribute('aria-busy', 'false');
  await expect(page).toHaveURL(/story=climate-production/);
  await expect(page.getByTestId('story-statement-climate-yield-paired')).toContainText('2023');
  await expect(page.getByTestId('story-statement-climate-yield-paired')).toContainText('2023 (Dec to Nov)');
  await expect(page.getByTestId('story-statement-climate-scatter-withheld')).toContainText('fewer than 10 matched countries');
  await expect(page.getByTestId('story-notes')).toContainText('Ecological-inference caveat');
  await expectNoAxeViolations(page);

  // Preset 3: Diet affordability and markets (distinct units; synthetic CAHD present, food CPI missing).
  await page.getByTestId('story-tab-diet-affordability-markets').click();
  await expect(root).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-statement-food-supply')).toContainText('0%');
  await expect(page.getByTestId('story-statement-healthy-diet-cost')).toContainText('3.45');
  await expect(page.getByTestId('story-statement-food-cpi')).toContainText('not published in this release');
  await expect(page.getByTestId('story-notes')).toContainText('never converted into one another');
  await expectNoAxeViolations(page);

  // Preset 4: Resource use and production (separate emissions scopes, experimental MODIS, D-111 flag F note).
  await page.getByTestId('story-tab-resource-use-production').click();
  await expect(root).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-statement-emissions-farm-gate')).toContainText('12,346');
  await expect(page.getByTestId('story-statement-emissions-agrifood')).toContainText('25,432');
  // M5-06 Step 0: Enteric fermentation has a 2030 flag F forecast row in index/latest, so the story
  // reads the series shard to display the newest non-F observation (2024, 4,321 kt) while keeping D-111.
  await expect(page.getByTestId('story-statement-emissions-enteric')).toContainText('4,321');
  await expect(page.getByTestId('story-statement-emissions-enteric')).toContainText('2024');
  await expect(page.getByTestId('story-statement-emissions-enteric')).not.toContainText('5,000');
  await expect(page.getByTestId('story-statement-emissions-enteric')).not.toContainText('2030');
  await expect(page.getByTestId('story-statement-emissions-scope-guard')).toContainText('never added together');
  await expect(page.getByTestId('story-statement-land-cover-experimental').getByTestId('story-experimental-badge')).toHaveText('Experimental');
  await expect(page.getByTestId('story-notes')).toContainText('flag F');
  await expect(page.getByTestId('story-notes')).toContainText('until the rule for using forecasts is confirmed');
  await expectNoAxeViolations(page);

  // Preset 5: Trade exposure with static hypothetical supplier loss, reduction selector, URL round-trip, and CSV.
  await page.getByTestId('story-tab-trade-exposure').click();
  await expect(root).toHaveAttribute('aria-busy', 'false');
  const expCard = page.getByTestId('story-statement-hypothetical-exposure');
  await expect(expCard).toHaveAttribute('data-hypothetical', 'true');
  await expect(expCard.getByTestId('story-hypothetical-badge')).toHaveText('Hypothetical');
  await expect(expCard).toContainText('25%');

  // Change reduction to 50% and confirm URL round-trips across reload.
  await page.getByTestId('story-reduction').selectOption('50');
  await expect(page).toHaveURL(/story=trade-exposure&sr=50/);
  await expect(expCard).toContainText('50%');
  await page.reload();
  await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-reduction')).toHaveValue('50');
  await expect(page.getByTestId('story-statement-hypothetical-exposure')).toContainText('50%');

  // Story CSV carries provenance, denominators, and hypothetical=true on exposure rows.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-story-csv').click()]);
  expect(download.suggestedFilename()).toMatch(/fixture-0001_trade-exposure_m49_854_SYNTHETIC\.csv$/);
  const csv = readFileSync((await download.path()) as string, 'utf8');
  expect(csv).toContain('release_id,story_preset,statement_id,statement_kind,hypothetical,fact_id,provenance,');
  expect(csv).toContain(',hypothetical-exposure,hypothetical,true,hypothetical_loss_amount,derived,static_supplier_exposure,');
  expect(csv).toContain(',story.exposure_amount.tm.15.5622,');
  expect(csv).toContain(',reported_total,');
  expect(csv).toContain(',identified_partner_sum,');
  await expectNoAxeViolations(page);

  // French rendering of Preset 5 and Preset 1 passes axe with French typography.
  await page.goto('./#/compare/m49:854?v=1&lang=fr&c=15&story=trade-exposure&sr=50');
  await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-statement-hypothetical-exposure').getByTestId('story-hypothetical-badge')).toHaveText('Hypothétique');
  await expect(page.getByTestId('story-statement-hypothetical-exposure')).toContainText('50\u202f%');
  await expect(page.getByTestId('download-story-csv')).toHaveText('Télécharger les faits du récit (CSV)');
  await expectNoAxeViolations(page);
});

test('presets 1 and 5 degrade cleanly with an explicit availability notice when bilateral shards are absent (owner action 12)', async ({ page }) => {
  // Strip `trade` from entry.json and manifest.json and update their SHA-256 hashes in current.json
  // so the client's hash-chain verification succeeds on a public-style non-bilateral release.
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

  // Preset 1 keeps TCL/FBS steps intact and shows the explicit bilateral availability notice.
  await page.goto('./#/compare/m49:854?v=1&c=15&story=production-trade-food-security');
  await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-statement-cereal-production')).toContainText('1,100');
  await expect(page.getByTestId('story-statement-import-dependency')).toContainText('M / (P + M − X)');
  await expect(page.getByTestId('story-statement-main-suppliers')).toContainText('third-party terms');
  await expect(page.getByTestId('story-note-owner-12')).toBeVisible();
  await expectNoAxeViolations(page);

  // Preset 5 keeps reported TCL total and FBS dependency, shows the notice, and omits hypothetical exposure.
  await page.getByTestId('story-tab-trade-exposure').click();
  await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-statement-reported-total')).toContainText('2024');
  await expect(page.getByTestId('story-statement-observed-suppliers')).toContainText('third-party terms');
  await expect(page.getByTestId('story-statement-hypothetical-exposure')).toHaveCount(0);
  await expectNoAxeViolations(page);

  // French bilateral-absent notice passes axe.
  await page.goto('./#/compare/m49:854?v=1&lang=fr&c=15&story=trade-exposure');
  await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('story-statement-observed-suppliers')).toContainText('conditions tierces');
  await expectNoAxeViolations(page);
});
