import { LOCAL_ANESTHETICS } from '../../data/medications';
import type { LocalOverrideEntry } from '../../data/localOverrides';
import { resolveWithOverrides } from '../../data/resolve';
import type { Population } from '../../data/techniques/types';
import type { GuidelineSet, LocalAnesthetic } from '../../data/types';
import type { LaAdmin } from '../../store/useAppStore';
import { combinedToxicityFraction, localAnestheticDoseMg, maxAllowedMg, type ToxicityStatus } from './localAnesthetic';

export type LaCaseStatusKind = ToxicityStatus | 'incomplete';

export const LA_STATUS_WORD: Record<LaCaseStatusKind, string> = {
  safe: 'Below limit',
  incomplete: 'Incomplete total',
  caution: 'Caution',
  toxic: 'At or over 1.0',
};

/** 28 days as a fraction of a year. The standard neonate definition; the app's source text gives no age cut-off. */
const NEONATE_MAX_AGE_YEARS = 28 / 365;

/** Pediatric per-kg ceiling for the chosen formulation, using the neonatal figure before 28 days when one is printed. */
export const pedsPerKgLimit = (agent: LocalAnesthetic, withEpi: boolean, ageYears?: number | null): number | undefined => {
  const child = withEpi ? agent.pedsEpiMaxMgPerKg : agent.pedsPlainMaxMgPerKg;
  const neonate = withEpi ? agent.neonateEpiMaxMgPerKg : agent.neonatePlainMaxMgPerKg;
  if (child === undefined) return undefined;
  return ageYears !== null && ageYears !== undefined && ageYears < NEONATE_MAX_AGE_YEARS && neonate !== undefined
    ? neonate
    : child;
};

export const laMaxMg = (
  agentId: string,
  withEpi: boolean,
  weightKg: number,
  population: Population,
  guidelineSet: GuidelineSet,
  ageYears?: number | null,
  overrides?: Record<string, LocalOverrideEntry>,
): number | null => {
  const agent = LOCAL_ANESTHETICS.find((a) => a.id === agentId);
  if (!agent) return null;
  const record = withEpi ? agent.withEpinephrine : agent.plain;
  if (population === 'pediatric') {
    const perKg = pedsPerKgLimit(agent, withEpi, ageYears);
    if (perKg === undefined) return null;
    const which = withEpi ? 'epi' : 'plain';
    const resolvedPerKg = resolveWithOverrides(`la:${agent.id}:peds:${which}:mgPerKg`, perKg, guidelineSet, overrides).value;
    // The pediatric ceiling is the Dosing caution's single-dose cap; fall back to the adult absolute figure
    // only for agents whose caution prints no pediatric cap, so this is never looser than before.
    const baseAbs = agent.pedsAbsoluteMaxMg ?? agent.plain?.absoluteMaxMg;
    const resolvedAbs =
      baseAbs !== undefined
        ? resolveWithOverrides(`la:${agent.id}:peds:${which}:absoluteMaxMg`, baseAbs, guidelineSet, overrides).value
        : undefined;
    return maxAllowedMg({ mgPerKg: resolvedPerKg, absoluteMaxMg: resolvedAbs }, weightKg);
  }
  if (!record) return null;
  const which = withEpi ? 'epi' : 'plain';
  const abs = record.absoluteMaxMg !== undefined ? resolveWithOverrides(`la:${agent.id}:${which}:absoluteMaxMg`, record.absoluteMaxMg, guidelineSet, overrides).value : undefined;
  const perKg = record.mgPerKg !== undefined ? resolveWithOverrides(`la:${agent.id}:${which}:mgPerKg`, record.mgPerKg, guidelineSet, overrides).value : undefined;
  return maxAllowedMg({ mgPerKg: perKg, absoluteMaxMg: abs }, weightKg);
};

export const laCaseStatus = (
  admins: LaAdmin[],
  weightKg: number,
  population: Population,
  guidelineSet: GuidelineSet,
  ageYears?: number | null,
): { total: number; status: LaCaseStatusKind; excludedCount: number } => {
  const rows = admins
    .map((a) => ({ doseMg: localAnestheticDoseMg(a.volumeMl, a.percent), maxMg: laMaxMg(a.anestheticId, a.withEpi, weightKg, population, guidelineSet, ageYears) }))
    .filter((r) => r.doseMg > 0);
  const countable = rows.filter((r): r is { doseMg: number; maxMg: number } => r.maxMg !== null);
  const { total, status: rawStatus } = combinedToxicityFraction(countable);
  const excludedCount = rows.length - countable.length;
  const status: LaCaseStatusKind = rawStatus === 'safe' && excludedCount > 0 ? 'incomplete' : rawStatus;
  return { total, status, excludedCount };
};

/**
 * Remaining dose capacity (mg) for `agentId` before the case combined maximum reaches 1.0.
 * Intentionally returns null whenever `excludedCount > 0` so partial totals never overstate
 * remaining room when any logged entry lacks a sourced maximum (paired with LaLogForm's notice).
 */
export const laRoomMg = (
  agentId: string,
  withEpi: boolean,
  admins: LaAdmin[],
  weightKg: number,
  population: Population,
  guidelineSet: GuidelineSet,
  ageYears?: number | null,
): number | null => {
  const max = laMaxMg(agentId, withEpi, weightKg, population, guidelineSet, ageYears);
  if (max === null) return null;
  const status = laCaseStatus(admins, weightKg, population, guidelineSet, ageYears);
  if (status.excludedCount > 0) return null;
  return Math.max(0, 1 - status.total) * max;
};

/**
 * Maximum single-injection volume (mL) for the chosen concentration (%) that keeps the case total
 * within the remaining room (mg), divided by volumeMultiplier (e.g. 2 for bilateral blocks).
 * Returns null when roomMg is null or any input is non-finite / out of range.
 */
export const laVolumeCeilingMl = (
  roomMg: number | null,
  percent: number,
  volumeMultiplier = 1,
): number | null => {
  if (
    roomMg === null ||
    !Number.isFinite(roomMg) ||
    roomMg < 0 ||
    !Number.isFinite(percent) ||
    percent <= 0 ||
    !Number.isFinite(volumeMultiplier) ||
    volumeMultiplier <= 0
  ) {
    return null;
  }
  return roomMg / (percent * 10) / volumeMultiplier;
};

/**
 * Formats the cumulative local anesthetic case fraction as a percentage.
 * Shows one decimal when total is in [0.95, 1) and never rounds up to 100% below 1.0.
 */
export const formatCasePercent = (total: number): string => {
  if (total >= 0.95 && total < 1) {
    return `${Math.min(99.9, Number((total * 100).toFixed(1))).toFixed(1)}%`;
  }
  return `${Math.round(total * 100)}%`;
};
