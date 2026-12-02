import { describe, expect, it } from 'vitest';
import { laCaseStatus, laMaxMg, laRoomMg } from '../laCase';
import type { LaAdmin } from '../../../store/useAppStore';

// Data (src/data/medications.ts): lidocaine plain 4.5 mg/kg, absolute 300 mg; pedsPlainMaxMgPerKg 5; with epi 7 mg/kg, abs 500 mg.
const entry = (anestheticId: string, percent: number, volumeMl: number, withEpi = false): LaAdmin => ({
  id: `${anestheticId}-${volumeMl}`, anestheticId, percent, volumeMl, withEpi, label: 'test',
});

describe('laMaxMg', () => {
  it('adult lidocaine plain: min(4.5 mg/kg x 70, 300) = 300', () => {
    expect(laMaxMg('lidocaine', false, 70, 'adult', 'international')).toBe(300);
  });
  it('adult lidocaine plain, 50 kg: 4.5 x 50 = 225', () => {
    expect(laMaxMg('lidocaine', false, 50, 'adult', 'international')).toBeCloseTo(225, 6);
  });
  it('pediatric lidocaine plain, 20 kg uses the pediatric 5 mg/kg: 100 mg', () => {
    expect(laMaxMg('lidocaine', false, 20, 'pediatric', 'international')).toBeCloseTo(100, 6);
  });
});

describe('laCaseStatus', () => {
  it('sums dose/max across entries from different techniques', () => {
    // 1% lidocaine 10 mL = 100 mg; 70 kg adult max 300 -> 0.333
    const r = laCaseStatus([entry('lidocaine', 1, 10), entry('lidocaine', 1, 10)], 70, 'adult', 'international');
    expect(r.total).toBeCloseTo(200 / 300, 6);
    expect(r.status).toBe('safe');
  });
  it('empty case is zero and safe', () => {
    expect(laCaseStatus([], 70, 'adult', 'international')).toEqual({ total: 0, status: 'safe', excludedCount: 0 });
  });
});

describe('laRoomMg', () => {
  it('room for more lidocaine after 100 mg in a 70 kg adult: (1 - 1/3) x 300 = 200 mg', () => {
    expect(laRoomMg('lidocaine', false, [entry('lidocaine', 1, 10)], 70, 'adult', 'international')).toBeCloseTo(200, 6);
  });
  it('never negative', () => {
    expect(laRoomMg('lidocaine', false, [entry('lidocaine', 2, 40)], 70, 'adult', 'international')).toBe(0);
  });
});
