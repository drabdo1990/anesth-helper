import { describe, expect, it } from 'vitest';
import { NEURAXIAL_PEDS_REGIMENS } from '../../../data/neuraxialPeds';
import { regimenFitsWeight } from '../pedsRegimen';

// The three spinal bupivacaine cards are Miller Table 45-10 bands: 0-5, 5-15, >15 kg.
const spinalBupi = NEURAXIAL_PEDS_REGIMENS.filter((r) => r.id.startsWith('peds-sp-bupi-'));
const idsAt = (kg: number): string[] => spinalBupi.filter((r) => regimenFitsWeight(r, kg)).map((r) => r.id);

describe('regimenFitsWeight', () => {
  it('selects exactly one Miller weight band at each boundary (5 kg stays in 0-5, 15 kg in 5-15)', () => {
    expect(idsAt(4)).toEqual(['peds-sp-bupi-0-5kg']);
    expect(idsAt(5)).toEqual(['peds-sp-bupi-0-5kg']);
    expect(idsAt(5.1)).toEqual(['peds-sp-bupi-5-15kg']);
    expect(idsAt(12)).toEqual(['peds-sp-bupi-5-15kg']);
    expect(idsAt(15)).toEqual(['peds-sp-bupi-5-15kg']);
    expect(idsAt(15.1)).toEqual(['peds-sp-bupi-gt15kg']);
    expect(idsAt(20)).toEqual(['peds-sp-bupi-gt15kg']);
  });

  it('a regimen without a band always fits', () => {
    const ropi = NEURAXIAL_PEDS_REGIMENS.find((r) => r.id === 'peds-sp-ropi');
    expect(ropi).toBeDefined();
    expect(regimenFitsWeight(ropi!, 1)).toBe(true);
    expect(regimenFitsWeight(ropi!, 99)).toBe(true);
  });
});
