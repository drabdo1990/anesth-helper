import { expect, test, type Page } from '@playwright/test';

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name });
const chip = (page: Page, name: string) => page.getByRole('group', { name: 'Anesthesia type' }).getByRole('button', { name, exact: true });
const views = (page: Page) => page.getByRole('radiogroup', { name: 'Intra-op tools' }).getByRole('radio');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await tab(page, 'Intra-op').click();
});

test('T1 GA is ticked by default and shows the classic views', async ({ page }) => {
  await expect(chip(page, 'GA')).toHaveAttribute('aria-pressed', 'true');
  await expect(views(page)).toHaveText(['Dosing', 'Airway', 'Vent', 'Lists']);
});

test('T2 ticking types adds their views in order, Lists last', async ({ page }) => {
  await chip(page, 'Nerve block').click();
  await chip(page, 'Neuraxial').click();
  await expect(views(page)).toHaveText(['Dosing', 'Airway', 'Vent', 'Neuraxial', 'Block', 'Lists']);
});

test('T3 unticking the open view falls back to the first view', async ({ page }) => {
  await chip(page, 'Nerve block').click();
  await page.getByRole('radio', { name: 'Block', exact: true }).click();
  await chip(page, 'Nerve block').click();
  await expect(page.getByRole('radio', { name: 'Dosing', exact: true })).toHaveAttribute('aria-checked', 'true');
});

test('T4 New case resets the types to GA only', async ({ page }) => {
  await chip(page, 'TIVA').click();
  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await page.getByRole('button', { name: /new case/i }).click();
  await expect(chip(page, 'TIVA')).toHaveAttribute('aria-pressed', 'false');
  await expect(views(page)).toHaveText(['Dosing', 'Airway', 'Vent', 'Lists']);
});

test('T5 320 px: chips and views do not cause horizontal page scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const n of ['Neuraxial', 'Nerve block', 'Sedation/MAC', 'TIVA']) await chip(page, n).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('T6 technique view shows population switch, four phase tabs and steps without weight', async ({ page }) => {
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Population' })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveText([/^Prepare/, /^Perform/, /^Monitor/, /^Complications/]);
  await page.getByRole('tab', { name: /^Complications/ }).click();
  await expect(page.getByRole('button', { name: 'Open LAST crisis steps' })).toBeVisible();
});
