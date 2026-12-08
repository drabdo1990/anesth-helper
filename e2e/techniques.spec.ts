import { expect, test, type Page } from '@playwright/test';
import { goToStep } from './_steps';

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
  const stepButtons = page.getByRole('button', { name: /^Step \d+: / });
  await expect(stepButtons).toHaveCount(4);
  for (const [i, t] of ['Prepare', 'Dose', 'Monitor', 'Complications'].entries()) {
    await expect(stepButtons.nth(i)).toHaveAttribute('aria-label', `Step ${i + 1}: ${t}`);
  }
  await page.getByRole('button', { name: 'Step 4: Complications' }).click();
  await expect(page.getByRole('button', { name: 'Open LAST crisis steps' })).toBeVisible();
});

// ---- Task 7: neuraxial panel ----

const keypad = async (page: Page, open: string | RegExp, digits: string) => {
  await page.getByRole('button', { name: open }).first().click();
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Clear', exact: true }).click();
  for (const d of digits) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
  await expect(dlg).toBeHidden();
};

/** Keypad for one specific stepper when several share the same accessible name. */
const keypadOn = async (page: Page, button: ReturnType<Page['getByRole']>, digits: string) => {
  await button.click();
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Clear', exact: true }).click();
  for (const d of digits) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
  await expect(dlg).toBeHidden();
};

const setPatient = async (page: Page, p: { kg: string; cm: string; sex: 'Male' | 'Female'; age?: string }) => {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await keypad(page, /^Enter Actual weight/, p.kg);
  await keypad(page, /^Enter Height/, p.cm);
  await page.getByRole('radio', { name: p.sex, exact: true }).click();
  // BiometricHeader collapses in a post-paint useEffect once weight, height, and sex are set; wait for it so Age does not move mid-click.
  await expect(page.getByRole('button', { name: /Patient parameters/ })).toHaveAttribute('aria-expanded', 'false');
  if (p.age) await keypad(page, /^Age/, p.age);
};

const openNeuraxial = async (page: Page) => {
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
};

/** The patient header collapses once weight, height and sex are set; expand it before re-entering a weight. */
const expandPatient = async (page: Page) => {
  const toggle = page.getByRole('button', { name: /Patient parameters/ });
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
};

test('N1 adult neuraxial: regimens shown unscaled, logging a spinal updates the case LA total', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await expect(page.getByText(/Reference for a 70 kg adult/)).toBeVisible();
  await goToStep(page, 'Dose');

  // 0.5% bupivacaine 3 mL = 0.5 x 10 mg/mL x 3 mL = 15 mg.
  // Adult bupivacaine plain maximum for 70 kg = min(2 mg/kg x 70 = 140 mg, 175 mg absolute) = 140 mg.
  // Room before = 140 mg; 140 mg / 5 mg/mL = 28 mL.
  // Fraction after logging = 15 / 140 = 0.1071 -> 11%.
  // Room after = 140 - 15 = 125 mg.
  const route = page.getByRole('radiogroup', { name: 'Injection route' });
  await route.getByRole('radio', { name: 'Spinal', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await keypad(page, /^Enter Volume/, '3');

  await expect(page.getByText('Room left before combined maximum: 140 mg ≈ 28 mL at 0.5%')).toBeVisible();
  await page.getByRole('button', { name: 'Log injection' }).click();

  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();
  await expect(page.getByText('Room left before combined maximum: 125 mg ≈ 25 mL at 0.5%')).toBeVisible();
});

test('N2 pediatric caudal: volume = mL/kg x weight from the cited regimen', async ({ page }) => {
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openNeuraxial(page);
  await page.getByRole('radiogroup', { name: 'Neuraxial technique' }).getByRole('radio', { name: 'Caudal', exact: true }).click();

  // App pediatric bupivacaine maximum = 2 mg/kg x 20 kg = 40 mg (absolute 175 mg not binding).
  // Sacral 0.5 mL/kg x 20 kg = 10 mL; 10 mL x 2.5 mg/mL (0.25%) = 25 mg <= 40 mg -> no tag.
  // Lumbar 1 mL/kg x 20 kg = 20 mL; 20 mL x 2.5 mg/mL = 50 mg > 40 mg -> red tag.
  const sacral = page.getByRole('region', { name: /caudal sacral/ });
  await expect(sacral.getByText('At 20.0 kg: 10.0 mL (25.0 mg)')).toBeVisible();
  await expect(sacral.getByText(/Above this app's pediatric maximum/)).toHaveCount(0);

  const lumbar = page.getByRole('region', { name: /caudal lumbar/ });
  await expect(lumbar.getByText('At 20.0 kg: 20.0 mL (50.0 mg)')).toBeVisible();
  await expect(lumbar.getByText("Above this app's pediatric maximum (40 mg)")).toBeVisible();
});

test('N3 block-height tracker: rising level above target shows the warning', async ({ page }) => {
  await openNeuraxial(page);
  await goToStep(page, 'Monitor');
  await page.getByLabel('Target level').selectOption('target-cesarean');
  const picker = page.getByRole('group', { name: 'Sensory level' });
  await picker.getByRole('button', { name: 'Select T10' }).click();
  await page.getByRole('button', { name: 'Record level' }).click();
  await picker.getByRole('button', { name: 'Select T2' }).click();
  await page.getByRole('button', { name: 'Record level' }).click();

  const blockHeight = page.getByRole('region', { name: 'Block height' });
  await expect(blockHeight.getByText('Rising', { exact: true })).toBeVisible();
  await expect(blockHeight.getByText('Level above target')).toBeVisible();
  await page.getByRole('button', { name: 'Undo last reading' }).click();
  await expect(blockHeight.getByText('Level above target')).toHaveCount(0);
});

test('N4 no sourced maximum and over-room warnings in the log form', async ({ page }) => {
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openNeuraxial(page);
  await goToStep(page, 'Dose');

  // Ropivacaine has no pediatric figure with epinephrine in LOCAL_ANESTHETICS -> no sourced maximum.
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Ropivacaine', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Contains epinephrine' }).check();
  await expect(page.getByText('No sourced maximum for this agent in this population: this entry will NOT be counted in the case total.')).toBeVisible();

  // Bupivacaine: room = 40 mg (nothing logged). 0.25% x 10 mg/mL x 20 mL = 50 mg > 40 mg.
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.25%/ }).click();
  await keypad(page, /^Enter Volume/, '20');
  await expect(page.getByText('Planned dose exceeds the remaining combined maximum (room 40 mg)')).toBeVisible();
});

