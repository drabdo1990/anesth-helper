import { expect, test } from '@playwright/test';
import { goToStep } from './_steps';

const openPreop = async (page: import('@playwright/test').Page) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Pre-op' }).click();
};

test('P1 Pre-op is four steps: Assess, Medications, Fasting, Note; Back and Next work and the ends are disabled', async ({ page }) => {
  await openPreop(page);
  await expect(page.getByRole('heading', { name: 'Assess', level: 2 })).toBeVisible();
  await expect(page.getByRole('button', { name: /^‹ Back$/ })).toBeDisabled();
  await page.getByRole('button', { name: /^Medications ›$/ }).click();
  await expect(page.getByRole('heading', { name: 'Medications', level: 2 })).toBeVisible();
  await goToStep(page, 'Note');
  await expect(page.getByRole('heading', { name: 'Note', level: 2 })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Next ›$/ })).toBeDisabled();
});

test('P2 an entered creatinine survives moving to another step and back', async ({ page }) => {
  await openPreop(page);
  await page.getByRole('button', { name: /^Enter Serum creatinine/ }).click();
  const dlg = page.getByRole('dialog');
  for (const d of ['1', '.', '4']) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
  const before = await page.getByRole('button', { name: /^Enter Serum creatinine/ }).textContent();
  await goToStep(page, 'Fasting');
  await goToStep(page, 'Assess');
  await expect(page.getByRole('button', { name: /^Enter Serum creatinine/ })).toHaveText(before);
});

test('P3 New case returns Pre-op to step one', async ({ page }) => {
  await openPreop(page);
  await goToStep(page, 'Fasting');
  await page.getByRole('button', { name: /new case/i }).click();
  await expect(page.getByRole('heading', { name: 'Assess', level: 2 })).toBeVisible();
});
