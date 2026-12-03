import type { BlockRecord } from '../../data/types';

/**
 * Conservative pediatric single-shot volume lookup against Miller 6e Table 45-11 weight bands.
 * Never exceeds the printed table:
 * - No pedsVolumeBands (or empty) or no pedsMlPerKg -> null (caller uses its own rule).
 * - weightKg <= 10 -> pedsMlPerKg[0] * weightKg.
 * - 10 < weightKg < first row weightKg -> min(pedsMlPerKg[0] * weightKg, firstRow.ml).
 * - weightKg >= first row weightKg -> row with largest weightKg <= weightKg (last row applies at and above its weightKg).
 */
export function pedsBandedVolumeMl(
  block: Pick<BlockRecord, 'pedsMlPerKg' | 'pedsVolumeBands'>,
  weightKg: number,
): number | null {
  const bands = block.pedsVolumeBands;
  const perKg = block.pedsMlPerKg;
  if (!bands || bands.length === 0 || !perKg) return null;

  if (weightKg <= 10) return perKg[0] * weightKg;

  const first = bands[0];
  if (weightKg < first.weightKg) {
    return Math.min(perKg[0] * weightKg, first.ml);
  }

  let matched = first;
  for (const row of bands) {
    if (row.weightKg <= weightKg) {
      matched = row;
    } else {
      break;
    }
  }
  return matched.ml;
}
