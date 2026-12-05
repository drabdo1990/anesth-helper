// Anesthesia record store. This is the ONE place the app stores free text, on purpose (see PRIVACY.md).
// Own storage key; wiped by New case, and when the app is next opened or shown more than 24 hours after the first entry. Never import useAppStore here:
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
