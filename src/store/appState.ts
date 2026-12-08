// Shared state types for the app store. The store is split into slices; this module holds the pieces more
// than one slice needs. Nothing here is persisted by itself: persistence.ts decides what is saved.

import type { StateCreator } from 'zustand';
import type { Sex } from '../lib/calc/biometrics';
import type { Dermatome, GuidelineSet, WeightScalar } from '../data/types';
import type { CreatinineUnit } from '../lib/calc/units';
import type { DosingSlice } from './slices/dosing';
import type { EmergencySlice } from './slices/emergency';
import type { PrefsSlice } from './slices/prefs';
import type { SessionSlice } from './slices/session';

export type EmergencyKind = 'last' | 'mh' | 'cico';
export type ScalarPreference = 'auto' | WeightScalar;

export interface PatientInput {
  tbwKg: number | null;
  heightCm: number | null;
  /** Unset until the user chooses: the app never assumes a sex. */
  sex: Sex | null;
  ageYears: number | null;
  /** Serum creatinine in micromol/L, whatever unit was typed. In memory only. */
  creatinineUmolL: number | null;
}

export interface LaAdmin {
  id: string;
  anestheticId: string;
  percent: number;
  volumeMl: number;
  withEpi: boolean;
  /** Shown next to the entry, e.g. "Spinal" or "Block: TAP (L)". */
  label?: string;
}

export interface VentState {
  scenarioId: string;
  mlPerKgPbw: number | null;
  respiratoryRate: number | null;
  peepCmH2O: number | null;
  plateauCmH2O: number | null;
  fio2Percent: number | null;
}

export interface BlockReading {
  level: Dermatome;
  atMs: number;
}

export interface TimerState {
  running: boolean;
  startedAtMs: number;
  accumulatedMs: number;
}

export const EMPTY_PATIENT: PatientInput = { tbwKg: null, heightCm: null, sex: null, ageYears: null, creatinineUmolL: null };

export const DEFAULT_VENT: VentState = {
  scenarioId: 'ards',
  mlPerKgPbw: 6,
  respiratoryRate: null,
  peepCmH2O: null,
  plateauCmH2O: null,
  fio2Percent: null,
};

export interface PersistedPrefs {
  guidelineSet: GuidelineSet;
  preferredScalar: ScalarPreference;
  /** doseId -> chosen concentration in mg/mL (per dose: bolus and infusion can need different strengths). */
  concentrationChoice: Record<string, number>;
  ventScenarioId: string;
  recents: string[];
  checks: Record<string, boolean>;
  audioEnabled: boolean;
  creatinineUnit: CreatinineUnit;
}

export type AppState = PrefsSlice & SessionSlice & DosingSlice & EmergencySlice;

/** Every slice sees the same state and the same persist mutator. */
export type SliceCreator<T> = StateCreator<AppState, [['zustand/persist', unknown]], [], T>;
