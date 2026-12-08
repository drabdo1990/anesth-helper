import type { SliceCreator, TimerState } from '../appState';

export interface EmergencySlice {
  lipidGivenMl: number;
  dantroleneGivenMg: number;
  emergencyChecks: Record<string, boolean>;
  cicoPlan: 'A' | 'B' | 'C' | 'D';
  cicoHelpCalled: boolean;
  cicoAlertEvery: number;
  timers: Record<string, TimerState>;
  /** Chosen alert interval (seconds) per timer id; survives leaving the view. In memory only. */
  timerAlertEvery: Record<string, number>;

  addLipid: (ml: number) => void;
  addDantrolene: (mg: number) => void;
  resetLipid: () => void;
  resetDantrolene: () => void;
  toggleEmergencyCheck: (id: string) => void;
  setCicoPlan: (plan: 'A' | 'B' | 'C' | 'D') => void;
  setCicoHelpCalled: (called: boolean) => void;
  setCicoAlertEvery: (seconds: number) => void;
  timerStart: (id: string) => void;
  timerPause: (id: string) => void;
  timerReset: (id: string) => void;
  setTimerAlertEvery: (id: string, seconds: number) => void;
}

export const createEmergencySlice: SliceCreator<EmergencySlice> = (set) => ({
  lipidGivenMl: 0,
  dantroleneGivenMg: 0,
  emergencyChecks: {},
  cicoPlan: 'A',
  cicoHelpCalled: false,
  cicoAlertEvery: 0,
  timers: {},
  timerAlertEvery: {},

  addLipid: (ml) => set((s) => ({ lipidGivenMl: Math.max(0, s.lipidGivenMl + ml) })),
  addDantrolene: (mg) => set((s) => ({ dantroleneGivenMg: Math.max(0, s.dantroleneGivenMg + mg) })),
  resetLipid: () => set({ lipidGivenMl: 0 }),
  resetDantrolene: () => set({ dantroleneGivenMg: 0 }),
  toggleEmergencyCheck: (id) =>
    set((s) => ({ emergencyChecks: { ...s.emergencyChecks, [id]: !s.emergencyChecks[id] } })),
  setCicoPlan: (cicoPlan) => set({ cicoPlan }),
  setCicoHelpCalled: (cicoHelpCalled) => set({ cicoHelpCalled }),
  setCicoAlertEvery: (cicoAlertEvery) => set({ cicoAlertEvery }),

  timerStart: (id) =>
    set((s) => {
      const t = s.timers[id];
      if (t?.running) return s;
      return {
        timers: {
          ...s.timers,
          [id]: { running: true, startedAtMs: Date.now(), accumulatedMs: t?.accumulatedMs ?? 0 },
        },
      };
    }),
  timerPause: (id) =>
    set((s) => {
      const t = s.timers[id];
      if (!t?.running) return s;
      return {
        timers: {
          ...s.timers,
          [id]: { running: false, startedAtMs: 0, accumulatedMs: t.accumulatedMs + (Date.now() - t.startedAtMs) },
        },
      };
    }),
  timerReset: (id) =>
    set((s) => ({ timers: { ...s.timers, [id]: { running: false, startedAtMs: 0, accumulatedMs: 0 } } })),
  setTimerAlertEvery: (id, seconds) =>
    set((s) => ({ timerAlertEvery: { ...s.timerAlertEvery, [id]: seconds } })),
});
