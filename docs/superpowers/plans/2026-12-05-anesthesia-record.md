# Anesthesia Record (voice dictation Project 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a typed, timed anesthesia record (Pre-op, Intra-op Lists, Post-op) stored on the device for at most 24 hours, with "Copy full record" as plain text.

**Architecture:** A separate persisted Zustand store (`anesthassist-record`) holds timed free-text entries. Pure helpers build the export text and the time stamps. One `RecordPanel` component is mounted in three places. App data (pre-op note, local anesthetic log, block readings) is read from the main store only when Copy is pressed. The main store is only touched by one line in `newCase()`.

**Tech Stack:** React 19, TypeScript strict, Zustand 5 (`persist`), Tailwind 3, Vitest 4 (node environment, no DOM), Playwright 1.65.

**Spec:** `docs/superpowers/specs/2026-12-04-anesthesia-record-design.md`

## Global Constraints

- No change to any clinical value, dose, range, threshold, citation, warning text or calculation. No edits under `src/data/**` or `src/lib/calc/**`. `DATA_VERSION` is not bumped.
- Storage: new Zustand `persist` store, localStorage key `anesthassist-record`, `version: 1`. It is NOT added to `partialize` of `anesthassist-storage`. The existing `patientSex`, `assess`, `anesthesiaTypes`, `migrate` store tests stay unchanged and green.
- `RECORD_MAX_AGE_MS = 24 * 60 * 60 * 1000`. Expired means `startedAtMs !== null && now - startedAtMs > RECORD_MAX_AGE_MS` (exactly 24 h is kept, 24 h + 1 ms is wiped). Checked on rehydrate and on every `visibilitychange` to visible.
- `startedAtMs` is the real clock time of the first add (`Date.now()`), not the entry's back-dated time. Deleting the last entry resets it to `null`.
- `useAppStore.newCase()` also calls `useRecordStore.getState().clear()`. That is the only coupling; the record store never imports `useAppStore`.
- Privacy banner text, exactly: `Do not enter names, hospital numbers or dates of birth.`
- Sections and fixed order: `preop`, `induction`, `maintenance`, `events`, `emergence`, `postop`; titles `PRE-OP`, `INDUCTION / AIRWAY`, `MAINTENANCE`, `EVENTS`, `EMERGENCE`, `POST-OP`.
- Export header `--- ANESTHESIA RECORD (no identifiers) ---`; footer `No patient identifiers should be included. Draft clinical data <DATA_VERSION>.`
- Touch targets at least 48 px; at least 8 px between targets; no horizontal scroll at 320 px; contrast at least 4.5:1 in both themes; every status is text-labelled.
- No `<li>` and no `<ol>/<ul>` inside `<main>` for the new UI (existing E2E tests F21 and others locate `main li button`).
- Existing E2E tests are not edited. No retries, no raised timeouts, no `test.skip`.
- Gate for every task: `npx tsc -b`, `npm test`, `npm run build`; E2E tasks also `npm run test:e2e` twice in a row. Baseline before Task 1: 574 unit tests in 52 files, 105 E2E tests.

## Review Focus

Inputs and conditions the spec implies but does not spell out. Each line has its test in the named task.

1. Whitespace-only or empty text must never create an entry (store ignores it; the Add button is disabled). Task 2, Task 4.
2. A case running past midnight: at 00:30, a typed time of 23:50 belongs to yesterday, but 01:20 (under one hour ahead) stays today and 01:31 goes to yesterday. Task 1.
3. A record older than 24 h must be gone on load (25 h wiped, 23 h kept) and also when a phone left open becomes visible again. Task 2, Task 6.
4. Clipboard blocked: the user must see "Copy was blocked" and the text must remain selectable. Task 5.
5. A 200-character word or pasted multi-line text must not cause horizontal scroll at 320 px, and the export keeps the lines readable (continuation lines indented). Task 3, Task 6.
6. An entry edited to a different time must re-sort; an entry added in one panel must be included when Copy is pressed in another panel. Task 3, Task 5.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/timeOfDay.ts` (new) | `hhmm(ms)` (moved from `NeuraxialPanel.tsx`) and `entryTimestamp(hhmm, nowMs)` |
| `src/lib/recordTypes.ts` (new) | `RecordSection`, `RecordEntry`, `RECORD_SECTIONS` (id plus title, fixed order) |
| `src/store/useRecordStore.ts` (new) | The persisted record store, expiry, `initRecordExpiry` |
| `src/lib/recordText.ts` (new) | `buildAppData` and `buildRecordText` (pure) |
| `src/components/record/EntryInput.tsx` (new) | The text box (seam for Project 2) |
| `src/components/record/RecordPanel.tsx` (new) | Banner, per-section entry lists, add/edit/delete, Copy full record |
| `src/store/useAppStore.ts`, `src/main.tsx`, `src/App.tsx`, `src/views/PreopView.tsx` (modify) | wiring |
| `e2e/record.spec.ts` (new) | E2E |
| README.md, PRIVACY.md, SECURITY.md, header comments (modify) | docs |

---

### Task 1: Time helpers (`hhmm` moved, `entryTimestamp`)

**Files:**
- Create: `src/lib/timeOfDay.ts`, `src/lib/__tests__/timeOfDay.test.ts`
- Modify: `src/components/technique/NeuraxialPanel.tsx` (remove the local `hhmm`, import it)

**Interfaces:**
- Produces: `hhmm(ms: number): string` returns local `HH:MM`. `entryTimestamp(time: string, nowMs: number): number | null` returns the epoch ms for the local time `time` (`"HH:MM"`, 24 h) on the local date of `nowMs`; if that moment is more than 60 minutes after `nowMs` it returns the same time one local day earlier; returns `null` when `time` is not a valid `HH:MM`.

- [ ] **Step 1: Write the failing test** `src/lib/__tests__/timeOfDay.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { entryTimestamp, hhmm } from '../timeOfDay';

const at = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo, d, h, mi, 0, 0).getTime();

describe('hhmm', () => {
  it('formats local time with zero padding', () => {
    expect(hhmm(at(2026, 11, 4, 8, 5))).toBe('08:05');
    expect(hhmm(at(2026, 11, 4, 23, 59))).toBe('23:59');
  });
});

describe('entryTimestamp', () => {
  const now = at(2026, 11, 4, 0, 30); // 00:30, just after midnight
  it('uses today for a time in the past', () => {
    expect(entryTimestamp('00:10', now)).toBe(at(2026, 11, 4, 0, 10));
  });
  it('keeps a time up to exactly 60 minutes ahead on today', () => {
    expect(entryTimestamp('01:20', now)).toBe(at(2026, 11, 4, 1, 20));
    expect(entryTimestamp('01:30', now)).toBe(at(2026, 11, 4, 1, 30));
  });
  it('takes a time more than 60 minutes ahead as yesterday (case running past midnight)', () => {
    expect(entryTimestamp('01:31', now)).toBe(at(2026, 11, 3, 1, 31));
    expect(entryTimestamp('23:50', now)).toBe(at(2026, 11, 3, 23, 50));
  });
  it('rejects anything that is not HH:MM', () => {
    for (const bad of ['', '8:5', '24:00', '12:60', 'ab:cd', '12:5', ' 08:10']) expect(entryTimestamp(bad, now)).toBeNull();
  });
});
```

- [ ] **Step 2: Run it, expect FAIL** (`Cannot find module '../timeOfDay'`)

Run: `npx vitest run src/lib/__tests__/timeOfDay.test.ts`

- [ ] **Step 3: Implement** `src/lib/timeOfDay.ts`

```ts
export const hhmm = (ms: number): string => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const HOUR_MS = 60 * 60 * 1000;

