import { expect, test } from '@playwright/test';
import { goToStep } from './_steps';
import { chooseBlock, keypad, openBlock, openNeuraxial, setPatient } from './_helpers';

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
  await expect(page.getByRole('button', { name: /^Last step$/ })).toBeDisabled();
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

const dosing = async (page: import('@playwright/test').Page) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await page.getByRole('button', { name: /^Age/ }).click();
  const dlg = page.getByRole('dialog');
  for (const d of ['4', '0']) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
};

test('D1 Dosing is one step per category in case order plus Other references', async ({ page }) => {
  await dosing(page);
  const labels = ['Pre-induction', 'Induction / Sedation', 'Opioids / Analgesia', 'Neuromuscular blockers', 'Reversal', 'Pressors / Inotropes / Antihypertensives', 'PONV / Postoperative', 'Local anesthetics'];
  await expect(page.getByRole('heading', { name: labels[0], level: 2 })).toBeVisible();
  for (let i = 1; i < labels.length; i++) {
    await page.getByRole('button', { name: /›$/ }).click();
    await expect(page.getByRole('heading', { name: labels[i], level: 2 })).toBeVisible();
  }
});

test('D2 searching shows all matching cards without the step frame; clearing returns to the same step', async ({ page }) => {
  await dosing(page);
  await goToStep(page, 'Opioids / Analgesia');
  await page.getByLabel('Search drugs').fill('propofol');
  await expect(page.getByRole('list', { name: 'Dosing steps' })).toHaveCount(0);
  await expect(page.getByText('Propofol').first()).toBeVisible();
  await page.getByLabel('Search drugs').fill('');
  await expect(page.getByRole('heading', { name: 'Opioids / Analgesia', level: 2 })).toBeVisible();
});

test('D3 a situation list has a Back to all steps button that keeps the step', async ({ page }) => {
  await dosing(page);
  await goToStep(page, 'Reversal');
  await page.getByRole('group', { name: 'Dosing situations' }).getByRole('button').nth(1).click();
  await expect(page.getByRole('button', { name: 'Back to all steps' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to all steps' }).click();
  await expect(page.getByRole('heading', { name: 'Reversal', level: 2 })).toBeVisible();
});

test('D4 320 px: every Dosing progress segment is at least 48x48, no page horizontal scroll, and active segment scrolls into view', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await dosing(page);
  const segments = page.getByRole('button', { name: /^Step \d+: / });
  const count = await segments.count();
  expect(count).toBeGreaterThanOrEqual(9);
  for (let i = 0; i < count; i++) {
    const box = await segments.nth(i).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(48);
    expect(box!.height).toBeGreaterThanOrEqual(48);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const next = page.getByRole('button', { name: /›$/ });
  for (let i = 0; i < 8; i++) await next.click();
  const last = segments.last();
  await expect(last).toHaveAttribute('aria-current', 'step');
  const lastBox = await last.boundingBox();
  expect(lastBox).not.toBeNull();
  expect(lastBox!.x).toBeGreaterThanOrEqual(0);
  expect(lastBox!.x + lastBox!.width).toBeLessThanOrEqual(320);
});

test('D5 New case returns Dosing to Pre-induction', async ({ page }) => {
  await dosing(page);
  await goToStep(page, 'Reversal');
  await expect(page.getByRole('heading', { name: 'Reversal', level: 2 })).toBeVisible();
  await page.getByRole('button', { name: /new case/i }).click();
  await page.getByRole('button', { name: /^Age/ }).click();
  const dlg = page.getByRole('dialog');
  for (const d of ['4', '0']) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pre-induction', level: 2 })).toBeVisible();
});

test('D6 the systemic lidocaine reference sits under Opioids / Analgesia, not Local anesthetics', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await goToStep(page, 'Opioids / Analgesia');
  await expect(page.getByText('Lidocaine (Systemic / Antiarrhythmic)').first()).toBeVisible();
  await goToStep(page, 'Local anesthetics');
  await expect(page.getByText('Lidocaine (Systemic / Antiarrhythmic)')).toHaveCount(0);
});

// ---- Task 6: Neuraxial and Block as guided steps ----

test('BS1 Block: Dose without a block shows a prompt that jumps back to Prepare and logging is unavailable', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await goToStep(page, 'Dose');
  await expect(page.getByText('Choose a block and confirm the site and side on Prepare before dosing.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log injection' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Go to Prepare' }).click();
  await expect(page.getByRole('heading', { name: 'Prepare', level: 2 })).toBeVisible();
});

test('BS2 Block: side, confirmation and block survive Prepare to Dose and back', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await expect(page.getByText('Interscalene · Left · confirmed', { exact: false }).first()).toBeVisible();
  await goToStep(page, 'Prepare');
  await expect(page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' })).toBeChecked();
});

test('BS3 the case local anesthetic total is visible on all four Block steps', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  for (const t of ['Prepare', 'Dose', 'Monitor', 'Complications']) {
    await goToStep(page, t);
    await expect(page.getByText(/^Case local anesthetic: /)).toBeVisible();
  }
});

test('BS4 Neuraxial: regimens on Prepare, log form on Dose, block-height tracker on Monitor', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await expect(page.getByRole('region', { name: 'Regimens' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Block height' })).toHaveCount(0);
  await goToStep(page, 'Dose');
  await expect(page.getByRole('radiogroup', { name: 'Log agent' })).toBeVisible();
  await goToStep(page, 'Monitor');
  await expect(page.getByRole('region', { name: 'Block height' })).toBeVisible();
});

test('T1 a running technique timer keeps alerting after switching to another step of the same technique', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __oscStarts?: number; AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    w.__oscStarts = 0;
    const Ctx = w.AudioContext || w.webkitAudioContext;
    if (!Ctx) return;
    const createOscillator = Ctx.prototype.createOscillator;
    Ctx.prototype.createOscillator = function (this: AudioContext) {
      const osc = createOscillator.call(this);
      const start = osc.start.bind(osc);
      osc.start = (...args: Parameters<OscillatorNode['start']>) => {
        w.__oscStarts = (w.__oscStarts ?? 0) + 1;
        return start(...args);
      };
      return osc;
    };
  });
  await page.clock.install();
  await page.goto('/');
  await openNeuraxial(page);
  await goToStep(page, 'Monitor');
  const bpTimer = page.locator('div.rounded-2xl').filter({ hasText: 'BP check reminder' });
  await bpTimer.getByRole('button', { name: '2 min', exact: true }).click();
  await bpTimer.getByRole('button', { name: 'Start', exact: true }).click();
  await goToStep(page, 'Dose');
  await page.clock.fastForward(120_000);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __oscStarts?: number }).__oscStarts)).toBe(2);
});

