import type { Page } from '@playwright/test';

/** Jump to a step by its title using the progress bar (works on Pre-op, Dosing and every technique view). */
export const goToStep = async (page: Page, title: string): Promise<void> => {
  await page.getByRole('button', { name: new RegExp(`^Step \\d+: ${title.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')}$`) }).click();
};
