import { expect, type Page } from '@playwright/test';

const chip = (page: Page, name: string) => page.getByRole('group', { name: 'Anesthesia type' }).getByRole('button', { name, exact: true });

export const keypad = async (page: Page, open: string | RegExp, digits: string) => {
  await page.getByRole('button', { name: open }).first().click();
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Clear', exact: true }).click();
  for (const d of digits) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
  await expect(dlg).toBeHidden();
};

export const setPatient = async (page: Page, p: { kg: string; cm: string; sex: 'Male' | 'Female'; age?: string }) => {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await keypad(page, /^Enter Actual weight/, p.kg);
  await keypad(page, /^Enter Height/, p.cm);
  await page.getByRole('radio', { name: p.sex, exact: true }).click();
  // BiometricHeader collapses in a post-paint useEffect once weight, height, and sex are set; wait for it so Age does not move mid-click.
  await expect(page.getByRole('button', { name: /Patient parameters/ })).toHaveAttribute('aria-expanded', 'false');
  if (p.age) await keypad(page, /^Age/, p.age);
};

export const openNeuraxial = async (page: Page) => {
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
};

export const openBlock = async (page: Page) => {
  await chip(page, 'Nerve block').click();
  await page.getByRole('radio', { name: 'Block', exact: true }).click();
};

export const chooseBlock = async (page: Page, region: string, block: string) => {
  await page.getByRole('radiogroup', { name: 'Block region' }).getByRole('radio', { name: region, exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Block' }).getByRole('radio', { name: block, exact: true }).click();
};
