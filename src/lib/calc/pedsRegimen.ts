import type { NeuraxialPedsRegimen } from '../../data/types';

/** A cited weight band: weight > minKg (default 0) and <= maxKg when the source gives one. */
export const regimenFitsWeight = (
  r: Pick<NeuraxialPedsRegimen, 'minKg' | 'maxKg'>,
  weightKg: number,
): boolean => weightKg > (r.minKg ?? 0) && (r.maxKg === undefined || weightKg <= r.maxKg);

/** Printed band label, e.g. "0-5 kg" or ">15 kg"; null when the regimen has no band. */
export const bandLabel = (r: Pick<NeuraxialPedsRegimen, 'minKg' | 'maxKg'>): string | null => {
  if (r.minKg === undefined && r.maxKg === undefined) return null;
  const min = r.minKg ?? 0;
  return r.maxKg === undefined ? `>${min} kg` : `${min}–${r.maxKg} kg`;
};
