# Intra-op Anesthesia Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add guided, cited workflows for neuraxial, peripheral nerve block, sedation/MAC and TIVA (adult + pediatric) to the Intra-op tab, reached through a multi-select anesthesia-type switch.

**Architecture:** A per-case `anesthesiaTypes` selection drives which Intra-op views exist. Each technique is a cited data record (phases → steps, timers) rendered by one shared `TechniqueWorkflow` shell, plus one custom panel per technique. Local-anesthetic injections from Neuraxial and Block go into the existing `laAdmins` log, so one combined toxicity fraction covers the whole case (including the Dosing tab's LA calculator).

**Tech Stack:** React 19 + TypeScript (strict), Zustand 5, Tailwind 3, Vite 6, Vitest 4 (unit, `src/**/*.test.ts`), Playwright 1.65 (E2E, `e2e/*.spec.ts`, Chrome channel).

**Spec:** `docs/superpowers/specs/2026-12-02-intraop-anesthesia-types-design.md`

## Global Constraints

- Every clinical number or step shown cites registered source ids (`src/data/sources.ts`); the existing `src/data/__tests__/sourceRefs.test.ts` already fails on unregistered literal ids.
- Clinical content comes from the user's NotebookLM notebook ("Anesthesia nootbooks") via `mcp__notebooklm__chat_ask`. A value the notebook cannot support is NOT invented: render `<NoSourceValue topic="…" />`.
- New sources: `verification: 'secondary'`, an `accessNote` stating "Transcribed via the project NotebookLM notebook; pending clinician sign-off." Bump `DATA_VERSION` once per data task (`2026.12.02-draft28`, then 29, 30, 31).
- Per-case state only: `anesthesiaTypes` and any new state are NOT added to `partialize` and ARE reset by `newCase()`. Exception: step ticks reuse `checks`, which the app already persists for every checklist (anonymous ticks; New case clears them). No patient data is written to storage.
- Adult and pediatric: population defaults to `'pediatric'` when `patient.ageYears < 18`, else `'adult'`; user can switch with a `SegmentedControl` labelled `Adult` / `Pediatric` (same as `src/views/DosingView.tsx`).
- Max-dose checks use unrounded values; rounding only for display (`formatMg`, `formatMl` in `src/lib/calc/format.ts`).
- Touch targets ≥ 48 px (`min-h-[48px]`), text + icon for state (never colour alone), existing Tailwind tokens (`clinical-*`).
- No new runtime dependencies. No network calls.
- `npm test`, `npx tsc -b`, `npm run build`, `npm run test:e2e` must all pass at the end of every task that touches them.
- Commit after each task with a Conventional Commit message. Never edit a test or E2E expectation to make a failing check pass unless the expectation itself is proven wrong (say so in the commit body).

## Review Focus

1. **Pediatric LA maximum** — a 20 kg child given bupivacaine must be judged against the pediatric limit, not the adult one; `laCaseStatus` must use `pedsPlainMaxMgPerKg` when population is pediatric (Task 4 test pins this).
2. **No weight entered** — every technique view must still show its steps; only numbers wait for weight (same rule as the SOS fix). Task 5 shell test + each E2E pins it.
3. **Unticking the open view's type** — the app must fall back to the first remaining view, never render a blank Intra-op (Task 3 E2E pins it).
4. **New case** — must clear `anesthesiaTypes` back to `['ga']`, LA entries, technique timers and step ticks (Task 1 unit test + Task 3 E2E).
5. **LA total across techniques** — a spinal plus a block plus a Dosing-tab entry must sum into one fraction; the block panel's "room left" must shrink after the spinal is logged (Task 10 E2E pins it).

---

## File structure

| File | Responsibility |
|---|---|
| `src/data/techniques/types.ts` (new) | `AnesthesiaType`, `TechniqueId`, `Population`, `TechniqueStep`, `TechniquePhase`, `TechniqueTimer`, `TechniqueRecord` |
| `src/data/techniques/neuraxial.ts`, `blocks.ts`, `sedation.ts`, `tiva.ts` (new) | Cited content per technique |
| `src/data/techniques/index.ts` (new) | `TECHNIQUES: Record<TechniqueId, TechniqueRecord>` |
| `src/lib/phases.ts` (modify) | `IntraopView` union, `viewsFor(types)`, `needsBiometrics` |
| `src/store/useAppStore.ts` (modify) | `anesthesiaTypes`, `toggleAnesthesiaType`, `LaAdmin.label`, `addLaEntry`, `newCase` reset |
| `src/lib/calc/laCase.ts` (new) | Case-wide LA status + remaining room (extracted from `LocalAnestheticPanel`) |
| `src/lib/calc/infusion.ts` (new) | Rate → mg/h → mL/h |
| `src/lib/calc/blockHeight.ts` (new) | Dermatome ordering, trend, target comparison |
| `src/lib/population.ts` (new) | `defaultPopulation(ageYears)` |
| `src/components/technique/TechniqueWorkflow.tsx` (new) | Shared shell |
| `src/components/technique/NeuraxialPanel.tsx`, `BlockPanel.tsx`, `SedationPanel.tsx`, `TivaPanel.tsx` (new) | Custom panels |
| `src/components/technique/LaCaseSummary.tsx` (new) | Compact case-wide LA fraction bar reused by Neuraxial and Block |
| `src/App.tsx` (modify) | Type chips, dynamic view switch, render technique views |
| `src/data/__tests__/techniques.test.ts` (new) | Data integrity for all techniques |
| `e2e/techniques.spec.ts` (new) | Switch + workflows E2E |

---

## Phase 1 — Switch, shell, Neuraxial

### Task 1: Types, phases and store state

**Files:**
- Create: `src/data/techniques/types.ts`, `src/lib/population.ts`
- Modify: `src/lib/phases.ts`, `src/store/useAppStore.ts`
- Test: `src/lib/__tests__/phases.test.ts` (extend), `src/store/__tests__/anesthesiaTypes.test.ts` (new)

**Interfaces:**
- Produces:
  - `type AnesthesiaType = 'ga' | 'neuraxial' | 'block' | 'sedation' | 'tiva'`
  - `type TechniqueId = Exclude<AnesthesiaType, 'ga'>`
  - `type Population = 'adult' | 'pediatric'`
  - `type IntraopView = 'dosing' | 'airway' | 'vent' | 'neuraxial' | 'block' | 'sedation' | 'tiva' | 'lists'`
  - `viewsFor(types: AnesthesiaType[]): IntraopView[]`
  - `defaultPopulation(ageYears: number | null): Population`
  - store: `anesthesiaTypes: AnesthesiaType[]`, `toggleAnesthesiaType(t: AnesthesiaType): void`, `LaAdmin.label?: string`, `addLaEntry(e: { anestheticId: string; percent: number; volumeMl: number; withEpi: boolean; label: string }): void`

- [ ] **Step 1: Write the failing tests**

`src/lib/__tests__/phases.test.ts` — append:

```ts
import { viewsFor } from '../phases';

describe('viewsFor', () => {
  it('GA only gives the classic views', () => {
    expect(viewsFor(['ga'])).toEqual(['dosing', 'airway', 'vent', 'lists']);
  });
  it('adds one view per technique, in a fixed order, Lists last', () => {
    expect(viewsFor(['block', 'ga'])).toEqual(['dosing', 'airway', 'vent', 'block', 'lists']);
    expect(viewsFor(['tiva', 'neuraxial', 'sedation'])).toEqual(['neuraxial', 'sedation', 'tiva', 'lists']);
  });
  it('nothing ticked still leaves Lists', () => {
    expect(viewsFor([])).toEqual(['lists']);
  });
});
```

`src/store/__tests__/anesthesiaTypes.test.ts`:

```ts
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../useAppStore';
import { defaultPopulation } from '../../lib/population';

describe('anesthesia types state', () => {
  beforeEach(() => useAppStore.getState().newCase());

  it('starts with GA ticked', () => {
    expect(useAppStore.getState().anesthesiaTypes).toEqual(['ga']);
  });

  it('toggles types on and off', () => {
    const s = useAppStore.getState();
    s.toggleAnesthesiaType('block');
    expect(useAppStore.getState().anesthesiaTypes).toEqual(['ga', 'block']);
    s.toggleAnesthesiaType('ga');
    expect(useAppStore.getState().anesthesiaTypes).toEqual(['block']);
  });

  it('falls back to the first remaining view when the open view disappears', () => {
    const s = useAppStore.getState();
    s.toggleAnesthesiaType('block');
    s.setIntraopView('block');
    s.toggleAnesthesiaType('block');
    expect(useAppStore.getState().intraopView).toBe('dosing');
  });

  it('addLaEntry appends a labelled LA entry', () => {
    useAppStore.getState().addLaEntry({ anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 3, withEpi: false, label: 'Spinal' });
    const [a] = useAppStore.getState().laAdmins;
    expect(a).toMatchObject({ anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 3, withEpi: false, label: 'Spinal' });
  });

  it('New case resets types, view, LA entries, timers and ticks', () => {
    const s = useAppStore.getState();
    s.toggleAnesthesiaType('neuraxial');
    s.setIntraopView('neuraxial');
    s.addLaEntry({ anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 3, withEpi: false, label: 'Spinal' });
    s.timerStart('neuraxial-onset');
    s.toggleCheck('neuraxial-prepare-1');
    s.newCase();
    const n = useAppStore.getState();
    expect(n.anesthesiaTypes).toEqual(['ga']);
    expect(n.intraopView).toBe('dosing');
    expect(n.laAdmins).toEqual([]);
    expect(n.timers).toEqual({});
    expect(n.checks).toEqual({});
  });

  it('anesthesiaTypes is never persisted', () => {
    const persisted = (useAppStore as unknown as { persist: { getOptions: () => { partialize: (s: unknown) => object } } })
      .persist.getOptions().partialize(useAppStore.getState());
    expect(Object.keys(persisted)).not.toContain('anesthesiaTypes');
  });

  it('defaultPopulation: under 18 is pediatric, otherwise adult (unknown age = adult)', () => {
    expect(defaultPopulation(5)).toBe('pediatric');
    expect(defaultPopulation(17.9)).toBe('pediatric');
    expect(defaultPopulation(18)).toBe('adult');
    expect(defaultPopulation(null)).toBe('adult');
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/lib/__tests__/phases.test.ts src/store/__tests__/anesthesiaTypes.test.ts`
Expected: FAIL (`viewsFor` / `toggleAnesthesiaType` / `defaultPopulation` not defined).

- [ ] **Step 3: Implement**

`src/data/techniques/types.ts`:

```ts
export type AnesthesiaType = 'ga' | 'neuraxial' | 'block' | 'sedation' | 'tiva';
export type TechniqueId = Exclude<AnesthesiaType, 'ga'>;
export type Population = 'adult' | 'pediatric';
export type StepPopulation = Population | 'both';

export interface TechniqueStep {
  id: string;
  text: string;
  note?: string;
  critical?: boolean;
  population: StepPopulation;
  sourceIds: string[];
}

export type PhaseId = 'prepare' | 'perform' | 'monitor' | 'complications';

export interface TechniquePhase {
  id: PhaseId;
  title: string;
  steps: TechniqueStep[];
}

export interface TechniqueTimer {
  id: string;
  label: string;
  /** Alert interval choices in seconds; omit for a plain stopwatch. */
  alertOptions?: number[];
}

export interface TechniqueRecord {
  id: TechniqueId;
  title: string;
  phases: TechniquePhase[];
  timers: TechniqueTimer[];
  sourceIds: string[];
}
```

`src/lib/population.ts`:

```ts
import type { Population } from '../data/techniques/types';

/** Same rule as the Dosing tab: under 18 defaults to pediatric; unknown age defaults to adult. */
export const defaultPopulation = (ageYears: number | null): Population =>
  ageYears !== null && ageYears < 18 ? 'pediatric' : 'adult';
```

`src/lib/phases.ts` — replace the `IntraopView` line and add `viewsFor`; widen `needsBiometrics` (it already returns true for every non-lists intra-op view, so no change needed there beyond the type):

```ts
import type { AnesthesiaType } from '../data/techniques/types';

export type IntraopView = 'dosing' | 'airway' | 'vent' | 'neuraxial' | 'block' | 'sedation' | 'tiva' | 'lists';

const ORDER: { type: AnesthesiaType; views: IntraopView[] }[] = [
  { type: 'ga', views: ['dosing', 'airway', 'vent'] },
  { type: 'neuraxial', views: ['neuraxial'] },
  { type: 'block', views: ['block'] },
  { type: 'sedation', views: ['sedation'] },
  { type: 'tiva', views: ['tiva'] },
];

/** Intra-op views for the ticked anesthesia types, in a fixed order; Lists is always last. */
export const viewsFor = (types: AnesthesiaType[]): IntraopView[] => [
  ...ORDER.filter((o) => types.includes(o.type)).flatMap((o) => o.views),
  'lists',
];
```

`src/store/useAppStore.ts`:
- `import type { AnesthesiaType } from '../data/techniques/types';` and `import { viewsFor } from '../lib/phases';`
- `LaAdmin` gets `label?: string;` (shown next to the entry: "Spinal", "Block: TAP (L)").
- In `AppState` (in-memory section): `anesthesiaTypes: AnesthesiaType[];` and actions `toggleAnesthesiaType: (t: AnesthesiaType) => void; addLaEntry: (e: Omit<LaAdmin, 'id'> & { label: string }) => void;`
- Initial state: `anesthesiaTypes: ['ga'],`
- `newCase` adds `anesthesiaTypes: ['ga'], intraopView: 'dosing',`
- Actions:

```ts
      toggleAnesthesiaType: (t) =>
        set((s) => {
          const anesthesiaTypes = s.anesthesiaTypes.includes(t)
            ? s.anesthesiaTypes.filter((x) => x !== t)
            : [...s.anesthesiaTypes, t];
          const views = viewsFor(anesthesiaTypes);
          return { anesthesiaTypes, intraopView: views.includes(s.intraopView) ? s.intraopView : views[0] };
        }),
      addLaEntry: (e) =>
        set((s) => ({
          laAdmins: [...s.laAdmins, { id: `la-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, ...e }],
        })),
