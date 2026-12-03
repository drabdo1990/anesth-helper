import { describe, expect, it } from 'vitest';
import * as infusion from '../infusion';
import type { InfusionRateUnit } from '../infusion';
import { mgPerHour, mlPerHour } from '../infusion';

const UNITS: InfusionRateUnit[] = ['mcg/kg/min', 'mcg/kg/h', 'mg/kg/h'];

describe('infusion', () => {
  it('propofol 100 mcg/kg/min, 70 kg = 420 mg/h = 42 mL/h at 10 mg/mL', () => {
    expect(mgPerHour(100, 'mcg/kg/min', 70)).toBeCloseTo(420, 6);
    expect(mlPerHour(100, 'mcg/kg/min', 70, 10)).toBeCloseTo(42, 6);
  });
  it('dexmedetomidine 0.5 mcg/kg/h, 70 kg = 35 mcg/h = 8.75 mL/h at 4 mcg/mL', () => {
    expect(mlPerHour(0.5, 'mcg/kg/h', 70, 0.004)).toBeCloseTo(8.75, 6);
  });
  it('remifentanil 0.1 mcg/kg/min, 70 kg = 0.42 mg/h = 8.4 mL/h at 50 mcg/mL', () => {
    expect(mlPerHour(0.1, 'mcg/kg/min', 70, 0.05)).toBeCloseTo(8.4, 6);
  });
  it('ketamine 0.5 mg/kg/h, 20 kg child = 10 mg/h = 1 mL/h at 10 mg/mL', () => {
    expect(mlPerHour(0.5, 'mg/kg/h', 20, 10)).toBeCloseTo(1, 6);
  });
  it('rejects a zero concentration', () => expect(mlPerHour(1, 'mg/kg/h', 70, 0)).toBeNull());

  // dexmedetomidine 0.2 mcg/kg/h x 20 kg = 4 mcg/h = 0.004 mg/h; at 4 mcg/mL = 0.004 mg/mL -> 1 mL/h
  it('dexmedetomidine 0.2 mcg/kg/h, 20 kg, 4 mcg/mL = 0.004 mg/h = 1 mL/h', () => {
    expect(mgPerHour(0.2, 'mcg/kg/h', 20)).toBeCloseTo(0.004, 9);
    expect(mlPerHour(0.2, 'mcg/kg/h', 20, 0.004)).toBeCloseTo(1, 9);
  });

  // propofol 50 mcg/kg/min x 3 kg = 150 mcg/min = 9000 mcg/h = 9 mg/h; at 10 mg/mL -> 0.9 mL/h
  it('propofol 50 mcg/kg/min, 3 kg, 10 mg/mL = 9 mg/h = 0.9 mL/h', () => {
    expect(mgPerHour(50, 'mcg/kg/min', 3)).toBeCloseTo(9, 9);
    expect(mlPerHour(50, 'mcg/kg/min', 3, 10)).toBeCloseTo(0.9, 9);
  });
});

describe('infusion validation', () => {
  it.each([
    ['weight 0', 1, 'mg/kg/h', 0],
    ['weight -5', 1, 'mg/kg/h', -5],
    ['NaN weight', 1, 'mg/kg/h', Number.NaN],
    ['Infinity weight', 1, 'mg/kg/h', Number.POSITIVE_INFINITY],
  ] as const)('rejects %s', (_label, rate, unit, weight) => {
    expect(mgPerHour(rate, unit, weight)).toBeNull();
    expect(mlPerHour(rate, unit, weight, 10)).toBeNull();
  });

  it.each([
    ['rate -1', -1],
    ['NaN rate', Number.NaN],
    ['Infinity rate', Number.POSITIVE_INFINITY],
  ] as const)('rejects %s', (_label, rate) => {
    for (const unit of UNITS) {
      expect(mgPerHour(rate, unit, 70)).toBeNull();
      expect(mlPerHour(rate, unit, 70, 10)).toBeNull();
    }
  });

  it.each([
    ['concentration 0', 0],
    ['concentration -1', -1],
    ['NaN concentration', Number.NaN],
    ['Infinity concentration', Number.POSITIVE_INFINITY],
  ] as const)('rejects %s', (_label, conc) => {
    expect(mlPerHour(1, 'mg/kg/h', 70, conc)).toBeNull();
  });

  it('keeps rate 0 as a valid zero', () => {
    for (const unit of UNITS) {
      expect(mgPerHour(0, unit, 70)).toBe(0);
      expect(mlPerHour(0, unit, 70, 10)).toBe(0);
    }
  });
});

describe('infusion unit consistency', () => {
  const rates = [0.1, 0.5, 1, 2.5, 10, 100];
  const weights = [3, 10, 20, 70, 120];
  const concs = [0.004, 0.05, 1, 10];

  it('mL/h x mg/mL equals mg/h', () => {
    for (const unit of UNITS) {
      for (const rate of rates) {
        for (const weight of weights) {
          const mg = mgPerHour(rate, unit, weight);
          for (const conc of concs) {
            expect(mlPerHour(rate, unit, weight, conc)! * conc).toBeCloseTo(mg!, 9);
          }
        }
      }
    }
  });

  it('mcg/kg/min is 60x mcg/kg/h', () => {
    for (const rate of rates) {
      for (const weight of weights) {
        expect(mgPerHour(rate, 'mcg/kg/min', weight)!).toBeCloseTo(60 * mgPerHour(rate, 'mcg/kg/h', weight)!, 9);
      }
    }
  });

  it('1 mcg/kg/h equals 0.001 mg/kg/h', () => {
    for (const rate of rates) {
      for (const weight of weights) {
        expect(mgPerHour(rate, 'mcg/kg/h', weight)!).toBeCloseTo(mgPerHour(rate / 1000, 'mg/kg/h', weight)!, 9);
      }
    }
  });
});

describe('formatInfusionRate (G6b)', () => {
  const fmt = (n: number): string => {
    const fn = (infusion as Record<string, unknown>).formatInfusionRate as ((x: number) => string) | undefined;
    if (!fn) throw new Error('formatInfusionRate is not exported from src/lib/calc/infusion.ts');
    return fn(n);
  };

  it('uses 3 significant figures below 0.1 and preserves existing formatting at >= 0.1', () => {
    expect(fmt(0.015)).toBe('0.0150');
    expect(fmt(0.0152)).toBe('0.0152');
    expect(fmt(0.05)).toBe('0.0500');
    expect(fmt(0.1)).toBe('0.10');
    expect(fmt(0.25)).toBe('0.25');
    expect(fmt(1)).toBe('1.0');
    expect(fmt(10.5)).toBe('10.5');
  });
});
