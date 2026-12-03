import type { BlockRecord } from '../../data/types';
import type { Population } from '../../data/techniques/types';
import { pedsBandedVolumeMl } from './blockBands';

/** Cited single-shot volume range in mL for the DISPLAYED population, or null when it cannot be computed. */
export const blockVolumeMl = (
  b: BlockRecord,
  population: Population,
  weightKg: number | null,
): [number, number] | null => {
  if (population === 'adult') return b.adultVolumeMl ?? null;
  if (weightKg === null || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  if (b.pedsVolumeBands && b.pedsVolumeBands.length > 0) {
    const banded = pedsBandedVolumeMl(b, weightKg);
    return banded === null ? null : [banded, banded];
  }
  if (!b.pedsMlPerKg) return null;
  const cap = (v: number) => (b.pedsMaxMl !== undefined ? Math.min(v, b.pedsMaxMl) : v);
  return [cap(b.pedsMlPerKg[0] * weightKg), cap(b.pedsMlPerKg[1] * weightKg)];
};