test('N5 no weight entered: regimens still show and nothing crashes', async ({ page }) => {
  await openNeuraxial(page);
  await expect(page.getByText(/Reference for a 70 kg adult/)).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Neuraxial technique' }).getByRole('radio', { name: 'Spinal', exact: true })).toBeVisible();

  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Pediatric', exact: true }).click();
  await expect(page.getByText('Enter actual weight to calculate').first()).toBeVisible();
  const pedsSpinal = page.getByRole('region', { name: 'Bupivacaine 0.5% (spinal) (0–5 kg)' });
  await expect(pedsSpinal.getByText('0.5% · 0.5 mg/kg · 0.1 mL/kg', { exact: true })).toBeVisible();
  await expect(pedsSpinal.getByText('Enter actual weight to calculate', { exact: true })).toBeVisible();
});

test('N6 Caudal appears only in pediatric mode', async ({ page }) => {
  await openNeuraxial(page);
  const technique = page.getByRole('radiogroup', { name: 'Neuraxial technique' });
  await expect(technique.getByRole('radio', { name: 'Caudal', exact: true })).toHaveCount(0);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Pediatric', exact: true }).click();
  await expect(technique.getByRole('radio', { name: 'Caudal', exact: true })).toBeVisible();
});

test('N7 New case clears readings and logged entries', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await keypad(page, /^Enter Volume/, '3');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();
  await goToStep(page, 'Monitor');
  await page.getByRole('group', { name: 'Sensory level' }).getByRole('button', { name: 'Select T10' }).click();
  await page.getByRole('button', { name: 'Record level' }).click();
  await expect(page.getByRole('list', { name: 'Readings' }).getByText('T10')).toBeVisible();

  await page.getByRole('button', { name: /new case/i }).click();
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await goToStep(page, 'Monitor');
  await expect(page.getByText('No readings yet')).toBeVisible();
  await expect(page.getByText('Case local anesthetic: 0% of combined maximum')).toBeVisible();
});

// ---- Fix A: pediatric weight bands, safety population, cited volume ceilings ----

test('A1 pediatric spinal bupivacaine cards only compute inside their Miller weight band', async ({ page }) => {
  // 20 kg: >15 kg band only. mg = 0.3 mg/kg x 20 = 6.0; mL = 0.06 mL/kg x 20 = 1.2.
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openNeuraxial(page);
  const band = (b: string) => page.getByRole('region', { name: new RegExp(`\\(${b}\\)`) });
  await expect(band('>15 kg').getByText('At 20.0 kg: 1.2 mL (6.00 mg)')).toBeVisible();
  await expect(band('0–5 kg').getByText('Not for this weight (band 0–5 kg)')).toBeVisible();
  await expect(band('5–15 kg').getByText('Not for this weight (band 5–15 kg)')).toBeVisible();
});

test('A1 12 kg uses the 5-15 kg band: 0.4 x 12 = 4.8 mg, 0.08 x 12 = 0.96 mL', async ({ page }) => {
  await setPatient(page, { kg: '12', cm: '90', sex: 'Male', age: '3' });
  await openNeuraxial(page);
  const band = (b: string) => page.getByRole('region', { name: new RegExp(`\\(${b}\\)`) });
  await expect(band('5–15 kg').getByText('At 12.0 kg: 0.96 mL (4.80 mg)')).toBeVisible();
  await expect(band('0–5 kg').getByText('Not for this weight (band 0–5 kg)')).toBeVisible();
  await expect(band('>15 kg').getByText('Not for this weight (band >15 kg)')).toBeVisible();
});

test('A1 boundaries: exactly 5 kg stays in 0-5 (2.5 mg, 0.5 mL); exactly 15 kg in 5-15 (6.0 mg, 1.2 mL)', async ({ page }) => {
  // 5 kg: 0.5 mg/kg x 5 = 2.5 mg; 0.1 mL/kg x 5 = 0.5 mL.
  await setPatient(page, { kg: '5', cm: '60', sex: 'Male', age: '1' });
  await openNeuraxial(page);
  const band = (b: string) => page.getByRole('region', { name: new RegExp(`\\(${b}\\)`) });
  await expect(band('0–5 kg').getByText('At 5.0 kg: 0.50 mL (2.50 mg)')).toBeVisible();
  await expect(band('5–15 kg').getByText('Not for this weight (band 5–15 kg)')).toBeVisible();

  // 15 kg: 0.4 mg/kg x 15 = 6.0 mg; 0.08 mL/kg x 15 = 1.2 mL.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await expandPatient(page);
  await keypad(page, /^Enter Actual weight/, '15');
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await expect(band('5–15 kg').getByText('At 15.0 kg: 1.2 mL (6.00 mg)')).toBeVisible();
  await expect(band('0–5 kg').getByText('Not for this weight (band 0–5 kg)')).toBeVisible();
});

test('A3 safety limits follow the entered age: adult view, 20 kg child, room stays 40 mg', async ({ page }) => {
  // 20 kg age 5 -> pediatric limits: bupivacaine min(2 x 20 = 40, 100) = 40 mg.
  // 0.5% x 10 mL = 50 mg > 40 mg, even though the Adult view is displayed.
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openNeuraxial(page);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Adult', exact: true }).click();
  await expect(page.getByText('Showing the Adult view; local anesthetic limits use pediatric values from the entered age.').first()).toBeVisible();
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await keypad(page, /^Enter Volume/, '10');
  await expect(page.getByText('Planned dose exceeds the remaining combined maximum (room 40 mg)')).toBeVisible();

  // Lidocaine 0.5% (5 mg/mL) separates pediatric from adult at 20 kg:
  // Pediatric plain max = min(5 mg/kg x 20 = 100, 200 abs) = 100 mg -> 100 / 5 = 20 mL.
  // (Bug using adult view would give min(4.5 x 20 = 90, 300 abs) = 90 mg -> 18 mL.)
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Lidocaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await expect(page.getByText('Room left before combined maximum: 100 mg ≈ 20 mL at 0.5%')).toBeVisible();
});

test('A3a no age entered: pediatric view still uses adult limits and warns', async ({ page }) => {
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male' });
  await openNeuraxial(page);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Pediatric', exact: true }).click();
  await expect(page.getByText('Age not entered: local anesthetic limits use adult values. Enter age.').first()).toBeVisible();
  await goToStep(page, 'Dose');
  // Adult lidocaine 20 kg: min(4.5 x 20 = 90, 300) = 90 mg; 90 / 5 mg/mL (0.5%) = 18 mL.
  await expect(page.getByText('Room left before combined maximum: 90 mg ≈ 18 mL at 0.5%')).toBeVisible();
});