/** "HH:MM" on the local date of nowMs; more than 1 h ahead of nowMs means the previous day. Null when not a valid time. */
export const entryTimestamp = (time: string, nowMs: number): number | null => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!m) return null;
  const d = new Date(nowMs);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (d.getTime() - nowMs > HOUR_MS) d.setDate(d.getDate() - 1);
  return d.getTime();
};
```

- [ ] **Step 4: Run it, expect PASS**

- [ ] **Step 5: Move `hhmm` out of the panel.** In `src/components/technique/NeuraxialPanel.tsx` delete the local `const hhmm = ...` block (lines 37 to 40) and add `import { hhmm } from '../../lib/timeOfDay';` with the other lib imports. Nothing else changes.

- [ ] **Step 6: Gate and commit**

Run: `npx tsc -b && npm test`. Expected: all pass (574 + 7 new). Then:

```bash
git add src/lib/timeOfDay.ts src/lib/__tests__/timeOfDay.test.ts src/components/technique/NeuraxialPanel.tsx
git commit -m "feat(record): time helpers (hhmm moved, entryTimestamp with midnight rule)"
```

---

### Task 2: Record store, expiry and New case coupling

**Files:**
- Create: `src/lib/recordTypes.ts`, `src/store/useRecordStore.ts`, `src/store/__tests__/record.test.ts`
- Modify: `src/store/useAppStore.ts` (import, `newCase`, header comment), `src/main.tsx`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:
  - `recordTypes.ts`: `type RecordSection = 'preop' | 'induction' | 'maintenance' | 'events' | 'emergence' | 'postop'`; `interface RecordEntry { id: string; section: RecordSection; atMs: number; text: string }`; `const RECORD_SECTIONS: { id: RecordSection; title: string }[]` in the fixed order with titles from Global Constraints.
  - `useRecordStore.ts`: `RECORD_MAX_AGE_MS`, `isRecordExpired(startedAtMs: number | null, nowMs: number): boolean`, `useRecordStore` with state `{ startedAtMs: number | null; entries: RecordEntry[] }` and actions `addEntry(section: RecordSection, text: string, atMs?: number): void`, `updateEntry(id: string, patch: { text?: string; atMs?: number }): void`, `deleteEntry(id: string): void`, `clear(): void`, `expireIfStale(nowMs?: number): void`; and `initRecordExpiry(doc?: { visibilityState: string; addEventListener: (type: 'visibilitychange', cb: () => void) => void }): void`.

- [ ] **Step 1: Write the failing test** `src/store/__tests__/record.test.ts`

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory localStorage so persist can be exercised (the test environment is node).
const mem = vi.hoisted(() => {
  const m = new Map<string, string>();
  const store = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    length: 0,
    key: () => null,
  };
  // defineProperty, because newer Node versions already define a (warning) localStorage getter.
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  return m;
});

import { RECORD_MAX_AGE_MS, initRecordExpiry, isRecordExpired, useRecordStore } from '../useRecordStore';
import { useAppStore } from '../useAppStore';

const HOUR = 60 * 60 * 1000;
const s = () => useRecordStore.getState();

describe('record store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 9, 0, 0));
    s().clear();
    mem.clear();
  });
  afterEach(() => vi.useRealTimers());

  it('adds trimmed entries and sets startedAtMs from the real clock on the first add', () => {
    s().addEntry('preop', '  NPO since midnight  ', new Date(2026, 11, 4, 8, 2).getTime());
    expect(s().entries).toHaveLength(1);
    expect(s().entries[0]).toMatchObject({ section: 'preop', text: 'NPO since midnight', atMs: new Date(2026, 11, 4, 8, 2).getTime() });
    expect(s().startedAtMs).toBe(Date.now());
    vi.setSystemTime(new Date(2026, 11, 4, 10, 0, 0));
    s().addEntry('events', 'second');
    expect(s().startedAtMs).toBe(new Date(2026, 11, 4, 9, 0, 0).getTime());
  });

  it('ignores empty and whitespace-only text (Review Focus 1)', () => {
    s().addEntry('preop', '');
    s().addEntry('preop', '   \n  ');
    expect(s().entries).toHaveLength(0);
    expect(s().startedAtMs).toBeNull();
  });

  it('updates text and time, rejects an empty update, and gives every entry a unique id', () => {
    s().addEntry('events', 'a');
    s().addEntry('events', 'b');
    const [a, b] = s().entries;
    expect(a.id).not.toBe(b.id);
    s().updateEntry(a.id, { text: ' changed ', atMs: 123 });
    expect(s().entries[0]).toMatchObject({ text: 'changed', atMs: 123 });
    s().updateEntry(a.id, { text: '   ' });
    expect(s().entries[0].text).toBe('changed');
  });

  it('deleting the last entry resets startedAtMs', () => {
    s().addEntry('events', 'a');
    s().addEntry('events', 'b');
    const [a, b] = s().entries;
    s().deleteEntry(a.id);
    expect(s().startedAtMs).not.toBeNull();
    s().deleteEntry(b.id);
    expect(s().entries).toEqual([]);
    expect(s().startedAtMs).toBeNull();
  });

  it('clear empties everything', () => {
    s().addEntry('events', 'a');
    s().clear();
    expect(s().entries).toEqual([]);
    expect(s().startedAtMs).toBeNull();
  });

  it('expiry boundary: 23 h 59 m keeps, exactly 24 h keeps, 24 h plus 1 ms wipes', () => {
    const t0 = Date.now();
    expect(isRecordExpired(null, t0)).toBe(false);
    expect(isRecordExpired(t0, t0 + RECORD_MAX_AGE_MS - 60_000)).toBe(false);
    expect(isRecordExpired(t0, t0 + RECORD_MAX_AGE_MS)).toBe(false);
    expect(isRecordExpired(t0, t0 + RECORD_MAX_AGE_MS + 1)).toBe(true);
    s().addEntry('events', 'a');
    s().expireIfStale(t0 + RECORD_MAX_AGE_MS);
    expect(s().entries).toHaveLength(1);
    s().expireIfStale(t0 + RECORD_MAX_AGE_MS + 1);
    expect(s().entries).toHaveLength(0);
  });

  it('wipes a stale record on rehydrate and keeps a fresh one', async () => {
    const entry = { id: 'rec-x', section: 'events', atMs: 1, text: 'old' };
    mem.set('anesthassist-record', JSON.stringify({ state: { startedAtMs: Date.now() - 25 * HOUR, entries: [entry] }, version: 1 }));
    await useRecordStore.persist.rehydrate();
    expect(s().entries).toEqual([]);
    mem.set('anesthassist-record', JSON.stringify({ state: { startedAtMs: Date.now() - 23 * HOUR, entries: [entry] }, version: 1 }));
    await useRecordStore.persist.rehydrate();
    expect(s().entries).toHaveLength(1);
  });

  it('wipes when the page becomes visible again after 24 h (Review Focus 3)', () => {
    let listener: () => void = () => {};
    const doc = { visibilityState: 'visible', addEventListener: (_: 'visibilitychange', cb: () => void) => { listener = cb; } };
    initRecordExpiry(doc);
    s().addEntry('events', 'a');
    vi.setSystemTime(Date.now() + RECORD_MAX_AGE_MS + 1000);
    listener();
    expect(s().entries).toEqual([]);
  });

  it('persists only startedAtMs and entries under its own key', () => {
    s().addEntry('events', 'a');
    const saved = JSON.parse(mem.get('anesthassist-record') ?? '{}');
    expect(Object.keys(saved.state).sort()).toEqual(['entries', 'startedAtMs']);
    expect(saved.version).toBe(1);
  });

  it('New case clears the record and nothing else changes in the record key', () => {
    s().addEntry('events', 'a');
    useAppStore.getState().newCase();
    expect(s().entries).toEqual([]);
    expect(s().startedAtMs).toBeNull();
  });
});
```

