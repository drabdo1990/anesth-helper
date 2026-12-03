// Weight-based infusion rates converted to mass and volume per hour. Concentration is always mg per mL.

export type InfusionRateUnit = 'mcg/kg/min' | 'mcg/kg/h' | 'mg/kg/h';

/** Mass rate in mg/h, or null when an input cannot produce a meaningful number. */
export const mgPerHour = (rate: number, unit: InfusionRateUnit, weightKg: number): number | null => {
  if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  if (unit === 'mcg/kg/min') return (rate * weightKg * 60) / 1000;
  if (unit === 'mcg/kg/h') return (rate * weightKg) / 1000;
  return rate * weightKg;
};

/** Volume rate in mL/h at the given concentration in mg/mL, or null when any input is invalid. */
export const mlPerHour = (
  rate: number,
  unit: InfusionRateUnit,
  weightKg: number,
  concMgPerMl: number,
): number | null => {
  const mg = mgPerHour(rate, unit, weightKg);
  if (mg === null || !Number.isFinite(concMgPerMl) || concMgPerMl <= 0) return null;
  return mg / concMgPerMl;
};
