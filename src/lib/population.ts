import type { Population } from '../data/techniques/types';

/** Same rule as the Dosing tab: under 18 defaults to pediatric; unknown age defaults to adult. */
export const defaultPopulation = (ageYears: number | null): Population =>
  ageYears !== null && ageYears < 18 ? 'pediatric' : 'adult';

/** Shared warning text when LA safety limits use a different population from the displayed view or when age is missing. */
export const limitPopulationBanner = (displayed: Population, ageYears: number | null): string | null => {
  if (ageYears === null) {
    return 'Age not entered: local anesthetic limits use adult values. Enter age.';
  }
  const safety = defaultPopulation(ageYears);
  if (displayed !== safety) {
    return `Showing the ${displayed === 'adult' ? 'Adult' : 'Pediatric'} view; local anesthetic limits use ${safety === 'adult' ? 'adult' : 'pediatric'} values from the entered age.`;
  }
  return null;
};

/** Warning text when infusion regimens displayed via the manual switch differ from the age-derived population or age is missing. */
export const infusionPopulationBanner = (displayed: Population, ageYears: number | null): string | null => {
  if (ageYears === null) {
    return displayed === 'pediatric'
      ? 'Age not entered: showing pediatric infusion ranges. Check the cited range before use.'
      : null;
  }
  const expected = defaultPopulation(ageYears);
  if (displayed === expected) return null;
  return `Showing ${displayed} infusion ranges for a patient aged ${ageYears} (${expected}). Check the cited range before use.`;
};
