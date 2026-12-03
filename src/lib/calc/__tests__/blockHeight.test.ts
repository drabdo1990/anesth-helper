import { describe, expect, it } from 'vitest';
import { DERMATOMES, aboveTarget, blockTrend, isCervical, levelIndex } from '../blockHeight';

describe('blockHeight', () => {
  it('orders dermatomes caudal to cranial', () => {
    expect(DERMATOMES[0]).toBe('S5');
    expect(DERMATOMES.at(-1)).toBe('C4');
    expect(levelIndex('T4')).toBeGreaterThan(levelIndex('T10'));
  });
  it('trend compares the last two readings', () => {
    expect(blockTrend([])).toBe('none');
    expect(blockTrend([{ level: 'T10', atMs: 1 }])).toBe('none');
    expect(blockTrend([{ level: 'T10', atMs: 1 }, { level: 'T6', atMs: 2 }])).toBe('rising');
    expect(blockTrend([{ level: 'T6', atMs: 1 }, { level: 'T8', atMs: 2 }])).toBe('falling');
    expect(blockTrend([{ level: 'T6', atMs: 1 }, { level: 'T6', atMs: 2 }])).toBe('stable');
  });
  it('aboveTarget is strictly more cranial', () => {
    expect(aboveTarget('T2', 'T4')).toBe(true);
    expect(aboveTarget('T4', 'T4')).toBe(false);
    expect(aboveTarget('T6', 'T4')).toBe(false);
  });
  it('flags cervical levels', () => {
    expect(isCervical('C8')).toBe(true);
    expect(isCervical('T1')).toBe(false);
  });
});
