import type { Population } from '../data/techniques/types';

/** Same rule as the Dosing tab: under 18 defaults to pediatric; unknown age defaults to adult. */
export const defaultPopulation = (ageYears: number | null): Population =>
  ageYears !== null && ageYears < 18 ? 'pediatric' : 'adult';
