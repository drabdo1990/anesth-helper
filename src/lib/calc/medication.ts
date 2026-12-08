// Turns a sourced MedicationDose + a chosen value + patient biometrics into mass, volume/rate and
// maximum-dose status. Pure. All limit checks use unrounded numbers.

import type { AbsoluteMax, DoseUnit, MassUnit, MedicationDose, WeightScalar } from '../../data/types';
import type { Biometrics } from './biometrics';
import {
  LIMIT_EPSILON,
  calculateBolus,
  calculateInfusion,
  calculateVolumeMl,
  checkAbsoluteMax,
  checkRateMax,
  compareToLimit,
  mcgToMg,
  mgToMcg,
  type DoseResult,
  type InfusionResult,
  type MaxDoseStatus,
} from './dosing';

export const scalarWeightKg = (b: Biometrics, scalar: WeightScalar): number => {
  switch (scalar) {
    case 'TBW':
      return b.tbw;
    case 'IBW':
      return b.ibw;
    case 'LBW':
      return b.lbw;
    case 'ABW40':
      return b.abw40;
  }
};

/**
 * Index of the saved concentration (matched by strength in mg/mL, never by position).
 * Falls back to the first listed concentration when the saved strength no longer exists.
 */
export const resolveConcentrationIndex = (
  concentrations: ReadonlyArray<{ mgPerMl: number }>,
  savedMgPerMl: number | undefined,
  fallbackMgPerMl: number | undefined = concentrations[0]?.mgPerMl,
): number => {
  const savedIndex = savedMgPerMl === undefined ? -1 : concentrations.findIndex((c) => c.mgPerMl === savedMgPerMl);
  if (savedIndex >= 0) return savedIndex;
  const fallbackIndex = concentrations.findIndex((c) => c.mgPerMl === fallbackMgPerMl);
  return fallbackIndex >= 0 ? fallbackIndex : 0;
};

const PER_KG_UNITS = new Set(['mg/kg', 'mcg/kg', 'mcg/kg/min']);

export const isWeightBased = (dose: MedicationDose): boolean => PER_KG_UNITS.has(dose.unit);

/** Whether a dose applies at this actual body weight (cefazolin bands). */
export const doseAppliesToWeight = (dose: MedicationDose, tbwKg: number): boolean => {
  const band = dose.weightBandKg;
  if (!band) return true;
  if (band.min !== undefined && tbwKg < band.min) return false;
  if (band.max !== undefined && tbwKg > band.max) return false;
  if (band.maxExclusive !== undefined && tbwKg >= band.maxExclusive) return false;
  return true;
};

/** Compare a planned dose plus the already-logged total against a cumulative ceiling. */
export const cumulativeDoseStatus = (givenMg: number, plannedMg: number, limitMg: number): MaxDoseStatus =>
  compareToLimit(givenMg + plannedMg, limitMg);

export interface DoseComputation {
  kind: 'bolus' | 'infusion';
  value: number;
  unit: DoseUnit;
  scalar?: WeightScalar;
  scalarKg?: number;
  /** Uncapped/unfloored bolus calculation (used for limit checks). */
  bolus?: DoseResult;
  /** Bolus after applying absoluteMax cap and minimumFloor (dose to draw up). */
  finalBolus?: DoseResult;
  /** Uncapped infusion calculation (used for limit checks). */
  infusion?: InfusionResult;
  /** Infusion after applying absoluteMax rate cap (when capped). */
  finalInfusion?: InfusionResult;
  max: MaxDoseStatus;
  /** Percent of the absolute maximum reached (unrounded), if a maximum applies. */
  percentOfMax?: number;
  absoluteMax?: AbsoluteMax;
  isCapped: boolean;
  cappedMessage?: string;
  isFloorEnforced: boolean;
  floorMessage?: string;
  ageBracketMatched?: boolean;
  /** Companion drug computed from finalBolus (after cap/floor). */
  companion?: { name: string; massMg: number; volumeMl: number };
}

export interface ComputeOptions {
  /** Overrides the dose's scalar (user switch on the card). */
  scalarOverride?: WeightScalar;
  /** Resolved absolute maximum (after local-protocol resolution); defaults to the dose's own. */
  absoluteMax?: AbsoluteMax;
  companion?: { name: string; ratioMgPerMg: number; concentrationMgPerMl: number };
  patientAgeYears?: number | null;
}

const bolusCapInMassUnit = (cap: AbsoluteMax, massUnit: MassUnit, concentrationMgPerMl: number): number => {
  switch (cap.unit) {
    case 'mg':
      return massUnit === 'mcg' ? mgToMcg(cap.value) : cap.value;
    case 'mcg':
      return massUnit === 'mg' ? mcgToMg(cap.value) : cap.value;
    case 'mL': {
      if (!Number.isFinite(concentrationMgPerMl) || concentrationMgPerMl <= 0) {
        throw new Error('Cannot apply mL cap without a positive concentration');
      }
      const maxMg = cap.value * concentrationMgPerMl;
      return massUnit === 'mcg' ? mgToMcg(maxMg) : maxMg;
    }
    case 'mcg/min':
      throw new Error('Unsupported absoluteMax unit "mcg/min" for bolus dose');
  }
};