```

Do NOT add `anesthesiaTypes` to `partialize`.

- [ ] **Step 4: Run tests and type-check**

Run: `npx vitest run src/lib/__tests__/phases.test.ts src/store/__tests__/anesthesiaTypes.test.ts && npx tsc -b`
Expected: PASS, tsc exit 0. Then `npm test` — all existing tests still pass.

- [ ] **Step 5: Commit**

```bash
git add src/data/techniques/types.ts src/lib/population.ts src/lib/phases.ts src/store/useAppStore.ts src/lib/__tests__/phases.test.ts src/store/__tests__/anesthesiaTypes.test.ts
git commit -m "feat(intraop): add anesthesia-type state, view list per type and labelled LA entries"
```

---

### Task 2: Case-wide local-anesthetic status (extract + pediatric limit)

**Files:**
- Create: `src/lib/calc/laCase.ts`
- Modify: `src/components/LocalAnestheticPanel.tsx` (use the extracted function; behaviour for adults unchanged)
- Test: `src/lib/calc/__tests__/laCase.test.ts`

**Interfaces:**
- Consumes: `LOCAL_ANESTHETICS` (`src/data/medications.ts`), `LaAdmin` (store), `maxAllowedMg`, `combinedToxicityFraction`, `localAnestheticDoseMg` (`src/lib/calc/localAnesthetic.ts`), `resolveWithOverrides` (`src/data/resolve.ts`), `Population`.
- Produces:
  - `laMaxMg(agentId: string, withEpi: boolean, weightKg: number, population: Population, guidelineSet: 'international' | 'local'): number | null`
  - `laCaseStatus(admins: LaAdmin[], weightKg: number, population: Population, guidelineSet: 'international' | 'local'): { total: number; status: 'safe' | 'caution' | 'toxic'; excludedCount: number }`
  - `laRoomMg(agentId: string, withEpi: boolean, admins: LaAdmin[], weightKg: number, population: Population, guidelineSet: 'international' | 'local'): number | null` — mg of that agent that can still be given before the combined fraction reaches 1.0 (`max(0, 1 - total) × maxMg`).

Pediatric rule (Review Focus 1): when `population === 'pediatric'` and `withEpi === false` and the agent has `pedsPlainMaxMgPerKg`, the per-kg limit is `pedsPlainMaxMgPerKg`, capped by the plain record's `absoluteMaxMg`. Pediatric with epinephrine and no pediatric figure → `null` (excluded from the total, which the UI flags as "Total is underestimated", the existing honest behaviour).

- [ ] **Step 1: Write the failing test** (`src/lib/calc/__tests__/laCase.test.ts`)

Read the bupivacaine and lidocaine records in `src/data/medications.ts` (`LOCAL_ANESTHETICS`) first and put their actual numbers in the comments. Expected values below assume lidocaine plain 4.5 mg/kg (abs 300 mg), lidocaine peds plain 5 mg/kg; verify against the file and adjust the arithmetic in the test, not the code, if the data differs.

```ts
import { describe, expect, it } from 'vitest';
import { laCaseStatus, laMaxMg, laRoomMg } from '../laCase';
import type { LaAdmin } from '../../../store/useAppStore';