test('A3b 60 kg adolescent in Adult view still uses pediatric bupivacaine absolute cap (100 mg)', async ({ page }) => {
  // 60 kg age 15 (<18 -> pediatric by defaultPopulation):
  // Pediatric bupivacaine plain max = min(2 mg/kg x 60 = 120, 100 abs) = 100 mg -> 100 / 5 (0.5%) = 20 mL.
  // (Bug using adult view would give min(2 x 60 = 120, 175 abs) = 120 mg -> 24 mL.)
  await setPatient(page, { kg: '60', cm: '165', sex: 'Male', age: '15' });
  await openNeuraxial(page);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Adult', exact: true }).click();
  await expect(
    page.getByText('Showing the Adult view; local anesthetic limits use pediatric values from the entered age.'),
  ).toHaveCount(1);
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await expect(page.getByText('Room left before combined maximum: 100 mg ≈ 20 mL at 0.5%')).toBeVisible();
});

test('A5 cited volume ceiling: ropivacaine caudal 40 kg = 20.0-50.0 mL, tagged', async ({ page }) => {
  // 0.5 mL/kg x 40 = 20.0; 1.25 mL/kg x 40 = 50.0; 50 > 20 -> tag.
  await setPatient(page, { kg: '40', cm: '140', sex: 'Male', age: '10' });
  await openNeuraxial(page);
  await page.getByRole('radiogroup', { name: 'Neuraxial technique' }).getByRole('radio', { name: 'Caudal', exact: true }).click();
  const card = page.getByRole('region', { name: /Ropivacaine 0.2% .* caudal single-shot/ });
  await expect(card.getByText('At 40.0 kg: 20.0–50.0 mL')).toBeVisible();
  await expect(card.getByText('Above the cited maximum volume (20 mL)')).toBeVisible();

  // 20 kg: 0.5 x 20 = 10.0; 1.25 x 20 = 25.0 > 20 -> tag.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await expandPatient(page);
  await keypad(page, /^Enter Actual weight/, '20');
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Neuraxial technique' }).getByRole('radio', { name: 'Caudal', exact: true }).click();
  await expect(card.getByText('At 20.0 kg: 10.0–25.0 mL')).toBeVisible();
  await expect(card.getByText('Above the cited maximum volume (20 mL)')).toBeVisible();
});

test('A6 diluted thoracolumbar caudal shows mL only and no mg tag', async ({ page }) => {
  // 1.25 mL/kg x 20 = 25.0 mL; the diluted strength is not fixed, so mg is not shown.
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openNeuraxial(page);
  await page.getByRole('radiogroup', { name: 'Neuraxial technique' }).getByRole('radio', { name: 'Caudal', exact: true }).click();
  const card = page.getByRole('region', { name: /thoracolumbar/ });
  await expect(card.getByText('At 20.0 kg: 25.0 mL')).toBeVisible();
  await expect(card.getByText('Concentration varies (diluted): mg not calculated')).toBeVisible();
  await expect(card.getByText(/Above this app's pediatric maximum/)).toHaveCount(0);
});

// ---- Fix B: timer alerts across views, one banner, two-decimal pediatric volumes ----

test('B2 a running technique timer keeps alerting while another view is open, without a duplicate timer', async ({ page }) => {
  // Observe the real Web Audio path: playCycleAlertGong creates two oscillators per gong, so counting
  // OscillatorNode.start calls counts gongs (one gong = 2 starts). Production code is unchanged.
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

  // Leave the view: the hidden timer must keep the 2-minute alert alive.
  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await page.clock.fastForward(120_000);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __oscStarts?: number }).__oscStarts)).toBe(2);
  // A second interval still fires while away (4 oscillator starts = two gongs).
  await page.clock.fastForward(120_000);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __oscStarts?: number }).__oscStarts)).toBe(4);

  // Back in the view: the chosen interval survives and exactly one Timer instance is mounted.
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await goToStep(page, 'Monitor');
  await expect(bpTimer.getByRole('button', { name: '2 min', exact: true })).toHaveClass(/bg-cyan-500/);
  await expect(page.getByText('BP check reminder', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(1);
});

