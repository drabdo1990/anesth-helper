// App state. Persistence rule: ONLY non-PHI preferences and anonymous checklist ticks are saved.
// Patient parameters, dose selections, local-anesthetic entries and emergency trackers live in
// memory only, so a new session never opens with the previous patient's weight.
// The anesthesia record (typed free text) is the only other stored data; it lives in its own store, useRecordStore, and New case clears it.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppState, SliceCreator } from './appState';
import { createDosingSlice } from './slices/dosing';
import { createEmergencySlice } from './slices/emergency';
import { createPrefsSlice } from './slices/prefs';
import { createSessionSlice } from './slices/session';
import { appPersistOptions } from './persistence';

export type { AppTab, IntraopView } from '../lib/phases';
export type {
  BlockReading,
  EmergencyKind,
  LaAdmin,
  PatientInput,
  PersistedPrefs,
  ScalarPreference,
  TimerState,
  VentState,
} from './appState';
export { EMPTY_PATIENT } from './appState';
export { migratePersisted } from './persistence';

const appStore: SliceCreator<AppState> = (set, get, api) => ({
  ...createPrefsSlice(set, get, api),
  ...createSessionSlice(set, get, api),
  ...createDosingSlice(set, get, api),
  ...createEmergencySlice(set, get, api),
});

export const useAppStore = create<AppState>()(persist(appStore, appPersistOptions));
