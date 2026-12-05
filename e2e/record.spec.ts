import { expect, test, type Page } from '@playwright/test';
import { chooseBlock, openBlock, setPatient } from './_helpers';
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
  await page.getByRole('button', { name: 'Confirm delete entry at 09:00' }).click();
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

const stubClipboard = async (page: Page, mode: 'ok' | 'blocked') => {
  await page.addInitScript((m) => {
    (window as unknown as { __copied?: string }).__copied = undefined;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (t: string) => {
          if (m === 'blocked') throw new Error('blocked');
          (window as unknown as { __copied?: string }).__copied = t;
        },
      },
    });
    if (m === 'blocked') document.execCommand = () => false;
  }, mode);
};

test('REC3 Copy full record puts the whole record on the clipboard, from any panel', async ({ page }) => {
  await stubClipboard(page, 'ok');
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await page.getByRole('button', { name: 'Log injection' }).click();

  await page.getByRole('radio', { name: 'Lists', exact: true }).click();
  await addEntry(page, 'Induction / airway', 'Induction started', '08:10');
  // An unsaved draft is never part of the copied text: only store entries are.
  await page.getByLabel('Maintenance entry text').fill('UNSAVED DRAFT');
  // A different panel copies the same record (Review Focus 6).
  await nav(page, 'Post-op').click();
  await addEntry(page, 'Post-op', 'To PACU', '10:05');
  await page.getByRole('button', { name: 'Copy full record' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();

  const text = await page.evaluate(() => (window as unknown as { __copied?: string }).__copied ?? '');
  expect(text.startsWith('--- ANESTHESIA RECORD (identifiers must not be entered) ---')).toBe(true);
  expect(text).toContain('[PRE-OP]');
  expect(text).toContain('Anesthesia types: GA, Nerve block');
  // Bupivacaine 0.5% x 20 mL = 100 mg; plain limit min(2 x 70, 175) = 140 mg; 100/140 = 71 percent, at or above CAUTION_FRACTION 0.7, so the status is Caution.
  expect(text).toContain('Block: Interscalene (L): Bupivacaine 0.5% 20 mL = 100 mg');
  expect(text).toContain('Case local anesthetic: 71% of combined maximum (Caution)');
  expect(text).toContain('08:10  Induction started');
  expect(text).toContain('10:05  To PACU');
  expect(text).not.toContain('UNSAVED DRAFT');
  expect(text).toMatch(/Draft clinical data \S+\.$/);
});

test('REC4 a blocked clipboard shows the failure message instead of Copied', async ({ page }) => {
  await stubClipboard(page, 'blocked');
  await page.goto('/');
  await nav(page, 'Post-op').click();
  await page.getByRole('button', { name: 'Copy full record' }).click();
  await expect(page.getByText('Copy was blocked by the browser.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copied' })).toHaveCount(0);
  const manual = page.getByRole('textbox', { name: 'Record text to copy manually' });
  await expect(manual).toBeVisible();
  await expect(manual).toHaveAttribute('readonly', '');
  const value = await manual.inputValue();
  expect(value.startsWith('--- ANESTHESIA RECORD (identifiers must not be entered) ---')).toBe(true);
  expect(value).toContain('[POST-OP]');
});

const seed = async (page: Page, hoursAgo: number) => {
  await page.addInitScript((h) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const started = Date.now() - h * 60 * 60 * 1000;
    localStorage.setItem('anesthassist-record', JSON.stringify({
      state: { startedAtMs: started, entries: [{ id: 'rec-seed', section: 'events', atMs: started, text: 'Seeded event' }] },
      version: 1,
    }));
  }, hoursAgo);
};

test('REC5 New case empties the record', async ({ page }) => {
  await page.goto('/');
  await openLists(page);
  await addEntry(page, 'Events', 'Will be cleared', '08:00');
  await expect(page.getByText('Will be cleared')).toBeVisible();
  // The New case button lives in the patient header, which is only shown on the Dosing, Airway and Vent views.
  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await page.getByRole('button', { name: /new case/i }).click();
  await openLists(page);
  await expect(page.getByText('Will be cleared')).toHaveCount(0);
  await page.reload();
  await openLists(page);
  await expect(page.getByText('Will be cleared')).toHaveCount(0);
});

test('REC6 a 25 hour old record is gone after reload, a 23 hour old one is kept', async ({ browser }) => {
  for (const [hours, kept] of [[25, false], [23, true]] as const) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await seed(page, hours);
    await page.goto('/');
    await openLists(page);
    await expect(page.getByText('Seeded event')).toHaveCount(kept ? 1 : 0);
    await ctx.close();
  }
});

