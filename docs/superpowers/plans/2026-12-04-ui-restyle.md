# UI Restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle AnesthAssist in the agreed Navigator-inspired look (Dark and Light) and split the crowded Pre-op, Dosing and technique screens into guided steps.

**Architecture:** Phase A changes the look at its single source (palette tokens, bundled fonts, a `Chip` primitive), so every screen picks it up. Phase B adds one shared `StepFrame` + `StepSection` (context-based, so every step's content stays mounted and component state survives step changes) and adopts it in Pre-op, Dosing and the four technique views. No clinical value, data file or calculator changes.

**Tech Stack:** React 19, TypeScript strict, Tailwind 3 (CSS-variable theme in `src/theme/palette.ts`), Zustand 5, Vitest 4 (`renderToStaticMarkup` for component unit tests, see `src/components/technique/__tests__/TivaPanel.test.ts`), Playwright 1.65 (installed Chrome, `e2e/*.spec.ts`, retries off), `lucide-react` icons, `@fontsource-variable/geist` and `@fontsource-variable/geist-mono` (new).

**Spec:** `docs/superpowers/specs/2026-12-04-ui-restyle-design.md` (read it first). Branch: `feat/ui-restyle`.

## Global Constraints

- No clinical value changes: no edit to `src/data/**` or `src/lib/calc/**`; no change to any dose, range, threshold, citation, warning text or calculation.
- Warnings are never hidden: a red or amber warning renders on every step where the user could act on it.
- The case local anesthetic total (`LaCaseSummary`) is visible on all four Neuraxial and all four Block steps.
- Touch targets at least 48 px with at least 8 px between targets; no horizontal scroll at 320 px.
- Text contrast at least 4.5:1 (normal) and 3:1 (large text and icons) in both themes, enforced by unit tests.
- Existing E2E tests change only by adding step navigation (`goToStep`); no assertion or hand-computed expected value is weakened, loosened or removed. If a test cannot pass without changing what it checks, stop and report it.
- SOS stays dark in both themes. The Appearance setting (System / Light / Dark) keeps working. The app stays fully offline: fonts are bundled, no network requests.
- Step state is in memory only (never persisted). New case returns every step screen to its first step.
- Never `retries`, never raise timeouts, never `test.skip`.
- Verification gate for every task: `npx tsc -b`, `npm test`, `npm run build`, `npm run test:e2e` all green (the E2E suite twice in a row at the end of Tasks 4 to 8).

## Review Focus

Inputs the spec implies that a user would hit, each pinned by a test in the owning task:

1. A warning on a hidden step: planned dose above remaining maximum, the under-3-years propofol banner, and the population-mismatch banner must be visible on the step where the action happens (Tasks 6 and 7).
2. State lost on step change: Block side, confirmation and block choice, Neuraxial form values, and running timers must survive Prepare, Dose, Monitor and back (Task 7; Task 3 keeps all sections mounted).
3. Search then clear in Dosing must return to the step the user was on, and a situation chip then "Back to all steps" must not lose the step (Task 5).
4. New case must reset every step screen to step 1 and leave no stale step (Task 3 `useStepState`, tested in Tasks 4 to 7).
5. Long titles at 320 px ("Pressors / Inotropes / Antihypertensives") must wrap, not overflow or push Back/Next off screen (Tasks 3 and 8).

## File Structure

| File | Responsibility |
|---|---|
| `src/theme/palette.ts` (modify) | Navy slate ramp, new CLINICAL tokens |
| `src/theme/__tests__/palette.test.ts`, `classGuard.test.ts` (modify) | Pin the new values and the contrast rules |
| `src/index.css`, `tailwind.config.js`, `index.html`, `vite.config.ts` (modify) | Fonts, radius, shadows, theme-color |
| `src/components/ui/Chip.tsx` (create) | Tinted status chip, always labelled |
| `src/lib/steps.ts` (create) | Pure step helpers (`clampIndex`, `nextStepId`, `prevStepId`) |
| `src/components/ui/StepFrame.tsx` (create) | `StepFrame`, `StepSection`, `useStepNav`, `useStepState` |
| `src/store/useAppStore.ts` (modify) | `caseEpoch` counter bumped by `newCase()` |
| `src/views/PreopView.tsx` (create) | Pre-op as four steps |
| `src/views/DosingView.tsx` (modify) | Dosing as category steps |
| `src/components/technique/*` (modify) | Technique views as four steps |
| `e2e/_steps.ts` (create), `e2e/*.spec.ts` (modify) | `goToStep` helper, navigation added to affected tests |

---

### Task 1: Design tokens, fonts and Chip

**Files:**
- Modify: `src/theme/palette.ts`, `src/theme/__tests__/palette.test.ts`, `src/theme/__tests__/classGuard.test.ts`, `src/index.css`, `tailwind.config.js`, `index.html`, `vite.config.ts`, `src/main.tsx`, `package.json`
- Create: `src/components/ui/Chip.tsx`, `src/components/ui/__tests__/Chip.test.ts`

**Interfaces:**
- Produces: `Chip` with props `{ variant: 'ok' | 'info' | 'caution' | 'danger'; children: React.ReactNode }`; CSS variable font stack `font-sans` = Geist, `font-mono` = Geist Mono.

- [ ] **Step 1: Install the fonts**

Run: `npm install @fontsource-variable/geist @fontsource-variable/geist-mono`
Add to the top of `src/main.tsx`:

```ts
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
```

- [ ] **Step 2: Write the failing palette tests**

In `src/theme/__tests__/palette.test.ts` replace the first test ("dark values are exactly Tailwind defaults ...") with:

```ts
it('accent families keep the Tailwind default dark values; slate uses the navy ramp; clinical dark tokens are pinned', () => {
  for (const f of FAMILIES.filter((x) => x !== 'slate')) {
    for (const s of SHADES) expect(shadeHex(f, s, 'dark'), `${f}-${s}`).toBe((colors as unknown as Record<string, Record<number, string>>)[f][s]);
  }
  expect(SLATE_RAMP).toEqual({
    50: '#F3F7FA', 100: '#E8EFF5', 200: '#D2DEE7', 300: '#B3C4D1', 400: '#93A7B6', 500: '#6B8294',
    600: '#4A6275', 700: '#2F4658', 800: '#233341', 900: '#121E29', 950: '#0A131B',
  });
  expect(CLINICAL.dark).toEqual({
    bg: '#0A131B', card: '#121E29', border: '#233341', 'border-light': '#2F4658',
    cyan: '#06b6d4', red: '#ef4444', emerald: '#10b981', amber: '#f59e0b', purple: '#a855f7',
  });
  expect(CLINICAL.light.bg).toBe('#EEF3F8');
  expect(CLINICAL.light.card).toBe('#FFFFFF');
});
```

Add `SLATE_RAMP` to the import from `../palette`. Keep every other existing test. Update `classGuard.test.ts` so the hard-coded-hex guard also forbids the new dark hexes: change the regex to `/\[#(090d16|131b2e|0A131B|121E29)\]/i`.

- [ ] **Step 3: Run to verify they fail**

Run: `npx vitest run src/theme`
Expected: FAIL (`SLATE_RAMP` not exported).

- [ ] **Step 4: Implement the tokens**

In `src/theme/palette.ts` add and use:

```ts
/** Navy-tinted slate ramp (dark theme). Card = 900, border = 800, page = 950, body text = 100, muted = 400. */
export const SLATE_RAMP: Record<number, string> = {
  50: '#F3F7FA', 100: '#E8EFF5', 200: '#D2DEE7', 300: '#B3C4D1', 400: '#93A7B6', 500: '#6B8294',
  600: '#4A6275', 700: '#2F4658', 800: '#233341', 900: '#121E29', 950: '#0A131B',
};
```

Replace `CLINICAL` with:

```ts
export const CLINICAL = {
  dark: {
    bg: '#0A131B', card: '#121E29', border: '#233341', 'border-light': '#2F4658',
    cyan: '#06b6d4', red: '#ef4444', emerald: '#10b981', amber: '#f59e0b', purple: '#a855f7',
  },
  light: {
    bg: '#EEF3F8', card: '#FFFFFF', border: '#DAE3EB', 'border-light': '#C3D1DC',
    cyan: '#0e7490', red: '#b91c1c', emerald: '#047857', amber: '#b45309', purple: '#7e22ce',
  },
} as const satisfies Record<Theme, Record<string, string>>;
```

and make `shadeHex` read slate from the ramp:

```ts
export const shadeHex = (family: Family, shade: number, theme: Theme): string => {
  const map = family === 'slate' ? MIRROR : ACCENT_MIRROR;
  const src = family === 'slate' ? SLATE_RAMP : table[family];
  return src[theme === 'dark' ? shade : map[shade]];
};
```

- [ ] **Step 5: Fonts, radius, shadows, theme-color**

- `tailwind.config.js`: `fontFamily.sans = ['"Geist Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif']`, `fontFamily.mono = ['"Geist Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace']`. Replace the four `glow-*` entries: grep `glow-` in `src/`; for each use, replace with `shadow-card` and define `boxShadow: { card: 'var(--card-shadow)' }`.
- `src/index.css`: `:root { --card-shadow: none; }` and `[data-theme='light'] { --card-shadow: 0 1px 2px rgba(18,32,45,.05), 0 6px 22px rgba(18,32,45,.07); }`; set `body { font-family: 'Geist Variable', system-ui, ...; }` and `.font-mono, .tabular-nums { font-variant-numeric: tabular-nums; }` stays. Delete the `--glow-a` variables if no remaining reader (grep first).
- `index.html`: both `#090d16` become `#0A131B` and `#f8fafc` becomes `#EEF3F8` (meta and the inline script); `vite.config.ts` manifest `theme_color` and `background_color` become `#0A131B`.

- [ ] **Step 6: Chip**

`src/components/ui/Chip.tsx`:

```tsx
import React from 'react';

export type ChipVariant = 'ok' | 'info' | 'caution' | 'danger';

const STYLE: Record<ChipVariant, string> = {
  ok: 'bg-emerald-500/15 text-emerald-300',
  info: 'bg-cyan-500/15 text-cyan-300',
  caution: 'bg-amber-500/15 text-amber-300',
  danger: 'bg-red-500/15 text-red-300',
};

/** Status chip. Meaning is always in the text; the tint is decoration only. */
export const Chip: React.FC<{ variant: ChipVariant; children: React.ReactNode }> = ({ variant, children }) => (
  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${STYLE[variant]}`}>{children}</span>
);
```

`src/components/ui/__tests__/Chip.test.ts`:

```ts
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Chip } from '../Chip';

