# Intra-op coverage for all anesthesia types — approved design

## Context
The user asked for three things: voice dictation of OR documents, intra-op coverage of all anesthesia
types, and a more attractive UI. These are three separate projects; the user chose to design
**intra-op coverage first**. Dictation (which conflicts with the app's offline / no-stored-patient-data
design unless speech runs on-device) and the UI restyle get their own brainstorm → spec → plan later.

Today Intra-op is general-anesthesia shaped (Dosing / Airway / Vent / Lists). Regional content is only a
local-anesthetic max-dose calculator, a printed neuraxial regimen table (`src/data/neuraxial.ts`, Miller 6e,
70 kg adult, never scaled), ASRA anticoagulation intervals, and two checklists. No nerve blocks,
sedation/MAC or TIVA. Outcome: a clinician can run a guided, cited workflow for neuraxial, nerve block,
sedation/MAC and TIVA — adult and pediatric — from the Intra-op tab during a case.

## Decisions (all approved by the user in brainstorming)
- **Scope:** neuraxial, peripheral nerve blocks, sedation/MAC, TIVA/infusions; **adult and pediatric** in v1.
- **Depth:** full guided workflow per technique (steps, timers, block-height tracking, dose logging).
- **Sources:** the user's NotebookLM notebook; every value cited; draft pending clinician sign-off.
- **Approach:** shared workflow shell + one custom panel per technique.
- **Out of v1:** TCI pharmacokinetic models (Marsh/Schnider/Eleveld); voice dictation; UI restyle.

### 1. Navigation and state
- Intra-op gets multi-select type chips **GA · Neuraxial · Nerve block · Sedation/MAC · TIVA**; GA ticked by
  default so a new case looks like today.
- The view switch is built from the ticks: GA → Dosing/Airway/Vent; Neuraxial → Neuraxial; Nerve block →
  Block; Sedation/MAC → Sedation; TIVA → TIVA; **Lists always last**. Unticking the open view's type falls
  back to the first view. The switch scrolls sideways on a phone.
- Per-case state, **not persisted**, cleared by `newCase()`: `anesthesiaTypes`, step ticks reuse `checks`, which
  the app already persists for every checklist (anonymous ticks; New case clears them),
  timers (reuse `timers`, ids like `neuraxial-onset`), new `doseLog` keyed by technique.
- Patient bar shown on all new views (`needsBiometrics`).

### 2. Shared workflow shell
- Each technique is cited data in `src/data/techniques/` (neuraxial, blocks, sedation, tiva): phases
  (Prepare → Perform → Monitor → Complications) → steps `{ id, text, note?, critical?, population:
  'adult'|'pediatric'|'both', sourceIds }`, timer definitions, dose-log agents.
- One shell component renders any technique: Adult/Pediatric switch (same control and age default as
  `DosingView`), phase tabs with `ChecklistItem` steps, `Timer`s, a dose log (lipid/dantrolene tracker
  pattern: agent, mg, mL, time), and the technique's custom panel.
- **Case-wide total local-anesthetic dose** across Neuraxial + Block, checked against the existing LA
  max-dose calculation for the patient's weight. Complications phase has a button to **SOS → LAST**.
- Uncited values render `NoSourceValue`.

### 3. Custom panels
- **Neuraxial:** Spinal / Epidural / CSE / Caudal (caudal pediatric only); cited regimen per agent (adult from
  `NEURAXIAL_REGIMENS`, pediatric per-kg); epidural test-dose step; **block-height tracker** (dermatome
  S5→T2 with time, trend vs a target level, high-spinal warning, hypotension link).
- **Nerve block:** block picker (upper limb, lower limb, truncal, pediatric-appropriate), side L/R with
  "stop before you block" confirm; cited volume (adult mL, pediatric mL/kg) → mg at chosen concentration;
  shows remaining room under the case-wide LA max **before** injecting; logs into the dose log.