test('B7 unticking a type stops its hidden timers so re-ticking starts at 00:00', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await openNeuraxial(page);
  await goToStep(page, 'Monitor');

  const bpTimer = page.locator('div.rounded-2xl').filter({ hasText: 'BP check reminder' });
  await bpTimer.getByRole('button', { name: '2 min', exact: true }).click();
  await bpTimer.getByRole('button', { name: 'Start', exact: true }).click();

  // Untick Neuraxial: the view falls back to Dosing and the timer must stop, not keep counting unseen.
  await chip(page, 'Neuraxial').click();
  await page.clock.fastForward(65_000);
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await goToStep(page, 'Monitor');

  const freshTimer = page.locator('div.rounded-2xl').filter({ hasText: 'BP check reminder' });
  await expect(freshTimer.getByText('00:00', { exact: true })).toBeVisible();
  await expect(freshTimer.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await expect(freshTimer.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(0);
});

test('B4 the age/limit banner is shown once on the neuraxial view', async ({ page }) => {
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openNeuraxial(page);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Adult', exact: true }).click();
  await expect(
    page.getByText('Showing the Adult view; local anesthetic limits use pediatric values from the entered age.'),
  ).toHaveCount(1);
});

test('B5 small pediatric volumes use two decimals on the regimen cards', async ({ page }) => {
  // 3.5 kg, 0-5 kg band: 0.1 mL/kg x 3.5 = 0.35 mL; 0.5 mg/kg x 3.5 = 1.75 mg.
  await setPatient(page, { kg: '3.5', cm: '55', sex: 'Male', age: '0.5' });
  await openNeuraxial(page);
  const band = (b: string) => page.getByRole('region', { name: new RegExp(`\\(${b}\\)`) });
  await expect(band('0–5 kg').getByText('At 3.5 kg: 0.35 mL (1.75 mg)')).toBeVisible();

  // 12 kg, 5-15 kg band: 0.08 x 12 = 0.96 mL; 0.4 x 12 = 4.8 mg -> 4.80 mg.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await expandPatient(page);
  await keypad(page, /^Enter Actual weight/, '12');
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await expect(band('5–15 kg').getByText('At 12.0 kg: 0.96 mL (4.80 mg)')).toBeVisible();
});

// ---- Task 9: block panel ----

const openBlock = async (page: Page) => {
  await chip(page, 'Nerve block').click();
  await page.getByRole('radio', { name: 'Block', exact: true }).click();
};

const chooseBlock = async (page: Page, region: string, block: string) => {
  await page.getByRole('radiogroup', { name: 'Block region' }).getByRole('radio', { name: region, exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Block' }).getByRole('radio', { name: block, exact: true }).click();
};

test('K1 adult interscalene: cited volume, side + confirmation gate, suggested volume and LA log', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await expect(page.getByText('Cited volume: 20–30 mL')).toBeVisible();
  // The block form has no route chooser (routes prop omitted).
  await expect(page.getByRole('radiogroup', { name: 'Injection route' })).toHaveCount(0);

  await goToStep(page, 'Dose');
  const logButton = page.getByRole('button', { name: 'Log injection' });
  // Low end of 20-30 mL.
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();
  await expect(page.getByRole('button', { name: 'Enter Volume' })).toContainText('20.0');

  await expect(logButton).toBeDisabled();
  await expect(page.getByText('Choose a side and confirm the site and side before logging.')).toBeVisible();

  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeDisabled();
  await goToStep(page, 'Prepare');
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeEnabled();

  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await logButton.click();

  // 0.5% x 20 mL = 100 mg; logging clears the confirmation so a second injection needs a fresh tick.
  await goToStep(page, 'Prepare');
  await expect(page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' })).not.toBeChecked();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeDisabled();

  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await goToStep(page, 'Local anesthetics');
  await expect(page.getByText('Block: Interscalene (L)', { exact: true })).toBeVisible();
});

test('K2 child 40 kg interscalene uses the 40 kg weight-band row: 22.5 mL', async ({ page }) => {
  await setPatient(page, { kg: '40', cm: '140', sex: 'Male', age: '10' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await expect(page.getByText('Weight-band volume (Miller Table 45-11): 22.5 mL')).toBeVisible();
});

test('K3 adult TAP is per side; Both sides doubles the planned dose past the 140 mg room', async ({ page }) => {
  // Adult bupivacaine plain max = min(2 mg/kg x 70 = 140, 175 mg) = 140 mg.
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Truncal', 'Transversus abdominis plane (TAP)');
  await expect(page.getByText('Cited volume: 20–30 mL per side')).toBeVisible();

  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Both sides', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await expect(page.getByText('x2 (both sides)')).toBeVisible();
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  // 20 mL x 2 = 40 mL; 0.5% = 5 mg/mL -> 200 mg > 140 mg room.
  await expect(page.getByText('Planned dose exceeds the remaining combined maximum (room 140 mg).')).toBeVisible();

  // Left only: 20 mL = 100 mg <= 140 mg -> no warning.
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await goToStep(page, 'Dose');
  await expect(page.getByText('Planned dose exceeds the remaining combined maximum (room 140 mg).')).toHaveCount(0);
});

test('K4 penile block forbids epinephrine; lidocaine logging still works', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Truncal', 'Dorsal penile nerve');

  await goToStep(page, 'Dose');
  await expect(page.getByRole('checkbox', { name: 'Contains epinephrine' })).toBeDisabled();
  await goToStep(page, 'Prepare');
  await expect(page.getByText(/NEVER add epinephrine or vasoconstrictors/).first()).toBeVisible();

  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Use 10 mL (low end of the cited volume)' }).click();
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Lidocaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await page.getByRole('button', { name: 'Log injection' }).click();

  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await goToStep(page, 'Local anesthetics');
  await expect(page.getByText('Block: Dorsal penile nerve (L)', { exact: true })).toBeVisible();
});

test('K5 selecting another block clears the side and the confirmation', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await expect(page.getByRole('button', { name: 'Log injection' })).toBeEnabled();

  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Block' }).getByRole('radio', { name: 'Supraclavicular', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' })).not.toBeChecked();
  await goToStep(page, 'Dose');
  await expect(page.getByRole('button', { name: 'Log injection' })).toBeDisabled();
});