- [ ] **Step 2: Run it, expect FAIL** (module not found)

Run: `npx vitest run src/store/__tests__/record.test.ts`

- [ ] **Step 3: Implement** `src/lib/recordTypes.ts`

```ts
export type RecordSection = 'preop' | 'induction' | 'maintenance' | 'events' | 'emergence' | 'postop';

export interface RecordEntry {
  id: string;
  section: RecordSection;
  atMs: number;
  text: string;
}

/** Fixed order, used by the export and by the panels. */
export const RECORD_SECTIONS: { id: RecordSection; title: string }[] = [
  { id: 'preop', title: 'PRE-OP' },
  { id: 'induction', title: 'INDUCTION / AIRWAY' },
  { id: 'maintenance', title: 'MAINTENANCE' },
  { id: 'events', title: 'EVENTS' },
  { id: 'emergence', title: 'EMERGENCE' },
  { id: 'postop', title: 'POST-OP' },
];
```

- [ ] **Step 4: Implement** `src/store/useRecordStore.ts`

```ts
// Anesthesia record store. This is the ONE place the app stores free text, on purpose (see PRIVACY.md).
// Own storage key; wiped by New case and 24 hours after the first entry. Never import useAppStore here:
// useAppStore.newCase() calls clear(), so the dependency runs one way only.

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { RecordEntry, RecordSection } from '../lib/recordTypes';

export const RECORD_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const isRecordExpired = (startedAtMs: number | null, nowMs: number): boolean =>
  startedAtMs !== null && nowMs - startedAtMs > RECORD_MAX_AGE_MS;

interface RecordState {
  startedAtMs: number | null;
  entries: RecordEntry[];
  addEntry: (section: RecordSection, text: string, atMs?: number) => void;
  updateEntry: (id: string, patch: { text?: string; atMs?: number }) => void;
  deleteEntry: (id: string) => void;
  clear: () => void;
  expireIfStale: (nowMs?: number) => void;
}

const newId = (): string => `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const useRecordStore = create<RecordState>()(
  persist(
    (set, get) => ({
      startedAtMs: null,
      entries: [],
      addEntry: (section, text, atMs = Date.now()) => {
        const t = text.trim();
        if (t === '') return;
        set((s) => ({ startedAtMs: s.startedAtMs ?? Date.now(), entries: [...s.entries, { id: newId(), section, atMs, text: t }] }));
      },
      updateEntry: (id, patch) =>
        set((s) => ({
          entries: s.entries.map((e) => {
            if (e.id !== id) return e;
            const text = patch.text === undefined ? e.text : patch.text.trim();
            if (text === '') return e;
            return { ...e, text, atMs: patch.atMs ?? e.atMs };
          }),
        })),
      deleteEntry: (id) =>
        set((s) => {
          const entries = s.entries.filter((e) => e.id !== id);
          return { entries, startedAtMs: entries.length === 0 ? null : s.startedAtMs };
        }),
      clear: () => set({ entries: [], startedAtMs: null }),
      expireIfStale: (nowMs = Date.now()) => {
        if (isRecordExpired(get().startedAtMs, nowMs)) get().clear();
      },
    }),
    {
      name: 'anesthassist-record',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ startedAtMs: s.startedAtMs, entries: s.entries }),
      onRehydrateStorage: () => (state) => state?.expireIfStale(),
    },
  ),
);

/** Call once at startup: a phone left open past 24 h wipes the record when the app is shown again. */
export const initRecordExpiry = (
  doc: { visibilityState: string; addEventListener: (type: 'visibilitychange', cb: () => void) => void } = document,
): void => {
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible') useRecordStore.getState().expireIfStale();
  });
};
```

- [ ] **Step 5: Wire New case and startup.**
  - `src/store/useAppStore.ts`: add `import { useRecordStore } from './useRecordStore';`. In `newCase`, the action currently is `set((s) => ({ ... caseEpoch: s.caseEpoch + 1 }))`; change it to a block body: run the same `set(...)` then call `useRecordStore.getState().clear();` after it. Do not change any other field. Update the file's header comment (lines 1 to 3) to add one sentence: `The anesthesia record (typed free text) is the only other stored data; it lives in its own store, useRecordStore, and New case clears it.`
  - `src/main.tsx`: import `initRecordExpiry` from `./store/useRecordStore` and call `initRecordExpiry();` next to the existing `initTheme()` call.

- [ ] **Step 6: Run it, expect PASS.** Then `npx tsc -b && npm test`: expected all pass (574 + 7 + 10 new); the existing store tests unchanged.

- [ ] **Step 7: Prove the New case test can fail.** Temporarily delete the `useRecordStore.getState().clear();` line in `newCase`; run `npx vitest run src/store/__tests__/record.test.ts`; expect the "New case clears the record" test to fail; restore the line.

- [ ] **Step 8: Commit**

```bash
git add src/lib/recordTypes.ts src/store/useRecordStore.ts src/store/__tests__/record.test.ts src/store/useAppStore.ts src/main.tsx
git commit -m "feat(record): persisted record store with 24 h expiry and New case wipe"
```

---

### Task 3: Export text (`buildAppData`, `buildRecordText`)

**Files:**
- Create: `src/lib/recordText.ts`, `src/lib/__tests__/recordText.test.ts`

**Interfaces:**
- Consumes: `RecordEntry`, `RECORD_SECTIONS` (Task 2 `recordTypes.ts`); `hhmm` (Task 1); existing `buildPreopNote(input: PreopNoteInput)` from `src/lib/preopNote.ts`, `laCaseStatus`, `formatCasePercent` from `src/lib/calc/laCase.ts`, `localAnestheticDoseMg` from `src/lib/calc/localAnesthetic.ts`, `LOCAL_ANESTHETICS` from `src/data/medications.ts`, `DATA_VERSION` from `src/data/sources.ts`, `defaultPopulation` from `src/lib/population.ts`.
- Produces:
  - `interface RecordAppData { preopNote: string; anesthesiaTypes: string[]; laLines: string[]; laCaseLine: string | null; blockReadingLines: string[] }`
  - `interface RecordAppState { patient: { ageYears: number | null; sex: Sex | null; tbwKg: number | null; heightCm: number | null; creatinineUmolL: number | null }; asaClass: AsaClass | null; asaEmergency: boolean; fastingStatus: FastingStatus | null; scoreAnswers: Record<string, boolean>; medsTaken: Record<string, boolean>; anesthesiaTypes: AnesthesiaType[]; laAdmins: LaAdmin[]; blockReadings: BlockReading[]; guidelineSet: 'international' | 'local' }`
  - `buildAppData(state: RecordAppState): RecordAppData`
  - `buildRecordText(entries: RecordEntry[], app: RecordAppData): string`
  - `EMPTY_APP_DATA: RecordAppData` (for tests and for callers with nothing to add).

**Output layout (decided here; the spec leaves the intra-op header position open).** Exactly this, with `<...>` filled in:

```
--- ANESTHESIA RECORD (no identifiers) ---
[PRE-OP]
<pre-op note text, as built by buildPreopNote>
08:02  <entry text>            (entries of this section, sorted by time; none = nothing extra)
[INTRA-OP SUMMARY]
Anesthesia types: GA, Nerve block
<one line per logged local anesthetic entry>
<case local anesthetic line>
Block height 08:30: T10
[INDUCTION / AIRWAY]
08:10  <entry>                 (empty section prints a single "—")
[MAINTENANCE]
—
[EVENTS]
—
[EMERGENCE]
—
[POST-OP]
—
No patient identifiers should be included. Draft clinical data <DATA_VERSION>.
```

Rules: PRE-OP always shows the note (it says "not entered" for blanks) followed by its entries, and never prints a dash. `[INTRA-OP SUMMARY]` is printed once, between PRE-OP and INDUCTION, always with the `Anesthesia types:` line (`—` when none, which cannot happen because GA is the default; keep the guard); the other lines appear only when they have content. Entry lines are `HH:MM` + two spaces + text; continuation lines of a multi-line entry are indented by 7 spaces so they align under the text. Local anesthetic line: `<label or Injection>: <Agent> <percent>% <volume> mL = <mg> mg` plus ` with epinephrine` when `withEpi`; volume and mg are shown with `Number(x.toFixed(2))` (display only, never fed back). Case line: `Case local anesthetic: <formatCasePercent(total)> of combined maximum (<Below limit|Caution|At or over 1.0>)`, followed by `; N entries without a sourced maximum are not counted` when `excludedCount > 0`; `null` when no entries or weight not entered/<= 0. Block reading line: `Block height <hhmm>: <level>`.

- [ ] **Step 1: Write the failing test** `src/lib/__tests__/recordText.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { DATA_VERSION } from '../../data/sources';
import { EMPTY_APP_DATA, buildAppData, buildRecordText, type RecordAppState } from '../recordText';
import type { RecordEntry } from '../recordTypes';