describe('Chip', () => {
  it.each(['ok', 'info', 'caution', 'danger'] as const)('%s renders its text label', (variant) => {
    const html = renderToStaticMarkup(createElement(Chip, { variant, children: 'Label text' }));
    expect(html).toContain('Label text');
  });
});
```

- [ ] **Step 7: Run everything and fix contrast**

Run: `npx vitest run src/theme src/components/ui` then `npm test`.
Expected: PASS. If a contrast test fails, adjust the failing token toward stronger contrast (never delete or loosen the test) and record the change in the spec's change log.

- [ ] **Step 8: Verify the app builds and E2E still passes**

Run: `npx tsc -b`, `npm run build`, `npm run test:e2e`.
Expected: PASS. (Only colours and fonts changed; if an E2E test asserts a colour or font value, update that expected value to the new token and say so in the commit message.)

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat(ui): navy theme tokens, bundled Geist fonts, card shadow and Chip"
```

---

### Task 2: Step helpers, StepFrame and the case epoch

**Files:**
- Create: `src/lib/steps.ts`, `src/lib/__tests__/steps.test.ts`, `src/components/ui/StepFrame.tsx`, `src/components/ui/__tests__/StepFrame.test.ts`, `e2e/_steps.ts`
- Modify: `src/store/useAppStore.ts` (add `caseEpoch`), `src/store/__tests__/anesthesiaTypes.test.ts` (extend)

