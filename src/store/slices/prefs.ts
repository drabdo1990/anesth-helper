import type { GuidelineSet } from '../../data/types';
import type { CreatinineUnit } from '../../lib/calc/units';
import type { PersistedPrefs, ScalarPreference, SliceCreator } from '../appState';
import { DEFAULT_VENT } from '../appState';

export interface PrefsSlice extends PersistedPrefs {
  /** In-memory only (not persisted). */
  mhContact: string;
  setGuidelineSet: (set: GuidelineSet) => void;
  setPreferredScalar: (pref: ScalarPreference) => void;
  setConcentrationChoice: (doseId: string, mgPerMl: number) => void;
  setMhContact: (value: string) => void;
  setAudioEnabled: (value: boolean) => void;
  setCreatinineUnit: (unit: CreatinineUnit) => void;
  touchRecent: (id: string) => void;

  toggleCheck: (id: string) => void;
  resetChecks: (idsOrAll?: string[]) => void;
}

export const createPrefsSlice: SliceCreator<PrefsSlice> = (set) => ({
  // prefs
  guidelineSet: 'international',
  preferredScalar: 'auto',
  concentrationChoice: {},
  ventScenarioId: DEFAULT_VENT.scenarioId,
  recents: [],
  mhContact: '',
  checks: {},
  audioEnabled: true,
  creatinineUnit: 'mgdl',

  setGuidelineSet: (guidelineSet) => set({ guidelineSet }),
  setPreferredScalar: (preferredScalar) => set({ preferredScalar }),
  setConcentrationChoice: (doseId, mgPerMl) =>
    set((s) => ({ concentrationChoice: { ...s.concentrationChoice, [doseId]: mgPerMl } })),
  setMhContact: (mhContact) => set({ mhContact }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
  setCreatinineUnit: (creatinineUnit) => set({ creatinineUnit }),
  touchRecent: (id) =>
    set((s) => ({ recents: [id, ...s.recents.filter((r) => r !== id)].slice(0, 6) })),

  toggleCheck: (id) => set((s) => ({ checks: { ...s.checks, [id]: !s.checks[id] } })),
  resetChecks: (ids) =>
    set((s) => {
      if (!ids) return { checks: {} };
      const next = { ...s.checks };
      for (const id of ids) delete next[id];
      return { checks: next };
    }),
});