const at = (h: number, m: number) => new Date(2026, 11, 4, h, m).getTime();
const e = (id: string, section: RecordEntry['section'], h: number, m: number, text: string): RecordEntry => ({ id, section, atMs: at(h, m), text });

const base: RecordAppState = {
  patient: { ageYears: 40, sex: 'Male', tbwKg: 70, heightCm: 175, creatinineUmolL: null },
  asaClass: null, asaEmergency: false, fastingStatus: null, scoreAnswers: {}, medsTaken: {},
  anesthesiaTypes: ['ga', 'block'],
  laAdmins: [], blockReadings: [], guidelineSet: 'international',
};

describe('buildRecordText', () => {
  it('prints sections in the fixed order with a dash for empty ones and the footer', () => {
    const t = buildRecordText([], EMPTY_APP_DATA).split('\n');
    expect(t[0]).toBe('--- ANESTHESIA RECORD (no identifiers) ---');
    const heads = t.filter((l) => /^\[/.test(l));
    expect(heads).toEqual(['[PRE-OP]', '[INTRA-OP SUMMARY]', '[INDUCTION / AIRWAY]', '[MAINTENANCE]', '[EVENTS]', '[EMERGENCE]', '[POST-OP]']);
    expect(t.slice(t.indexOf('[INDUCTION / AIRWAY]'), t.indexOf('[INDUCTION / AIRWAY]') + 2)).toEqual(['[INDUCTION / AIRWAY]', '—']);
    expect(t[t.length - 1]).toBe(`No patient identifiers should be included. Draft clinical data ${DATA_VERSION}.`);
  });

  it('sorts entries by time within a section regardless of insertion order (Review Focus 6)', () => {
    const t = buildRecordText([e('1', 'events', 9, 30, 'late'), e('2', 'events', 8, 15, 'early')], EMPTY_APP_DATA);
    expect(t.indexOf('08:15  early')).toBeGreaterThan(-1);
    expect(t.indexOf('08:15  early')).toBeLessThan(t.indexOf('09:30  late'));
  });

  it('indents continuation lines of a multi-line entry and keeps long words intact (Review Focus 5)', () => {
    const long = 'x'.repeat(200);
    const t = buildRecordText([e('1', 'events', 8, 0, `line one\nline two\n${long}`)], EMPTY_APP_DATA);
    expect(t).toContain(`08:00  line one\n       line two\n       ${long}`);
  });

  it('puts pre-op entries after the pre-op note and never prints a dash there', () => {
    const t = buildRecordText([e('1', 'preop', 7, 45, 'consented')], { ...EMPTY_APP_DATA, preopNote: 'NOTE LINE' });
    const lines = t.split('\n');
    const i = lines.indexOf('[PRE-OP]');
    expect(lines.slice(i, i + 3)).toEqual(['[PRE-OP]', 'NOTE LINE', '07:45  consented']);
    expect(lines[i + 3]).toBe('[INTRA-OP SUMMARY]');
  });
});

describe('buildAppData', () => {
  it('lists logged local anesthetics with hand-computed mg and the case percent', () => {
    // Bupivacaine 0.5% x 20 mL = 100 mg. Plain limit at 70 kg = min(2 mg/kg x 70 = 140, 175) = 140 mg. 100 / 140 = 71.43 percent, shown as 71%.
    const app = buildAppData({
      ...base,
      laAdmins: [{ id: 'a', anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 20, withEpi: false, label: 'Block: Interscalene (L)' }],
    });
    expect(app.anesthesiaTypes).toEqual(['GA', 'Nerve block']);
    expect(app.laLines).toEqual(['Block: Interscalene (L): Bupivacaine 0.5% 20 mL = 100 mg']);
    expect(app.laCaseLine).toBe('Case local anesthetic: 71% of combined maximum (Caution)');
  });

  it('marks epinephrine, falls back to "Injection", and has no case line without a weight', () => {
    const app = buildAppData({
      ...base,
      patient: { ...base.patient, tbwKg: null },
      laAdmins: [{ id: 'a', anestheticId: 'lidocaine', percent: 1, volumeMl: 10, withEpi: true }],
    });
    expect(app.laLines).toEqual(['Injection: Lidocaine 1% 10 mL = 100 mg with epinephrine']);
    expect(app.laCaseLine).toBeNull();
  });

  it('lists block height readings with their times', () => {
    const app = buildAppData({ ...base, blockReadings: [{ level: 'T10', atMs: at(8, 30) }, { level: 'T6', atMs: at(8, 45) }] });
    expect(app.blockReadingLines).toEqual(['Block height 08:30: T10', 'Block height 08:45: T6']);
  });

  it('includes the pre-op note text from buildPreopNote', () => {
    expect(buildAppData(base).preopNote).toContain('PRE-OP ASSESSMENT NOTE');
  });
});

describe('intra-op summary in the full text', () => {
  it('prints the summary lines between PRE-OP and INDUCTION', () => {
    const app = buildAppData({
      ...base,
      laAdmins: [{ id: 'a', anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 20, withEpi: false, label: 'Block: Interscalene (L)' }],
      blockReadings: [{ level: 'T10', atMs: at(8, 30) }],
    });
    const lines = buildRecordText([], app).split('\n');
    const i = lines.indexOf('[INTRA-OP SUMMARY]');
    expect(lines.slice(i, i + 5)).toEqual([
      '[INTRA-OP SUMMARY]',
      'Anesthesia types: GA, Nerve block',
      'Block: Interscalene (L): Bupivacaine 0.5% 20 mL = 100 mg',
      'Case local anesthetic: 71% of combined maximum (Caution)',
      'Block height 08:30: T10',
    ]);
    expect(lines[i + 5]).toBe('[INDUCTION / AIRWAY]');
  });
});
```

- [ ] **Step 2: Run it, expect FAIL** (module not found). `npx vitest run src/lib/__tests__/recordText.test.ts`

- [ ] **Step 3: Implement** `src/lib/recordText.ts`

```ts
// Plain-text export of the anesthesia record. Pure: callers pass the entries and a snapshot of app data.
// App data is computed when Copy is pressed and never stored by the record.

import { LOCAL_ANESTHETICS } from '../data/medications';
import { DATA_VERSION } from '../data/sources';
import type { AnesthesiaType } from '../data/techniques/types';
import type { BlockReading, LaAdmin } from '../store/useAppStore';
import { formatCasePercent, laCaseStatus } from './calc/laCase';
import { localAnestheticDoseMg } from './calc/localAnesthetic';
import type { Sex } from './calc/biometrics';
import { defaultPopulation } from './population';
import { buildPreopNote, type AsaClass, type FastingStatus } from './preopNote';
import { RECORD_SECTIONS, type RecordEntry } from './recordTypes';
import { hhmm } from './timeOfDay';

export interface RecordAppData {
  preopNote: string;
  anesthesiaTypes: string[];
  laLines: string[];
  laCaseLine: string | null;
  blockReadingLines: string[];
}

export const EMPTY_APP_DATA: RecordAppData = { preopNote: '', anesthesiaTypes: [], laLines: [], laCaseLine: null, blockReadingLines: [] };

export interface RecordAppState {
  patient: { ageYears: number | null; sex: Sex | null; tbwKg: number | null; heightCm: number | null; creatinineUmolL: number | null };
  asaClass: AsaClass | null;
  asaEmergency: boolean;
  fastingStatus: FastingStatus | null;
  scoreAnswers: Record<string, boolean>;
  medsTaken: Record<string, boolean>;
  anesthesiaTypes: AnesthesiaType[];
  laAdmins: LaAdmin[];
  blockReadings: BlockReading[];
  guidelineSet: 'international' | 'local';
}

// Same words as the chip bar in App.tsx.
const TYPE_LABEL: Record<AnesthesiaType, string> = { ga: 'GA', neuraxial: 'Neuraxial', block: 'Nerve block', sedation: 'Sedation/MAC', tiva: 'TIVA' };
// Same words as LaCaseSummary.
const STATUS_WORD = { safe: 'Below limit', caution: 'Caution', toxic: 'At or over 1.0' } as const;

/** Display rounding only; never fed back into a calculation. */
const show = (n: number): string => `${Number(n.toFixed(2))}`;

export const buildAppData = (s: RecordAppState): RecordAppData => {
  const preopNote = buildPreopNote({
    ageYears: s.patient.ageYears,
    sex: s.patient.sex,
    tbwKg: s.patient.tbwKg,
    heightCm: s.patient.heightCm,
    creatinineUmolL: s.patient.creatinineUmolL,
    asaClass: s.asaClass,
    asaEmergency: s.asaEmergency,
    fasting: s.fastingStatus,
    scoreAnswers: s.scoreAnswers,
    medsTaken: s.medsTaken,
  });

  const laLines = s.laAdmins.map((a) => {
    const agent = LOCAL_ANESTHETICS.find((x) => x.id === a.anestheticId)?.name ?? a.anestheticId;
    const mg = localAnestheticDoseMg(a.volumeMl, a.percent);
    return `${a.label ?? 'Injection'}: ${agent} ${a.percent}% ${show(a.volumeMl)} mL = ${show(mg)} mg${a.withEpi ? ' with epinephrine' : ''}`;
  });

  let laCaseLine: string | null = null;
  const w = s.patient.tbwKg;
  if (s.laAdmins.length > 0 && w !== null && w > 0) {
    const { total, status, excludedCount } = laCaseStatus(s.laAdmins, w, defaultPopulation(s.patient.ageYears), s.guidelineSet, s.patient.ageYears);
    laCaseLine = `Case local anesthetic: ${formatCasePercent(total)} of combined maximum (${STATUS_WORD[status]})`;
    if (excludedCount > 0) laCaseLine += `; ${excludedCount} ${excludedCount === 1 ? 'entry' : 'entries'} without a sourced maximum not counted`;
  }

  return {
    preopNote,
    anesthesiaTypes: s.anesthesiaTypes.map((t) => TYPE_LABEL[t]),
    laLines,
    laCaseLine,
    blockReadingLines: s.blockReadings.map((r) => `Block height ${hhmm(r.atMs)}: ${r.level}`),
  };
};

const entryLines = (entries: RecordEntry[]): string[] =>
  [...entries]
    .sort((a, b) => a.atMs - b.atMs)
    .map((e) => `${hhmm(e.atMs)}  ${e.text.split('\n').join('\n       ')}`);

export const buildRecordText = (entries: RecordEntry[], app: RecordAppData): string => {
  const out: string[] = ['--- ANESTHESIA RECORD (no identifiers) ---'];
  for (const { id, title } of RECORD_SECTIONS) {
    out.push(`[${title}]`);
    const mine = entryLines(entries.filter((e) => e.section === id));
    if (id === 'preop') {
      if (app.preopNote !== '') out.push(app.preopNote);
      out.push(...mine);
      // INTRA-OP SUMMARY sits between PRE-OP and INDUCTION.
      out.push('[INTRA-OP SUMMARY]');
      out.push(`Anesthesia types: ${app.anesthesiaTypes.length > 0 ? app.anesthesiaTypes.join(', ') : '—'}`);
      out.push(...app.laLines);
      if (app.laCaseLine !== null) out.push(app.laCaseLine);
      out.push(...app.blockReadingLines);
      continue;
    }
    out.push(...(mine.length > 0 ? mine : ['—']));
  }
  out.push(`No patient identifiers should be included. Draft clinical data ${DATA_VERSION}.`);
  return out.join('\n');
};
```

- [ ] **Step 4: Run it, expect PASS.** If a hand-computed line differs, STOP and re-derive from `src/data/medications.ts` (bupivacaine plain `mgPerKg: 2`, `absoluteMaxMg: 175`); never change the expected value to match the code without re-deriving it. The `[PRE-OP]` test with no note (`EMPTY_APP_DATA.preopNote === ''`) prints nothing after the heading, which the first test relies on.

- [ ] **Step 5: Gate and commit.** `npx tsc -b && npm test` all pass.

```bash
git add src/lib/recordText.ts src/lib/__tests__/recordText.test.ts
git commit -m "feat(record): plain-text export with app data pulled in at copy time"
```

---

### Task 4: `EntryInput` and `RecordPanel` (add, edit, delete) mounted in three places

**Files:**
- Create: `src/components/record/EntryInput.tsx`, `src/components/record/RecordPanel.tsx`, `e2e/record.spec.ts`
- Modify: `src/views/PreopView.tsx`, `src/App.tsx`

**Interfaces:**
- Consumes: `useRecordStore` and its actions (Task 2); `RECORD_SECTIONS`, `RecordSection`, `RecordEntry` (Task 2); `hhmm`, `entryTimestamp` (Task 1); existing `WarningBanner`, `Panel`.
- Produces: `EntryInput: React.FC<{ value: string; onChange: (v: string) => void; label: string; onFocus?: () => void }>` (Project 2 will add a microphone inside it); `RecordPanel: React.FC<{ sections: RecordSection[] }>`. Task 5 adds the Copy button into `RecordPanel`.

- [ ] **Step 1: Write the failing E2E** `e2e/record.spec.ts` (new file)

```ts
import { expect, test, type Page } from '@playwright/test';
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
  await expect(rows).toHaveCount(1);
  await expect(page.getByText('Second event')).toHaveCount(0);
});
```

- [ ] **Step 2: Run it, expect FAIL** (`getByLabel('Pre-op entry text')` not found). `npx playwright test e2e/record.spec.ts`

- [ ] **Step 3: Implement** `src/components/record/EntryInput.tsx`

```tsx
import React from 'react';