**Interfaces:**
- Produces:
  - `steps.ts`: `interface StepDef { id: string; title: string }`; `clampIndex(i: number, n: number): number`; `stepIndexOf(steps: StepDef[], id: string): number`; `nextStepId(steps: StepDef[], id: string): string`; `prevStepId(steps: StepDef[], id: string): string`.
  - `StepFrame.tsx`: `StepFrame` props `{ eyebrow: string; steps: StepDef[]; current: string; onChange: (id: string) => void; context?: string; pinned?: React.ReactNode; children: React.ReactNode }`; `StepSection` props `{ id: string | string[]; children: React.ReactNode }`; `useStepNav(): { current: string; goTo: (id: string) => void }`; `useStepState(firstId: string): [string, (id: string) => void]` (resets to `firstId` when `caseEpoch` changes).
  - Store: `caseEpoch: number` (initial 0, `newCase()` increments, never persisted).
  - `e2e/_steps.ts`: `goToStep(page: Page, title: string): Promise<void>`.

- [ ] **Step 1: Failing tests for the pure helpers**

`src/lib/__tests__/steps.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { clampIndex, nextStepId, prevStepId, stepIndexOf, type StepDef } from '../steps';

const S: StepDef[] = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }];

describe('steps', () => {
  it('clampIndex stays inside 0..n-1', () => {
    expect(clampIndex(-3, 3)).toBe(0);
    expect(clampIndex(1, 3)).toBe(1);
    expect(clampIndex(9, 3)).toBe(2);
    expect(clampIndex(0, 0)).toBe(0);
  });
  it('stepIndexOf falls back to 0 for an unknown id', () => {
    expect(stepIndexOf(S, 'b')).toBe(1);
    expect(stepIndexOf(S, 'zzz')).toBe(0);
  });
  it('next and prev stop at the ends', () => {
    expect(nextStepId(S, 'a')).toBe('b');
    expect(nextStepId(S, 'c')).toBe('c');
    expect(prevStepId(S, 'b')).toBe('a');
    expect(prevStepId(S, 'a')).toBe('a');
  });
});
```

Run: `npx vitest run src/lib/__tests__/steps.test.ts` (FAIL, module missing). Then create `src/lib/steps.ts`:

```ts
export interface StepDef { id: string; title: string }

export const clampIndex = (i: number, n: number): number => Math.min(Math.max(i, 0), Math.max(n - 1, 0));
export const stepIndexOf = (steps: StepDef[], id: string): number => Math.max(steps.findIndex((s) => s.id === id), 0);
export const nextStepId = (steps: StepDef[], id: string): string => steps[clampIndex(stepIndexOf(steps, id) + 1, steps.length)].id;
export const prevStepId = (steps: StepDef[], id: string): string => steps[clampIndex(stepIndexOf(steps, id) - 1, steps.length)].id;
```

Run again: PASS.

- [ ] **Step 2: Failing store test, then implement `caseEpoch`**

