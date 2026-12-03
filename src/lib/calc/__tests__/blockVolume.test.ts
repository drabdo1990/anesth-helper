import { describe, expect, it } from 'vitest';
import { blockVolumeMl } from '../blockVolume';
import { BLOCK_CATALOG } from '../../../data/blockCatalog';
import type { BlockRecord } from '../../../data/types';

const b: BlockRecord = {
  id: 'x',
  name: 'X',
  region: 'truncal',
  indications: [],
  adultVolumeMl: [15, 20],
  pedsMlPerKg: [0.2, 0.5],
  pedsMaxMl: 8,
  typicalAgents: [],
  cautions: [],
  population: 'both',
  sourceIds: ['miller-6e'],
};

describe('blockVolumeMl', () => {
  it('adult uses the printed range', () => expect(blockVolumeMl(b, 'adult', 70)).toEqual([15, 20]));
  it('pediatric scales by weight', () => expect(blockVolumeMl(b, 'pediatric', 10)).toEqual([2, 5]));
  it('pediatric caps at the maximum volume', () => expect(blockVolumeMl(b, 'pediatric', 30)).toEqual([6, 8]));
  it('pediatric without weight is null', () => expect(blockVolumeMl(b, 'pediatric', null)).toBeNull());
  it('pediatric returns null for non-positive, NaN, or non-finite weight', () => {
    expect(blockVolumeMl(b, 'pediatric', 0)).toBeNull();
    expect(blockVolumeMl(b, 'pediatric', -5)).toBeNull();
    expect(blockVolumeMl(b, 'pediatric', Number.NaN)).toBeNull();
    expect(blockVolumeMl(b, 'pediatric', Number.POSITIVE_INFINITY)).toBeNull();
    expect(blockVolumeMl(b, 'pediatric', Number.NEGATIVE_INFINITY)).toBeNull();
  });
});

// Weight-banded cases from the real catalog (Miller Table 45-11 lookup, src/lib/calc/blockBands.ts).
const catalog = (id: string): BlockRecord => {
  const found = BLOCK_CATALOG.find((x) => x.id === id);
  if (!found) throw new Error(`missing block ${id}`);
  return found;
};

describe('blockVolumeMl with real catalog data', () => {
  it('femoral 40 kg uses the 40 kg band row: [20, 20]', () => {
    expect(blockVolumeMl(catalog('femoral'), 'pediatric', 40)).toEqual([20, 20]);
  });

  it('interscalene 12 kg: 1 mL/kg x 12 = 12, below the first 15 kg row (12.5) -> [12, 12]', () => {
    expect(blockVolumeMl(catalog('interscalene'), 'pediatric', 12)).toEqual([12, 12]);
  });

  it('popliteal sciatic 20 kg uses the 20 kg band row: [5, 5]', () => {
    expect(blockVolumeMl(catalog('popliteal-sciatic'), 'pediatric', 20)).toEqual([5, 5]);
  });

  it('TAP has no bands: 0.2-0.4 mL/kg x 30 = [6, 12]', () => {
    expect(blockVolumeMl(catalog('tap'), 'pediatric', 30)).toEqual([6, 12]);
  });

  it('adult TAP uses the printed range: [20, 30]', () => {
    expect(blockVolumeMl(catalog('tap'), 'adult', 70)).toEqual([20, 30]);
  });
});