/** The record's text box. Typing and the phone keyboard's microphone both work here. Project 2 adds an in-app microphone button inside this component. */
export const EntryInput: React.FC<{ value: string; onChange: (v: string) => void; label: string; onFocus?: () => void }> = ({ value, onChange, label, onFocus }) => (
  <textarea
    aria-label={label}
    value={value}
    rows={3}
    maxLength={2000}
    onChange={(e) => onChange(e.target.value)}
    onFocus={onFocus}
    className="min-h-[48px] w-full resize-y whitespace-pre-wrap break-words rounded-xl border border-clinical-border bg-clinical-card p-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
  />
);
```

- [ ] **Step 4: Implement** `src/components/record/RecordPanel.tsx`

Behaviour to implement (the code below is complete):
- One `<section aria-label={title}>` per section (role region), entries sorted by `atMs`, each in a `div data-testid="record-entry"` showing `hhmm(atMs)` and the text (`whitespace-pre-wrap break-words`), with Edit and Delete buttons (`aria-label` `Edit entry at HH:MM`, `Delete entry at HH:MM`).
- The add form per section: `EntryInput` labelled `<Title-case title> entry text`, `<input type="time">` labelled `<Title-case title> entry time`, button `Add <Title-case title> entry`. Title-case labels used in the tests: `Pre-op`, `Induction / airway`, `Maintenance`, `Events`, `Emergence`, `Post-op` (`LABEL` map below).
- The time field is empty until the user focuses the text box; focusing prefills it with the current local time (so a panel left mounted for hours never shows a stale time). On Add, an empty or invalid time falls back to now; the timestamp is `entryTimestamp(time, Date.now())`.
- Editing a row shows a textarea labelled `Edit entry text`, a time input labelled `Edit entry time`, `Save entry` (disabled when the text is blank) and `Cancel edit`. Saving with a time uses `entryTimestamp`, keeping the old `atMs` when the time is unchanged or invalid.

```tsx
import React, { useState } from 'react';
import { RECORD_SECTIONS, type RecordEntry, type RecordSection } from '../../lib/recordTypes';
import { entryTimestamp, hhmm } from '../../lib/timeOfDay';
import { useRecordStore } from '../../store/useRecordStore';
import { WarningBanner } from '../ui/WarningBanner';
import { EntryInput } from './EntryInput';

