import { describe, expect, it } from 'vitest';
import * as pop from '../population';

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
