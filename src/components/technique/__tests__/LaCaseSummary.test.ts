import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LaAdmin } from '../../../store/useAppStore';

let mockAgeYears: number | null = 5;
let mockWeightKg: number | null = 20;
let mockAdmins: LaAdmin[] = [];

vi.mock('../../../store/useAppStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../store/useAppStore')>();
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

import { LaCaseSummary } from '../LaCaseSummary';

describe('LaCaseSummary incomplete total badge', () => {
  beforeEach(() => {
    mockAgeYears = 5;
    mockWeightKg = 20;
    mockAdmins = [];
  });

  it('shows Incomplete total in amber and not Below limit when all entries are excluded', () => {
    mockAdmins = [
      { id: 'lido-epi-1', anestheticId: 'lidocaine', percent: 1, volumeMl: 10, withEpi: true, label: 'test' },
    ];
    const html = renderToStaticMarkup(createElement(LaCaseSummary, { population: 'pediatric' }));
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
      { id: 'bupi-1', anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 10, withEpi: false, label: 'test' },
    ];
    const html = renderToStaticMarkup(createElement(LaCaseSummary, { population: 'adult' }));
    expect(html).toContain('Below limit');
    expect(html).not.toContain('Incomplete total');
    expect(html).not.toContain('Total is underestimated');
  });

  it('keeps At or over 1.0 when counted entries are toxic alongside an excluded entry', () => {
    mockAdmins = [
      { id: 'lido-1', anestheticId: 'lidocaine', percent: 1, volumeMl: 10, withEpi: false, label: 'test' },
      { id: 'ropi-1', anestheticId: 'ropivacaine', percent: 0.2, volumeMl: 5, withEpi: false, label: 'test' },
    ];
    const html = renderToStaticMarkup(createElement(LaCaseSummary, { population: 'pediatric' }));
    expect(html).toContain('At or over 1.0');
    expect(html).toContain('Total is underestimated');
    expect(html).not.toContain('Below limit');
    expect(html).not.toContain('Incomplete total');
  });
});