const LABEL: Record<RecordSection, string> = {
  preop: 'Pre-op',
  induction: 'Induction / airway',
  maintenance: 'Maintenance',
  events: 'Events',
  emergence: 'Emergence',
  postop: 'Post-op',
};

const btn = 'min-h-[48px] rounded-xl border border-clinical-border bg-clinical-card px-3 text-sm font-bold text-slate-200 touch-manipulation disabled:opacity-40';
const timeCls = 'min-h-[48px] rounded-xl border border-clinical-border bg-clinical-card px-3 text-sm text-slate-100';

const EntryRow: React.FC<{ entry: RecordEntry }> = ({ entry }) => {
  const update = useRecordStore((s) => s.updateEntry);
  const remove = useRecordStore((s) => s.deleteEntry);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(entry.text);
  const [time, setTime] = useState(hhmm(entry.atMs));
  const shown = hhmm(entry.atMs);

  if (editing) {
    return (
      <div data-testid="record-entry" className="flex flex-col gap-2 rounded-xl border border-cyan-500/40 bg-clinical-card p-3">
        <EntryInput label="Edit entry text" value={text} onChange={setText} />
        <input type="time" aria-label="Edit entry time" value={time} onChange={(e) => setTime(e.target.value)} className={timeCls} />
        <div className="flex gap-2">
          <button type="button" disabled={text.trim() === ''} className={`${btn} flex-1`}
            onClick={() => {
              update(entry.id, { text, atMs: time === shown ? entry.atMs : (entryTimestamp(time, Date.now()) ?? entry.atMs) });
              setEditing(false);
            }}>Save entry</button>
          <button type="button" className={`${btn} flex-1`} onClick={() => { setText(entry.text); setTime(shown); setEditing(false); }}>Cancel edit</button>
        </div>
      </div>
    );
  }
  return (
    <div data-testid="record-entry" className="flex flex-col gap-2 rounded-xl border border-clinical-border bg-clinical-card p-3">
      <p className="whitespace-pre-wrap break-words text-sm text-slate-100">
        <span className="font-mono text-xs font-bold text-slate-400">{shown}</span>{'  '}{entry.text}
      </p>
      <div className="flex gap-2">
        <button type="button" aria-label={`Edit entry at ${shown}`} className={`${btn} flex-1`} onClick={() => { setText(entry.text); setTime(shown); setEditing(true); }}>Edit</button>
        <button type="button" aria-label={`Delete entry at ${shown}`} className={`${btn} flex-1`} onClick={() => remove(entry.id)}>Delete</button>
      </div>
    </div>
  );
};

const SectionBlock: React.FC<{ section: RecordSection }> = ({ section }) => {
  const entries = useRecordStore((s) => s.entries);
  const add = useRecordStore((s) => s.addEntry);
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const label = LABEL[section];
  const title = RECORD_SECTIONS.find((s) => s.id === section)?.title ?? label;
  const mine = entries.filter((e) => e.section === section).sort((a, b) => a.atMs - b.atMs);

  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <h4 className="text-sm font-extrabold uppercase tracking-wide text-slate-300">{title}</h4>
      {mine.map((e) => <EntryRow key={e.id} entry={e} />)}
      <EntryInput label={`${label} entry text`} value={text} onChange={setText} onFocus={() => setTime((t) => (t === '' ? hhmm(Date.now()) : t))} />
      <input type="time" aria-label={`${label} entry time`} value={time} onChange={(e) => setTime(e.target.value)} className={timeCls} />
      <button type="button" aria-label={`Add ${label} entry`} disabled={text.trim() === ''} className={btn}
        onClick={() => {
          const now = Date.now();
          add(section, text, entryTimestamp(time, now) ?? now);
          setText('');
          setTime('');
        }}>Add entry</button>
    </section>
  );
};

