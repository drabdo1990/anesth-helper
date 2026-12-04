# E2E audit — UI restyle (2026-12-04)

Branch `feat/ui-restyle`, verified at the final docs commit's parent (HEAD `45fc3c4` before this
docs-only change). Docs and images only: no file under `src/` or `e2e/` changed for this audit.

## Verification output

Run on the branch at 375 px-ready build, Chrome via Playwright, no retries, no raised timeouts.

### Type-check — `npx tsc -b`

```
(no output; exit 0)
```

### Unit tests — `npm test`

```
 Test Files  52 passed (52)
      Tests  574 passed (574)
   Start at  23:49:20
   Duration  3.04s (transform 8.66s, setup 0ms, import 16.42s, tests 892ms, environment 8ms)
```

### Production build — `npm run build`

```
- Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rollupOptions.output.manualChunks to improve chunking: ...
✓ built in 3.30s

PWA v0.21.2
mode      generateSW
precache  27 entries (1248.50 KiB)
files generated
  dist/sw.js
  dist/workbox-2fbc6a65.js
```

### E2E, first run — `npm run test:e2e`

```
  104 passed (1.8m)
```

### E2E, second run — `npm run test:e2e`

```
  104 passed (1.8m)
```

## Existing E2E tests edited on this branch

`main..HEAD` touched three existing spec files. The file-level `import { goToStep } from './_steps'`
line is shared and not repeated in every row. No assertion, expected value or timeout was loosened,
and no hand-computed value changed.

| File | Test | Edit | Category |
|---|---|---|---|
| `audit.spec.ts` | F3 adult dose cards: mg and mL are correct | + `goToStep(page, 'Induction / Sedation')`; re-read `mainText(page)` after the step change | navigation only (goToStep) — re-read listed under Other edits |
| `pediatric.spec.ts` | P1 all 27 pediatric doses match min(dose × kg, cap): 20 kg, 5 y | + `STEP_FOR_ROW` map, `currentStep` and `goToStep(page, step)` between category groups (assertions unchanged) | navigation only (goToStep) — plumbing listed under Other edits |
| `pediatric.spec.ts` | P1 all 27 pediatric doses match min(dose × kg, cap): 50 kg, 10 y | same shared loop | navigation only (goToStep) |
| `pediatric.spec.ts` | P2 pediatric propofol card auto-matches the age bracket | + `goToStep(page, 'Induction / Sedation')` | navigation only (goToStep) |
| `pediatric.spec.ts` | P4 draw-up volumes for a 20 kg child at the pediatric default concentrations | + three `goToStep` calls and re-reads of `main` text between categories (assertions unchanged) | navigation only (goToStep) — re-read listed under Other edits |
| `techniques.spec.ts` | T6 technique view shows population switch, four phase tabs and steps without weight | Old `getByRole('tab')` phase-tab assertions replaced by the four step buttons (`toHaveCount(4)` + `Step N: <title>` `aria-label` order) and a click on `Step 4: Complications` | expected value updated (the old phase tabs no longer exist; the four steps are the same intent) |
| `techniques.spec.ts` | N1 adult neuraxial: regimens shown unscaled, logging a spinal updates the case LA total | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | N3 block-height tracker: rising level above target shows the warning | + `Monitor` | navigation only (goToStep) |
| `techniques.spec.ts` | N4 no sourced maximum and over-room warnings in the log form | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | N7 New case clears readings and logged entries | + `Dose`, `Monitor`, `Monitor` | navigation only (goToStep) |
| `techniques.spec.ts` | A3 safety limits follow the entered age | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | A3a no age entered | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | A3b 60 kg adolescent in Adult view | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | B2 a running technique timer keeps alerting while another view is open | + `Monitor` after opening and after returning | navigation only (goToStep) |
| `techniques.spec.ts` | B7 unticking a type stops its hidden timers | + `Monitor` after opening and after re-ticking | navigation only (goToStep) |
| `techniques.spec.ts` | K1 adult interscalene | + `Dose`/`Prepare` around volume, side, confirmation, log and the cleared-confirmation check | navigation only (goToStep) |
| `techniques.spec.ts` | K3 adult TAP is per side | + `Dose`/`Prepare`/`Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | K4 penile block forbids epinephrine | + `Dose`/`Prepare`/`Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | K5 selecting another block clears the side and confirmation | + `Dose`/`Prepare` alternation | navigation only (goToStep) |
| `techniques.spec.ts` | K6 changing the block region clears the selected card, side and confirmation | + `Dose`/`Prepare` alternation | navigation only (goToStep) |
| `techniques.spec.ts` | X1 the LA total is shared across neuraxial, block and dosing | + `Dose`/`Prepare` alternation | navigation only (goToStep) |
| `techniques.spec.ts` | X2 pediatric block maxima are age-derived | + `Prepare`/`Dose` alternation across the three logs | navigation only (goToStep) |
| `techniques.spec.ts` | X3 New case clears LA entries, block selection, side and confirmation | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | X4 per-side room wording and single-value block volume ranges | + `Dose`/`Prepare` | navigation only (goToStep) |
| `techniques.spec.ts` | E1 changing the side clears the confirmation | + `Prepare`/`Dose` around every side change, tick and enabled/disabled check | navigation only (goToStep) |
| `techniques.spec.ts` | E2 bilateral block logs doubled volume | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | E3 case LA summary is visible on the Block view | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | E4a switching blocks resets LaLogForm volume | + `Dose`/`Prepare`/`Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | E4b volume above the block volume ceiling | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | S1 adult 70 kg propofol sedation | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | S2 pediatric 20 kg sedation | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | S4 missing weight (sedation) | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | S5 changing propofol rate stepper (sedation) | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | V1 adult 70 kg propofol maintenance | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | V2 pediatric 20 kg propofol maintenance | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | V4 missing weight (TIVA) | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | V5 changing propofol rate stepper (TIVA) | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | V6 age 2 propofol maintenance | + `Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | G2 two-decimal volume precision | + `Dose`/`Prepare`/`Dose` | navigation only (goToStep) |
| `techniques.spec.ts` | G3 no sourced maximum hides room calculation | + `Dose` | navigation only (goToStep) |