test('BS5 Block: Dose header shows side not chosen without bilateral when no side is picked', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await goToStep(page, 'Dose');
  await expect(page.getByText('Interscalene · side not chosen', { exact: false }).first()).toBeVisible();
  expect(await page.locator('body').innerText()).not.toMatch(/bilateral/i);
});

test('BS6 Neuraxial: Volume entered on Dose survives switching to Monitor and back', async ({ page }) => {
  await page.goto('/');
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await goToStep(page, 'Dose');
  await keypad(page, /^Enter Volume$/, '7');
  await expect(page.getByRole('button', { name: 'Enter Volume' })).toContainText('7');
  await goToStep(page, 'Monitor');
  await goToStep(page, 'Dose');
  await expect(page.getByRole('button', { name: 'Enter Volume' })).toContainText('7');
});


test('BS7 progress segments are at least 8 px apart', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await keypad(page, /^Age/, '40');
  const boxes = await page.getByRole('list', { name: 'Dosing steps' }).getByRole('button', { name: /^Step \d+:/ }).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { left: r.left, right: r.right, w: r.width, h: r.height };
    }),
  );
  expect(boxes.length).toBeGreaterThan(1);
  for (const b of boxes) {
    expect(b.w).toBeGreaterThanOrEqual(48);
    expect(b.h).toBeGreaterThanOrEqual(48);
  }
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].left - boxes[i - 1].right).toBeGreaterThanOrEqual(8);
  await ctx.close();
});

test('P4 a medication class lists only the drugs picked for the patient, in the card and the note', async ({ page }) => {
  await openPreop(page);
  await goToStep(page, 'Medications');
  const drugClass = 'Antiplatelet drugs: spinal, epidural or deep block (ASRA)';
  await page.getByText(drugClass).first().click();
  const picker = page.getByRole('group', { name: `Drugs taken: ${drugClass}` });
  await expect(page.getByText('Choose the drugs above to see their instructions.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ticagrelor', level: 4 })).toHaveCount(0);
  await picker.getByRole('button', { name: 'Ticagrelor' }).click();
  await expect(page.getByRole('heading', { name: 'Ticagrelor', level: 4 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cilostazol', level: 4 })).toHaveCount(0);
  await picker.getByRole('button', { name: 'Cilostazol' }).click();
  await expect(page.getByRole('heading', { name: 'Cilostazol', level: 4 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ticagrelor', level: 4 })).toBeVisible();
  await goToStep(page, 'Note');
  const note = page.locator('pre').first();
  await expect(note).toContainText('Ticagrelor:');
  await expect(note).toContainText('Cilostazol:');
  await expect(note).not.toContainText('Cangrelor:');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await page.getByRole('button', { name: /new case/i }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Pre-op' }).click();
  await goToStep(page, 'Medications');
  await page.getByText(drugClass).first().click();
  await expect(picker.getByRole('button', { name: 'Ticagrelor' })).toHaveAttribute('aria-pressed', 'false');
});
