import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LaAdmin } from '../../store/useAppStore';

let mockAgeYears: number | null = 5;
let mockWeightKg: number | null = 20;
let mockAdmins: LaAdmin[] = [];

vi.mock('../../store/useAppStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../store/useAppStore')>();
  return {
    ...actual,
    useAppStore: (selector: (s: ReturnType<typeof actual.useAppStore.getState>) => unknown) => {
      const state = actual.useAppStore.getState();
      return selector({
        ...state,
        patient: { ...state.patient, ageYears: mockAgeYears, tbwKg: mockWeightKg },
        laAdmins: mockAdmins,
      });
    },
  };
});

import { LocalAnestheticPanel, resolveMaxMg } from '../LocalAnestheticPanel';
import { laMaxMg } from '../../lib/calc/laCase';
import { LOCAL_ANESTHETICS } from '../../data/medications';

describe('LocalAnestheticPanel pediatric row isolation (G6c)', () => {
  beforeEach(() => {
    mockAgeYears = 5;
    mockWeightKg = 20;
    mockAdmins = [
      { id: 'ropi-1', anestheticId: 'ropivacaine', percent: 0.2, volumeMl: 5, withEpi: true, label: 'test' },
    ];
  });

  it('does not leak adult fixed-total / record metadata onto pediatric rows', () => {
    const html = renderToStaticMarkup(createElement(LocalAnestheticPanel, { weightKg: 20 }));
    expect(html).toContain('No high-quality source value specified');
    expect(html).not.toContain('Fixed adult total, not weight-scaled');
    // The adult record note ("225 mg: US PDR 2004 …") must not appear; the pediatric caution may quote the cap.
    expect(html).not.toContain('US PDR 2004');
  });
});

describe('LocalAnestheticPanel incomplete total badge', () => {
  it('shows Incomplete total in amber and not Below limit when all entries are excluded', () => {
    mockAgeYears = 5;
    mockWeightKg = 20;
    mockAdmins = [
      { id: 'ropi-1', anestheticId: 'ropivacaine', percent: 0.2, volumeMl: 5, withEpi: true, label: 'test' },
    ];
    const html = renderToStaticMarkup(createElement(LocalAnestheticPanel, { weightKg: 20 }));
    expect(html).toContain('Incomplete total');
    expect(html).toContain('Total is underestimated');
    expect(html).toContain('bg-amber-500');
    expect(html).not.toContain('Below limit');
    expect(html).not.toContain('bg-emerald-500');
  });

  it('shows Below limit when entries are counted and none are excluded', () => {
    mockAgeYears = 40;
    mockWeightKg = 70;
    mockAdmins = [
      { id: 'lido-1', anestheticId: 'lidocaine', percent: 1, volumeMl: 10, withEpi: false, label: 'test' },
    ];
    const html = renderToStaticMarkup(createElement(LocalAnestheticPanel, { weightKg: 70 }));
    expect(html).toContain('Below limit');
    expect(html).not.toContain('Incomplete total');
    expect(html).not.toContain('Total is underestimated');
  });
});

describe('LocalAnestheticPanel max-dose drift guard (H4)', () => {
  it('resolveMaxMg agrees with laMaxMg for every adult agent, epi state, weight and guideline set', () => {
    const mismatches: string[] = [];
    for (const agent of LOCAL_ANESTHETICS) {
      for (const withEpi of [false, true]) {
        for (const weightKg of [5, 20, 70, 150]) {
          for (const guidelineSet of ['international', 'local'] as const) {
            const ui = resolveMaxMg(agent, withEpi, weightKg, guidelineSet).maxMg;
            const calc = laMaxMg(agent.id, withEpi, weightKg, 'adult', guidelineSet);
            if (ui !== calc) {
              mismatches.push(`${agent.id} epi=${withEpi} ${weightKg}kg ${guidelineSet}: ui=${ui} calc=${calc}`);
            }
          }
        }
      }
    }
    expect(mismatches).toEqual([]);
  });
});
