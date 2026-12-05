import { expect, test, type Page } from '@playwright/test';
import { goToStep } from './_steps';

const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name });

const addEntry = async (page: Page, section: string, text: string, time?: string) => {
  await page.getByLabel(`${section} entry text`).fill(text);
  if (time) await page.getByLabel(`${section} entry time`).fill(time);
  await page.getByRole('button', { name: `Add ${section} entry` }).click();
};

const openLists = async (page: Page) => {
  await nav(page, 'Intra-op').click();
  await page.getByRole('radio', { name: 'Lists', exact: true }).click();
};

test('REC1 entries can be added in Pre-op, Intra-op Lists and Post-op, and survive a reload', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Pre-op').click();
  await goToStep(page, 'Note');
  await expect(page.getByText('Do not enter names, hospital numbers or dates of birth.').first()).toBeVisible();
  await addEntry(page, 'Pre-op', 'Consent obtained', '07:45');
  await expect(page.getByText('Consent obtained')).toBeVisible();

  await openLists(page);
  await addEntry(page, 'Induction / airway', 'Induction started', '08:10');
  await addEntry(page, 'Events', 'Hypotension treated', '08:40');
  await expect(page.getByText('Induction started')).toBeVisible();

  await nav(page, 'Post-op').click();
  await addEntry(page, 'Post-op', 'To PACU', '10:05');
  await expect(page.getByText('To PACU')).toBeVisible();

  await page.reload();
  await nav(page, 'Pre-op').click();
  await goToStep(page, 'Note');
  await expect(page.getByText('Consent obtained')).toBeVisible();
  await openLists(page);
  await expect(page.getByText('Induction started')).toBeVisible();
  await expect(page.getByText('Hypotension treated')).toBeVisible();
  await nav(page, 'Post-op').click();
  await expect(page.getByText('To PACU')).toBeVisible();
});

test('REC2 an entry can be edited and deleted; whitespace cannot be added', async ({ page }) => {
  // Fix the browser clock at noon so the "more than 1 hour ahead means yesterday" rule cannot make the sort order depend on the time the test runs.
  await page.clock.setFixedTime(new Date(2026, 11, 4, 12, 0, 0));
  await page.goto('/');
  await openLists(page);
  const add = page.getByRole('button', { name: 'Add Events entry' });
  await expect(add).toBeDisabled();
  await page.getByLabel('Events entry text').fill('   ');
  await expect(add).toBeDisabled();

  await addEntry(page, 'Events', 'First event', '08:15');
  await addEntry(page, 'Events', 'Second event', '08:05');
  // Sorted by time: 08:05 before 08:15.
  const rows = page.getByRole('region', { name: 'Events' }).getByTestId('record-entry');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('08:05');
  await expect(rows.nth(0)).toContainText('Second event');

  // Editing the time re-sorts.
  await page.getByRole('button', { name: 'Edit entry at 08:05' }).click();
  await page.getByLabel('Edit entry time').fill('09:00');
  await page.getByRole('button', { name: 'Save entry' }).click();
  await expect(rows.nth(0)).toContainText('First event');
  await expect(rows.nth(1)).toContainText('09:00');

  // Editing to empty text keeps the old text.
  await page.getByRole('button', { name: 'Edit entry at 08:15' }).click();
  await page.getByLabel('Edit entry text').fill('  ');
  await expect(page.getByRole('button', { name: 'Save entry' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel edit' }).click();
  await expect(page.getByText('First event')).toBeVisible();

  await page.getByRole('button', { name: 'Delete entry at 09:00' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.getByText('Second event')).toHaveCount(0);
});

test('REC9 unsaved drafts are cleared by New case', async ({ page }) => {
  await page.goto('/');
  await openLists(page);
  await page.getByLabel('Events entry text').fill('Unsaved draft note');
  await page.getByLabel('Events entry time').fill('09:15');
  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await page.getByRole('button', { name: /new case/i }).click();
  await page.getByRole('radio', { name: 'Lists', exact: true }).click();
  await expect(page.getByLabel('Events entry text')).toHaveValue('');
  await expect(page.getByLabel('Events entry time')).toHaveValue('');
});
