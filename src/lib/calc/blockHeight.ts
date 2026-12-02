import type { Dermatome } from '../../data/types';

export type { Dermatome };

/** Caudal (S5) to cranial (C4). Higher index = higher block. */
export const DERMATOMES: Dermatome[] = [
  'S5', 'S4', 'S3', 'S2', 'S1', 'L5', 'L4', 'L3', 'L2', 'L1',
  'T12', 'T11', 'T10', 'T9', 'T8', 'T7', 'T6', 'T5', 'T4', 'T3', 'T2', 'T1',
  'C8', 'C7', 'C6', 'C5', 'C4',
];

export const levelIndex = (d: Dermatome): number => DERMATOMES.indexOf(d);

/** True when `level` is strictly more cranial than `target`. */
export const aboveTarget = (level: Dermatome, target: Dermatome): boolean =>
  levelIndex(level) > levelIndex(target);

export const isCervical = (level: Dermatome): boolean => level.startsWith('C');

export const blockTrend = (r: { level: Dermatome; atMs: number }[]): 'rising' | 'falling' | 'stable' | 'none' => {
  if (r.length < 2) return 'none';
  const d = levelIndex(r[r.length - 1].level) - levelIndex(r[r.length - 2].level);
  return d > 0 ? 'rising' : d < 0 ? 'falling' : 'stable';
};
