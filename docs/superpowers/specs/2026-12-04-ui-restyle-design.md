# UI restyle: guided steps and the Navigator-inspired look (design)

Date: 2026-12-04. Status: design approved by the user in brainstorming; this written spec awaits the user's review.

## Purpose

The user wants a more attractive UI. The main complaint is **density**: the Dosing drug cards, the technique views (Neuraxial, Nerve block, Sedation/MAC, TIVA) and the Pre-op tab put too much on one scrolling page. The user chose to split those screens into **guided steps** and to restyle the whole app in a look **inspired by Acute Care Navigator** (acutecare-navigator.com). Only the visual style is borrowed: none of that site's name, logo, images, text or code.

This is the third of three projects; the anesthesia record (voice dictation Project 1) is specced separately and is deliberately built last.

## Decisions (all made by the user)

| Topic | Decision |
|---|---|
| Problem | Too dense / cluttered |
| Screens to restructure | Dosing, technique views, Pre-op |
| Pattern | Guided steps: one step per screen, Back/Next, progress |
| Dosing | One drug category per step, in case order |
| Pre-op | Assess → Medications → Fasting → Note |
| Visual style | Option B, "Navigator-inspired", in Dark and Light |

Mockups from the brainstorm are kept in `.superpowers/brainstorm/792-1796366377/content/` (git-ignored): `split-pattern.html`, `dosing-pattern.html`, `visual-style.html`, `visual-style-light.html`.

## Non-negotiables

- **No clinical value changes.** No dose, range, threshold, citation, warning text or calculation changes. This is layout and styling only. Data files under `src/data/` and calculators under `src/lib/calc/` are not edited (moving a UI helper out of a component is allowed).
- **Warnings are never hidden.** Red and amber warnings render on the step they belong to, never behind a collapse or a later step. A warning that depends on state from another step (for example the case local anesthetic total being over the limit) is shown on every step where an action could add to it.
- **Case local anesthetic total** stays visible on every Neuraxial and Block step (pinned summary strip).
- Touch targets at least 48 px; at least 8 px between targets; no horizontal scroll at 320 px.
- Text contrast at least 4.5:1 (normal text) and 3:1 (large text, icons) in both themes.
- Existing E2E tests are updated only by adding navigation to the right step; their assertions and hand-computed expected values are not weakened or removed.
- SOS stays dark in both themes. The Appearance setting (System / Light / Dark) keeps working.

## Design

### 1. Approach: tokens first, then screens

**Phase A, the look (no structural change).** Update the single source of the look so every existing screen picks it up:

- `src/theme/palette.ts` and `tailwind.config.js`: new Dark and Light token values (below), the same token names where possible so components keep compiling; remove the `glow-*` shadows and replace them with the Light-only card shadow.
- Fonts: bundle **Geist** and **Geist Mono** (SIL Open Font License) as local `woff2` files with `font-display: swap`, so the app stays offline. Body text uses Geist; all numeric values use Geist Mono with tabular figures.
- Corner radius scale: 12 px controls, 14 px cards, 99 px chips.
- A `Chip` UI component: tinted background plus strong text, variants `ok`, `info`, `caution`, `danger`, always with a text label (never colour alone).

Token values (from the agreed mockup):

| Token | Dark | Light |
|---|---|---|
| Background | `#0A131B` | `#EEF3F8` |
| Card | `#121E29` | `#FFFFFF` |
| Border | `#233341` | `#DAE3EB` |
| Text | `#E8EFF5` | `#12202D` |
| Muted text | `#93A7B6` | `#5B6E7F` |
| Value (numbers) | `#34D399` | `#047857` |
| Primary button | `#0E7490` | `#0E7490` |
| Eyebrow label | `#FB5C77` | `#BE123C` |
| Step badge | `#059669` | `#059669` |
| Caution chip | bg `rgba(217,119,6,.18)`, text `#FBBF24` | bg `#FFF1D6`, text `#92400E` |
| Danger chip | bg `rgba(225,29,72,.18)`, text `#FB5C77` | bg `#FFE9EE`, text `#BE123C` |
| OK chip | bg `rgba(5,150,105,.18)`, text `#34D399` | bg `#DDF6EC`, text `#047857` |

Every pair is checked against the contrast rule in a unit test; a pair that fails is adjusted toward stronger contrast, and the change is recorded in the spec's change log at the end of this file.

**Phase B, the screens.** Rebuild Pre-op, Dosing and the technique views as step screens using one shared frame.

### 2. Shared step frame

New component `src/components/ui/StepFrame.tsx`:

- Props: `eyebrow` (e.g. "Dosing"), `steps: { id, title }[]`, `current` (controlled), `onChange(id)`, optional `context` text (e.g. "70 kg adult"), `pinned?: ReactNode` (rendered on every step, e.g. the case LA strip), `children` (the current step's content).
- Renders: eyebrow label, step title, numbered badge with "N of M" and the context text, a segmented progress bar, the content, then Back / Next buttons. Back on step 1 and Next on the last step are disabled (not hidden).
- Tapping a progress segment jumps straight to that step. Segments are buttons with accessible names ("Step 3: Opioids").
- On step change, scroll to the top of the frame and move focus to the step title (screen readers).
- Step state is per screen and in memory only (not persisted). `newCase()` resets each screen to its first step.

`src/components/hud/StepFlow.tsx` and `src/lib/flow.ts` remain for the emergency flows; `StepFrame` does not replace them.

### 3. Pre-op (`src/views/AssessView.tsx` and the Pre-op tab in `App.tsx`)

Steps: **Assess** (creatinine, Cockcroft-Gault CrCl, RCRI, STOP-Bang, ASA), **Medications** (SGLT2, DOACs, ASRA intervals, beta-blockers, statins, RAAS, antiplatelets after stent, bridging, GLP-1 pointer), **Fasting** (NPO checklist), **Note** (`PreopNotePanel` with Copy). Existing components are placed into the steps unchanged.

### 4. Dosing (`src/views/DosingView.tsx`)

- Above the frame, always visible: Adult / Pediatric switch, the search box, and the situation chips.
- Steps follow `CATEGORY_ORDER`: Pre-induction, Induction / Sedation, Opioids / Analgesia, Neuromuscular blockers, Reversal, Pressors / Inotropes / Antihypertensives, PONV / Postoperative, Local anesthetics; then a final **Other references** step holding `ReferenceDrugsPanel`.
- The Local anesthetics step holds the category's drug cards plus `LocalAnestheticPanel` and `NeuraxialReference`, as today.
- Recently used drugs show as a row above the frame when no search and no situation is active.
- **Search:** a non-empty query replaces the frame with the flat list of matching full drug cards across all categories (as today). Clearing the search returns to the step the user was on.
- **Situation chips:** choosing a situation replaces the frame with that situation's filtered list and a "Back to all steps" button; "All drugs" returns to the frame.
- `DrugCard` content is unchanged; it only gets the new look (icon tile with the category's Lucide icon, value in Geist Mono, status chips).

### 5. Technique views (`TechniqueWorkflow`, `NeuraxialPanel`, `BlockPanel`, `SedationPanel`, `TivaPanel`)

Every technique uses the same four steps, replacing today's long page plus the inner phase tabs:

| Step | Content |
|---|---|
| 1. Prepare | Adult/Pediatric switch and population banners; the technique's selection controls (Neuraxial: route choice; Block: region, block, side and the site/side confirmation; Sedation: target depth and monitoring; TIVA: induction doses and the manual-infusion notice); the Prepare checklist |
| 2. Dose | The technique's calculators and logging (Neuraxial and Block: regimen cards, `LaLogForm`; Sedation and TIVA: `InfusionRegimenCard`s); the Perform checklist |
| 3. Monitor | The Monitor checklist; the technique's timers; Neuraxial block-height tracker |
| 4. Complications | The Complications checklist and the SOS → LAST button |

- The Block Dose step shows the chosen block and side at its top ("Interscalene · Left · confirmed"). If no block is selected, or the side is not confirmed, the Dose step shows a prompt with a button back to Prepare, and logging stays disabled exactly as today.
- Neuraxial and Block pass `LaCaseSummary` as the frame's `pinned` strip, so the case total shows on all four steps.
- Panels are split into their step parts by moving existing JSX into the steps; no logic changes. All component state that today survives switching phases (side, confirmation, form values, timers) must still survive switching steps.

### 6. Everything else

Airway, Vent, Lists, Post-op, Diseases, Plans, References, Settings, the patient header, the bottom navigation and SOS get the new tokens, fonts and chips only, with no structural change.

## Testing

- **Unit:** `StepFrame` (renders steps, Back/Next disabled at the ends, segment jump, `onChange` calls, focus moves to the title); a contrast test over every token pair in both themes; `Chip` variants always render a text label.
- **E2E, existing:** every spec that touches Pre-op, Dosing or a technique view gains a step-navigation helper (`goToStep(page, 'Dose')`); assertions and expected values stay as they are. The full suite must pass.
- **E2E, new:** each restructured screen reaches every step by Next and by segment; Back works; step 1 / last step buttons disabled; Dosing search opens the right category step; a situation chip and "Back to all steps"; Block Dose step without a confirmed side shows the prompt and keeps Log disabled; the case LA strip is visible on all four Block steps; no horizontal scroll at 320 px in both themes; SOS dark in Light theme; red warnings visible on their step.
- **Offline:** after the first load, the bundled fonts load with the network off (`npm run preview`, Offline).
- Gate: `npx tsc -b`, `npm test`, `npm run build`, `npm run test:e2e` twice in a row, all green.

## Out of scope

New features; any clinical content change; restructuring screens other than Pre-op, Dosing and the technique views; per-drug icons (category icons only); animations beyond simple step transitions that respect reduced motion; the anesthesia record and on-device speech.

## Risks

- Restructuring touches many existing E2E tests; the plan must review each change to confirm no assertion is weakened.
- Moving panel JSX into steps can silently reset component state (if a part unmounts); tests must cover state surviving step changes.
- A darker or lighter token can fail contrast in one theme; the contrast unit test guards this.

## Change log

- 2026-12-04: initial spec.
- 2026-12-04 (while writing the plan): Dosing search keeps showing full drug cards across all categories (as today) instead of a compact result list that opens a category step; clearing the search returns to the previous step. Reason: existing tests and usage read the cards directly, and a compact list would change what they check.
- 2026-12-04 (Task 1 contrast fix): stepped light-mode `clinical-amber` and light `amber-300` from `amber-700` (`#b45309`, `4.498:1` on `#EEF3F8`) to `amber-800` (`#92400e`) to meet WCAG AA `4.5:1` contrast.