/** Typed, timed record entries for the given sections. Stored on the device only (see useRecordStore). */
export const RecordPanel: React.FC<{ sections: RecordSection[] }> = ({ sections }) => (
  <div className="mb-3 flex flex-col gap-3 rounded-2xl border border-clinical-border p-3">
    <h3 className="text-base font-extrabold text-slate-100">Anesthesia record</h3>
    <WarningBanner level="info">Do not enter names, hospital numbers or dates of birth.</WarningBanner>
    {sections.map((s) => <SectionBlock key={s} section={s} />)}
  </div>
);
```

- [ ] **Step 5: Mount it in three places.**
  - `src/views/PreopView.tsx`: import `RecordPanel`; replace `<StepSection id="note"><PreopNotePanel /></StepSection>` with `<StepSection id="note"><PreopNotePanel /><RecordPanel sections={['preop']} /></StepSection>`.
  - `src/App.tsx`: import `RecordPanel`; inside the Intra-op Lists wrapper `div`, after `<ChecklistsView phaseLists={listsFor('intraop')} extras={['overview']} />`, add `<RecordPanel sections={['induction', 'maintenance', 'events', 'emergence']} />`; inside the Post-op wrapper `div`, after the `ChecklistsView`, add `<RecordPanel sections={['postop']} />`.

- [ ] **Step 6: Run the E2E, expect PASS.** `npx playwright test e2e/record.spec.ts`. If a locator is ambiguous because the same text appears in a hidden panel, the visible one is what Playwright's `getByText` resolves only when strict mode finds one match; the three panels hold different sections so entry text appears once. Fix the locator, not the product, only if the product is right.

- [ ] **Step 7: Prove REC2 can fail.** Temporarily remove `.sort((a, b) => a.atMs - b.atMs)` in `SectionBlock` and make the store keep insertion order (it already does); run `npx playwright test e2e/record.spec.ts -g REC2`; expect failure on the `08:05` first row; restore.

- [ ] **Step 8: Gate and commit.** `npx tsc -b && npm test && npm run build && npm run test:e2e` twice. Expected: unit 591 or more pass; E2E 107 pass (105 + REC1, REC2). Existing F17 and F18 must still pass untouched.

```bash
git add src/components/record src/views/PreopView.tsx src/App.tsx e2e/record.spec.ts
git commit -m "feat(record): record panel with add, edit and delete in Pre-op, Intra-op Lists and Post-op"
```

---

### Task 5: "Copy full record"

**Files:**
- Modify: `src/components/record/RecordPanel.tsx`, `e2e/record.spec.ts`
- Create: `src/components/record/useRecordText.ts`

**Interfaces:**
- Consumes: `buildAppData`, `buildRecordText`, `RecordAppState` (Task 3); `copyText` from `src/lib/copyText.ts`; `useRecordStore` (Task 2); `useAppStore` selectors.
- Produces: `useRecordText(): () => string` returning a function that builds the full text from the current stores at call time (a function, so nothing is computed or kept until Copy is pressed).

- [ ] **Step 1: Write the failing E2E tests.** Append to `e2e/record.spec.ts`. Add these imports at the top: `import { openBlock, chooseBlock, setPatient } from './_helpers';`.

```ts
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
  // A different panel copies the same record (Review Focus 6).
  await nav(page, 'Post-op').click();
  await addEntry(page, 'Post-op', 'To PACU', '10:05');
  await page.getByRole('button', { name: 'Copy full record' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();

  const text = await page.evaluate(() => (window as unknown as { __copied?: string }).__copied ?? '');
  expect(text.startsWith('--- ANESTHESIA RECORD (no identifiers) ---')).toBe(true);
  expect(text).toContain('[PRE-OP]');
  expect(text).toContain('Anesthesia types: GA, Nerve block');
  // Bupivacaine 0.5% x 20 mL = 100 mg; plain limit min(2 x 70, 175) = 140 mg; 100/140 = 71 percent, at or above CAUTION_FRACTION 0.7, so the status is Caution.
  expect(text).toContain('Block: Interscalene (L): Bupivacaine 0.5% 20 mL = 100 mg');
  expect(text).toContain('Case local anesthetic: 71% of combined maximum (Caution)');
  expect(text).toContain('08:10  Induction started');
  expect(text).toContain('10:05  To PACU');
  expect(text).toMatch(/Draft clinical data \S+\.$/);
});

test('REC4 a blocked clipboard shows the failure message instead of Copied', async ({ page }) => {
  await stubClipboard(page, 'blocked');
  await page.goto('/');
  await nav(page, 'Post-op').click();
  await page.getByRole('button', { name: 'Copy full record' }).click();
  await expect(page.getByText('Copy was blocked by the browser.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copied' })).toHaveCount(0);
});
```

- [ ] **Step 2: Run, expect FAIL** (no `Copy full record` button). `npx playwright test e2e/record.spec.ts -g "REC3|REC4"`

- [ ] **Step 3: Implement** `src/components/record/useRecordText.ts`

```ts
import { useAppStore } from '../../store/useAppStore';
import { useRecordStore } from '../../store/useRecordStore';
import { buildAppData, buildRecordText } from '../../lib/recordText';

/** Returns a function that builds the full record text from the stores at the moment it is called. */
export const useRecordText = (): (() => string) => () => {
  const a = useAppStore.getState();
  const app = buildAppData({
    patient: a.patient,
    asaClass: a.asaClass,
    asaEmergency: a.asaEmergency,
    fastingStatus: a.fastingStatus,
    scoreAnswers: a.scoreAnswers,
    medsTaken: a.medsTaken,
    anesthesiaTypes: a.anesthesiaTypes,
    laAdmins: a.laAdmins,
    blockReadings: a.blockReadings,
    guidelineSet: a.guidelineSet,
  });
  return buildRecordText(useRecordStore.getState().entries, app);
};
```

(The hook returns a plain function that reads `getState()`; it uses no React hooks, so it can be called from an event handler.)

- [ ] **Step 4: Add the button to `RecordPanel`.** In `RecordPanel.tsx`: add imports `Check, ClipboardCopy` from `lucide-react`, `copyText` from `../../lib/copyText`, `useRecordText` from `./useRecordText`. Inside the `RecordPanel` component (convert the arrow body to a block) add `const build = useRecordText(); const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');` and render, after the section blocks:

```tsx
<p className="text-xs text-slate-400">
  Entries stay on this device until New case or 24 hours after the first entry. Patient numbers are never saved: after a reload the pre-op and local anesthetic lines in the copied record are blank until you re-enter the patient bar.
</p>
<button
  type="button"
  onClick={async () => setCopied((await copyText(build())) ? 'ok' : 'fail')}
  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-cyan-500 font-black uppercase text-black"
>
  {copied === 'ok' ? <Check className="h-5 w-5" /> : <ClipboardCopy className="h-5 w-5" />}
  {copied === 'ok' ? 'Copied' : 'Copy full record'}
</button>
{copied === 'fail' && <WarningBanner level="red">Copy was blocked by the browser. Select the text in the boxes above and copy it manually.</WarningBanner>}
```

