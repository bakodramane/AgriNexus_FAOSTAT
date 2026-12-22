// Shared components in a real browser (UX-02): the Menu's focus return, the 44 px target, the Notice's word,
// and axe with the Menu open. Fixture release; desktop and 360 px (playwright.config.ts projects).
import { expect, test } from "./data";
import { expectNoAxeViolations } from "./axe";

const FOOD_BALANCE = "./#/trade/m49:384?v=1&i=faostat.tcl.15.5610&p=2023";

test("the food-balance disclosure: Enter opens, Escape closes and returns focus, Space opens again, and axe passes open", async ({
  page,
}) => {
  await page.goto(FOOD_BALANCE);
  const trigger = page.getByTestId("food-balance-open");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  const panelId = await trigger.getAttribute("aria-controls");
  expect(panelId).toBeTruthy();
  const panel = page.locator(`[id="${panelId}"]`);
  await expect(panel).toBeEmpty();

  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByTestId("food-balance-table")).toBeVisible();
  await expectNoAxeViolations(page);

  // Escape from inside the panel: move focus into it first, then close; focus must come back to the trigger.
  await panel
    .getByRole("table")
    .evaluate((el) => (el as HTMLElement).setAttribute("tabindex", "-1"));
  await panel.getByRole("table").focus();
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeEmpty();
  await expect(trigger).toBeFocused();

  await page.keyboard.press("Space");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByTestId("food-balance-table")).toBeVisible();

  // Escape from the trigger itself closes it too, and focus stays on the trigger.
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

for (const [name, hash] of [
  ["trade", FOOD_BALANCE],
  ["the catalogue", "./#/catalogue?v=1"],
] as const) {
  test(`the Share button is a 44 px target on ${name}`, async ({ page }) => {
    await page.goto(hash);
    const share = page.getByTestId("share-link").first();
    await expect(share).toBeVisible();
    const box = await share.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(await share.evaluate((el) => getComputedStyle(el).minHeight)).toBe(
      "44px",
    );
  });
}

for (const [lang, word] of [
  ["en", "Warning"],
  ["fr", "Attention"],
] as const) {
  test(`the link notice starts with its word in ${lang} and is still an alert`, async ({
    page,
  }) => {
    await page.goto(`./#/overview?v=1&zzz=1&lang=${lang}`);
    const notice = page.getByTestId("link-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute("role", "alert");
    expect((await notice.innerText()).trim().startsWith(word)).toBe(true);
    await expectNoAxeViolations(page);
  });
}
