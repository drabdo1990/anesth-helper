import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LaAdmin } from '../../store/useAppStore';

let mockAgeYears: number | null = 5;
let mockAdmins: LaAdmin[] = [];

vi.mock('../../store/useAppStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../store/useAppStore')>();
  return {
    ...actual,
    useAppStore: (selector: (s: ReturnType<typeof actual.useAppStore.getState>) => unknown) => {
      const state = actual.useAppStore.getState();
      return selector({
        ...state,
        patient: { ...state.patient, ageYears: mockAgeYears, tbwKg: 20 },
        laAdmins: mockAdmins,
      });
    },
  };
});

import { LocalAnestheticPanel } from '../LocalAnestheticPanel';

describe('LocalAnestheticPanel pediatric row isolation (G6c)', () => {
  beforeEach(() => {
    mockAgeYears = 5;
    mockAdmins = [
      { id: 'ropi-1', anestheticId: 'ropivacaine', percent: 0.2, volumeMl: 5, withEpi: false, label: 'test' },
    ];
  });

  it('does not leak adult fixed-total / record metadata onto pediatric rows', () => {
    const html = renderToStaticMarkup(createElement(LocalAnestheticPanel, { weightKg: 20 }));
    expect(html).toContain('No high-quality source value specified');
    expect(html).not.toContain('Fixed adult total, not weight-scaled');
    expect(html).not.toContain('225 mg');
  });
});
