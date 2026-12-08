import { describe, expect, it } from 'vitest';
import * as pop from '../population';
import { defaultPopulation, matchesAgeBracket } from '../population';

describe('defaultPopulation', () => {
  it('treats under 18 as pediatric and missing or 18+ as adult', () => {
    expect(defaultPopulation(null)).toBe('adult');
    expect(defaultPopulation(0)).toBe('pediatric');
    expect(defaultPopulation(17.9)).toBe('pediatric');
    expect(defaultPopulation(18)).toBe('adult');
    expect(defaultPopulation(40)).toBe('adult');
  });
});

describe('matchesAgeBracket', () => {
  it('returns undefined when bracket or patient age is missing', () => {
    expect(matchesAgeBracket(undefined, 5)).toBeUndefined();
    expect(matchesAgeBracket({ minYears: 2, maxYears: 12, label: 'Child' }, null)).toBeUndefined();
    expect(matchesAgeBracket({ minYears: 2, maxYears: 12, label: 'Child' }, undefined)).toBeUndefined();
  });

  it('enforces half-open [minYears, maxYears) bounds and treats missing maxYears as open-ended', () => {
    const child = { minYears: 2, maxYears: 12, label: 'Child (2–12 yr)' };
    expect(matchesAgeBracket(child, 1.9)).toBe(false);
    expect(matchesAgeBracket(child, 2)).toBe(true);
    expect(matchesAgeBracket(child, 11.9)).toBe(true);
    expect(matchesAgeBracket(child, 12)).toBe(false);

    const openTop = { minYears: 2, label: 'Age >= 2 yr' };
    expect(matchesAgeBracket(openTop, 1)).toBe(false);
    expect(matchesAgeBracket(openTop, 25)).toBe(true);

    const openBottom = { maxYears: 2, label: 'Infant (< 2 yr)' };
    expect(matchesAgeBracket(openBottom, 0)).toBe(true);
    expect(matchesAgeBracket(openBottom, 2)).toBe(false);
  });
});

describe('infusionPopulationBanner (G4)', () => {
  const banner = (displayed: 'adult' | 'pediatric', ageYears: number | null): string | null => {
    const fn = (pop as Record<string, unknown>).infusionPopulationBanner as
      | ((d: 'adult' | 'pediatric', a: number | null) => string | null)
      | undefined;
    if (!fn) throw new Error('infusionPopulationBanner is not exported from src/lib/population.ts');
    return fn(displayed, ageYears);
  };

  it('returns null when age is missing in the adult view', () => {
    expect(banner('adult', null)).toBeNull();
  });

  it('warns when age is missing in the pediatric view', () => {
    const text = banner('pediatric', null);
    expect(text).toBeTruthy();
    expect(text).toMatch(/pediatric infusion ranges/i);
  });

  it('warns when pediatric view is shown for an adult patient (age 40)', () => {
    expect(banner('pediatric', 40)).toBe(
      'Showing pediatric infusion ranges for a patient aged 40 (adult). Check the cited range before use.',
    );
  });

  it('warns when adult view is shown for a pediatric patient (age 5)', () => {
    expect(banner('adult', 5)).toBe(
      'Showing adult infusion ranges for a patient aged 5 (pediatric). Check the cited range before use.',
    );
  });

  it('returns null when the displayed view matches the age-derived population', () => {
    expect(banner('adult', 40)).toBeNull();
    expect(banner('pediatric', 5)).toBeNull();
  });
});