export const computeMedicationDose = (
  dose: MedicationDose,
  value: number,
  concentrationMgPerMl: number,
  biometrics: Biometrics,
  options: ComputeOptions = {},
): DoseComputation => {
  const scalar = isWeightBased(dose)
    ? dose.population === 'pediatric'
      ? 'TBW'
      : (options.scalarOverride ?? dose.scalar ?? 'TBW')
    : undefined;
  const scalarKg = scalar ? scalarWeightKg(biometrics, scalar) : undefined;
  const weight = dose.population === 'pediatric' ? biometrics.tbw : (scalarKg ?? biometrics.tbw);
  const absoluteMax = options.absoluteMax ?? dose.absoluteMax;

  let ageBracketMatched: boolean | undefined;
  if (options.patientAgeYears !== undefined && options.patientAgeYears !== null && dose.ageBracket) {
    const minOk = dose.ageBracket.minYears === undefined || options.patientAgeYears >= dose.ageBracket.minYears;
    const maxOk = dose.ageBracket.maxYears === undefined || options.patientAgeYears < dose.ageBracket.maxYears;
    ageBracketMatched = minOk && maxOk;
  }

  if (dose.unit === 'mcg/kg/min' || dose.unit === 'mcg/min') {
    if (absoluteMax && absoluteMax.unit !== 'mcg/min') {
      throw new Error(`Unsupported absoluteMax unit "${absoluteMax.unit}" for infusion dose`);
    }
    const infusion = calculateInfusion(value, dose.unit, weight, concentrationMgPerMl);
    const max: MaxDoseStatus = absoluteMax ? checkRateMax(infusion, absoluteMax.value) : 'ok';
    const percentOfMax = absoluteMax ? (infusion.mcgPerMin / absoluteMax.value) * 100 : undefined;
    const isCapped = Boolean(absoluteMax && infusion.mcgPerMin > absoluteMax.value + LIMIT_EPSILON);
    const cappedMessage = isCapped && absoluteMax ? formatCapMessage(dose, absoluteMax) : undefined;
    const finalInfusion: InfusionResult =
      isCapped && absoluteMax
        ? { mcgPerMin: absoluteMax.value, mlPerHr: ((absoluteMax.value * 60) / 1000) / concentrationMgPerMl }
        : infusion;

    return {
      kind: 'infusion',
      value,
      unit: dose.unit,
      scalar,
      scalarKg,
      infusion,
      finalInfusion,
      max,
      percentOfMax,
      absoluteMax,
      isCapped,
      cappedMessage,
      isFloorEnforced: false,
      ageBracketMatched,
    };
  }

  const bolus = calculateBolus(value, dose.unit, weight, concentrationMgPerMl);
  let max: MaxDoseStatus = 'ok';
  let percentOfMax: number | undefined;
  if (absoluteMax) {
    max = checkAbsoluteMax(bolus, absoluteMax);
    const actual =
      absoluteMax.unit === 'mL'
        ? bolus.volumeMl
        : absoluteMax.unit === 'mcg'
          ? mgToMcg(bolus.massMg)
          : bolus.massMg;
    percentOfMax = (actual / absoluteMax.value) * 100;
  }

  let finalMass = bolus.mass;
  let isCapped = false;
  let cappedMessage: string | undefined;
  if (absoluteMax) {
    const capInUnit = bolusCapInMassUnit(absoluteMax, bolus.massUnit, concentrationMgPerMl);
    if (bolus.mass > capInUnit + LIMIT_EPSILON) {
      finalMass = capInUnit;
      isCapped = true;
      cappedMessage = formatCapMessage(dose, absoluteMax);
    }
  }

  let isFloorEnforced = false;
  let floorMessage: string | undefined;
  if (dose.minimumFloor) {
    const floorInUnit =
      dose.minimumFloor.unit === 'mg' && bolus.massUnit === 'mcg'
        ? mgToMcg(dose.minimumFloor.value)
        : dose.minimumFloor.unit === 'mcg' && bolus.massUnit === 'mg'
          ? mcgToMg(dose.minimumFloor.value)
          : dose.minimumFloor.value;
    if (finalMass < floorInUnit - LIMIT_EPSILON) {
      finalMass = floorInUnit;
      isFloorEnforced = true;
      floorMessage = `Minimum floor applied (${dose.minimumFloor.value} ${dose.minimumFloor.unit})`;
    }
  }

  const finalMassMg = bolus.massUnit === 'mcg' ? mcgToMg(finalMass) : finalMass;
  const finalVolumeMl =
    concentrationMgPerMl > 0 ? calculateVolumeMl(finalMassMg, concentrationMgPerMl) : 0;
  const finalBolus: DoseResult = {
    mass: finalMass,
    massUnit: bolus.massUnit,
    massMg: finalMassMg,
    volumeMl: finalVolumeMl,
  };

  const companion = options.companion
    ? (() => {
        const massMg = finalBolus.massMg * options.companion.ratioMgPerMg;
        return {
          name: options.companion.name,
          massMg,
          volumeMl: massMg / options.companion.concentrationMgPerMl,
        };
      })()
    : undefined;

  return {
    kind: 'bolus',
    value,
    unit: dose.unit,
    scalar,
    scalarKg,
    bolus,
    finalBolus,
    max,
    percentOfMax,
    absoluteMax,
    isCapped,
    cappedMessage,
    isFloorEnforced,
    floorMessage,
    ageBracketMatched,
    companion,
  };
};

const formatCapMessage = (dose: MedicationDose, cap: AbsoluteMax): string => {
  const amount = `${cap.value} ${cap.unit}${cap.scope ? `, ${cap.scope}` : ''}`;
  if (dose.cappedAtAdultMax) return `Capped at adult max (${amount})`;
  if (dose.population === 'pediatric') return `Capped at pediatric max (${amount})`;
  if (dose.population === 'both') return `Capped at max (${amount})`;
  return `Capped at adult max (${amount})`;
};