const entry = (anestheticId: string, percent: number, volumeMl: number, withEpi = false): LaAdmin => ({
  id: `${anestheticId}-${volumeMl}`, anestheticId, percent, volumeMl, withEpi, label: 'test',
});

describe('laMaxMg', () => {
  it('adult lidocaine plain: min(4.5 mg/kg x 70, 300) = 300', () => {
    expect(laMaxMg('lidocaine', false, 70, 'adult', 'international')).toBe(300);
  });
  it('adult lidocaine plain, 50 kg: 4.5 x 50 = 225', () => {
    expect(laMaxMg('lidocaine', false, 50, 'adult', 'international')).toBeCloseTo(225, 6);
  });
  it('pediatric lidocaine plain, 20 kg uses the pediatric 5 mg/kg: 100 mg', () => {
    expect(laMaxMg('lidocaine', false, 20, 'pediatric', 'international')).toBeCloseTo(100, 6);
  });
});

describe('laCaseStatus', () => {
  it('sums dose/max across entries from different techniques', () => {
    // 1% lidocaine 10 mL = 100 mg; 70 kg adult max 300 -> 0.333
    const r = laCaseStatus([entry('lidocaine', 1, 10), entry('lidocaine', 1, 10)], 70, 'adult', 'international');
    expect(r.total).toBeCloseTo(200 / 300, 6);
    expect(r.status).toBe('safe');
  });
  it('empty case is zero and safe', () => {
    expect(laCaseStatus([], 70, 'adult', 'international')).toEqual({ total: 0, status: 'safe', excludedCount: 0 });
  });
});

describe('laRoomMg', () => {
  it('room for more lidocaine after 100 mg in a 70 kg adult: (1 - 1/3) x 300 = 200 mg', () => {
    expect(laRoomMg('lidocaine', false, [entry('lidocaine', 1, 10)], 70, 'adult', 'international')).toBeCloseTo(200, 6);
  });
  it('never negative', () => {
    expect(laRoomMg('lidocaine', false, [entry('lidocaine', 2, 40)], 70, 'adult', 'international')).toBe(0);
  });
});
```

- [ ] **Step 2: Run to verify it fails** — `npx vitest run src/lib/calc/__tests__/laCase.test.ts` → FAIL (module missing).

- [ ] **Step 3: Implement `src/lib/calc/laCase.ts`**

```ts
import { LOCAL_ANESTHETICS } from '../../data/medications';
import { resolveWithOverrides } from '../../data/resolve';
import type { Population } from '../../data/techniques/types';
import type { LaAdmin } from '../../store/useAppStore';
import { combinedToxicityFraction, localAnestheticDoseMg, maxAllowedMg, type ToxicityStatus } from './localAnesthetic';

type GuidelineSet = 'international' | 'local';

export const laMaxMg = (agentId: string, withEpi: boolean, weightKg: number, population: Population, guidelineSet: GuidelineSet): number | null => {
  const agent = LOCAL_ANESTHETICS.find((a) => a.id === agentId);
  if (!agent) return null;
  const record = withEpi ? agent.withEpinephrine : agent.plain;
  if (population === 'pediatric') {
    if (withEpi || agent.pedsPlainMaxMgPerKg === undefined) return null;
    return maxAllowedMg({ mgPerKg: agent.pedsPlainMaxMgPerKg, absoluteMaxMg: agent.plain?.absoluteMaxMg }, weightKg);
  }
  if (!record) return null;
  const which = withEpi ? 'epi' : 'plain';
  const abs = record.absoluteMaxMg !== undefined ? resolveWithOverrides(`la:${agent.id}:${which}:absoluteMaxMg`, record.absoluteMaxMg, guidelineSet).value : undefined;
  const perKg = record.mgPerKg !== undefined ? resolveWithOverrides(`la:${agent.id}:${which}:mgPerKg`, record.mgPerKg, guidelineSet).value : undefined;
  return maxAllowedMg({ mgPerKg: perKg, absoluteMaxMg: abs }, weightKg);
};

export const laCaseStatus = (admins: LaAdmin[], weightKg: number, population: Population, guidelineSet: GuidelineSet): { total: number; status: ToxicityStatus; excludedCount: number } => {
  const rows = admins
    .map((a) => ({ doseMg: localAnestheticDoseMg(a.volumeMl, a.percent), maxMg: laMaxMg(a.anestheticId, a.withEpi, weightKg, population, guidelineSet) }))
    .filter((r) => r.doseMg > 0);
  const countable = rows.filter((r): r is { doseMg: number; maxMg: number } => r.maxMg !== null);
  const { total, status } = combinedToxicityFraction(countable);
  return { total, status, excludedCount: rows.length - countable.length };
};

export const laRoomMg = (agentId: string, withEpi: boolean, admins: LaAdmin[], weightKg: number, population: Population, guidelineSet: GuidelineSet): number | null => {
  const max = laMaxMg(agentId, withEpi, weightKg, population, guidelineSet);
  if (max === null) return null;
  return Math.max(0, 1 - laCaseStatus(admins, weightKg, population, guidelineSet).total) * max;
};
```

In `LocalAnestheticPanel.tsx`: keep `resolveMaxMg` for its display fields (notes, conflict, local-protocol badge) but compute the total with `laCaseStatus(admins, weightKg, defaultPopulation(ageYears), guidelineSet)` (read `ageYears` from `useAppStore((s) => s.patient.ageYears)`), and show each entry's `label` (if present) above the agent picker as `text-xs text-slate-400`. Adult results must be identical to before.

- [ ] **Step 4: Run** — `npx vitest run src/lib/calc/__tests__/laCase.test.ts && npm test && npx tsc -b` → all PASS. Run `npx playwright test audit pediatric` → still 26/26 relevant pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/calc/laCase.ts src/lib/calc/__tests__/laCase.test.ts src/components/LocalAnestheticPanel.tsx
git commit -m "feat(la): extract case-wide local anesthetic status with pediatric plain maximum"
```

---

### Task 3: Type chips and dynamic Intra-op views in the app shell

