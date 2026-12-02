import { describe, expect, it } from 'vitest';
import { pedsBandedVolumeMl } from '../blockBands';
import { BLOCK_CATALOG } from '../../../data/blockCatalog';
import type { BlockRecord } from '../../../data/types';

const byId = (id: string): BlockRecord => {
  const b = BLOCK_CATALOG.find((x) => x.id === id);
  if (!b) throw new Error(`Missing block ${id}`);
  return b;
};

describe('pedsBandedVolumeMl', () => {
  it('returns null when pedsVolumeBands or pedsMlPerKg is absent or empty', () => {
    expect(pedsBandedVolumeMl({ pedsMlPerKg: [0.5, 0.5] }, 20)).toBeNull();
    expect(pedsBandedVolumeMl({ pedsVolumeBands: [{ weightKg: 15, ml: 10 }] }, 20)).toBeNull();
    expect(pedsBandedVolumeMl({ pedsMlPerKg: [0.5, 0.5], pedsVolumeBands: [] }, 20)).toBeNull();
  });

  it('applies the conservative banded lookup on a small synthetic block', () => {
    const fake = {
      pedsMlPerKg: [0.8, 0.8] as [number, number],
      pedsVolumeBands: [
        { weightKg: 15, ml: 9 },
        { weightKg: 25, ml: 14 },
        { weightKg: 40, ml: 20 },
      ],
    };
    // <= 10 kg: 0.8 * 5 = 4; 0.8 * 10 = 8
    expect(pedsBandedVolumeMl(fake, 5)).toBeCloseTo(4, 5);
    expect(pedsBandedVolumeMl(fake, 10)).toBeCloseTo(8, 5);
    // 10 < 11 < 15: min(0.8 * 11 = 8.8, 9) = 8.8
    expect(pedsBandedVolumeMl(fake, 11)).toBeCloseTo(8.8, 5);
    // 10 < 12 < 15: min(0.8 * 12 = 9.6, 9) = 9 (clamped to first row)
    expect(pedsBandedVolumeMl(fake, 12)).toBe(9);
    // exact and between rows: largest weightKg <= weight
    expect(pedsBandedVolumeMl(fake, 15)).toBe(9);
    expect(pedsBandedVolumeMl(fake, 24)).toBe(9);
    expect(pedsBandedVolumeMl(fake, 25)).toBe(14);
    expect(pedsBandedVolumeMl(fake, 39)).toBe(14);
    // at and above last row
    expect(pedsBandedVolumeMl(fake, 40)).toBe(20);
    expect(pedsBandedVolumeMl(fake, 65)).toBe(20);
  });

  it('matches hand-computed expectations for REAL interscalene (Miller 6e Table 45-11)', () => {
    const interscalene = byId('interscalene');
    // 2-10 kg: 1 mL/kg; rows: 15->12.5, 20->15, 25->17.5, 30->20, 40->22.5, 50->25, 60->27.5, >=70->30
    const cases: [number, number][] = [
      [5, 5],      // <= 10: 1 * 5 = 5
      [10, 10],    // <= 10: 1 * 10 = 10
      [12, 12],    // 10 < 12 < 15: min(1 * 12 = 12, 12.5) = 12
      [15, 12.5],  // row 15 kg -> 12.5
      [17, 12.5],  // largest weightKg <= 17 is 15 -> 12.5
      [20, 15],    // row 20 kg -> 15
      [25, 17.5],  // row 25 kg -> 17.5
      [40, 22.5],  // row 40 kg -> 22.5
      [50, 25],    // row 50 kg -> 25
      [55, 25],    // largest weightKg <= 55 is 50 -> 25
      [70, 30],    // row >= 70 kg -> 30
      [80, 30],    // above last row -> 30
    ];
    for (const [wt, expected] of cases) {
      expect(pedsBandedVolumeMl(interscalene, wt), `interscalene ${wt} kg`).toBeCloseTo(expected, 5);
    }
  });

  it('matches hand-computed expectations for REAL femoral (Miller 6e Table 45-11)', () => {
    const femoral = byId('femoral');
    // 2-10 kg: 0.7 mL/kg; rows: 15->8, 20->12, 25->15, 30->17.5, 40->20, 50->20, 60->22.5, >=70->25
    const cases: [number, number][] = [
      [5, 3.5],    // <= 10: 0.7 * 5 = 3.5
      [10, 7],     // <= 10: 0.7 * 10 = 7
      [12, 8],     // 10 < 12 < 15: min(0.7 * 12 = 8.4, 8) = 8
      [15, 8],     // row 15 kg -> 8
      [17, 8],     // largest weightKg <= 17 is 15 -> 8
      [20, 12],    // row 20 kg -> 12
      [25, 15],    // row 25 kg -> 15
      [40, 20],    // row 40 kg -> 20
      [50, 20],    // row 50 kg -> 20
      [55, 20],    // largest weightKg <= 55 is 50 -> 20
      [70, 25],    // row >= 70 kg -> 25
      [80, 25],    // above last row -> 25
    ];
    for (const [wt, expected] of cases) {
      expect(pedsBandedVolumeMl(femoral, wt), `femoral ${wt} kg`).toBeCloseTo(expected, 5);
    }
  });
});