Append to `src/store/__tests__/anesthesiaTypes.test.ts` (reuse that file's existing store import and `beforeEach` reset style):

```ts
it('newCase bumps caseEpoch so step screens return to step one; caseEpoch is not persisted', () => {
  const before = useAppStore.getState().caseEpoch;
  useAppStore.getState().newCase();
  expect(useAppStore.getState().caseEpoch).toBe(before + 1);
  const partial = useAppStore.persist.getOptions().partialize?.(useAppStore.getState()) ?? {};
  expect(Object.keys(partial)).not.toContain('caseEpoch');
});
```

Run (FAIL). In `src/store/useAppStore.ts`: add `caseEpoch: number;` to the state interface, `caseEpoch: 0,` to the initial state, and `caseEpoch: s.caseEpoch + 1,` inside the object `newCase()` sets (change that `set({...})` to `set((s) => ({ ..., caseEpoch: s.caseEpoch + 1 }))` if it is not already a function form). Run: PASS.

- [ ] **Step 3: StepFrame**

`src/components/ui/StepFrame.tsx`:

```tsx
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { clampIndex, nextStepId, prevStepId, stepIndexOf, type StepDef } from '../../lib/steps';
import { useAppStore } from '../../store/useAppStore';
import { Chip } from './Chip';

const StepContext = createContext<{ current: string; goTo: (id: string) => void }>({ current: '', goTo: () => {} });
export const useStepNav = () => useContext(StepContext);

/** Step id with a reset to the first step on New case. */
export const useStepState = (firstId: string): [string, (id: string) => void] => {
  const epoch = useAppStore((s) => s.caseEpoch);
  const [id, setId] = useState(firstId);
  useEffect(() => setId(firstId), [epoch, firstId]);
  return [id, setId];
};

/** Content for one or more steps. Always mounted (so state survives step changes) and hidden when not current. */
export const StepSection: React.FC<{ id: string | string[]; children: React.ReactNode }> = ({ id, children }) => {
  const { current } = useStepNav();
  const show = Array.isArray(id) ? id.includes(current) : id === current;
  return (
    <div className={show ? 'flex flex-col gap-3' : 'hidden'} aria-hidden={!show}>
      {children}
    </div>
  );
};

interface StepFrameProps {
  eyebrow: string;
  steps: StepDef[];
  current: string;
  onChange: (id: string) => void;
  context?: string;
  pinned?: React.ReactNode;
  children: React.ReactNode;
}

export const StepFrame: React.FC<StepFrameProps> = ({ eyebrow, steps, current, onChange, context, pinned, children }) => {
  const index = stepIndexOf(steps, current);
  const step = steps[index];
  const title = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: 'start' });
  }, [step.id]);

  const prev = steps[clampIndex(index - 1, steps.length)];
  const next = steps[clampIndex(index + 1, steps.length)];
  const navBtn =
    'flex min-h-[48px] flex-1 items-center justify-center rounded-xl border px-3 py-2 text-center text-sm font-semibold leading-tight touch-manipulation disabled:opacity-40';

  return (
    <StepContext.Provider value={{ current: step.id, goTo: onChange }}>
      <div className="flex flex-col gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-300">{eyebrow}</p>
          <h2 ref={title} tabIndex={-1} className="text-xl font-extrabold leading-tight outline-none">{step.title}</h2>
          <div className="mt-1 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-600 text-xs font-extrabold text-white">{index + 1}</span>
            <Chip variant="ok">of {steps.length}</Chip>
            {context && <span className="text-xs text-slate-400">{context}</span>}
          </div>
        </div>

        <ol className="flex gap-1.5" aria-label={`${eyebrow} steps`}>
          {steps.map((s, i) => (
            <li key={s.id} className="flex-1">
              <button
                type="button"
                aria-label={`Step ${i + 1}: ${s.title}`}
                aria-current={s.id === step.id ? 'step' : undefined}
                onClick={() => onChange(s.id)}
                className="flex min-h-[48px] w-full items-center touch-manipulation"
              >
                <span className={`h-1.5 w-full rounded-full ${i <= index ? 'bg-emerald-500' : 'bg-slate-800'}`} />
              </button>
            </li>
          ))}
        </ol>

        {pinned}
        {children}

        <div className="flex gap-2 pt-1">
          <button type="button" disabled={index === 0} onClick={() => onChange(prevStepId(steps, step.id))}
            className={`${navBtn} border-clinical-border bg-clinical-card text-slate-200`}>
            ‹ {index === 0 ? 'Back' : prev.title}
          </button>
          <button type="button" disabled={index === steps.length - 1} onClick={() => onChange(nextStepId(steps, step.id))}
            className={`${navBtn} border-cyan-700 bg-cyan-700 text-white`}>
            {index === steps.length - 1 ? 'Next' : next.title} ›
          </button>
        </div>
      </div>
    </StepContext.Provider>
  );
};
```

- [ ] **Step 4: Component unit test**

`src/components/ui/__tests__/StepFrame.test.ts`:

```ts
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StepFrame, StepSection } from '../StepFrame';

const steps = [{ id: 'a', title: 'First' }, { id: 'b', title: 'Second' }, { id: 'c', title: 'Third' }];
const render = (current: string) =>
  renderToStaticMarkup(
    createElement(
      StepFrame,
      { eyebrow: 'Test', steps, current, onChange: () => {}, context: '70 kg adult' },
      createElement(StepSection, { id: 'a' }, 'content-a'),
      createElement(StepSection, { id: ['b', 'c'] }, 'content-bc'),
    ),
  );

describe('StepFrame', () => {
  it('shows the title, N of M, the context and a button per step', () => {
    const html = render('b');
    expect(html).toContain('Second');
    expect(html).toContain('of 3');
    expect(html).toContain('70 kg adult');
    for (const label of ['Step 1: First', 'Step 2: Second', 'Step 3: Third']) expect(html).toContain(`aria-label="${label}"`);
  });
  it('keeps every section mounted and hides the inactive ones', () => {
    const html = render('a');
    expect(html).toContain('content-a');
    expect(html).toContain('content-bc');
    expect(html).toMatch(/class="hidden"[^>]*aria-hidden="true"[^>]*>content-bc/);
  });
  it('disables Back on the first step and Next on the last', () => {
    expect(render('a')).toMatch(/<button[^>]*disabled[^>]*>‹ Back/);
    expect(render('c')).toMatch(/<button[^>]*disabled[^>]*>Next ›/);
  });
});
```

Run: `npx vitest run src/components/ui` (PASS; fix the markup if an attribute order differs, never the intent).

- [ ] **Step 5: E2E helper**

`e2e/_steps.ts`:

```ts
import type { Page } from '@playwright/test';

/** Jump to a step by its title using the progress bar (works on Pre-op, Dosing and every technique view). */
export const goToStep = async (page: Page, title: string): Promise<void> => {
  await page.getByRole('button', { name: new RegExp(`^Step \\d+: ${title.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')}$`) }).click();
};
```

- [ ] **Step 6: Run the gate and commit**

Run: `npx tsc -b`, `npm test`, `npm run build` (PASS; no screen uses the frame yet, so E2E is unaffected).

```bash
git add -A
git commit -m "feat(ui): StepFrame, StepSection, step helpers and caseEpoch"
```

---

### Task 3: Pre-op as four steps

**Files:**
- Create: `src/views/PreopView.tsx`, `e2e/steps.spec.ts`
- Modify: `src/App.tsx`, existing E2E specs that touch Pre-op (find with `grep -n "Pre-op\|Assess\|Medications\|Fasting\|Pre-op note" e2e/*.ts`)

**Interfaces:**
- Consumes: `StepFrame`, `StepSection`, `useStepState` (Task 2); `AssessView`, `MedsPanel`, `ChecklistsView`, `PreopNotePanel`, `listsFor`.
- Produces: `PreopView` (no props). Step ids and titles: `assess` Assess, `meds` Medications, `fasting` Fasting, `note` Note.

- [ ] **Step 1: Read the current Pre-op composition**

Read `src/views/AssessView.tsx`, `src/components/MedsPanel.tsx`, `src/components/PreopNotePanel.tsx` and how `ChecklistsView` uses `phaseLists` (the pre-op lists are the Fasting / NPO checklist). Nothing in them changes.

- [ ] **Step 2: Failing E2E**

Create `e2e/steps.spec.ts` with a Pre-op test (add later tasks' tests to this file):

```ts
import { expect, test } from '@playwright/test';
import { goToStep } from './_steps';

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
  await expect(page.getByRole('button', { name: /^Next ›$/ })).toBeDisabled();
});

test('P2 an entered creatinine survives moving to another step and back', async ({ page }) => {
  await openPreop(page);
  await page.getByRole('button', { name: /^Enter Serum creatinine/ }).click();
  const dlg = page.getByRole('dialog');
  for (const d of ['1', '.', '4']) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
  const before = await page.getByRole('button', { name: /^Enter Serum creatinine/ }).innerText();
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
```

Run: `npx playwright test e2e/steps.spec.ts` (FAIL).

- [ ] **Step 3: Implement `PreopView`**

```tsx
import React from 'react';
import { listsFor } from '../lib/phases';
import { StepFrame, StepSection, useStepState } from '../components/ui/StepFrame';
import { MedsPanel } from '../components/MedsPanel';
import { PreopNotePanel } from '../components/PreopNotePanel';
import { AssessView } from './AssessView';
import { ChecklistsView } from './ChecklistsView';

const STEPS = [
  { id: 'assess', title: 'Assess' },
  { id: 'meds', title: 'Medications' },
  { id: 'fasting', title: 'Fasting' },
  { id: 'note', title: 'Note' },
];

/** Pre-op as four guided steps. Every section stays mounted, so typed values and ticks survive step changes. */
export const PreopView: React.FC = () => {
  const [step, setStep] = useStepState('assess');
  return (
    <StepFrame eyebrow="Pre-op" steps={STEPS} current={step} onChange={setStep}>
      <StepSection id="assess"><AssessView /></StepSection>
      <StepSection id="meds"><MedsPanel /></StepSection>
      <StepSection id="fasting"><ChecklistsView phaseLists={listsFor('preop')} /></StepSection>
      <StepSection id="note"><PreopNotePanel /></StepSection>
    </StepFrame>
  );
};
```

In `src/App.tsx` replace the four children inside the Pre-op `<div className={activeTab === 'preop' ? '' : 'hidden'} ...>` with `<PreopView />` and fix the imports (remove `AssessView`, `MedsPanel`, `PreopNotePanel` imports if unused).

- [ ] **Step 4: Update existing E2E specs**

Run `npx playwright test e2e/audit.spec.ts e2e/pediatric.spec.ts e2e/techniques.spec.ts` and, for every failure on a Pre-op screen element, add `await goToStep(page, '<Assess|Medications|Fasting|Note>')` before the interaction (import from `./_steps`). Change nothing else in those tests. The Pre-op wrapper stays mounted when hidden, so existing "hidden after switching tab" assertions keep working.

- [ ] **Step 5: Run the gate, twice for E2E**

Run: `npx tsc -b`, `npm test`, `npm run build`, `npm run test:e2e` twice. Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(ui): Pre-op as guided steps (Assess, Medications, Fasting, Note)"
```

---

### Task 4: Dosing as category steps

**Files:**
- Modify: `src/views/DosingView.tsx`, `e2e/steps.spec.ts`, existing specs that touch Dosing (`grep -n "Dosing\|Drug categories\|Dosing situations\|All drugs" e2e/*.ts`)
- Spec amendment: `docs/superpowers/specs/2026-12-04-ui-restyle-design.md` (change log, below)

**Interfaces:**
- Consumes: `StepFrame`, `useStepState`.
- Produces: Dosing steps with ids `CATEGORY_ORDER[i]` (titles `CATEGORY_LABELS[id]`) plus `OTHER_REFERENCE_FILTER` (title `OTHER_REFERENCE_LABEL`).

- [ ] **Step 1: Failing E2E (append to `e2e/steps.spec.ts`)**

```ts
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
```

Run (FAIL).

- [ ] **Step 2: Implement in `DosingView.tsx`**

- Delete the `filter` `useState` and the `role="tablist" aria-label="Drug categories"` block (the `{situation === null && ( <div ... tablist> ... )}` section, including the "All" tab).
- Add imports `import { StepFrame, useStepState } from '../components/ui/StepFrame';`.
- Add, after the `population` state:

```tsx
const STEPS = [
  ...CATEGORY_ORDER.map((c) => ({ id: c as string, title: CATEGORY_LABELS[c] })),
  { id: OTHER_REFERENCE_FILTER as string, title: OTHER_REFERENCE_LABEL },
];
const [step, setStep] = useStepState(CATEGORY_ORDER[0]);
const q = query.trim().toLowerCase();
const searching = q !== '';
const filter: Filter = (searching ? 'all' : step) as Filter;
```

(Keep the existing definition of `q` if it already exists; do not declare it twice. All existing code that reads `filter` keeps working: it now equals the current step, or `'all'` while searching.) Remove the now-unused `setFilter` calls (the situation button's `setFilter('all')` line).

- Wrap the part that today renders recents + categories + `ReferenceDrugsPanel` as follows. When `situation !== null`, render the existing situation block followed by `<button type="button" onClick={() => setSituation(null)} className="min-h-[48px] rounded-xl border border-clinical-border bg-clinical-card px-3 text-sm font-bold text-slate-200">Back to all steps</button>` and no frame. When `situation === null && searching`, render the existing categories/reference output with `filter === 'all'` and no frame. Otherwise render:

```tsx
<StepFrame eyebrow="Dosing" steps={STEPS} current={step} onChange={setStep}
  context={`${population === 'adult' ? 'Adult' : 'Pediatric'}${actualWeightKg ? ` · ${actualWeightKg} kg` : ''}`}>
  {/* recents row, then the existing visibleCategories.map(...) section and <ReferenceDrugsPanel query={q} filter={filter} /> exactly as today */}
</StepFrame>
```

  The `Recently used:` paragraph stays above the frame (render it only when `situation === null && !searching`).
- Give the frame's progress list the accessible name used by D2: `StepFrame` already labels it `${eyebrow} steps` ("Dosing steps").

- [ ] **Step 3: Update existing E2E specs**

Run the three existing specs; wherever a test relied on the "All" tab or on seeing several categories at once, first call `goToStep(page, '<category title>')` for the category that contains the drug it uses. Where a test searched for a drug, it keeps working unchanged (search shows cards across categories). Do not change assertions.

- [ ] **Step 4: Spec change log**

Append to the spec's "Change log": `2026-12-04: Dosing search keeps showing full drug cards across all categories (as today) instead of a compact list that opens a step; clearing the search returns to the previous step. Reason: existing tests and usage read the cards directly, and a compact list would change what they check.` Also edit spec section 4 "Search" accordingly (one sentence).

- [ ] **Step 5: Run the gate, twice for E2E, and commit**

```bash
git add -A
git commit -m "feat(ui): Dosing as category steps with search and situation lists kept"
```

---

### Task 5: Technique shell as four steps, with Sedation and TIVA

**Files:**
- Modify: `src/components/technique/TechniqueWorkflow.tsx`, `src/components/technique/SedationPanel.tsx`, `src/components/technique/TivaPanel.tsx`, `src/components/technique/LaLogForm.tsx`, `src/components/technique/__tests__/TivaPanel.test.ts` (only if it breaks), `e2e/techniques.spec.ts`

**Interfaces:**
- Consumes: `StepFrame`, `StepSection`, `useStepState`, `useStepNav`; `LaCaseSummary` (`{ population, hideLimitBanner? }`).
- Produces: technique step ids `prepare`, `dose`, `monitor`, `complications` (titles Prepare, Dose, Monitor, Complications). Panels render their own `StepSection`s; the workflow renders the Perform/Monitor/Complications checklists and timers into the matching step. Phase to step mapping: `prepare`→phase `prepare`, `dose`→phase `perform`, `monitor`→phase `monitor`, `complications`→phase `complications`.

- [ ] **Step 1: Failing E2E (append to `e2e/techniques.spec.ts`; reuse that file's `setPatient`, `chip` helpers)**

```ts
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
```

Import `goToStep` from `./_steps` at the top of the spec. Run (FAIL).

- [ ] **Step 2: Rewrite `TechniqueWorkflow` render**

Keep all existing state, population logic and the `visibleSteps` helper. Replace the returned JSX with:

```tsx
const TECH_STEPS = [
  { id: 'prepare', title: 'Prepare', phase: 'prepare' },
  { id: 'dose', title: 'Dose', phase: 'perform' },
  { id: 'monitor', title: 'Monitor', phase: 'monitor' },
  { id: 'complications', title: 'Complications', phase: 'complications' },
] as const;
```

(declared at module level) and

```tsx
const [stepId, setStepId] = useStepState('prepare');
const lastTechnique = technique.id === 'neuraxial' || technique.id === 'block';
return (
  <StepFrame
    eyebrow={technique.title}
    steps={TECH_STEPS.map(({ id, title }) => ({ id, title }))}
    current={stepId}
    onChange={setStepId}
    context={population === 'adult' ? 'Adult' : 'Pediatric'}
    pinned={lastTechnique ? <LaCaseSummary population={population} /> : undefined}
  >
    <StepSection id="prepare">
      <SegmentedControl<Population> ariaLabel="Population" value={population} options={POPULATIONS} onChange={setPopulation} />
      {ageYears !== null && ageYears < 18 && population === 'adult' && (
        <WarningBanner level="amber" title="Adult reference mode">Showing adult reference workflow for a pediatric patient.</WarningBanner>
      )}
    </StepSection>

    {panel(population)}

    {TECH_STEPS.map(({ id, phase: phaseId }) => {
      const phase = technique.phases.find((p) => p.id === phaseId)!;
      const steps = visibleSteps(phase);
      const sources = [...new Set(steps.flatMap((s) => s.sourceIds))];
      const ticked = steps.filter((s) => checks[s.id]).length;
      return (
        <StepSection key={id} id={id}>
          <div role="group" aria-label={`${phase.title} checklist`} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-300">{phase.title} checklist</h3>
              <Chip variant={steps.length > 0 && ticked === steps.length ? 'ok' : 'info'}>{ticked}/{steps.length} ticked</Chip>
            </div>
            {steps.length === 0 ? (
              <NoSourceValue topic={`${technique.title}: ${phase.title} (${population})`} />
            ) : (
              <>
                {steps.map((s) => (
                  <ChecklistItem key={s.id} checked={!!checks[s.id]} onToggle={() => toggleCheck(s.id)} label={s.text} note={s.note} critical={s.critical} />
                ))}
                {sources.length > 0 && <SourceBadge sourceIds={sources} />}
              </>
            )}
            {id === 'complications' && lastTechnique && (
              <button type="button" onClick={() => openEmergency('last')}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-red-500 px-3 font-black uppercase text-white touch-manipulation">
                <AlertOctagon className="h-5 w-5" /> Open LAST crisis steps
              </button>
            )}
          </div>
        </StepSection>
      );
    })}

    {technique.timers.length > 0 && (
      <StepSection id="monitor">
        {technique.timers.map((t) => (
          <Timer key={t.id} id={t.id} label={t.label} alertEverySeconds={timerAlertEvery[t.id] ?? 0} alertOptions={t.alertOptions} onAlertChange={(seconds) => setTimerAlertEvery(t.id, seconds)} />
        ))}
      </StepSection>
    )}
  </StepFrame>
);
```

Remove the old tablist, `phaseId` state and the unused `PhaseId`/`TechniquePhase` imports; add imports for `StepFrame`, `StepSection`, `useStepState`, `Chip`, `LaCaseSummary`. Note: because the checklist sections follow `panel(population)` in the DOM, within a step the panel's section appears before its checklist, as today. Timers keep a single Timer instance per technique (B2 stays valid because only the `monitor` section mounts them).

- [ ] **Step 3: Sedation and TIVA panels into sections**

`SedationPanel.tsx`: wrap the population banner and the depth `<section aria-label="Target sedation depth">` in `<StepSection id="prepare">`; wrap the weight paragraph, the regimen cards (and the "no sourced" `NoSourceValue`s) in `<StepSection id="dose">`. Put the `banner` (infusion population banner) in `<StepSection id={['prepare', 'dose']}>` so it shows on both.

`TivaPanel.tsx`: `<StepSection id="prepare">` holds the manual-infusion info banner, the pediatric caution banner and the "Induction" section; `<StepSection id="dose">` holds the "Maintenance" section; the mismatch `banner`, the red under-minimum-age banner and the amber age-missing banner go in `<StepSection id={['prepare', 'dose']}>`. Each section is a plain move of the existing JSX; no text changes.

Both files: `import { StepSection } from '../ui/StepFrame';` and wrap the panel's returned `<div className="flex flex-col gap-3">` children accordingly (the panel returns a fragment of sections).

- [ ] **Step 4: `LaLogForm` stops rendering its own summary and banner**

In `LaLogForm.tsx` delete the final `<LaCaseSummary population={population} hideLimitBanner />`, the `LaCaseSummary` import, and the `limitPopulationBanner` const plus its `{limitPopulationBanner && ...}` render (the pinned `LaCaseSummary` now shows the banner once). Keep every other element. In `BlockPanel.tsx` remove the `else` branch that rendered `<LaCaseSummary population={population} />` (Task 6 replaces it with a prompt).

- [ ] **Step 5: Update existing technique E2E tests**

Run `npx playwright test e2e/techniques.spec.ts`. For T6 (line ~49) replace the `getByRole('tab')` assertions with the new step buttons (assert the four step names in order). For every other failing test add `goToStep` calls: Sedation tests S1 to S5 and TIVA tests V1 to V7 call `goToStep(page, 'Dose')` after opening the view (V3's manual-only notice is on Prepare, no navigation); Neuraxial and Block tests are fixed in Task 6. Do not change assertions.

- [ ] **Step 6: Gate and commit**

Expected: Neuraxial and Block tests may still fail until Task 6; do not commit with failures. If so, continue straight into Task 6's panel splits and commit once both tasks are green, using two commits (`feat(ui): technique steps shell, Sedation and TIVA`, `feat(ui): Neuraxial and Block steps`).

---

### Task 6: Neuraxial and Block in steps

**Files:**
- Modify: `src/components/technique/NeuraxialPanel.tsx`, `src/components/technique/BlockPanel.tsx`, `e2e/techniques.spec.ts`, `e2e/steps.spec.ts`

**Interfaces:**
- Consumes: `StepSection`, `useStepNav` (`goTo`).
- Produces: sections per panel. Neuraxial: `prepare` = mode control and the regimens section; `dose` = `LaLogForm`; `monitor` = the block-height section. Block: `prepare` = region control, block buttons, block card, side and confirmation; `dose` = `LaLogForm` when a block is chosen, else a prompt.

- [ ] **Step 1: Failing E2E (append to `e2e/steps.spec.ts`; copy that file's imports, and the `setPatient`/`chooseBlock`/`openBlock` helpers from `e2e/techniques.spec.ts` or export them from a shared `e2e/_helpers.ts` if they are not exported)**

```ts
test('B1 Block: Dose without a block shows a prompt that jumps back to Prepare and logging is unavailable', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await goToStep(page, 'Dose');
  await expect(page.getByText('Choose a block and confirm the site and side on Prepare before dosing.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log injection' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Go to Prepare' }).click();
  await expect(page.getByRole('heading', { name: 'Prepare', level: 2 })).toBeVisible();
});

test('B2 Block: side, confirmation and block survive Prepare to Dose and back', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  await chooseBlock(page, 'Upper limb', 'Interscalene');
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Left', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' }).check();
  await goToStep(page, 'Dose');
  await expect(page.getByText('Block: Interscalene (L)', { exact: false }).first()).toBeVisible();
  await goToStep(page, 'Prepare');
  await expect(page.getByRole('checkbox', { name: 'Site and side confirmed (stop before you block)' })).toBeChecked();
});

test('B3 the case local anesthetic total is visible on all four Block steps', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openBlock(page);
  for (const t of ['Prepare', 'Dose', 'Monitor', 'Complications']) {
    await goToStep(page, t);
    await expect(page.getByText(/^Case local anesthetic: /)).toBeVisible();
  }
});

test('B4 Neuraxial: regimens on Prepare, log form on Dose, block-height tracker on Monitor', async ({ page }) => {
  await setPatient(page, { kg: '70', cm: '175', sex: 'Male', age: '40' });
  await openNeuraxial(page);
  await expect(page.getByRole('region', { name: 'Regimens' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Block height' })).toHaveCount(0);
  await goToStep(page, 'Dose');
  await expect(page.getByRole('radiogroup', { name: 'Log agent' })).toBeVisible();
  await goToStep(page, 'Monitor');
  await expect(page.getByRole('region', { name: 'Block height' })).toBeVisible();
});
```

Run (FAIL).

- [ ] **Step 2: Neuraxial sections**

Wrap, inside the returned `<div className="flex flex-col gap-3">` of `NeuraxialPanel`: the `SegmentedControl` (technique) and `<section aria-label="Regimens">` in `<StepSection id="prepare">`; the `<LaLogForm .../>` in `<StepSection id="dose">`; the `<section aria-label="Block height">` in `<StepSection id="monitor">`. Replace the sentence "See the Complications tab below for hypotension and high/total spinal steps." with "See the Complications step for hypotension and high/total spinal steps." Return a fragment instead of the outer div. Import `StepSection`.

- [ ] **Step 3: Block sections and the Dose prompt**

In `BlockPanel`: `const { goTo } = useStepNav();` Wrap the region `SegmentedControl` and `<section aria-label="Block selection">` in `<StepSection id="prepare">`. Replace the final `{block ? <LaLogForm ... /> : (removed branch)}` with:

```tsx
<StepSection id="dose">
  {block ? (
    <>
      {/* Do not reuse entryLabel here: with no side chosen it reads "(bilateral)", which is misleading next to a side prompt. */}
      <p className="text-sm font-semibold text-slate-200">
        {block.name}{side === 'left' ? ' · Left' : side === 'right' ? ' · Right' : side === 'both' ? ' · Both sides' : ' · side not chosen'}{side !== null ? (confirmed ? ' · confirmed' : ' · not confirmed') : ''}
      </p>
      <LaLogForm key={block.id} /* all existing props unchanged */ />
    </>
  ) : (
    <div className="flex flex-col gap-2 rounded-2xl border border-clinical-border bg-clinical-card p-3">
      <p className="text-sm text-slate-200">Choose a block and confirm the site and side on Prepare before dosing.</p>
      <button type="button" onClick={() => goTo('prepare')} className="min-h-[48px] rounded-xl bg-cyan-700 px-3 font-bold text-white touch-manipulation">Go to Prepare</button>
    </div>
  )}
</StepSection>
```

The `LaLogForm` keeps its `gate` (so logging stays disabled until a side is chosen and confirmed, exactly as today). Import `useStepNav, StepSection`; remove the `LaCaseSummary` import if now unused.

- [ ] **Step 4: Update existing Neuraxial/Block E2E tests**

Run `npx playwright test e2e/techniques.spec.ts`. For every failing Block test (K1 to K6, E1 to E4, X*, A*): after choosing the block, side and confirmation (all on Prepare) call `goToStep(page, 'Dose')` before volume, agent, concentration and `Log injection` interactions; assertions about the block card, side group or confirmation need `goToStep(page, 'Prepare')` first. Neuraxial tests (N*, A1, A3, A5, A6, B*): regimen cards are on Prepare, the log form on Dose, the tracker on Monitor. Where a test asserts the case total or a banner it still sees it (pinned). Do not change assertions or expected values.

- [ ] **Step 5: Run the gate, twice for E2E**

Expected: ALL tests pass, including B2 (timer mirror), B4 (one banner), E3, X1 to X4, E1 (side change clears confirmation).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(ui): Neuraxial and Block as guided steps with pinned case total"
```

---

### Task 7: Look and feel sweep, contrast and mobile checks

**Files:**
- Modify: components with hard-coded old-style classes found by the greps below; `src/components/Navigation.tsx`, `src/components/BiometricHeader.tsx`, `src/components/DrugCard.tsx` (class-level only)
- Create: `e2e/style.spec.ts`

- [ ] **Step 1: Failing E2E**

`e2e/style.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('Y1 no horizontal scroll at 320 px on Pre-op, Dosing and a technique, in both themes', async ({ browser }) => {
  for (const scheme of ['dark', 'light'] as const) {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto('/');
    for (const tab of ['Pre-op', 'Intra-op']) {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: tab }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${scheme} ${tab}`).toBe(true);
    }
    await ctx.close();
  }
});

test('Y2 bundled fonts load with the network off', async ({ page, context }) => {
  await page.goto('/');
  await context.setOffline(true);
  await page.reload().catch(() => undefined);
  const families = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(families.join(',')).toMatch(/Geist/);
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
```

Run `npx playwright test e2e/style.spec.ts`. If Y2 cannot pass because the dev server does not serve the service worker offline, run it against `npm run preview` by adding a second Playwright project is out of scope; instead assert the font-face rules exist (`[...document.fonts].some(f => /Geist/.test(f.family))`) and mark offline verification as a manual step in the audit doc. If Y3's selector is wrong, inspect the SOS overlay and use its real container.

- [ ] **Step 2: Sweep for old styling**

Run: `grep -rn "shadow-glow\|bg-gradient-to-br from-cyan\|border-slate-800 bg-slate-900" src --include=*.tsx | head -40`. For each hit decide: leave (already token-driven), or switch to the new primitives (`bg-clinical-card`, `border-clinical-border`, `Chip`). Replace the status labels on `DrugCard` ("Cited", cautions) with `Chip` where they are plain spans. Class-level changes only; no text or logic change.

- [ ] **Step 3: Long titles at 320 px**

Open Dosing at 320 px, go to "Pressors / Inotropes / Antihypertensives" and check the Back/Next buttons wrap (they use `leading-tight`, `min-h-[48px]`) and nothing overflows. Add to `e2e/style.spec.ts`:

```ts
test('Y4 a long step title does not overflow at 320 px', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Intra-op' }).click();
  await page.getByRole('radio', { name: 'Dosing' }).click();
  await page.getByRole('button', { name: /^Age/ }).click();
  const dlg = page.getByRole('dialog');
  for (const d of ['4', '0']) await dlg.getByRole('button', { name: d, exact: true }).click();
  await dlg.getByRole('button', { name: 'Set', exact: true }).click();
  await page.getByRole('button', { name: /^Step \d+: Pressors/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await ctx.close();
});
```

- [ ] **Step 4: Gate and commit**

```bash
git add -A
git commit -m "feat(ui): style sweep, mobile and theme checks"
```

---

### Task 8: Documentation and full verification

**Files:**
- Modify: `README.md`; Create: `docs/e2e-audit-2026-12-04-ui-restyle.md`, `docs/screenshots/ui-*.png`

- [ ] **Step 1: README**

Update the Appearance and structure sections: the new look (Navy tokens, Geist fonts bundled, Dark and Light), the step screens (Pre-op four steps, Dosing category steps, technique views Prepare, Dose, Monitor, Complications), and the real test counts from Step 2. State plainly that clinical content is unchanged.

- [ ] **Step 2: Real verification output**

Run and paste the tails into the new audit doc: `npm test`, `npx tsc -b`, `npm run build`, `npm run test:e2e` (twice). List every E2E test touched in this branch with "navigation only" or "expected value updated (reason)".

- [ ] **Step 3: Manual drive and screenshots**

Dev server in the browser pane at 375 px in Dark and Light: Pre-op steps, a Dosing category step, a Block Prepare and Dose step. Save `docs/screenshots/ui-preop-dark.png`, `ui-dosing-light.png`, `ui-block-dose-dark.png` and reference them in the audit doc. Report anything odd verbatim.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "docs: document the UI restyle and record verification results"
```
