import { viewsFor, type AppTab, type IntraopView } from '../../lib/phases';
import type { AnesthesiaType } from '../../data/techniques/types';
import { TECHNIQUES } from '../../data/techniques';
import type { AsaClass, FastingStatus } from '../../lib/preopNote';
import { medDrugKey } from '../../lib/calc/periopMeds';
import { useRecordStore } from '../useRecordStore';
import type { EmergencyKind, PatientInput, SliceCreator, VentState } from '../appState';
import { DEFAULT_VENT, EMPTY_PATIENT } from '../appState';

export interface SessionSlice {
  // ---- in-memory only ----
  patient: PatientInput;
  anesthesiaTypes: AnesthesiaType[];
  activeTab: AppTab;
  intraopView: IntraopView;
  scoreAnswers: Record<string, boolean>;
  medsTaken: Record<string, boolean>;
  /** Drugs picked inside a medication class, keyed `ruleId:drugId`. Memory only, like medsTaken. */
  medsDrugsPicked: Record<string, boolean>;
  choiceAnswers: Record<string, number>;
  asaClass: AsaClass | null;
  asaEmergency: boolean;
  fastingStatus: FastingStatus | null;
  emergencyOpen: boolean;
  emergencyKind: EmergencyKind;
  settingsOpen: boolean;
  referencesOpen: boolean;
  updateAvailable: boolean;
  requestedChecklistId: string | null;
  /** Bumped by newCase(); step screens watch it to return to their first step. In memory only. */
  caseEpoch: number;

  vent: VentState;

  setPatient: (updates: Partial<PatientInput>) => void;
  newCase: () => void;
  toggleAnesthesiaType: (t: AnesthesiaType) => void;

  setActiveTab: (tab: AppTab) => void;
  setIntraopView: (view: IntraopView) => void;
  openEmergency: (kind?: EmergencyKind) => void;
  closeEmergency: () => void;
  setEmergencyKind: (kind: EmergencyKind) => void;
  setSettingsOpen: (open: boolean) => void;
  setReferencesOpen: (open: boolean) => void;
  setUpdateAvailable: (available: boolean) => void;
  openChecklist: (checklistId: string) => void;
  clearRequestedChecklist: () => void;

  toggleScoreItem: (id: string) => void;
  toggleMedTaken: (id: string) => void;
  toggleMedDrug: (ruleId: string, drugId: string) => void;
  setChoiceAnswer: (itemId: string, optionIndex: number) => void;
  setAsaClass: (value: AsaClass | null) => void;
  setAsaEmergency: (value: boolean) => void;
  setFastingStatus: (value: FastingStatus | null) => void;

  setVent: (updates: Partial<VentState>) => void;
}

export const createSessionSlice: SliceCreator<SessionSlice> = (set, get) => ({
  // session
  patient: EMPTY_PATIENT,
  anesthesiaTypes: ['ga'],
  activeTab: 'intraop',
  intraopView: 'dosing',
  scoreAnswers: {},
  medsTaken: {},
  medsDrugsPicked: {},
  choiceAnswers: {},
  asaClass: null,
  asaEmergency: false,
  fastingStatus: null,
  emergencyOpen: false,
  emergencyKind: 'last',
  settingsOpen: false,
  referencesOpen: false,
  updateAvailable: false,
  requestedChecklistId: null,
  caseEpoch: 0,

  vent: DEFAULT_VENT,

  setPatient: (updates) => set((s) => ({ patient: { ...s.patient, ...updates } })),

  newCase: () => {
    set((s) => ({
      patient: EMPTY_PATIENT,
      anesthesiaTypes: ['ga'],
      intraopView: 'dosing',
      doseValues: {},
      selectedDose: {},
      scalarOverrides: {},
      doseAdminLogs: {},
      laAdmins: [],
      blockReadings: [],
      lipidGivenMl: 0,
      dantroleneGivenMg: 0,
      emergencyChecks: {},
      cicoPlan: 'A',
      cicoHelpCalled: false,
      cicoAlertEvery: 0,
      timers: {},
      timerAlertEvery: {},
      vent: { ...DEFAULT_VENT, scenarioId: get().ventScenarioId },
      scoreAnswers: {},
      medsTaken: {},
      medsDrugsPicked: {},
      choiceAnswers: {},
      asaClass: null,
      asaEmergency: false,
      fastingStatus: null,
      checks: {},
      requestedChecklistId: null,
      caseEpoch: s.caseEpoch + 1,
    }));
    useRecordStore.getState().clear();
  },

  toggleAnesthesiaType: (t) => {
    const wasOn = get().anesthesiaTypes.includes(t);
    set((s) => {
      const anesthesiaTypes = s.anesthesiaTypes.includes(t)
        ? s.anesthesiaTypes.filter((x) => x !== t)
        : [...s.anesthesiaTypes, t];
      const views = viewsFor(anesthesiaTypes);
      return { anesthesiaTypes, intraopView: views.includes(s.intraopView) ? s.intraopView : views[0] };
    });
    // Unticking leaves the technique's hidden Timer mounted in App; stop and clear it so it cannot alert unseen.
    if (wasOn && t !== 'ga') {
      for (const timer of TECHNIQUES[t].timers) {
        get().timerPause(timer.id);
        get().timerReset(timer.id);
      }
    }
  },

  setActiveTab: (activeTab) => set({ activeTab }),
  setIntraopView: (intraopView) => set({ intraopView }),
  openEmergency: (kind) =>
    set((s) => ({ emergencyOpen: true, emergencyKind: kind ?? s.emergencyKind })),
  closeEmergency: () => set({ emergencyOpen: false }),
  setEmergencyKind: (emergencyKind) => set({ emergencyKind }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setReferencesOpen: (referencesOpen) => set({ referencesOpen }),
  setUpdateAvailable: (updateAvailable) => set({ updateAvailable }),
  openChecklist: (checklistId) =>
    set({ activeTab: 'intraop', intraopView: 'lists', requestedChecklistId: checklistId }),
  clearRequestedChecklist: () => set({ requestedChecklistId: null }),

  toggleScoreItem: (id) => set((s) => ({ scoreAnswers: { ...s.scoreAnswers, [id]: !s.scoreAnswers[id] } })),
  toggleMedTaken: (id) => set((s) => ({ medsTaken: { ...s.medsTaken, [id]: !s.medsTaken[id] } })),
  toggleMedDrug: (ruleId, drugId) =>
    set((s) => {
      const key = medDrugKey(ruleId, drugId);
      return { medsDrugsPicked: { ...s.medsDrugsPicked, [key]: !s.medsDrugsPicked[key] } };
    }),
  setChoiceAnswer: (itemId, optionIndex) => set((s) => ({ choiceAnswers: { ...s.choiceAnswers, [itemId]: optionIndex } })),
  setAsaClass: (asaClass) => set({ asaClass }),
  setAsaEmergency: (asaEmergency) => set({ asaEmergency }),
  setFastingStatus: (fastingStatus) => set({ fastingStatus }),

  setVent: (updates) =>
    set((s) => {
      const vent = { ...s.vent, ...updates };
      return updates.scenarioId ? { vent, ventScenarioId: updates.scenarioId } : { vent };
    }),
});
