import { expect, test, type Page } from '@playwright/test';
import { goToStep } from './_steps';
import { setPatient } from './_helpers';

const mainText = async (page: Page) => (await page.locator('main').innerText()).replace(/\s+/g, ' ');

test('P5 PONV: pediatric-only cards are hidden in the adult view and the adult placeholder is hidden in the pediatric view', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await goToStep(page, 'PONV / Postoperative');
  let t = await mainText(page);
  expect(t).toMatch(/Ondansetron \(PONV prophylaxis\).*?Total 2\.0 mg/i);
  expect(t).toMatch(/Dexamethasone \(PONV prophylaxis\).*?Total 3\.0 mg/i);
  expect(t).not.toContain('Ondansetron (PONV), adult');
  expect(t).not.toContain('Dexamethasone (PONV), adult');

  await page.getByRole('button', { name: /new case/i }).click();
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await goToStep(page, 'PONV / Postoperative');
  t = await mainText(page);
  expect(t).toContain('Ondansetron (PONV), adult');
  expect(t).toContain('Dexamethasone (PONV), adult');
  expect(t).not.toContain('Ondansetron (PONV prophylaxis)');
  expect(t).not.toContain('Dexamethasone (PONV prophylaxis)');
  expect(t).not.toContain('Enter actual weight to select the applicable dose band.');
});
