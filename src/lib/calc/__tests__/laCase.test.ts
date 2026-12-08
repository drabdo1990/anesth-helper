import { describe, expect, it } from 'vitest';
import * as laCase from '../laCase';
import { laCaseStatus, laMaxMg, laRoomMg, laVolumeCeilingMl } from '../laCase';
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

  // Pediatric absolute caps come from the Dosing cautions: bupivacaine "max single 100 mg",
  // lidocaine "max single 200 mg".
  it('pediatric bupivacaine 20 kg: min(2 x 20 = 40, 100) = 40', () => {
    expect(laMaxMg('bupivacaine', false, 20, 'pediatric', 'international', 5)).toBeCloseTo(40, 6);
  });
  it('pediatric bupivacaine 60 kg: min(2 x 60 = 120, 100) = 100', () => {
    expect(laMaxMg('bupivacaine', false, 60, 'pediatric', 'international', 15)).toBeCloseTo(100, 6);
  });
  it('pediatric lidocaine 20 kg: min(5 x 20 = 100, 200) = 100', () => {
    expect(laMaxMg('lidocaine', false, 20, 'pediatric', 'international', 5)).toBeCloseTo(100, 6);
  });
  it('pediatric lidocaine 50 kg: min(5 x 50 = 250, 200) = 200', () => {
    expect(laMaxMg('lidocaine', false, 50, 'pediatric', 'international', 15)).toBeCloseTo(200, 6);
  });
  // Neonate 3 kg: < 28 days (< 0.0767 y) uses 1 mg/kg -> min(3, 100) = 3 mg; older 3 kg uses 2 mg/kg -> 6 mg.
  it('neonate bupivacaine 3 kg at age 0.05 y: 1 x 3 = 3', () => {
    expect(laMaxMg('bupivacaine', false, 3, 'pediatric', 'international', 0.05)).toBeCloseTo(3, 6);
  });
  it('neonate bupivacaine 3 kg at age 0.5 y: 2 x 3 = 6', () => {
    expect(laMaxMg('bupivacaine', false, 3, 'pediatric', 'international', 0.5)).toBeCloseTo(6, 6);
  });
  it('adults are unchanged: bupivacaine 70 kg 140, lidocaine 70 kg 300', () => {
    expect(laMaxMg('bupivacaine', false, 70, 'adult', 'international')).toBeCloseTo(140, 6);
    expect(laMaxMg('lidocaine', false, 70, 'adult', 'international')).toBe(300);
  });
  it('pediatric with epinephrine uses the epinephrine figure where one is printed', () => {
    expect(laMaxMg('bupivacaine', true, 20, 'pediatric', 'international', 5)).toBeCloseTo(40, 6);
    expect(laMaxMg('lidocaine', true, 20, 'pediatric', 'international', 5)).toBeCloseTo(140, 6);
  });
  it('pediatric ropivacaine plain is 2 mg/kg; with epinephrine there is no sourced maximum', () => {
    expect(laMaxMg('ropivacaine', false, 20, 'pediatric', 'international', 5)).toBeCloseTo(40, 6);
    expect(laMaxMg('ropivacaine', true, 20, 'pediatric', 'international', 5)).toBeNull();
  });
  it('routes pediatric per-kg and absolute caps through resolveWithOverrides', () => {
    // Restrictive local override (1.5 mg/kg) governs even in international mode: 1.5 x 20 = 30 mg.
    expect(
      laMaxMg('bupivacaine', false, 20, 'pediatric', 'international', 5, {
        'la:bupivacaine:peds:plain:mgPerKg': { value: 1.5 },
      }),
    ).toBeCloseTo(30, 6);

    // Permissive local override (2.5 mg/kg) stays at guideline 40 mg in international mode, switches to 50 mg in local mode.
    const permissive = { 'la:bupivacaine:peds:plain:mgPerKg': { value: 2.5 } };
    expect(laMaxMg('bupivacaine', false, 20, 'pediatric', 'international', 5, permissive)).toBeCloseTo(40, 6);
    expect(laMaxMg('bupivacaine', false, 20, 'pediatric', 'local', 5, permissive)).toBeCloseTo(50, 6);

    // Restrictive pediatric absolute cap override (80 mg instead of 100 mg) caps a 60 kg adolescent.
    expect(
      laMaxMg('bupivacaine', false, 60, 'pediatric', 'international', 15, {
        'la:bupivacaine:peds:plain:absoluteMaxMg': { value: 80 },
      }),
    ).toBeCloseTo(80, 6);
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
  it('pediatric case total: 20 kg child, 1% lidocaine 10 mL = 100 mg vs 100 mg max -> fraction 1.0, toxic', () => {
    const r = laCaseStatus([entry('lidocaine', 1, 10)], 20, 'pediatric', 'international', 5);
    expect(r.total).toBeCloseTo(100 / 100, 6);
    expect(r.status).toBe('toxic');
  });
  it('an entry with no pediatric maximum (ropivacaine with epinephrine) is excluded from the total', () => {
    const r = laCaseStatus([entry('ropivacaine', 0.2, 5, true)], 20, 'pediatric', 'international', 5);
    expect(r.excludedCount).toBe(1);
    expect(r.total).toBe(0);
    expect(r.status).toBe('incomplete');
  });
  it('mixed counted safe entry and excluded entry marks status incomplete', () => {
    // 20 kg age 5: plain bupivacaine 0.25% 2 mL = 5 mg / 40 mg = 0.125; ropivacaine with epinephrine has no peds max.
    const r = laCaseStatus([entry('bupivacaine', 0.25, 2), entry('ropivacaine', 0.2, 5, true)], 20, 'pediatric', 'international', 5);
    expect(r.total).toBeCloseTo(5 / 40, 6);
    expect(r.excludedCount).toBe(1);
    expect(r.status).toBe('incomplete');
  });
  it('mixed counted caution entry and excluded entry keeps caution status', () => {
    // 20 kg age 5: plain lidocaine 1% 8 mL = 80 mg / 100 mg = 0.8 (caution); ropivacaine with epinephrine is excluded.
    const r = laCaseStatus([entry('lidocaine', 1, 8), entry('ropivacaine', 0.2, 5, true)], 20, 'pediatric', 'international', 5);
    expect(r.total).toBeCloseTo(0.8, 6);
    expect(r.excludedCount).toBe(1);
    expect(r.status).toBe('caution');
  });
  it('mixed counted toxic entry and excluded entry keeps toxic status', () => {
    // 20 kg age 5: plain lidocaine 1% 10 mL = 100 mg / 100 mg = 1.0 (toxic); ropivacaine with epinephrine is excluded.
    const r = laCaseStatus([entry('lidocaine', 1, 10), entry('ropivacaine', 0.2, 5, true)], 20, 'pediatric', 'international', 5);
    expect(r.total).toBeCloseTo(1.0, 6);
    expect(r.excludedCount).toBe(1);
    expect(r.status).toBe('toxic');
  });
});

