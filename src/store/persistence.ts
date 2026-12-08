// What the app store saves between sessions, and how saved data is upgraded.
// ONLY non-PHI preferences and anonymous checklist ticks are persisted; patient values, dose selections,
// local-anesthetic entries and emergency trackers stay in memory (see the header of useAppStore.ts).

import { createJSONStorage, type PersistOptions } from 'zustand/middleware';
import type { AppState, PersistedPrefs, ScalarPreference } from './appState';
import { DEFAULT_VENT } from './appState';

const SCALAR_PREFS: string[] = ['auto', 'TBW', 'IBW', 'LBW', 'ABW40'];

/**
 * Upgrade path for saved data. Keeps only known-safe preference fields and DROPS everything else
 * (patient values, localAdmins, selectedTiers, disclaimerDismissed, ...). Concentration choices and
 * checklist ticks from older versions are not trusted and reset, because their meaning may have changed.
 */
export const migratePersisted = (persisted: unknown): PersistedPrefs => {
  const p = (typeof persisted === 'object' && persisted !== null ? persisted : {}) as Record<string, unknown>;
  return {
    guidelineSet: p.guidelineSet === 'local' ? 'local' : 'international',
    preferredScalar: SCALAR_PREFS.includes(p.preferredScalar as string) ? (p.preferredScalar as ScalarPreference) : 'auto',
    concentrationChoice: {},
    ventScenarioId: typeof p.ventScenarioId === 'string' ? p.ventScenarioId : DEFAULT_VENT.scenarioId,
    recents: [],
    checks: {},
    audioEnabled: p.audioEnabled !== false && p.cprAudioAlert !== false,
    creatinineUnit: p.creatinineUnit === 'umol' ? 'umol' : 'mgdl',
  };
};

export const appPersistOptions = {
  name: 'anesthassist-storage',
  // How upgrading saved data behaves (checked against zustand's persist middleware):
  // - migrate runs only when the stored blob carries a numeric version that differs from `version`; a blob
  //   with no numeric version is merged as-is.
  // - migratePersisted KEEPS guidelineSet, preferredScalar, ventScenarioId, audioEnabled and
  //   creatinineUnit (each validated, with an unrecognised value falling back to its default), DROPS any
  //   legacy mhContact, and RESETS concentrationChoice, recents and checks.
  // - merge drops any legacy mhContact from version-4 blobs without bumping `version` (bumping wipes users'
  //   concentrationChoice, recents and checks).
  // - bump `version` only when the meaning of persisted data changes: every user loses those three on a bump.
  version: 4,
  storage: createJSONStorage(() => localStorage),
  partialize: (s: AppState) => ({
    guidelineSet: s.guidelineSet,
    preferredScalar: s.preferredScalar,
    concentrationChoice: s.concentrationChoice,
    ventScenarioId: s.ventScenarioId,
    recents: s.recents,
    checks: s.checks,
    audioEnabled: s.audioEnabled,
    creatinineUnit: s.creatinineUnit,
  }),
  merge: (persistedState: unknown, currentState: AppState): AppState => {
    if (typeof persistedState !== 'object' || persistedState === null) return currentState;
    const safe = { ...(persistedState as Record<string, unknown>) };
    delete safe.mhContact;
    return { ...currentState, ...(safe as Partial<AppState>) };
  },
  migrate: (persisted: unknown): PersistedPrefs => migratePersisted(persisted),
} satisfies PersistOptions<AppState, PersistedPrefs>;