- **Sedation/MAC:** target depth on the ASA continuum with required monitoring; per-kg infusion rates
  (propofol, dexmedetomidine, ketamine, remifentanil) → mL/hr at standard concentrations, pediatric where
  sourced; reassessment timer.
- **TIVA:** infusion calculator (drug, concentration, mcg/kg/min or mg/kg/h → mL/hr), cited induction and
  maintenance ranges (adult vs pediatric propofol), line-patency and processed-EEG steps.

### 4. Sourcing, safety, testing, delivery
- Sourcing: per technique, query the NotebookLM notebook (`mcp__notebooklm__chat_ask`); register sources in
  `src/data/sources.ts` as `secondary` / sign-off pending; bump `DATA_VERSION`; unsupported values →
  `NoSourceValue`; inconsistent printed figures get a `discrepancy` note (as `neuraxial.ts`).
- Safety: pediatric doses follow Dosing's rules (TBW, age-bracket match, hard caps at cited single-dose max);
  max-dose checks use unrounded values; draft / sign-off notice stays visible.
- Testing: unit tests for each new calc (mL/hr, mL/kg, LA case total vs max, block-height trend);
  data-integrity tests (every step/value cited, valid population, no uncited numbers) like
  `src/data/__tests__/conditions.test.ts`; one Playwright E2E spec per technique with adult and pediatric
  patients and hand-computed values, plus type-switch E2E (views follow ticks; New case clears).
- Delivery in four shippable phases: (1) type switch + shell + **Neuraxial**; (2) **Nerve blocks** (+ LA case
  total); (3) **Sedation/MAC**; (4) **TIVA**.

## Files expected to change (for the spec / implementation plan)
- `src/lib/phases.ts` — `IntraopView` gains `neuraxial | block | sedation | tiva`; view list from types;
  `needsBiometrics` covers them.
- `src/store/useAppStore.ts` — `anesthesiaTypes`, `doseLog`, actions; reset in `newCase()`; excluded from
  `partialize` (not persisted).
- `src/App.tsx` — type chips + dynamic `INTRAOP_VIEWS`; render new views.
- New: `src/data/techniques/*.ts`, `src/data/types.ts` additions, `src/components/technique/` (shell +
  4 panels), `src/lib/calc/` additions (infusion, LA case total, block height) with tests,
  `e2e/techniques-*.spec.ts`.

## Reuse (do not rebuild)
- `src/components/hud/StepFlow.tsx`, `src/lib/flow.ts` (`FlowStep`, `currentStepIndex`).
- `src/components/ui/Timer.tsx` + store `timers`, `timerStart|Pause|Reset`.
- `src/components/ui/ChecklistItem.tsx`, `SegmentedControl.tsx`, `NoSourceValue.tsx`, `SourceBadge.tsx`.
- Tracker pattern in `src/components/emergency/LastPanel.tsx` / `MhPanel.tsx`.
- `src/components/LocalAnestheticPanel.tsx` + its LA max-dose calc; `src/data/neuraxial.ts`.
- Pediatric population logic in `src/views/DosingView.tsx` / `DrugCard`.
- Store `newCase()`, `checks`, `openEmergency`.

## Next steps (brainstorming process)
1. Write this design as the spec `docs/superpowers/specs/2026-12-02-intraop-anesthesia-types-design.md`,
   self-review it (placeholders, contradictions, ambiguity, scope) and commit it.
2. Ask the user to review the written spec; revise until approved.
3. Only then invoke the writing-plans skill for the implementation plan (phase 1 first). No product code
   before the user approves that plan and picks an execution method.

## Verification (for the eventual implementation)
- `npm test` (unit + data-integrity), `npx tsc -b`, `npm run build`.
- `npm run test:e2e` including the new technique specs (adult + pediatric, hand-computed values) and the
  existing 26 checks staying green.
- Manual drive in the browser pane: tick GA + Nerve block, run a block, confirm the LA case total and the
  SOS → LAST link; New case clears everything.
