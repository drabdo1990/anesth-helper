import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MEDICATIONS } from '../../data/medications';

let mockAgeYears: number | null = 5;

vi.mock('../../store/useAppStore', () => ({
  useAppStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      patient: { tbwKg: 20, ageYears: mockAgeYears },
      selectedDose: {},
      doseValues: {},
      scalarOverrides: {},
      doseAdminLogs: {},
      concentrationChoice: {},
      preferredScalar: 'auto',
      guidelineSet: 'international',
    }),
}));

import { DrugCard } from '../DrugCard';

const WARNING = 'Age outside this dose range';

// Ondansetron's pediatric dose is bracketed 1 month to 12 years.
const render = (ageYears: number | null) => {
  mockAgeYears = ageYears;
  const medication = MEDICATIONS.find((m) => m.doses.some((d) => d.id === 'ondansetron-ped-iv'))!;
  return renderToStaticMarkup(createElement(DrugCard, { medication, biometrics: null, population: 'pediatric' }));
};

describe('DrugCard age range warning', () => {
  it.each([15, 12, 0])('warns when the patient is %s years old', (age) => {
    const html = render(age);
    expect(html).toContain(WARNING);
    expect(html).toContain('Child (1 mo – 12 yr)');
  });

  it.each([5, 1 / 12, null])('stays quiet when age is %s', (age) => {
    expect(render(age)).not.toContain(WARNING);
  });
});