test('K6 changing the block region clears the selected card, side and confirmation', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await expect(page.getByRole('button', { name: 'Log injection' })).toBeEnabled();

  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Block region' }).getByRole('radio', { name: 'Truncal', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Interscalene' })).toHaveCount(0);
  await expect(page.getByRole('radiogroup', { name: 'Side' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Log injection' })).toHaveCount(0);
  await expect(page.getByText('Case local anesthetic: 0% of combined maximum')).toBeVisible();

  // Switching back only restores the region list; the old block and confirmation must not come back.
  await page.getByRole('radiogroup', { name: 'Block region' }).getByRole('radio', { name: 'Upper limb', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Interscalene' })).toHaveCount(0);
  await expect(page.getByRole('radiogroup', { name: 'Side' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Log injection' })).toHaveCount(0);
});

// ---- Task 10: cross-technique LA total, per-side room wording, single-value ranges ----

/** Log one entry with the given agent/percent/volume in the currently open LaLogForm. */
const fillLaForm = async (page: Page, agent: string, percent: RegExp, volume: string) => {
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: agent, exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: percent }).click();
  await keypad(page, /^Enter Volume$/, volume);
};

test('X1 the LA total is shared across neuraxial, block and dosing and the status follows CAUTION_FRACTION', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });

  // (a) Neuraxial spinal: 0.5% bupivacaine 3 mL = 3 x 5 mg/mL = 15 mg.
  // Adult bupivacaine plain max = min(2 mg/kg x 70 = 140, 175 mg) = 140 mg; 15/140 = 0.1071 -> 11%.
  await openNeuraxial(page);
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Injection route' }).getByRole('radio', { name: 'Spinal', exact: true }).click();
  await fillLaForm(page, 'Bupivacaine', /^0\.5%/, '3');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();

  // (b) Block view shows the same case total. Room for bupivacaine 0.5% = 140 - 15 = 125 mg = 125/5 = 25 mL.
  await chip(page, 'Nerve block').click();
  await page.getByRole('radio', { name: 'Block', exact: true }).click();
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await expect(page.getByText('Room left before combined maximum: 125 mg ≈ 25 mL at 0.5%')).toBeVisible();

  // 20 mL at 0.5% = 100 mg; total = 115/140 = 0.8214 -> 82% (>= 0.7 and < 1 -> Caution).
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 82% of combined maximum')).toBeVisible();
  await expect(page.getByText('Caution', { exact: true })).toBeVisible();

  // (c) Dosing LA calculator: add lidocaine 0.5% 20 mL = 100 mg; adult lidocaine max = min(4.5 x 70 = 315, 300) = 300.
  // Total = 15/140 + 100/140 + 100/300 = 0.1071 + 0.7143 + 0.3333 = 1.1548 -> displayed 1.15 = 115%.
  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await goToStep(page, 'Local anesthetics');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await keypadOn(page, page.getByRole('button', { name: 'Enter Volume given' }).last(), '20');
  const calc = page.getByRole('region', { name: 'Local anesthetic maximum dose calculator' });
  await expect(calc.getByText('1.15', { exact: true })).toBeVisible();
  await expect(calc.getByText('= 115%', { exact: true })).toBeVisible();
  await expect(calc.getByText('At or over 1.0', { exact: true })).toBeVisible();

  // Back on the block view the case total agrees (Math.round(1.1548 x 100) = 115%); reselect a block to show it.
  await page.getByRole('radio', { name: 'Block', exact: true }).click();
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await expect(page.getByText('Case local anesthetic: 115% of combined maximum')).toBeVisible();
});

test('X2 pediatric block maxima are age-derived and do not change with the Adult view', async ({ page }) => {
  // 20 kg age 5 -> pediatric bupivacaine max = min(2 x 20 = 40, 100 mg absolute) = 40 mg (the cap does not bind).
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openBlock(page);
  await chooseBlock(page, 'Lower limb', 'Popliteal sciatic');
  await expect(page.getByText('Weight-band volume (Miller Table 45-11): 5 mL')).toBeVisible();

  // 5 mL of 0.25% = 5 x 2.5 = 12.5 mg; 12.5/40 = 0.3125 -> 31%. Room = 40 - 12.5 = 27.5 mg = 27.5/2.5 = 11 mL.
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Use 5 mL (weight-band volume)' }).click();
  await fillLaForm(page, 'Bupivacaine', /^0\.25%/, '5');
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 31% of combined maximum')).toBeVisible();
  await expect(page.getByText('Room left before combined maximum: 27.5 mg ≈ 11 mL at 0.25%')).toBeVisible();

  // Femoral at 20 kg uses its 20 kg band row = 12 mL; 12 x 2.5 = 30 mg.
  // Total = (12.5 + 30)/40 = 42.5/40 = 1.0625 -> 106% and >= 1 -> "At or over 1.0".
  await goToStep(page, 'Prepare');
  await chooseBlock(page, 'Lower limb', 'Femoral');
  // Fix E remounts LaLogForm (key={block.id}), so agent and concentration reset to their defaults.
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.25%/ }).click();
  await page.getByRole('button', { name: 'Use 12 mL (weight-band volume)' }).click();
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 106% of combined maximum')).toBeVisible();
  await expect(page.getByText('At or over 1.0', { exact: true })).toBeVisible();

  // Log lidocaine 0.5% 10 mL = 50 mg so the case percentage differs between pediatric and adult maxima:
  // Pediatric lidocaine max = min(5 x 20 = 100, 200) = 100 mg -> 42.5/40 + 50/100 = 1.0625 + 0.5000 = 1.5625 -> 156%.
  // (Bug using adult max min(4.5 x 20 = 90, 300) = 90 mg would give 42.5/40 + 50/90 = 1.6181 -> 162%.)
  await fillLaForm(page, 'Lidocaine', /^0\.5%/, '10');
  await goToStep(page, 'Prepare');
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 156% of combined maximum')).toBeVisible();

  // The displayed population changes, the safety population (age 5) does not:
  // same 156%, over-limit status, lidocaine 0.5% room = max(0, 1 - 1.5625) x 100 = 0 mg, and one banner.
  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Adult', exact: true }).click();
  await expect(page.getByText('Case local anesthetic: 156% of combined maximum')).toBeVisible();
  await expect(page.getByText('At or over 1.0', { exact: true })).toBeVisible();
  await goToStep(page, 'Dose');
  await expect(page.getByText('Room left before combined maximum: 0 mg ≈ 0 mL at 0.5%')).toBeVisible();
  await expect(
    page.getByText('Showing the Adult view; local anesthetic limits use pediatric values from the entered age.'),
  ).toHaveCount(1);
});

test('X3 New case clears LA entries, the block selection, side and confirmation', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await goToStep(page, 'Dose');
  await fillLaForm(page, 'Bupivacaine', /^0\.5%/, '3');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();

  await chip(page, 'Nerve block').click();
  await page.getByRole('radio', { name: 'Block', exact: true }).click();
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();

  await page.getByRole('button', { name: /new case/i }).click();
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await chip(page, 'Nerve block').click();
  await page.getByRole('radio', { name: 'Block', exact: true }).click();

  await expect(page.getByRole('region', { name: 'Interscalene' })).toHaveCount(0);
  await expect(page.getByRole('radiogroup', { name: 'Side' })).toHaveCount(0);

  // Select a block only to expose the case summary; the entries are still gone.
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await expect(page.getByText('Case local anesthetic: 0% of combined maximum')).toBeVisible();

  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await goToStep(page, 'Local anesthetics');
  await expect(page.getByText('No entries. The combined fraction starts at 0.00.')).toBeVisible();
});

test('X4 per-side room wording and single-value block volume ranges', async ({ page }) => {
  // Adult bupivacaine max 140 mg; TAP both sides at 0.5%: per-side mL = 140 / (0.5 x 10) / 2 = 14 mL.
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Truncal', 'Transversus abdominis plane (TAP)');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Both sides', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await expect(
    page.getByText('Room left before combined maximum: 140 mg ≈ 14 mL per side (both sides) at 0.5%'),
  ).toBeVisible();

  // Equal bounds collapse to one value: axillary [20, 20] and penile [10, 10].
  await goToStep(page, 'Prepare');
  await chooseBlock(page, 'Upper limb', 'Axillary');
  await expect(page.getByText('Cited volume: 20 mL')).toBeVisible();
  await chooseBlock(page, 'Truncal', 'Dorsal penile nerve');
  await expect(page.getByText('Cited volume: 10 mL')).toBeVisible();
});

// ---- Fix E: Phase 2 review follow-ups ----

test('E1 changing the side clears the confirmation so the user must re-confirm', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Truncal', 'Transversus abdominis plane (TAP)');
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();

  const sideGroup = page.getByRole('radiogroup', { name: 'Side' });
  const confirmBox = page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' });
  const logButton = page.getByRole('button', { name: 'Log injection' });

  // Left + confirm -> enabled.
  await goToStep(page, 'Prepare');
  await sideGroup.getByRole('radio', { name: 'Left', exact: true }).click();
  await confirmBox.check();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeEnabled();

  // Left -> Right must clear confirmation and disable Log.
  await goToStep(page, 'Prepare');
  await sideGroup.getByRole('radio', { name: 'Right', exact: true }).click();
  await expect(confirmBox).not.toBeChecked();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeDisabled();
  await goToStep(page, 'Prepare');
  await confirmBox.check();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeEnabled();

  // Right -> Both sides must clear confirmation and disable Log.
  await goToStep(page, 'Prepare');
  await sideGroup.getByRole('radio', { name: 'Both sides', exact: true }).click();
  await expect(confirmBox).not.toBeChecked();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeDisabled();
  await goToStep(page, 'Prepare');
  await confirmBox.check();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeEnabled();

  // Both sides -> Left must clear confirmation and disable Log.
  await goToStep(page, 'Prepare');
  await sideGroup.getByRole('radio', { name: 'Left', exact: true }).click();
  await expect(confirmBox).not.toBeChecked();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeDisabled();
  await goToStep(page, 'Prepare');
  await confirmBox.check();
  await goToStep(page, 'Dose');
  await expect(logButton).toBeEnabled();
});