**Files:**
- Modify: `src/App.tsx`
- Create: `src/components/technique/TechniqueView.tsx` (temporary placeholder body until Task 5 replaces it with the shell; it must render a heading so E2E can find the view)
- Test: `e2e/techniques.spec.ts` (new)

**Interfaces:**
- Consumes: `viewsFor`, `anesthesiaTypes`, `toggleAnesthesiaType`, `intraopView`, `setIntraopView`.
- Produces: `TechniqueView: React.FC<{ id: TechniqueId }>` (Task 5 fills it in); chips are `button`s with `aria-pressed`, inside `role="group"` `aria-label="Anesthesia type"`, labels exactly `GA`, `Neuraxial`, `Nerve block`, `Sedation/MAC`, `TIVA`.

- [ ] **Step 1: Write the failing E2E** (`e2e/techniques.spec.ts`)

```ts
import { expect, test, type Page } from '@playwright/test';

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
```

- [ ] **Step 2: Run** — `npx playwright test techniques` → FAIL (no chips).

- [ ] **Step 3: Implement in `src/App.tsx`**

Replace the static `INTRAOP_VIEWS` with:

```tsx
const VIEW_LABEL: Record<IntraopView, string> = {
  dosing: 'Dosing', airway: 'Airway', vent: 'Vent', neuraxial: 'Neuraxial', block: 'Block', sedation: 'Sedation', tiva: 'TIVA', lists: 'Lists',
};
const TYPE_CHIPS: { type: AnesthesiaType; label: string }[] = [
  { type: 'ga', label: 'GA' },
  { type: 'neuraxial', label: 'Neuraxial' },
  { type: 'block', label: 'Nerve block' },
  { type: 'sedation', label: 'Sedation/MAC' },
  { type: 'tiva', label: 'TIVA' },
];
```

Inside the component read `anesthesiaTypes` and `toggleAnesthesiaType`; in the `activeTab === 'intraop'` block render, above the `SegmentedControl`:

```tsx
<div role="group" aria-label="Anesthesia type" className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
  {TYPE_CHIPS.map(({ type, label }) => {
    const on = anesthesiaTypes.includes(type);
    return (
      <button key={type} type="button" aria-pressed={on} onClick={() => toggleAnesthesiaType(type)}
        className={`min-h-[48px] shrink-0 rounded-xl border px-3 text-sm font-bold touch-manipulation ${on ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200' : 'border-clinical-border bg-clinical-card text-slate-400'}`}>
        {on ? '✓ ' : ''}{label}
      </button>
    );
  })}
</div>
```

and wrap the existing view `SegmentedControl` in `<div className="overflow-x-auto">` with `options={viewsFor(anesthesiaTypes).map((v) => ({ value: v, label: VIEW_LABEL[v] }))}`. Add the conditional renders: `{activeTab === 'intraop' && (['neuraxial','block','sedation','tiva'] as const).includes(intraopView as TechniqueId) && <TechniqueView id={intraopView as TechniqueId} />}`.

`src/components/technique/TechniqueView.tsx` (placeholder, replaced in Task 5):

```tsx
import React from 'react';
import type { TechniqueId } from '../../data/techniques/types';

const TITLE: Record<TechniqueId, string> = { neuraxial: 'Neuraxial', block: 'Nerve block', sedation: 'Sedation / MAC', tiva: 'TIVA' };
export const TechniqueView: React.FC<{ id: TechniqueId }> = ({ id }) => <h2 className="text-lg font-black">{TITLE[id]}</h2>;
```

If the `SegmentedControl` buttons use `flex-1` and get too narrow with 8 options, give the wrapper `min-w-max` so it scrolls instead of squeezing.

- [ ] **Step 4: Run** — `npx playwright test techniques` → 5/5 PASS; `npm run test:e2e` → all existing still pass; `npx tsc -b`.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/components/technique/TechniqueView.tsx e2e/techniques.spec.ts
git commit -m "feat(intraop): add anesthesia-type chips and views that follow the ticked types"
```

---

### Task 4: Technique data integrity test + registry

**Files:**
- Create: `src/data/techniques/index.ts`, `src/data/__tests__/techniques.test.ts`
- Create (empty skeletons filled by later tasks): `src/data/techniques/neuraxial.ts`, `blocks.ts`, `sedation.ts`, `tiva.ts`

**Interfaces:**
- Produces: `TECHNIQUES: Record<TechniqueId, TechniqueRecord>`; each skeleton exports `NEURAXIAL_TECHNIQUE`, `BLOCK_TECHNIQUE`, `SEDATION_TECHNIQUE`, `TIVA_TECHNIQUE` with the four phases `prepare`, `perform`, `monitor`, `complications` (titles `Prepare`, `Perform`, `Monitor`, `Complications`) and empty `steps: []`, `timers: []`, `sourceIds: []`.

- [ ] **Step 1: Write the test** (`src/data/__tests__/techniques.test.ts`)

```ts
import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '../techniques';
import { SOURCE_BY_ID } from '../sources';

const all = Object.values(TECHNIQUES);

describe('technique records', () => {
  it('has exactly the four techniques with the four phases in order', () => {
    expect(Object.keys(TECHNIQUES).sort()).toEqual(['block', 'neuraxial', 'sedation', 'tiva']);
    for (const t of all) expect(t.phases.map((p) => p.id)).toEqual(['prepare', 'perform', 'monitor', 'complications']);
  });

  it('every step cites at least one registered source and has a valid population', () => {
    const bad: string[] = [];
    for (const t of all) for (const p of t.phases) for (const s of p.steps) {
      if (s.sourceIds.length === 0 || s.sourceIds.some((id) => !(id in SOURCE_BY_ID))) bad.push(`${t.id}/${s.id}: sources`);
      if (!['adult', 'pediatric', 'both'].includes(s.population)) bad.push(`${t.id}/${s.id}: population`);
      if (s.text.trim().length < 10) bad.push(`${t.id}/${s.id}: text too short`);
    }
    expect(bad).toEqual([]);
  });

  it('step and timer ids are unique across all techniques and prefixed by the technique id', () => {
    const ids = all.flatMap((t) => [...t.phases.flatMap((p) => p.steps.map((s) => s.id)), ...t.timers.map((x) => x.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of all) for (const id of [...t.phases.flatMap((p) => p.steps.map((s) => s.id)), ...t.timers.map((x) => x.id)]) {
      expect(id.startsWith(`${t.id}-`), id).toBe(true);
    }
  });
});
```

(Later tasks add "has at least N steps, adult and pediatric" assertions for their own technique.)

- [ ] **Step 2: Run** — `npx vitest run src/data/__tests__/techniques.test.ts` → FAIL (module missing).
- [ ] **Step 3: Create the index and four skeletons** so the test passes (empty steps pass the per-step checks vacuously).
- [ ] **Step 4: Run** — PASS; `npx tsc -b`.
- [ ] **Step 5: Commit** — `git commit -m "feat(techniques): add technique registry and data-integrity tests"`

---

### Task 5: Shared `TechniqueWorkflow` shell

**Files:**
- Create: `src/components/technique/TechniqueWorkflow.tsx`, `src/components/technique/LaCaseSummary.tsx`
- Modify: `src/components/technique/TechniqueView.tsx` (render the shell with the right panel)
- Test: extend `e2e/techniques.spec.ts`

**Interfaces:**
- Consumes: `TECHNIQUES`, `defaultPopulation`, `ChecklistItem` (`src/components/ui/ChecklistItem.tsx`, props `checked/onToggle/label/note/critical`), `Timer` (props `id`, `label`, `alertEverySeconds`, `alertOptions`, `onAlertChange`), `SegmentedControl`, `SourceBadge` (`sourceIds`), store `checks`, `toggleCheck`, `openEmergency`, `patient`, `laAdmins`, `guidelineSet`, `laCaseStatus`.
- Produces:
  - `TechniqueWorkflow: React.FC<{ technique: TechniqueRecord; panel: (population: Population) => React.ReactNode }>`
  - `LaCaseSummary: React.FC<{ population: Population }>` — shows "Case local anesthetic: X% of combined maximum" with the same status colours/text as `LocalAnestheticPanel`, or "Enter actual weight" when weight is missing, or the underestimate banner when `excludedCount > 0`.