Counts: 39 edited existing test templates — **38 navigation only (goToStep)** and **1 expected value
updated (T6)**. The two parameterised P1 rows share one edited template.

## Other edits (not just an added `goToStep` line)

These are mechanical consequences of reading the screen *after* navigating. No expected value,
locator meaning or timeout changed.

### `audit.spec.ts` F3 — re-read after the step change

```diff
+  await goToStep(page, 'Induction / Sedation');
   // propofol 2 mg/kg x LBW 55.85 = 111.7 mg = 11.2 mL at 10 mg/mL
-  expect(t).toMatch(/PROPOFOL.*?TOTAL 111\.7 mg VOLUME AT 10 MG\/ML \(1%\) 11\.2 mL/i);
+  expect(await mainText(page)).toMatch(/PROPOFOL.*?TOTAL 111\.7 mg VOLUME AT 10 MG\/ML \(1%\) 11\.2 mL/i);
```

### `pediatric.spec.ts` P1 — per-row step map and navigation loop

```diff
+const STEP_FOR_ROW: Record<string, string> = {
+  'midazolam IV': 'Pre-induction',
+  ... (one entry per ROWS row, in the eight Dosing category titles) ...
+};
@@
+    let currentStep = 'Pre-induction';
     for (const row of ROWS) {
+      const step = STEP_FOR_ROW[row.name];
+      if (step !== currentStep) {
+        await goToStep(page, step);
+        currentStep = step;
+      }
       const got = await selectAndReadTotal(page, row.indication);
```

### `pediatric.spec.ts` P4 — re-read after each category step