test('E2 bilateral block logs doubled volume, exact mg, and combined case total', async ({ page }) => {
  // 70 kg adult (age 40): bupivacaine plain max = min(2 mg/kg x 70 = 140, 175 abs) = 140 mg.
  // TAP Both sides: 20 mL per side x 2 = 40 mL; 0.5% (5 mg/mL) -> 40 x 5 = 200 mg.
  // Combined fraction = 200 / 140 = 1.4286 -> 143%, status "At or over 1.0".
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Truncal', 'Transversus abdominis plane (TAP)');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Both sides', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('button', { name: 'Use 20 mL (low end of the cited volume)' }).click();
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await page.getByRole('button', { name: 'Log injection' }).click();

  await expect(page.getByText('Case local anesthetic: 143% of combined maximum')).toBeVisible();
  await expect(page.getByText('At or over 1.0', { exact: true })).toBeVisible();

  await page.getByRole('radio', { name: 'Dosing', exact: true }).click();
  await goToStep(page, 'Local anesthetics');
  const calc = page.getByRole('region', { name: 'Local anesthetic maximum dose calculator' });
  await expect(calc.getByText('Block: Transversus abdominis plane (TAP) (bilateral)', { exact: true })).toBeVisible();
  await expect(calc.getByRole('button', { name: 'Enter Volume given' })).toContainText('40.0');
  await expect(calc.getByText('200.0', { exact: true })).toBeVisible();
  await expect(calc.getByText('= 143%', { exact: true })).toBeVisible();
});

test('E3 case LA summary is visible on the Block view even before any block is selected', async ({ page }) => {
  // 70 kg adult age 40: spinal 0.5% bupivacaine 3 mL = 15 mg; max 140 mg -> 15/140 = 11%.
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Injection route' }).getByRole('radio', { name: 'Spinal', exact: true }).click();
  await fillLaForm(page, 'Bupivacaine', /^0\.5%/, '3');
  await page.getByRole('button', { name: 'Log injection' }).click();
  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();

  // Open Block view without selecting any block: the case summary must already be visible.
  await chip(page, 'Nerve block').click();
  await page.getByRole('radio', { name: 'Block', exact: true }).click();
  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();
  await expect(page.getByText('Below limit', { exact: true })).toBeVisible();

  // Switching displayed population with no block selected still keeps the summary and shows one banner.
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Pediatric', exact: true }).click();
  await expect(page.getByText('Case local anesthetic: 11% of combined maximum')).toBeVisible();
  await expect(
    page.getByText('Showing the Pediatric view; local anesthetic limits use adult values from the entered age.'),
  ).toHaveCount(1);
});

test('E4a switching blocks resets LaLogForm volume so values do not carry across blocks', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await goToStep(page, 'Dose');
  await keypad(page, /^Enter Volume$/, '20');
  await expect(page.getByRole('button', { name: 'Enter Volume' })).toContainText('20.0');

  // Switch to another block: LaLogForm remounts (key={block.id}) and clears the volume field.
  await goToStep(page, 'Prepare');
  await chooseBlock(page, 'Truncal', 'Dorsal penile nerve');
  await goToStep(page, 'Dose');
  await expect(page.getByRole('button', { name: 'Enter Volume' })).not.toContainText('20.0');
  await expect(page.getByRole('button', { name: 'Log injection' })).toBeDisabled();
});

test('E4b entering a volume above the age-derived block volume ceiling shows a visible warning', async ({ page }) => {
  // 50 kg child (age 10): popliteal sciatic Miller Table 45-11 50 kg band = 10 mL.
  // Bupivacaine 0.25% (2.5 mg/mL) x 20 mL = 50 mg <= pediatric max min(2x50=100, 100) = 100 mg,
  // so the mg room warning does NOT fire, but 20 mL > 10 mL cited block ceiling must warn.
  await setPatient(page, { kg: '50', cm: '140', sex: 'Male', age: '10' });
  await openBlock(page);
  await chooseBlock(page, 'Lower limb', 'Popliteal sciatic');
  await goToStep(page, 'Dose');
  await fillLaForm(page, 'Bupivacaine', /^0\.25%/, '20');
  await expect(page.getByText('Above the cited volume for this block (10 mL).')).toBeVisible();
});

// ---- Task 12: sedation/MAC panel ----

const openSedation = async (page: Page) => {
  await chip(page, 'Sedation/MAC').click();
  await page.getByRole('radio', { name: 'Sedation', exact: true }).click();
};

test('S1 adult 70 kg propofol sedation shows exact hand-computed mL/h and updates with concentration', async ({ page }) => {
  // Default adult propofol sedation rate: 25 mcg/kg/min at 10 mg/mL (1%).
  // mg/h = (25 x 70 x 60) / 1000 = 105.0 mg/h; mL/h = 105 / 10 = 10.5 mL/h.
  // Switching to 5 mg/mL (0.5%): mL/h = 105 / 5 = 21.0 mL/h.
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openSedation(page);
  await goToStep(page, 'Dose');

  const card = page.getByRole('region', { name: 'Propofol sedation infusion' });
  await expect(card.getByText('10.5', { exact: true })).toBeVisible();
  await expect(card.getByText('105.0 mg/h · TBW 70.0 kg', { exact: true })).toBeVisible();

  await card.getByRole('radiogroup', { name: 'Propofol concentration' }).getByRole('radio', { name: '5 mg/mL (0.5%)' }).click();
  await expect(card.getByText('21.0', { exact: true })).toBeVisible();
});