Behaviour:
1. Header: technique title + `SegmentedControl` `ariaLabel="Population"` options `Adult` / `Pediatric`, local state initialised from `defaultPopulation(ageYears)` and re-synced in a `useEffect` when `ageYears` changes (copy the pattern from `DosingView.tsx` lines with `setPopulation`). If population is `adult` and age < 18, show `WarningBanner level="amber" title="Adult reference mode"`.
2. The custom panel: `panel(population)`.
3. Phase tabs: `role="tablist"` with four `role="tab"` buttons (`Prepare`, `Perform`, `Monitor`, `Complications`), each label followed by ` n/m` ticked count for steps visible in this population.
4. Steps of the selected phase filtered by `s.population === 'both' || s.population === population`, rendered as `ChecklistItem` with `checked={!!checks[s.id]}` `onToggle={() => toggleCheck(s.id)}`, followed by one `SourceBadge` listing the union of the phase's step sources. Empty phase for this population → `NoSourceValue topic={`${technique.title}: ${phase.title} (${population})`}`.
5. In the Complications phase, a red button `Open LAST crisis steps` → `openEmergency('last')` (only for `neuraxial` and `block`).
6. Timers: one `Timer` per `technique.timers`, alert interval kept in local state.
7. Steps never wait for weight (Review Focus 2); only the panel's numbers do.

- [ ] **Step 1: Append failing E2E**

```ts
test('T6 technique view shows population switch, four phase tabs and steps without weight', async ({ page }) => {
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Population' })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveText([/^Prepare/, /^Perform/, /^Monitor/, /^Complications/]);
  await page.getByRole('tab', { name: /^Complications/ }).click();
  await expect(page.getByRole('button', { name: 'Open LAST crisis steps' })).toBeVisible();
});
```

- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** the two components and switch `TechniqueView` to:

```tsx
export const TechniqueView: React.FC<{ id: TechniqueId }> = ({ id }) => (
  <TechniqueWorkflow technique={TECHNIQUES[id]} panel={(population) => PANELS[id](population)} />
);
```

with `PANELS: Record<TechniqueId, (p: Population) => React.ReactNode>` mapping each id to `() => null` for now (Tasks 7, 9, 12, 14 replace one entry each).

- [ ] **Step 4: Run** — `npx playwright test techniques` → 6/6; `npm test`; `npx tsc -b`.
- [ ] **Step 5: Commit** — `git commit -m "feat(techniques): add shared workflow shell with population, phases, steps, timers and LA summary"`

---

### Task 6: Neuraxial content (cited, adult + pediatric)

**Files:**
- Modify: `src/data/techniques/neuraxial.ts`, `src/data/sources.ts` (new sources + `DATA_VERSION = '2026.12.02-draft28'`)
- Create: `src/data/neuraxialPeds.ts` (pediatric per-kg regimens) and add `NeuraxialPedsRegimen` to `src/data/types.ts`
- Test: extend `src/data/__tests__/techniques.test.ts`, extend `src/data/__tests__/neuraxial.test.ts`