test('REC7 at 320 px there is no horizontal scroll with long words, in all three panels and both themes', async ({ browser }) => {
  for (const scheme of ['dark', 'light'] as const) {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto('/');
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    const word = 'w'.repeat(200);

    await nav(page, 'Pre-op').click();
    await goToStep(page, 'Note');
    await addEntry(page, 'Pre-op', word, '07:00');
    expect(await noScroll(), `${scheme} Pre-op`).toBe(true);
    // The app root clips horizontal overflow, so document.scrollWidth alone cannot see a long word
    // spilling out of its box: check the entry text itself stays inside its container.
    const noEntryOverflow = async (section: 'Pre-op' | 'Events' | 'Post-op') => {
      const p = page.getByRole('region', { name: section }).getByTestId('record-entry').last().locator('p');
      expect(await p.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), `${scheme} ${section} entry text`).toBe(true);
    };
    await noEntryOverflow('Pre-op');

    await openLists(page);
    await addEntry(page, 'Events', word, '08:00');
    expect(await noScroll(), `${scheme} Lists`).toBe(true);
    await noEntryOverflow('Events');

    await nav(page, 'Post-op').click();
    await addEntry(page, 'Post-op', word, '10:00');
    expect(await noScroll(), `${scheme} Post-op`).toBe(true);
    await noEntryOverflow('Post-op');
    await ctx.close();
  }
});

test('REC8 controls are at least 48 px tall', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Post-op').click();
  await page.getByLabel('Post-op entry text').fill('x');
  for (const loc of [
    page.getByLabel('Post-op entry text'),
    page.getByLabel('Post-op entry time'),
    page.getByRole('button', { name: 'Add Post-op entry' }),
    page.getByRole('button', { name: 'Copy full record' }),
  ]) {
    const box = await loc.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
  }
});

test('REC10 Delete asks first: Keep leaves the entry, Yes, delete removes it, at 320 px', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await nav(page, 'Post-op').click();
  await addEntry(page, 'Post-op', 'To PACU', '10:05');
  const rows = page.getByRole('region', { name: 'Post-op' }).getByTestId('record-entry');
  await expect(rows).toHaveCount(1);

  // Delete only asks: the entry is still there and Edit / Delete are replaced by the question.
  await page.getByRole('button', { name: 'Delete entry at 10:05' }).click();
  await expect(page.getByText('Delete this entry?')).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Edit entry at 10:05' })).toHaveCount(0);

  // The confirm buttons are real touch targets and stay inside the 320 px screen.
  for (const name of ['Confirm delete entry at 10:05', 'Keep entry at 10:05']) {
    const box = await page.getByRole('button', { name }).boundingBox();
    expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(48);
    expect((box?.x ?? 0) + (box?.width ?? 0), name).toBeLessThanOrEqual(320);
  }

  // Keep brings the normal buttons back and the entry is untouched.
  await page.getByRole('button', { name: 'Keep entry at 10:05' }).click();
  await expect(page.getByText('Delete this entry?')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit entry at 10:05' })).toBeVisible();
  await expect(page.getByText('To PACU')).toBeVisible();

  // Ask again and confirm: the entry is gone, including after a reload.
  await page.getByRole('button', { name: 'Delete entry at 10:05' }).click();
  await page.getByRole('button', { name: 'Confirm delete entry at 10:05' }).click();
  await expect(rows).toHaveCount(0);
  await page.reload();
  await nav(page, 'Post-op').click();
  await expect(page.getByText('To PACU')).toHaveCount(0);
  await ctx.close();
});

test('REC11 damaged saved record data does not break the app: valid entries stay, damaged ones are dropped', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const now = Date.now();
    localStorage.setItem('anesthassist-record', JSON.stringify({
      state: {
        startedAtMs: now - 60 * 60 * 1000,
        entries: [
          { id: 'rec-ok', section: 'events', atMs: now - 30 * 60 * 1000, text: 'Valid event' },
          null,
          { id: 'rec-bad', section: 'nowhere', atMs: now, text: 'Bad section' },
          { id: 'rec-bad2', section: 'events', text: 'No time' },
        ],
      },
      version: 1,
    }));
  });
  await page.goto('/');
  await openLists(page);
  await expect(page.getByText('Valid event')).toBeVisible();
  await expect(page.getByText('Bad section')).toHaveCount(0);
  await expect(page.getByText('No time')).toHaveCount(0);
  // The record is still usable.
  await addEntry(page, 'Events', 'Added after load', '12:00');
  await expect(page.getByText('Added after load')).toBeVisible();
  expect(errors).toEqual([]);
});