describe('laRoomMg', () => {
  it('room for more lidocaine after 100 mg in a 70 kg adult: (1 - 1/3) x 300 = 200 mg', () => {
    expect(laRoomMg('lidocaine', false, [entry('lidocaine', 1, 10)], 70, 'adult', 'international')).toBeCloseTo(200, 6);
  });
  it('never negative', () => {
    expect(laRoomMg('lidocaine', false, [entry('lidocaine', 2, 40)], 70, 'adult', 'international')).toBe(0);
  });
  it('returns null when any logged entry has no sourced maximum (excludedCount > 0)', () => {
    // 20 kg age 5: ropivacaine with epinephrine has no pediatric max -> excludedCount = 1.
    const admins = [entry('ropivacaine', 0.2, 5, true)];
    expect(laRoomMg('bupivacaine', false, admins, 20, 'pediatric', 'international', 5)).toBeNull();
  });
  it('returns null even when countable entries leave room, if any co-logged entry is excluded', () => {
    // 20 kg age 5: plain lidocaine 1% 5 mL = 50% of 100 mg max, plus excluded ropivacaine+epi -> refuses to compute remaining room.
    const admins = [entry('lidocaine', 1, 5, false), entry('ropivacaine', 0.2, 5, true)];
    expect(laRoomMg('bupivacaine', false, admins, 20, 'pediatric', 'international', 5)).toBeNull();
  });
});