**Interfaces:**
- Produces:
  - `NEURAXIAL_TECHNIQUE` steps (ids `neuraxial-<phase>-<n>`), timers `neuraxial-onset` (alerts 120/300 s) and `neuraxial-bp` (alerts 120/180/300 s: BP-check reminder).
  - `interface NeuraxialPedsRegimen { id: string; agent: string; anestheticId: string; route: 'spinal' | 'caudal' | 'epidural'; concPercent: number; mgPerKg?: [number, number]; mlPerKg?: [number, number]; maxMg?: number; ageNote?: string; sourceIds: string[] }`
  - `NEURAXIAL_PEDS_REGIMENS: NeuraxialPedsRegimen[]`
  - `NEURAXIAL_TARGET_LEVELS: { id: string; surgery: string; level: Dermatome; sourceIds: string[] }[]` (export `type Dermatome` from `src/lib/calc/blockHeight.ts`, Task 7 — define the type here first in `src/data/types.ts` as the literal union below and re-export from Task 7's module)

```ts
export type Dermatome =
  | 'S5' | 'S4' | 'S3' | 'S2' | 'S1' | 'L5' | 'L4' | 'L3' | 'L2' | 'L1'
  | 'T12' | 'T11' | 'T10' | 'T9' | 'T8' | 'T7' | 'T6' | 'T5' | 'T4' | 'T3' | 'T2' | 'T1'
  | 'C8' | 'C7' | 'C6' | 'C5' | 'C4';
```

Procedure (do exactly this; no invented values):
1. Load the NotebookLM tools: `ToolSearch` query `notebooklm` (max 30). Find the notebook with `mcp__notebooklm__notebook_list` (name contains "Anesthesia"). Start a chat with `mcp__notebooklm__chat_start` and ask, one at a time, citing sources:
   - "Steps to prepare, perform and monitor a spinal anesthetic and an epidural in adults, including test dose, with sources."
   - "Pediatric spinal and caudal anesthesia: drugs, concentrations, doses in mg/kg or volumes in mL/kg, maximum doses, with sources."
   - "Target sensory block levels for common surgeries (cesarean, TURP, hip, knee, inguinal hernia), with sources."
   - "Complications of neuraxial anesthesia and their first management steps: hypotension, high/total spinal, LAST, PDPH, with sources."
2. For each source the notebook cites, reuse an existing id in `SOURCES` if it is the same book (e.g. `miller-6e`, `oxford-handbook`, `anesthesia-considerations`); otherwise add a new `ClinicalSource` with `tier: 3`, `verification: 'secondary'`, `url: PROJECT_NOTEBOOK_URL` (import from `./conditions`), `accessNote: 'Transcribed via the project NotebookLM notebook; pending clinician sign-off.'`.
3. Write steps as short imperative sentences (≥ 10 chars), `critical: true` for safety-critical ones, `population` set honestly (`both` only if the source covers both). Every number in a step's text must appear in the cited source answer.
4. Anything asked for but not supported by the notebook: do not add it; list it in the commit body under "Not sourced".
5. Save the raw NotebookLM answers to `docs/superpowers/sourcing/2026-12-02-neuraxial.md` (question, answer, citations) so the reviewer can check every value.

- [ ] **Step 1: Extend the tests first**

```ts
// techniques.test.ts
it('neuraxial has adult and pediatric steps in every phase except possibly complications', () => {
  const t = TECHNIQUES.neuraxial;
  for (const p of t.phases.slice(0, 3)) {
    expect(p.steps.some((s) => s.population !== 'pediatric'), `${p.id} adult`).toBe(true);
    expect(p.steps.some((s) => s.population !== 'adult'), `${p.id} pediatric`).toBe(true);
  }
  expect(t.timers.map((x) => x.id)).toEqual(['neuraxial-onset', 'neuraxial-bp']);
});
```

```ts
// neuraxial.test.ts
import { NEURAXIAL_PEDS_REGIMENS, NEURAXIAL_TARGET_LEVELS } from '../neuraxialPeds';
import { LOCAL_ANESTHETICS } from '../medications';
it('pediatric regimens reference a known local anesthetic and give a per-kg dose or volume', () => {
  for (const r of NEURAXIAL_PEDS_REGIMENS) {
    expect(LOCAL_ANESTHETICS.some((a) => a.id === r.anestheticId), r.id).toBe(true);
    expect(r.mgPerKg !== undefined || r.mlPerKg !== undefined, r.id).toBe(true);
    expect(r.sourceIds.length).toBeGreaterThan(0);
  }
});
it('target levels are cited', () => {
  for (const l of NEURAXIAL_TARGET_LEVELS) expect(l.sourceIds.length, l.id).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** follow the procedure above. **Step 4:** `npm test` → PASS (including `sourceRefs.test.ts`), `npx tsc -b`.
- [ ] **Step 5: Commit** — `git commit -m "feat(neuraxial): add cited adult and pediatric neuraxial workflow content"` with a "Not sourced" list in the body.

---

### Task 7: Neuraxial panel (mode, dose, block-height tracker, LA logging)

**Files:**
- Create: `src/lib/calc/blockHeight.ts`, `src/components/technique/NeuraxialPanel.tsx`
- Modify: `src/components/technique/TechniqueView.tsx` (`PANELS.neuraxial`), `src/store/useAppStore.ts` (block-height readings)
- Test: `src/lib/calc/__tests__/blockHeight.test.ts`, extend `e2e/techniques.spec.ts`

**Interfaces:**
- Consumes: `NEURAXIAL_REGIMENS` (`src/data/neuraxial.ts`, adult, 70 kg, never scaled), `NEURAXIAL_PEDS_REGIMENS`, `NEURAXIAL_TARGET_LEVELS`, `addLaEntry`, `LaCaseSummary`, `laRoomMg`.
- Produces:
  - `DERMATOMES: Dermatome[]` (caudal → cranial, `S5` … `C4`), `levelIndex(d: Dermatome): number`
  - `blockTrend(readings: { level: Dermatome; atMs: number }[]): 'rising' | 'falling' | 'stable' | 'none'` (compares last two readings)
  - `aboveTarget(level: Dermatome, target: Dermatome): boolean` (strictly more cranial)
  - `isCervical(level: Dermatome): boolean`
  - store: `blockReadings: { level: Dermatome; atMs: number }[]`, `addBlockReading(level: Dermatome): void`, `undoBlockReading(): void`; reset in `newCase`; not persisted.
  - `NeuraxialPanel: React.FC<{ population: Population }>`

- [ ] **Step 1: Unit tests** (`blockHeight.test.ts`)

```ts
import { describe, expect, it } from 'vitest';
import { DERMATOMES, aboveTarget, blockTrend, isCervical, levelIndex } from '../blockHeight';

describe('blockHeight', () => {
  it('orders dermatomes caudal to cranial', () => {
    expect(DERMATOMES[0]).toBe('S5');
    expect(DERMATOMES.at(-1)).toBe('C4');
    expect(levelIndex('T4')).toBeGreaterThan(levelIndex('T10'));
  });
  it('trend compares the last two readings', () => {
    expect(blockTrend([])).toBe('none');
    expect(blockTrend([{ level: 'T10', atMs: 1 }])).toBe('none');
    expect(blockTrend([{ level: 'T10', atMs: 1 }, { level: 'T6', atMs: 2 }])).toBe('rising');
    expect(blockTrend([{ level: 'T6', atMs: 1 }, { level: 'T8', atMs: 2 }])).toBe('falling');
    expect(blockTrend([{ level: 'T6', atMs: 1 }, { level: 'T6', atMs: 2 }])).toBe('stable');
  });
  it('aboveTarget is strictly more cranial', () => {
    expect(aboveTarget('T2', 'T4')).toBe(true);
    expect(aboveTarget('T4', 'T4')).toBe(false);
    expect(aboveTarget('T6', 'T4')).toBe(false);
  });
  it('flags cervical levels', () => {
    expect(isCervical('C8')).toBe(true);
    expect(isCervical('T1')).toBe(false);
  });
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** `blockHeight.ts`:

```ts
import type { Dermatome } from '../../data/types';
export type { Dermatome };

export const DERMATOMES: Dermatome[] = [
  'S5', 'S4', 'S3', 'S2', 'S1', 'L5', 'L4', 'L3', 'L2', 'L1',
  'T12', 'T11', 'T10', 'T9', 'T8', 'T7', 'T6', 'T5', 'T4', 'T3', 'T2', 'T1',
  'C8', 'C7', 'C6', 'C5', 'C4',
];
export const levelIndex = (d: Dermatome): number => DERMATOMES.indexOf(d);
export const aboveTarget = (level: Dermatome, target: Dermatome): boolean => levelIndex(level) > levelIndex(target);
export const isCervical = (level: Dermatome): boolean => level.startsWith('C');
export const blockTrend = (r: { level: Dermatome; atMs: number }[]): 'rising' | 'falling' | 'stable' | 'none' => {
  if (r.length < 2) return 'none';
  const d = levelIndex(r[r.length - 1].level) - levelIndex(r[r.length - 2].level);
  return d > 0 ? 'rising' : d < 0 ? 'falling' : 'stable';
};
```

Panel contents (top to bottom):
1. `SegmentedControl ariaLabel="Neuraxial technique"`: `Spinal`, `Epidural`, `CSE`, and `Caudal` only when population is pediatric.
2. Regimen block:
   - Adult: list `NEURAXIAL_REGIMENS` filtered by route (`CSE` shows spinal + epidural), printed exactly as stored (agent, concentration, volume range, total mg, baricity, duration, `discrepancy` note) with `SourceBadge`, plus the existing caption "Reference for a 70 kg adult; not scaled by weight".
   - Pediatric: `NEURAXIAL_PEDS_REGIMENS` for the route; with weight entered show `mg = mgPerKg × weight` (range) and/or `mL = mlPerKg × weight`, capped at `maxMg` when present ("capped at X mg"); without weight show the per-kg figures and "Enter actual weight to calculate".
3. "Log injection" form: agent picker (the regimens' `anestheticId`s), concentration (%), volume (`NumericStepper`, mL), epinephrine checkbox, label auto-set to `Spinal` / `Epidural` / `Caudal` → `addLaEntry`. Show `laRoomMg` for the chosen agent before logging ("Room left before combined maximum: N mg ≈ N mL at C%"). Then `LaCaseSummary`.
4. Block-height tracker: target select from `NEURAXIAL_TARGET_LEVELS` (or "No target"), a dermatome picker (`DERMATOMES`, horizontally scrolling buttons), `Record level` → `addBlockReading`, list of readings with times (HH:MM), trend text (`Rising` / `Falling` / `Stable`), red `WarningBanner` "Level above target" when `aboveTarget(last, target)`, and red "Cervical level: high spinal risk" when `isCervical(last)` with a button to the Complications phase guidance (scroll to phase tab) — cite the source attached to the corresponding complications step.

- [ ] **Step 4: E2E** — append to `e2e/techniques.spec.ts` (copy the `keypad` / `setPatient` helpers from `e2e/pediatric.spec.ts`; values below are hand-computed from the regimen you transcribed in Task 6 — write the actual numbers into the test with the arithmetic in a comment):

```ts
test('N1 adult neuraxial: regimens shown unscaled, logging a spinal updates the case LA total', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await expect(page.getByText(/Reference for a 70 kg adult/)).toBeVisible();
  // log 0.5% bupivacaine 3 mL = 15 mg; adult bupivacaine plain max from LOCAL_ANESTHETICS for 70 kg = <X> mg
  // expected fraction = 15 / <X>  -> shown as <round(15/X*100)>%
  // ...drive the form, then:
  // await expect(page.getByText('<expected>%')).toBeVisible();
});

test('N2 pediatric caudal: volume = mL/kg x weight from the cited regimen', async ({ page }) => {
  await setPatient(page, { kg: '20', cm: '110', sex: 'Male', age: '5' });
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  await page.getByRole('radio', { name: 'Caudal', exact: true }).click();
  // expected = <mlPerKg from NEURAXIAL_PEDS_REGIMENS> x 20 kg = <V> mL  (write the number)
});

test('N3 block-height tracker: rising level above target shows the warning', async ({ page }) => {
  await chip(page, 'Neuraxial').click();
  await page.getByRole('radio', { name: 'Neuraxial', exact: true }).click();
  // choose a target T4, record T10 then T2 -> "Rising" and "Level above target"
});
```

The implementer must replace every `<…>` with the concrete number computed by hand from the committed data and keep the arithmetic comment. A test that only checks visibility of a label is not enough for N1 and N2.

- [ ] **Step 5: Run** — unit + `npx playwright test techniques` + full `npm run test:e2e` + `npx tsc -b` → PASS. **Commit** — `git commit -m "feat(neuraxial): add neuraxial panel with pediatric dosing, LA logging and block-height tracker"`

---

## Phase 2 — Nerve blocks

### Task 8: Nerve block content (cited, adult + pediatric)

**Files:** Modify `src/data/techniques/blocks.ts`, `src/data/sources.ts` (`DATA_VERSION = '2026.12.02-draft29'`); create `src/data/blockCatalog.ts`; add `BlockRecord` to `src/data/types.ts`; save answers to `docs/superpowers/sourcing/2026-12-02-blocks.md`.

**Interfaces:**
- Produces:

```ts
export interface BlockRecord {
  id: string;                     // e.g. 'interscalene'
  name: string;                   // 'Interscalene'
  region: 'upper-limb' | 'lower-limb' | 'truncal' | 'head-neck';
  indications: string[];
  adultVolumeMl?: [number, number];
  pedsMlPerKg?: [number, number];
  pedsMaxMl?: number;
  typicalAgents: string[];        // LOCAL_ANESTHETICS ids
  cautions: string[];             // e.g. phrenic nerve block for interscalene
  population: 'adult' | 'pediatric' | 'both';
  sourceIds: string[];
}
export const BLOCK_CATALOG: BlockRecord[];
```

- `BLOCK_TECHNIQUE` steps include a `critical: true` "Stop before you block: confirm site and side" step in `perform`, timers `block-onset` (alerts 300/600 s).

Procedure: same as Task 6 with questions:
- "Peripheral nerve blocks: indications, local anesthetic volumes in mL for adults and mL/kg for children, cautions, for interscalene, supraclavicular, infraclavicular, axillary, femoral, adductor canal, popliteal sciatic, TAP, ESP, PECS, QL, rectus sheath, penile, ilioinguinal, with sources."
- "Steps to prepare, perform (stop before you block, ultrasound, aspiration, incremental injection) and monitor a peripheral nerve block, and the first management of complications, with sources."

Only include blocks the notebook supports; list the rest under "Not sourced".

- [ ] Tests first (append to `techniques.test.ts`):

```ts
import { BLOCK_CATALOG } from '../blockCatalog';
it('every catalogued block is cited and has a volume for each population it claims', () => {
  for (const b of BLOCK_CATALOG) {
    expect(b.sourceIds.length, b.id).toBeGreaterThan(0);
    if (b.population !== 'pediatric') expect(b.adultVolumeMl, `${b.id} adult volume`).toBeDefined();
    if (b.population !== 'adult') expect(b.pedsMlPerKg, `${b.id} peds mL/kg`).toBeDefined();
    for (const a of b.typicalAgents) expect(LOCAL_ANESTHETICS.some((x) => x.id === a), `${b.id}/${a}`).toBe(true);
  }
});
it('block workflow has the stop-before-you-block step marked critical', () => {
  expect(TECHNIQUES.block.phases[1].steps.some((s) => s.critical && /stop before you block/i.test(s.text))).toBe(true);
});
```

- [ ] Run → FAIL; follow procedure; run → PASS; `npx tsc -b`; commit `feat(blocks): add cited adult and pediatric nerve block catalog and workflow`.

---

### Task 9: Block panel

**Files:** Create `src/components/technique/BlockPanel.tsx`, `src/lib/calc/blockVolume.ts`; modify `TechniqueView.tsx` (`PANELS.block`); tests `src/lib/calc/__tests__/blockVolume.test.ts`.

**Interfaces:**
- Consumes: `BLOCK_CATALOG`, `LOCAL_ANESTHETICS`, `laRoomMg`, `addLaEntry`, `LaCaseSummary`, `localAnestheticDoseMg`.
- Produces: `blockVolumeMl(block: BlockRecord, population: Population, weightKg: number | null): [number, number] | null` — adult → `adultVolumeMl`; pediatric → `pedsMlPerKg × weight`, each bound capped at `pedsMaxMl` when set; pediatric without weight → `null`.

- [ ] Unit test:

```ts
import { describe, expect, it } from 'vitest';
import { blockVolumeMl } from '../blockVolume';
import type { BlockRecord } from '../../../data/types';

const b: BlockRecord = { id: 'x', name: 'X', region: 'truncal', indications: [], adultVolumeMl: [15, 20], pedsMlPerKg: [0.2, 0.5], pedsMaxMl: 8, typicalAgents: [], cautions: [], population: 'both', sourceIds: ['miller-6e'] };

describe('blockVolumeMl', () => {
  it('adult uses the printed range', () => expect(blockVolumeMl(b, 'adult', 70)).toEqual([15, 20]));
  it('pediatric scales by weight', () => expect(blockVolumeMl(b, 'pediatric', 10)).toEqual([2, 5]));
  it('pediatric caps at the maximum volume', () => expect(blockVolumeMl(b, 'pediatric', 30)).toEqual([6, 8]));
  it('pediatric without weight is null', () => expect(blockVolumeMl(b, 'pediatric', null)).toBeNull());
});
```

Implementation:

```ts
import type { BlockRecord } from '../../data/types';
import type { Population } from '../../data/techniques/types';

export const blockVolumeMl = (b: BlockRecord, population: Population, weightKg: number | null): [number, number] | null => {
  if (population === 'adult') return b.adultVolumeMl ?? null;
  if (!b.pedsMlPerKg || weightKg === null) return null;
  const cap = (v: number) => (b.pedsMaxMl !== undefined ? Math.min(v, b.pedsMaxMl) : v);
  return [cap(b.pedsMlPerKg[0] * weightKg), cap(b.pedsMlPerKg[1] * weightKg)];
};
```

Panel: region filter (`SegmentedControl` Upper limb / Lower limb / Truncal / Head & neck — only regions present), block list filtered by population, selected block shows indications, cautions, `SourceBadge`, volume range from `blockVolumeMl` (or per-kg text + "Enter actual weight"), side `Left` / `Right` (`SegmentedControl ariaLabel="Side"`, required), checkbox "Site and side confirmed (stop before you block)" — the Log button stays disabled until side chosen and the box ticked. Agent from `typicalAgents`, concentration, volume → shows mg and `laRoomMg` before logging, then `addLaEntry({ ..., label: `Block: ${name} (${side === 'left' ? 'L' : 'R'})` })`. `LaCaseSummary` underneath.

- [ ] Run unit tests; commit `feat(blocks): add block panel with side confirmation, weight-based volumes and LA room`.

---

### Task 10: Blocks E2E incl. case-wide LA total

**Files:** extend `e2e/techniques.spec.ts`.

Tests (concrete numbers from the committed data; arithmetic in comments):
- `B1` adult: choose a block with `adultVolumeMl`, expect the printed range text.
- `B2` pediatric 20 kg: expected `pedsMlPerKg × 20` (capped) shown.
- `B3` Log is disabled until side + confirmation; after logging, an entry labelled `Block: <name> (L)` appears in Intra-op › Dosing › Local anesthetic calculator.
- `B4` (Review Focus 5) 70 kg adult: log a spinal (Neuraxial) 0.5% bupivacaine 3 mL (15 mg), then open Block and check "Room left" for bupivacaine equals `(1 - 15/X) × X` = `X - 15` mg where X is the adult bupivacaine max for 70 kg from `LOCAL_ANESTHETICS`; the combined % equals `15/X`.
- `B5` pediatric 20 kg with bupivacaine: the case LA % uses the pediatric plain maximum (`pedsPlainMaxMgPerKg × 20`).

Run full E2E; commit `test(e2e): cover nerve block workflow and case-wide LA total`.

---

## Phase 3 — Sedation / MAC

### Task 11: Infusion calculator (shared by Sedation and TIVA)

**Files:** Create `src/lib/calc/infusion.ts`; test `src/lib/calc/__tests__/infusion.test.ts`.

**Interfaces:**
- Produces:

```ts
export type InfusionRateUnit = 'mcg/kg/min' | 'mcg/kg/h' | 'mg/kg/h';
export const mgPerHour = (rate: number, unit: InfusionRateUnit, weightKg: number): number;
export const mlPerHour = (rate: number, unit: InfusionRateUnit, weightKg: number, concMgPerMl: number): number | null; // null when conc <= 0
```

- [ ] Test (hand-computed):

```ts
import { describe, expect, it } from 'vitest';
import { mgPerHour, mlPerHour } from '../infusion';

describe('infusion', () => {
  it('propofol 100 mcg/kg/min, 70 kg = 420 mg/h = 42 mL/h at 10 mg/mL', () => {
    expect(mgPerHour(100, 'mcg/kg/min', 70)).toBeCloseTo(420, 6);
    expect(mlPerHour(100, 'mcg/kg/min', 70, 10)).toBeCloseTo(42, 6);
  });
  it('dexmedetomidine 0.5 mcg/kg/h, 70 kg = 35 mcg/h = 8.75 mL/h at 4 mcg/mL', () => {
    expect(mlPerHour(0.5, 'mcg/kg/h', 70, 0.004)).toBeCloseTo(8.75, 6);
  });
  it('remifentanil 0.1 mcg/kg/min, 70 kg = 0.42 mg/h = 8.4 mL/h at 50 mcg/mL', () => {
    expect(mlPerHour(0.1, 'mcg/kg/min', 70, 0.05)).toBeCloseTo(8.4, 6);
  });
  it('ketamine 0.5 mg/kg/h, 20 kg child = 10 mg/h = 1 mL/h at 10 mg/mL', () => {
    expect(mlPerHour(0.5, 'mg/kg/h', 20, 10)).toBeCloseTo(1, 6);
  });
  it('rejects a zero concentration', () => expect(mlPerHour(1, 'mg/kg/h', 70, 0)).toBeNull());
});
```

Implementation:

```ts
export type InfusionRateUnit = 'mcg/kg/min' | 'mcg/kg/h' | 'mg/kg/h';
export const mgPerHour = (rate: number, unit: InfusionRateUnit, weightKg: number): number =>
  unit === 'mcg/kg/min' ? (rate * weightKg * 60) / 1000 : unit === 'mcg/kg/h' ? (rate * weightKg) / 1000 : rate * weightKg;
export const mlPerHour = (rate: number, unit: InfusionRateUnit, weightKg: number, concMgPerMl: number): number | null =>
  concMgPerMl > 0 ? mgPerHour(rate, unit, weightKg) / concMgPerMl : null;
```

Commit `feat(calc): add infusion rate to mL/h calculator`.

### Task 12: Sedation content + panel

**Files:** `src/data/techniques/sedation.ts`, `src/data/infusionRegimens.ts` (new, shared with TIVA), `src/data/sources.ts` (`draft30`), `src/components/technique/SedationPanel.tsx`, `TechniqueView.tsx`; sourcing log `docs/superpowers/sourcing/2026-12-02-sedation.md`.

**Interfaces:**

```ts
export interface InfusionRegimen {
  id: string;                     // 'sed-propofol-adult'
  drug: string;
  use: 'sedation' | 'tiva-induction' | 'tiva-maintenance';
  population: 'adult' | 'pediatric';
  unit: InfusionRateUnit;
  range: [number, number];
  defaultRate: number;
  concentrations: { label: string; mgPerMl: number }[]; // standard syringe strengths from the source
  note?: string;
  sourceIds: string[];
}
export const INFUSION_REGIMENS: InfusionRegimen[];
export const SEDATION_DEPTHS: { id: 'minimal' | 'moderate' | 'deep'; label: string; description: string; monitoring: string[]; sourceIds: string[] }[];
```

NotebookLM questions: "ASA continuum of sedation depth definitions and monitoring requirements", "Sedation/MAC infusion and bolus doses for propofol, dexmedetomidine, ketamine, remifentanil in adults and children with standard concentrations", "Rescue and complications of procedural sedation".

Tests first (append to `techniques.test.ts`): every `INFUSION_REGIMENS` entry has `range[0] <= defaultRate <= range[1]`, ≥ 1 concentration with `mgPerMl > 0`, cited; `SEDATION_DEPTHS` has the three ids in order; sedation has a timer `sedation-reassess` (alerts 300/600/900 s).

Panel: depth picker (`SegmentedControl ariaLabel="Target depth"`) with description + monitoring list + `SourceBadge`; for each sedation regimen of the population: drug, cited range, rate `NumericStepper` (min = range[0], max = range[1], default `defaultRate`), concentration chooser, and `mlPerHour` result as `UnitValue` "mL/h" (or "Enter actual weight"). Out-of-range is impossible by stepper bounds.

E2E (`S1` adult 70 kg propofol default → expected mL/h hand-computed from the committed `defaultRate` and concentration; `S2` pediatric 20 kg equivalent; `S3` depth "Deep" shows capnography in monitoring if the source lists it). Commit `feat(sedation): add cited sedation/MAC workflow with depth targets and infusion calculator`.

---

## Phase 4 — TIVA

### Task 13: TIVA content + panel

**Files:** `src/data/techniques/tiva.ts`, extend `src/data/infusionRegimens.ts` with `use: 'tiva-induction' | 'tiva-maintenance'` entries, `src/data/sources.ts` (`draft31`), `src/components/technique/TivaPanel.tsx`, `TechniqueView.tsx`; sourcing log `docs/superpowers/sourcing/2026-12-02-tiva.md`.

NotebookLM questions: "Manual TIVA propofol and remifentanil infusion schemes for adults and children (e.g. 10-8-6), dexmedetomidine adjunct, standard syringe concentrations", "TIVA safety: dedicated line, line patency checks, processed EEG / depth monitoring, awareness prevention", with sources. TCI models are out of scope: if the notebook offers Marsh/Schnider/Eleveld, do not implement them.

Tests: TIVA has steps on line patency and depth monitoring in `monitor` (regex `/line|cannula/i` and `/EEG|BIS|depth/i`), timer `tiva-line-check` (alerts 600/900 s); TIVA regimens satisfy the same invariants as Task 12.

Panel: two sections "Induction" and "Maintenance" listing the TIVA regimens for the population, each with rate stepper, concentration, `mlPerHour`, plus `WarningBanner level="info"` "Manual infusion only. No target-controlled infusion model in this version."

E2E: `V1` adult 70 kg propofol maintenance default rate → hand-computed mL/h; `V2` pediatric 20 kg; `V3` the TCI notice is visible. Commit `feat(tiva): add cited TIVA workflow with manual infusion calculator`.

---

## Task 14: Documentation, data version and full verification

**Files:** `README.md` (Intra-op section and tab table: anesthesia-type chips, the four technique views, case-wide LA total; test counts), `docs/e2e-audit-2026-11-25.md` untouched; new `docs/e2e-audit-2026-12-02-techniques.md` (results table of all new E2E with hand-computed values, "Not sourced" lists from Tasks 6/8/12/13).

- [ ] Run and paste real output into the audit doc: `npm test`, `npx tsc -b`, `npm run build`, `npm run test:e2e`.
- [ ] Manual drive in the browser pane (`preview_start anesth-helper-dev`): tick GA + Nerve block, run a block, confirm the LA case total and SOS → LAST link; New case clears everything; screenshot to `docs/`.
- [ ] Commit `docs: document anesthesia-type workflows and record verification results`.
