import type { Dermatome, WeightScalar } from '../../data/types';
import type { BlockReading, LaAdmin, SliceCreator } from '../appState';

export interface DosingSlice {
  doseValues: Record<string, number>;
  selectedDose: Record<string, string>;
  scalarOverrides: Record<string, WeightScalar>;
  /** medicationId -> individual bolus masses logged for cumulative ceilings. */
  doseAdminLogs: Record<string, number[]>;
  laAdmins: LaAdmin[];
  /** Block-height readings for this case, oldest first. In memory only. */
  blockReadings: BlockReading[];

  setSelectedDose: (medicationId: string, doseId: string) => void;
  setDoseValue: (doseId: string, value: number) => void;
  setScalarOverride: (doseId: string, scalar: WeightScalar | null) => void;
  logDose: (medicationId: string, massMg: number) => void;
  undoDose: (medicationId: string) => void;
  resetDoseLog: (medicationId: string) => void;

  addLaAdmin: (anestheticId: string, percent: number) => void;
  addLaEntry: (e: Omit<LaAdmin, 'id'> & { label: string }) => void;
  addBlockReading: (level: Dermatome) => void;
  undoBlockReading: () => void;
  updateLaAdmin: (id: string, updates: Partial<LaAdmin>) => void;
  removeLaAdmin: (id: string) => void;
  clearLaAdmins: () => void;
}

export const createDosingSlice: SliceCreator<DosingSlice> = (set) => ({
  doseValues: {},
  selectedDose: {},
  scalarOverrides: {},
  doseAdminLogs: {},
  laAdmins: [],
  blockReadings: [],

  setSelectedDose: (medicationId, doseId) =>
    set((s) => ({ selectedDose: { ...s.selectedDose, [medicationId]: doseId } })),
  setDoseValue: (doseId, value) =>
    set((s) => ({ doseValues: { ...s.doseValues, [doseId]: value } })),
  setScalarOverride: (doseId, scalar) =>
    set((s) => {
      const next = { ...s.scalarOverrides };
      if (scalar === null) delete next[doseId];
      else next[doseId] = scalar;
      return { scalarOverrides: next };
    }),
  logDose: (medicationId, massMg) =>
    set((s) => ({
      doseAdminLogs: {
        ...s.doseAdminLogs,
        [medicationId]: [...(s.doseAdminLogs[medicationId] ?? []), massMg],
      },
    })),
  undoDose: (medicationId) =>
    set((s) => ({
      doseAdminLogs: {
        ...s.doseAdminLogs,
        [medicationId]: (s.doseAdminLogs[medicationId] ?? []).slice(0, -1),
      },
    })),
  resetDoseLog: (medicationId) =>
    set((s) => {
      const next = { ...s.doseAdminLogs };
      delete next[medicationId];
      return { doseAdminLogs: next };
    }),

  addLaAdmin: (anestheticId, percent) =>
    set((s) => ({
      laAdmins: [
        ...s.laAdmins,
        {
          id: `la-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          anestheticId,
          percent,
          volumeMl: 0,
          withEpi: false,
        },
      ],
    })),
  addLaEntry: (e) =>
    set((s) => ({
      laAdmins: [...s.laAdmins, { id: `la-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, ...e }],
    })),
  addBlockReading: (level) =>
    set((s) => ({ blockReadings: [...s.blockReadings, { level, atMs: Date.now() }] })),
  undoBlockReading: () => set((s) => ({ blockReadings: s.blockReadings.slice(0, -1) })),
  updateLaAdmin: (id, updates) =>
    set((s) => ({ laAdmins: s.laAdmins.map((a) => (a.id === id ? { ...a, ...updates } : a)) })),
  removeLaAdmin: (id) => set((s) => ({ laAdmins: s.laAdmins.filter((a) => a.id !== id) })),
  clearLaAdmins: () => set({ laAdmins: [] }),
});