describe('laVolumeCeilingMl', () => {
  it('computes hand-checked mL ceilings from remaining mg room and concentration', () => {
    // room 100 mg at 0.5% (= 5 mg/mL): 100 / 5 = 20 mL.
    expect(laVolumeCeilingMl(100, 0.5)).toBeCloseTo(20, 5);
    // room 140 mg at 0.5% (= 5 mg/mL), bilateral (multiplier 2): 140 / 5 / 2 = 14 mL per side.
    expect(laVolumeCeilingMl(140, 0.5, 2)).toBeCloseTo(14, 5);
    // room 27.5 mg at 0.25% (= 2.5 mg/mL): 27.5 / 2.5 = 11 mL.
    expect(laVolumeCeilingMl(27.5, 0.25)).toBeCloseTo(11, 5);
    // room 0 mg -> 0 mL.
    expect(laVolumeCeilingMl(0, 0.5)).toBe(0);
  });

  it('returns null for missing or invalid inputs', () => {
    expect(laVolumeCeilingMl(null, 0.5)).toBeNull();
    expect(laVolumeCeilingMl(-10, 0.5)).toBeNull();
    expect(laVolumeCeilingMl(100, 0)).toBeNull();
    expect(laVolumeCeilingMl(100, -0.5)).toBeNull();
    expect(laVolumeCeilingMl(100, 0.5, 0)).toBeNull();
    expect(laVolumeCeilingMl(Number.NaN, 0.5)).toBeNull();
    expect(laVolumeCeilingMl(100, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('formatCasePercent (G6a)', () => {
  const fmt = (total: number): string => {
    const fn = (laCase as Record<string, unknown>).formatCasePercent as ((t: number) => string) | undefined;
    if (!fn) throw new Error('formatCasePercent is not exported from src/lib/calc/laCase.ts');
    return fn(total);
  };

  it('shows one decimal for totals in [0.95, 1) and never rounds up to 100% below 1.0', () => {
    expect(fmt(0.995)).toBe('99.5%');
    expect(fmt(0.996)).toBe('99.6%');
    expect(fmt(0.9999)).toBe('99.9%');
  });

  it('uses whole percentages below 0.95 and at or above 1.0', () => {
    expect(fmt(0.8214)).toBe('82%');
    expect(fmt(1.0)).toBe('100%');
    expect(fmt(1.0625)).toBe('106%');
  });
});

// C2 pediatric ceilings. Table (mg/kg): child plain/epi, neonate plain/epi, absolute cap.
//   bupivacaine 2 / 2 / 1 / 1 / 100
//   ropivacaine 2 / none / 1 / none / 225
//   lidocaine   5 / 7 / 2.5 / 3.5 / 200
describe('pediatric local anesthetic ceilings (C2)', () => {
  const NEONATE_AGE = 0.05; // ~18 days: inside the 28-day neonate window
  const CHILD_AGE = 5;

  it('child plain limits are the per-kg figures times weight', () => {
    expect(laMaxMg('bupivacaine', false, 20, 'pediatric', 'international', CHILD_AGE)).toBeCloseTo(40, 6);
    expect(laMaxMg('lidocaine', false, 20, 'pediatric', 'international', CHILD_AGE)).toBeCloseTo(100, 6);
    expect(laMaxMg('ropivacaine', false, 20, 'pediatric', 'international', CHILD_AGE)).toBeCloseTo(40, 6);
  });

  it('child with epinephrine uses the epinephrine figure where one is printed', () => {
    // bupivacaine: 2 mg/kg with epinephrine is the same as plain.
    expect(laMaxMg('bupivacaine', true, 20, 'pediatric', 'international', CHILD_AGE)).toBeCloseTo(40, 6);
    // lidocaine: 7 mg/kg with epinephrine -> 7 x 20 = 140 (under the 200 mg cap).
    expect(laMaxMg('lidocaine', true, 20, 'pediatric', 'international', CHILD_AGE)).toBeCloseTo(140, 6);
  });

  it('pediatric ropivacaine with epinephrine has no sourced maximum', () => {
    expect(laMaxMg('ropivacaine', true, 20, 'pediatric', 'international', CHILD_AGE)).toBeNull();
    expect(laMaxMg('ropivacaine', true, 3, 'pediatric', 'international', NEONATE_AGE)).toBeNull();
  });

  it('neonate plain limits use the neonatal figure before 28 days', () => {
    expect(laMaxMg('bupivacaine', false, 3, 'pediatric', 'international', NEONATE_AGE)).toBeCloseTo(3, 6);
    expect(laMaxMg('lidocaine', false, 3, 'pediatric', 'international', NEONATE_AGE)).toBeCloseTo(7.5, 6);
    expect(laMaxMg('ropivacaine', false, 3, 'pediatric', 'international', NEONATE_AGE)).toBeCloseTo(3, 6);
  });

  it('neonate with epinephrine uses the neonatal epinephrine figure', () => {
    expect(laMaxMg('bupivacaine', true, 3, 'pediatric', 'international', NEONATE_AGE)).toBeCloseTo(3, 6);
    expect(laMaxMg('lidocaine', true, 3, 'pediatric', 'international', NEONATE_AGE)).toBeCloseTo(10.5, 6);
  });

  it('the same weights after the neonatal window use the child figure', () => {
    expect(laMaxMg('bupivacaine', false, 3, 'pediatric', 'international', 0.5)).toBeCloseTo(6, 6);
    expect(laMaxMg('lidocaine', false, 3, 'pediatric', 'international', 0.5)).toBeCloseTo(15, 6);
    expect(laMaxMg('ropivacaine', false, 3, 'pediatric', 'international', 0.5)).toBeCloseTo(6, 6);
  });

  it('absolute caps bind at a heavy weight', () => {
    // bupivacaine 100 kg: 2 x 100 = 200 -> capped at 100, with or without epinephrine.
    expect(laMaxMg('bupivacaine', false, 100, 'pediatric', 'international', 15)).toBeCloseTo(100, 6);
    expect(laMaxMg('bupivacaine', true, 100, 'pediatric', 'international', 15)).toBeCloseTo(100, 6);
    // lidocaine 100 kg: 5 x 100 = 500 and 7 x 100 = 700 -> both capped at 200.
    expect(laMaxMg('lidocaine', false, 100, 'pediatric', 'international', 15)).toBeCloseTo(200, 6);
    expect(laMaxMg('lidocaine', true, 100, 'pediatric', 'international', 15)).toBeCloseTo(200, 6);
    // ropivacaine 150 kg: 2 x 150 = 300 -> capped at 225.
    expect(laMaxMg('ropivacaine', false, 150, 'pediatric', 'international', 15)).toBeCloseTo(225, 6);
  });

  it('adult ropivacaine is 3 mg/kg capped at 225 mg, with and without epinephrine', () => {
    expect(laMaxMg('ropivacaine', false, 70, 'adult', 'international')).toBeCloseTo(210, 6);
    expect(laMaxMg('ropivacaine', true, 70, 'adult', 'international')).toBeCloseTo(210, 6);
    expect(laMaxMg('ropivacaine', false, 100, 'adult', 'international')).toBeCloseTo(225, 6);
    expect(laMaxMg('ropivacaine', true, 100, 'adult', 'international')).toBeCloseTo(225, 6);
    // Epinephrine must never raise the limit for this agent.
    for (const kg of [40, 70, 100, 150]) {
      expect(laMaxMg('ropivacaine', true, kg, 'adult', 'international') ?? 0).toBeLessThanOrEqual(
        laMaxMg('ropivacaine', false, kg, 'adult', 'international') ?? 0,
      );
    }
  });

  it('epinephrine never raises the limit above plain for bupivacaine and ropivacaine in the pediatric limits', () => {
    // Pediatric only: the adult bupivacaine figures keep PDR 2004's sourced 175 mg plain / 225 mg with
    // epinephrine pair, so the adult epinephrine cap can exceed plain there (unchanged by this task).
    const failures: string[] = [];
    for (const id of ['bupivacaine', 'ropivacaine']) {
      for (const kg of [2, 3, 5, 10, 20, 40, 70, 100, 150]) {
        for (const age of [NEONATE_AGE, 0.5, CHILD_AGE, 15]) {
          const plain = laMaxMg(id, false, kg, 'pediatric', 'international', age);
          const epi = laMaxMg(id, true, kg, 'pediatric', 'international', age);
          if (epi !== null && (plain === null || epi > plain)) {
            failures.push(`${id} ${kg}kg pediatric age=${age}: plain=${plain} epi=${epi}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });
});

// Child ceilings start at 6 months; every younger infant gets the halved figures (clinician decision 2026-12-08).
describe('infants under 6 months get the halved ceilings', () => {
  const peds = (id: string, withEpi: boolean, age: number) => laMaxMg(id, withEpi, 5, 'pediatric', 'international', age);

  it.each([28 / 365, 2 / 12, 5 / 12, 0.499])('age %s years uses the halved figures', (age) => {
    expect(peds('bupivacaine', false, age)).toBeCloseTo(5, 6);
    expect(peds('bupivacaine', true, age)).toBeCloseTo(5, 6);
    expect(peds('ropivacaine', false, age)).toBeCloseTo(5, 6);
    expect(peds('ropivacaine', true, age)).toBeNull();
    expect(peds('lidocaine', false, age)).toBeCloseTo(12.5, 6);
    expect(peds('lidocaine', true, age)).toBeCloseTo(17.5, 6);
  });

  it('exactly 6 months uses the child figures', () => {
    expect(peds('bupivacaine', false, 0.5)).toBeCloseTo(10, 6);
    expect(peds('ropivacaine', false, 0.5)).toBeCloseTo(10, 6);
    expect(peds('lidocaine', false, 0.5)).toBeCloseTo(25, 6);
    expect(peds('lidocaine', true, 0.5)).toBeCloseTo(35, 6);
  });
});
