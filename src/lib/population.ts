import type { Population } from '../data/techniques/types';
import type { AgeBracket } from '../data/types';

export const PEDIATRIC_MAX_AGE_YEARS = 18;

/** Single source of truth: under 18 defaults to pediatric; unknown age defaults to adult. */
export const defaultPopulation = (ageYears: number | null): Population =>
  ageYears !== null && ageYears < PEDIATRIC_MAX_AGE_YEARS ? 'pediatric' : 'adult';

/**
 * Single age-bracket match rule shared by DrugCard and medication calculations.
 * Returns undefined when no bracket or no patient age is supplied; missing bounds are open-ended.
 */
export const matchesAgeBracket = (
  bracket: AgeBracket | undefined,
  ageYears: number | null | undefined,
): boolean | undefined => {
  if (!bracket || ageYears === null || ageYears === undefined) return undefined;
  const minOk = bracket.minYears === undefined || ageYears >= bracket.minYears;
  const maxOk = bracket.maxYears === undefined || ageYears < bracket.maxYears;
  return minOk && maxOk;
};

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
