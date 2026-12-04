import { expect, test } from '@playwright/test';
import { keypad, openNeuraxial } from './_helpers';

test('Y1 no horizontal scroll at 320 px on Pre-op, Dosing and a technique, in both themes', async ({ browser }) => {
  for (const scheme of ['dark', 'light'] as const) {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto('/');

    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Pre-op' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${scheme} Pre-op`).toBe(true);

    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
    await page.getByRole('radio', { name: 'Dosing' }).click();
    await keypad(page, /^Age/, '40');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${scheme} Dosing`).toBe(true);

    await openNeuraxial(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${scheme} Neuraxial`).toBe(true);
    await ctx.close();
  }
});

test('Y2 bundled Geist Variable and Geist Mono Variable @font-face fonts load', async ({ page }) => {
  // Vite dev server does not serve the PWA service worker offline, so assert the @font-face rules exist and are loaded.
  await page.goto('/');
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].map((f) => ({ family: f.family, status: f.status }));
  });
  expect(fonts.some((f) => /Geist Variable/.test(f.family) && f.status === 'loaded')).toBe(true);
  expect(fonts.some((f) => /Geist Mono Variable/.test(f.family) && f.status === 'loaded')).toBe(true);
});

test('Y3 SOS stays dark when the app is light', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'light' });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'SOS' }).click();
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector('[role="dialog"]') ?? document.body).backgroundColor);
  const [r, g, b] = (bg.match(/\d+/g) ?? ['255', '255', '255']).map(Number);
  expect(r + g + b).toBeLessThan(150);
  await ctx.close();
});

test('Y4 a long step title does not overflow at 320 px', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await keypad(page, /^Age/, '40');
  await page.getByRole('button', { name: /^Step \d+: Pressors/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await ctx.close();
});

test('Y5 Appearance setting switches Dark, Light and System themes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const group = page.getByRole('radiogroup', { name: 'Color theme' });
  await group.getByRole('radio', { name: 'Dark', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await group.getByRole('radio', { name: 'Light', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
  await group.getByRole('radio', { name: 'System', exact: true }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
});