Also reset `copied` to `'idle'` when the record changes: `const entries = useRecordStore((s) => s.entries); useEffect(() => setCopied('idle'), [entries]);` (import `useEffect`).

- [ ] **Step 5: Run, expect PASS.** `npx playwright test e2e/record.spec.ts`. If REC3's `Case local anesthetic` line differs, re-derive by hand from the data before touching the expected value.

- [ ] **Step 6: Prove REC3 can fail.** Temporarily change the `buildAppData` laLines mg to use `a.volumeMl * a.percent` (off by 10x) and see REC3 fail; or change `RECORD_SECTIONS` order. Restore.

- [ ] **Step 7: Gate and commit.** `npx tsc -b && npm test && npm run build && npm run test:e2e` twice. Expected 109 E2E pass.

```bash
git add src/components/record e2e/record.spec.ts
git commit -m "feat(record): copy full record with pulled-in app data and copy feedback"
```

---

### Task 6: New case, 24 h expiry and 320 px E2E

**Files:**
- Modify: `e2e/record.spec.ts` only. No product code unless a test finds a real bug (report it before fixing).

- [ ] **Step 1: Write the tests.** Append:

```ts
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

    await openLists(page);
    await addEntry(page, 'Events', word, '08:00');
    expect(await noScroll(), `${scheme} Lists`).toBe(true);

    await nav(page, 'Post-op').click();
    await addEntry(page, 'Post-op', word, '10:00');
    expect(await noScroll(), `${scheme} Post-op`).toBe(true);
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
```

- [ ] **Step 2: Run.** `npx playwright test e2e/record.spec.ts`. Expected PASS. If REC7 fails, the product has overflow: fix with `min-w-0` / `break-words` on the offending element (classes only) and say what you changed.

- [ ] **Step 3: Prove REC6 and REC7 can fail.** REC6: temporarily set `RECORD_MAX_AGE_MS` to `48 * 60 * 60 * 1000`; the 25 h case must fail; restore. REC7: temporarily remove `break-words` from the entry `<p>` in `EntryRow`; the test must fail; restore.

- [ ] **Step 4: Gate and commit.** `npx tsc -b && npm test && npm run build && npm run test:e2e` twice. Expected 113 E2E pass (105 + REC1 to REC8). Visual check by eye (browser pane, 375 px, Dark and Light): Pre-op Note step, Intra-op Lists, Post-op; report anything odd.

```bash
git add e2e/record.spec.ts
git commit -m "test(e2e): record New case, 24 h expiry, 320 px and touch targets"
```

---

### Task 7: Documents

**Files:**
- Modify: `README.md`, `PRIVACY.md`, `SECURITY.md`, `src/lib/handoff.ts` (header comment only), `docs/superpowers/specs/2026-12-04-anesthesia-record-design.md` (change log)
- Create: `docs/e2e-audit-2026-12-05-anesthesia-record.md`

- [ ] **Step 1: README.** In "What is and is not stored": add a paragraph "**Stored on the device, your typing (key `anesthassist-record`):** the anesthesia record entries you type (time and text) and when the first one was made. It is cleared by **New case**, and wiped automatically 24 hours after the first entry. It is free text: the app cannot detect identifiers, so do not type names, hospital numbers or dates of birth." Fix the sentence that says nothing free-text is stored so it stays true (the handoff and pre-op note still have no free text; the record does). In the Intra-op / Post-op / Pre-op descriptions add one line each pointing to the record panel and "Copy full record". Update the real test counts. State the limit: after a reload the copied record's pre-op and local anesthetic lines are blank until the patient bar is re-entered.
- [ ] **Step 2: PRIVACY.md and SECURITY.md.** Replace "zero-PHI / no free text" claims with the accurate statement: the app stores no patient numbers; it stores only what you type in the record, on this device only, under its own key, wiped by New case and after 24 hours, never sent anywhere; no encryption in this version; a lost or shared phone exposes the record for up to 24 hours; clearing site data deletes it. Keep every other statement unchanged.
- [ ] **Step 3: `src/lib/handoff.ts`** header comment: keep "no free-text fields" for the handoff and add "(the separate anesthesia record stores typed free text; the handoff does not read it)". Comment only.
- [ ] **Step 4: Spec change log.** Append to the spec's end: the Task 3 clarifications (`[INTRA-OP SUMMARY]` block between PRE-OP and INDUCTION; pre-op note always printed and says "not entered" for blanks; time field prefilled on focus and falling back to now; `startedAtMs` is the real add time).
- [ ] **Step 5: Audit doc.** Run `npx tsc -b`, `npm test`, `npm run build`, `npm run test:e2e` twice; paste the real tails into `docs/e2e-audit-2026-12-05-anesthesia-record.md`; list that no existing E2E or unit test was edited (verify with `git diff main..HEAD --stat -- e2e src/**/__tests__` showing only new files); add screenshots `docs/screenshots/record-preop-dark.png`, `record-lists-light.png`, `record-postop-dark.png` taken at 375 px from the dev server in the browser pane, and an Observations section with anything odd verbatim.
- [ ] **Step 6: Commit.**

```bash
git add README.md PRIVACY.md SECURITY.md src/lib/handoff.ts docs
git commit -m "docs: document the anesthesia record and its storage policy"
```

---

## Self-Review (done by the plan author)

- **Spec coverage:** store, expiry (rehydrate and visibility), New case coupling: Task 2. Three mount points, privacy banner, add/edit/delete, back-dating with the midnight rule, 48 px, 320 px: Tasks 1, 4, 6. Pulled-in pre-op, LA entries and total, block readings: Task 3. Export format, copy, copy feedback: Tasks 3, 5. `hhmm` move: Task 1. `EntryInput` seam: Task 4. Docs and header comments: Task 7. Existing F17/F18 untouched: gate in Tasks 4 to 6. Handoff not pulled in: not built (out of scope).
- **Placeholders:** none; every code step has the code. Expected numbers (71%, 100 mg) are hand-derived from `LOCAL_ANESTHETICS` (bupivacaine plain 2 mg/kg, 175 mg cap).
- **Type consistency:** `RecordSection`, `RecordEntry`, `RECORD_SECTIONS` (Task 2) are used unchanged in Tasks 3 to 5; `entryTimestamp`/`hhmm` (Task 1) in Tasks 3 and 4; `buildAppData`/`buildRecordText`/`RecordAppState` (Task 3) in Task 5; panel labels (`Pre-op`, `Induction / airway`, `Events`, `Post-op`) match between Task 4 code and the E2E in Tasks 4 to 6.
- **Spec deviations, flagged for the user:** (a) the intra-op header is printed as its own `[INTRA-OP SUMMARY]` block between PRE-OP and INDUCTION (the spec left the position open); (b) the time field is filled when the text box is focused instead of at mount, so a panel kept mounted for hours never shows a stale time; (c) the pre-op note is always printed and says "not entered" for blank fields, instead of being omitted.