test('S2 pediatric 20 kg sedation shows sourced ketamine infusion with hand-computed mL/h', async ({ page }) => {
  // Pediatric ketamine sedation/analgesia infusion: 0.05 mg/kg/h default at 10 mg/mL.
  // mg/h = 0.05 x 20 = 1.0 mg/h; mL/h = 1.0 / 10 = 0.10 mL/h.
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openSedation(page);
  await goToStep(page, 'Dose');

  const card = page.getByRole('region', { name: 'Ketamine sedation infusion' });
  await expect(card.getByText('0.10', { exact: true })).toBeVisible();
  await expect(card.getByText('1.0 mg/h · TBW 20.0 kg', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Propofol sedation infusion' })).toHaveCount(0);
});

test('S3 selecting Deep sedation depth shows ASA depth description and capnography monitoring', async ({ page }) => {
  await openSedation(page);
  const depthSection = page.getByRole('region', { name: 'Target sedation depth' });
  await depthSection.getByRole('radiogroup', { name: 'Target depth' }).getByRole('radio', { name: 'Deep', exact: true }).click();
  await expect(depthSection.getByText(/Purposeful response only to repeated or painful stimulation/)).toBeVisible();
  await expect(depthSection.getByText(/capnography/i)).toBeVisible();
});

test('S4 missing weight shows Enter actual weight instead of 0 or NaN', async ({ page }) => {
  await openSedation(page);
  await goToStep(page, 'Dose');
  const card = page.getByRole('region', { name: 'Propofol sedation infusion' });
  await expect(card.getByText('Enter actual weight', { exact: true })).toBeVisible();
  await expect(card.getByText('mL/h', { exact: true })).toHaveCount(0);
});

test('S5 changing propofol rate stepper updates pump mL/h proportionally', async ({ page }) => {
  // 70 kg adult: 25 mcg/kg/min at 10 mg/mL = 10.5 mL/h.
  // Doubling rate to 50 mcg/kg/min: mg/h = (50 x 70 x 60) / 1000 = 210.0 mg/h; mL/h = 210 / 10 = 21.0 mL/h.
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openSedation(page);
  await goToStep(page, 'Dose');

  const card = page.getByRole('region', { name: 'Propofol sedation infusion' });
  await expect(card.getByText('10.5', { exact: true })).toBeVisible();
  await keypadOn(page, card.getByRole('button', { name: 'Enter Propofol rate' }), '50');
  await expect(card.getByText('21.0', { exact: true })).toBeVisible();
  await expect(card.getByText('210.0 mg/h · TBW 70.0 kg', { exact: true })).toBeVisible();
});

// ---- Task 13: TIVA panel ----

const openTiva = async (page: Page) => {
  await chip(page, 'TIVA').click();
  await page.getByRole('radio', { name: 'TIVA', exact: true }).click();
};

test('V1 adult 70 kg propofol maintenance default 6 mg/kg/h at 10 mg/mL = 42 mL/h', async ({ page }) => {
  // 6 mg/kg/h x 70 kg = 420 mg/h; 420 mg/h / 10 mg/mL = 42 mL/h.
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openTiva(page);
  await goToStep(page, 'Dose');

  const card = page.getByRole('region', { name: 'Propofol TIVA infusion' });
  await expect(card.getByText('42.0', { exact: true })).toBeVisible();
  await expect(card.getByText('420.0 mg/h · TBW 70.0 kg', { exact: true })).toBeVisible();

  // Remifentanil low end: 0.1 mcg/kg/min x 70 kg x 60 / 1000 = 0.42 mg/h; 0.42 / 0.05 mg/mL = 8.4 mL/h.
  const remi = page.getByRole('region', { name: 'Remifentanil TIVA infusion' });
  await expect(remi.getByText('8.4', { exact: true })).toBeVisible();
  await expect(remi.getByText('0.42 mg/h · TBW 70.0 kg', { exact: true })).toBeVisible();
});

test('V2 pediatric 20 kg age 5 propofol maintenance default 4 mg/kg/h at 10 mg/mL = 8 mL/h', async ({ page }) => {
  // 4 mg/kg/h x 20 kg = 80 mg/h; 80 mg/h / 10 mg/mL = 8.0 mL/h. Default is now the cited low end.
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openTiva(page);
  await goToStep(page, 'Dose');

  const card = page.getByRole('region', { name: 'Propofol TIVA infusion' });
  await expect(card.getByText('8.0', { exact: true })).toBeVisible();
  await expect(card.getByText('80.0 mg/h · TBW 20.0 kg', { exact: true })).toBeVisible();
  await expect(page.getByText(/propofol infusion syndrome/i)).toBeVisible();
  await expect(page.getByText('Propofol maintenance not recommended under 3 years', { exact: true })).toHaveCount(0);

  // Remifentanil low end: 0.25 mcg/kg/min x 20 kg x 60 / 1000 = 0.30 mg/h; 0.30 / 0.05 mg/mL = 6.0 mL/h.
  const remi = page.getByRole('region', { name: 'Remifentanil TIVA infusion' });
  await expect(remi.getByText('6.0', { exact: true })).toBeVisible();
  await expect(remi.getByText('0.30 mg/h · TBW 20.0 kg', { exact: true })).toBeVisible();
});

test('V3 the manual-infusion notice replaces TCI models', async ({ page }) => {
  await openTiva(page);
  await expect(page.getByText('Manual infusion only. No target-controlled infusion model in this version.')).toBeVisible();
});

test('V4 missing weight shows Enter actual weight instead of 0 or NaN', async ({ page }) => {
  await openTiva(page);
  await goToStep(page, 'Dose');
  const card = page.getByRole('region', { name: 'Propofol TIVA infusion' });
  await expect(card.getByText('Enter actual weight', { exact: true })).toBeVisible();
  await expect(card.getByText('mL/h', { exact: true })).toHaveCount(0);
});

test('V5 changing propofol rate stepper updates pump mL/h proportionally', async ({ page }) => {
  // 70 kg adult: 6 mg/kg/h at 10 mg/mL = 420 mg/h / 10 = 42.0 mL/h.
  // One +1 step to 7 mg/kg/h: 7 x 70 = 490 mg/h; 490 / 10 = 49.0 mL/h.
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openTiva(page);
  await goToStep(page, 'Dose');

  const card = page.getByRole('region', { name: 'Propofol TIVA infusion' });
  await expect(card.getByText('42.0', { exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Increase Propofol rate', exact: true }).click();
  await expect(card.getByText('49.0', { exact: true })).toBeVisible();
});

test('V6 age 2 propofol maintenance shows the red under-3-years warning but still calculates', async ({ page }) => {
  // 10 kg age 2: 4 mg/kg/h x 10 kg = 40 mg/h; 40 / 10 mg/mL = 4.0 mL/h.
  await setPatient(page, { kg: '10', cm: '85', sex: 'Male', age: '2' });
  await openTiva(page);
  await goToStep(page, 'Dose');

  await expect(page.getByText('Propofol maintenance not recommended under 3 years', { exact: true })).toBeVisible();
  const card = page.getByRole('region', { name: 'Propofol TIVA infusion' });
  await expect(card.getByText('4.0', { exact: true })).toBeVisible();
  await expect(card.getByText('40.0 mg/h · TBW 10.0 kg', { exact: true })).toBeVisible();
});

test('V7 age not entered in the Pediatric view shows the amber under-3 note', async ({ page }) => {
  await openTiva(page);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Pediatric', exact: true }).click();

  await expect(
    page.getByText('Age not entered: propofol maintenance is not recommended under 3 years (Oxford 5e)'),
  ).toBeVisible();
  await expect(page.getByText('Propofol maintenance not recommended under 3 years', { exact: true })).toHaveCount(0);
});

// ---- Fix G: whole-branch review follow-ups ----

test('G2 two-decimal volume precision is preserved in LaLogForm display, keypad, and LA total', async ({ page }) => {
  // 3.5 kg, age 1 (>= 28/365 -> NOT neonate; lidocaine has no neonate override in medications.ts):
  // Pediatric lidocaine plain max = min(5 mg/kg x 3.5 kg = 17.5 mg, 200 mg abs) = 17.5 mg.
  // Dorsal penile nerve block pediatric volume = 0.1 mL/kg per side -> 0.1 x 3.5 = 0.35 mL.
  // Lidocaine 0.5% (5 mg/mL) x 0.35 mL = 1.75 mg -> 1.75 / 17.5 = 0.10 -> 10% (1 decimal rounded 0.35 -> 0.4 = 11%).
  await setPatient(page, { kg: '3.5', cm: '55', sex: 'Male', age: '1' });
  await openBlock(page);
  await chooseBlock(page, 'Truncal', 'Dorsal penile nerve');

  await goToStep(page, 'Dose');
  const volumeBtn = page.getByRole('button', { name: 'Enter Volume' });
  await page.getByRole('button', { name: 'Use 0.35 mL (low end of the cited volume)' }).click();
  await expect(volumeBtn).toContainText('0.35');

  // Typing 0.35 directly on the keypad must also retain 0.35 instead of rounding to 0.4.
  await keypad(page, /^Enter Volume$/, '0.35');
  await expect(volumeBtn).toContainText('0.35');

  await goToStep(page, 'Prepare');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Lidocaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.5%/ }).click();
  await page.getByRole('button', { name: 'Log injection' }).click();

  await expect(page.getByText('Case local anesthetic: 10% of combined maximum')).toBeVisible();
});

test('G3 logging an entry with no sourced maximum hides room calculation and over-room banner instead of overstating room', async ({ page }) => {
  // 20 kg child age 5: ropivacaine with epinephrine has no pediatric max -> excluded from case total.
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Ropivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.2%/ }).click();
  await page.getByRole('checkbox', { name: 'Contains epinephrine' }).check();
  await keypad(page, /^Enter Volume$/, '5');
  await page.getByRole('button', { name: 'Log injection' }).click();

  // Switch to plain bupivacaine 0.25% (which has a sourced max = 40 mg, so without G3 room would overstate 40 mg).
  await page.getByRole('checkbox', { name: 'Contains epinephrine' }).uncheck();
  await page.getByRole('radiogroup', { name: 'Log agent' }).getByRole('radio', { name: 'Bupivacaine', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Log concentration percent' }).getByRole('radio', { name: /^0\.25%/ }).click();

  await expect(page.getByText('Room cannot be calculated: 1 logged entry has no sourced maximum')).toBeVisible();
  await expect(page.getByText(/Room left before combined maximum:/)).toHaveCount(0);
  await expect(page.getByText(/Planned dose exceeds the remaining combined maximum/)).toHaveCount(0);
  await expect(page.getByText('Total is underestimated', { exact: true })).toBeVisible();
  await expect(page.getByText('Incomplete total', { exact: true })).toBeVisible();
  await expect(page.getByText('Below limit', { exact: true })).toHaveCount(0);
});

test('G4 Sedation and TIVA show infusion-specific population mismatch banner when view differs from entered age', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });

  // Sedation: matching Adult view has no mismatch banner; switching to Pediatric shows exactly one infusion banner.
  await openSedation(page);
  await expect(page.getByText(/infusion ranges for a patient aged/)).toHaveCount(0);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Pediatric', exact: true }).click();
  await expect(
    page.getByText('Showing pediatric infusion ranges for a patient aged 40 (adult). Check the cited range before use.'),
  ).toHaveCount(1);
  await expect(page.getByText(/local anesthetic limits/)).toHaveCount(0);

  // TIVA: matching Adult view has no mismatch banner; switching to Pediatric shows the same infusion banner once.
  await openTiva(page);
  await expect(page.getByText(/infusion ranges for a patient aged/)).toHaveCount(0);
  await page.getByRole('radiogroup', { name: 'Population' }).getByRole('radio', { name: 'Pediatric', exact: true }).click();
  await expect(
    page.getByText('Showing pediatric infusion ranges for a patient aged 40 (adult). Check the cited range before use.'),
  ).toHaveCount(1);
  await expect(page.getByText(/local anesthetic limits/)).toHaveCount(0);
});

