// Anesthesia record store. This is the ONE place the app stores free text, on purpose (see PRIVACY.md).
// Own storage key; wiped by New case, and when the app is next opened or shown more than 24 hours after the first entry. Never import useAppStore here:
// useAppStore.newCase() calls clear(), so the dependency runs one way only.

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { RECORD_SECTIONS, type RecordEntry, type RecordSection } from '../lib/recordTypes';

export const RECORD_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const SECTION_IDS: string[] = RECORD_SECTIONS.map((s) => s.id);

const isEntry = (e: unknown): e is RecordEntry => {
  if (typeof e !== 'object' || e === null) return false;
  const r = e as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.section === 'string' &&
    SECTION_IDS.includes(r.section) &&
    typeof r.atMs === 'number' &&
    Number.isFinite(r.atMs) &&
    typeof r.text === 'string' &&
    r.text.trim() !== ''
  );
};

/** What is read back from storage may be damaged (an old build, a manual edit, a half-written save). Keep only what the panels can safely show. */
export const sanitizeRecord = (persisted: unknown): { startedAtMs: number | null; entries: RecordEntry[] } => {
  const empty = { startedAtMs: null, entries: [] };
  if (typeof persisted !== 'object' || persisted === null) return empty;
  const p = persisted as { startedAtMs?: unknown; entries?: unknown };
  if (!Array.isArray(p.entries)) return empty;
  const seen = new Set<string>();
  const entries = p.entries.filter((e): e is RecordEntry => {
    if (!isEntry(e) || seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
  // Without a valid start time the 24 h limit cannot be applied, so those entries are dropped rather than kept for ever.
  if (entries.length === 0 || typeof p.startedAtMs !== 'number' || !Number.isFinite(p.startedAtMs)) return empty;
  return { startedAtMs: p.startedAtMs, entries };
};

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
      merge: (persisted, current) => ({ ...current, ...sanitizeRecord(persisted) }),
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
