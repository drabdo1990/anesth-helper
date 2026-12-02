import { LOCAL_ANESTHETICS } from '../../data/medications';
import { resolveWithOverrides } from '../../data/resolve';
import type { Population } from '../../data/techniques/types';
import type { LaAdmin } from '../../store/useAppStore';
import { combinedToxicityFraction, localAnestheticDoseMg, maxAllowedMg, type ToxicityStatus } from './localAnesthetic';

type GuidelineSet = 'international' | 'local';

export const laMaxMg = (agentId: string, withEpi: boolean, weightKg: number, population: Population, guidelineSet: GuidelineSet): number | null => {
  const agent = LOCAL_ANESTHETICS.find((a) => a.id === agentId);
  if (!agent) return null;
  const record = withEpi ? agent.withEpinephrine : agent.plain;
  if (population === 'pediatric') {
    if (withEpi || agent.pedsPlainMaxMgPerKg === undefined) return null;
    return maxAllowedMg({ mgPerKg: agent.pedsPlainMaxMgPerKg, absoluteMaxMg: agent.plain?.absoluteMaxMg }, weightKg);
  }
  if (!record) return null;
  const which = withEpi ? 'epi' : 'plain';
  const abs = record.absoluteMaxMg !== undefined ? resolveWithOverrides(`la:${agent.id}:${which}:absoluteMaxMg`, record.absoluteMaxMg, guidelineSet).value : undefined;
  const perKg = record.mgPerKg !== undefined ? resolveWithOverrides(`la:${agent.id}:${which}:mgPerKg`, record.mgPerKg, guidelineSet).value : undefined;
  return maxAllowedMg({ mgPerKg: perKg, absoluteMaxMg: abs }, weightKg);
};

export const laCaseStatus = (admins: LaAdmin[], weightKg: number, population: Population, guidelineSet: GuidelineSet): { total: number; status: ToxicityStatus; excludedCount: number } => {
  const rows = admins
    .map((a) => ({ doseMg: localAnestheticDoseMg(a.volumeMl, a.percent), maxMg: laMaxMg(a.anestheticId, a.withEpi, weightKg, population, guidelineSet) }))
    .filter((r) => r.doseMg > 0);
  const countable = rows.filter((r): r is { doseMg: number; maxMg: number } => r.maxMg !== null);
  const { total, status } = combinedToxicityFraction(countable);
  return { total, status, excludedCount: rows.length - countable.length };
};

export const laRoomMg = (agentId: string, withEpi: boolean, admins: LaAdmin[], weightKg: number, population: Population, guidelineSet: GuidelineSet): number | null => {
  const max = laMaxMg(agentId, withEpi, weightKg, population, guidelineSet);
  if (max === null) return null;
  return Math.max(0, 1 - laCaseStatus(admins, weightKg, population, guidelineSet).total) * max;
};