// ---- Task 5: technique steps shell ----

test('R1 technique views are four steps and the old phase tabs are gone', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await chip(page, 'Sedation/MAC').click();
  await page.getByRole('radio', { name: 'Sedation', exact: true }).click();
  await expect(page.getByRole('tab')).toHaveCount(0);
  for (const t of ['Prepare', 'Dose', 'Monitor', 'Complications']) await expect(page.getByRole('button', { name: new RegExp(`^Step \\d: ${t}$`) })).toBeVisible();
});

test('R2 the Sedation depth picker is on Prepare and the infusion cards are on Dose', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await chip(page, 'Sedation/MAC').click();
  await page.getByRole('radio', { name: 'Sedation', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Target depth' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Propofol sedation infusion' })).toHaveCount(0);
  await goToStep(page, 'Dose');
  await expect(page.getByRole('region', { name: 'Propofol sedation infusion' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Target depth' })).toHaveCount(0);
});

test('R3 the under-3-years TIVA warning shows on both Prepare and Dose', async ({ page }) => {
  await setPatient(page, { kg: '10', cm: '85', sex: 'Male', age: '2' });
  await chip(page, 'TIVA').click();
  await page.getByRole('radio', { name: 'TIVA', exact: true }).click();
  await expect(page.getByText('Propofol maintenance not recommended under 3 years', { exact: true })).toBeVisible();
  await goToStep(page, 'Dose');
  await expect(page.getByText('Propofol maintenance not recommended under 3 years', { exact: true })).toBeVisible();
});