```diff
-  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
+  let t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
   expect(t).toMatch(/MIDAZOLAM .../);
   expect(t).toMatch(/ATROPINE .../);
+  await goToStep(page, 'Induction / Sedation');
+  t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
   expect(t).toMatch(/PROPOFOL .../);
   expect(t).toMatch(/ETOMIDATE .../);
   expect(t).toMatch(/KETAMINE .../);
+  await goToStep(page, 'Opioids / Analgesia');
+  t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
   expect(t).toMatch(/FENTANYL .../);
```

### `techniques.spec.ts` T6 — expected assertion updated (phase tabs → step buttons)

```diff
-  await expect(page.getByRole('tab')).toHaveText([/^Prepare/, /^Perform/, /^Monitor/, /^Complications/]);
-  await page.getByRole('tab', { name: /^Complications/ }).click();
+  const stepButtons = page.getByRole('button', { name: /^Step \d+: / });
+  await expect(stepButtons).toHaveCount(4);
+  for (const [i, t] of ['Prepare', 'Dose', 'Monitor', 'Complications'].entries()) {
+    await expect(stepButtons.nth(i)).toHaveAttribute('aria-label', `Step ${i + 1}: ${t}`);
+  }
+  await page.getByRole('button', { name: 'Step 4: Complications' }).click();
```

Reason: the technique views no longer have phase tabs; the four guided steps replace them.
Same intent (four phases in order, Complications reachable, SOS button present). The old label
`Perform` is now `Dose`.

## New tests and files added

| File | Added |
|---|---|
| `e2e/_steps.ts` (new) | `goToStep(page, title)` helper using the progress-button accessible name |
| `e2e/_helpers.ts` (new) | `keypad`, `setPatient`, `openNeuraxial`, `openBlock`, `chooseBlock` |
| `e2e/steps.spec.ts` (new) | P1–P3 (Pre-op steps, state survival, New case reset); D1–D5 (Dosing categories, search, situation list, 320 px segments, New case); BS1–BS6 (Block prompt/state/case total, Neuraxial split, Dose header, volume survival); T1 (timer keeps alerting across steps) — 15 tests |
| `e2e/style.spec.ts` (new) | Y1 no horizontal scroll at 320 px in both themes; Y2 bundled Geist `@font-face`; Y3 SOS dark in Light; Y4 long step title at 320 px; Y5 Appearance Dark/Light/System — 5 tests |
| `e2e/techniques.spec.ts` | R1 four steps and no phase tabs; R2 Sedation depth on Prepare / cards on Dose; R3 under-3-years warning on Prepare and Dose — 3 tests |

23 added tests: 81 existing + 23 = **104**.

## Screenshots (375 px, local dev server, installed Chrome)

Pre-op, Assess step, Dark theme (new case, no patient entered):

![Pre-op Assess step in the dark theme](screenshots/ui-preop-dark.png)

Dosing, Induction / Sedation step, Light theme, 70 kg adult (weight, height, sex and age entered):

![Dosing Induction / Sedation step in the light theme](screenshots/ui-dosing-light.png)

Block, Dose step, Dark theme, Interscalene with Left chosen and confirmed; case total pinned:

![Block Dose step in the dark theme](screenshots/ui-block-dose-dark.png)

## Observations

- The requested browser-pane tool (`preview_start anesth-helper-dev`) is not installed in this
  session; the same drive was done with the project's Playwright + installed Chrome at 375 × 812
  against `npm run dev -- --port 5173 --strictPort`, then the server was stopped and the temporary
  driver deleted. No browser console errors or page errors were reported.
- On a fresh case, the Pre-op screenshot shows the expanded patient bar with `-- kg`, `-- cm` and
  `Age (required)` above the step frame. That is the new-case state, not a defect.
- Moving to a step scrolls the step title to the top of the viewport, so the app header is above the
  screen in the Dosing screenshot. This matches the intended "focus and scroll to the title" step
  behaviour.
- The fixed disclaimer strip overlays the bottom edge of the first card until the page is scrolled;
  this is the existing app shell behaviour, unchanged by the restyle.
