import { describe, expect, it } from 'vitest';
import { clampIndex, nextStepId, prevStepId, stepIndexOf, type StepDef } from '../steps';

const S: StepDef[] = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }];

describe('steps', () => {
  it('clampIndex stays inside 0..n-1', () => {
    expect(clampIndex(-3, 3)).toBe(0);
    expect(clampIndex(1, 3)).toBe(1);
    expect(clampIndex(9, 3)).toBe(2);
    expect(clampIndex(0, 0)).toBe(0);
  });
  it('stepIndexOf falls back to 0 for an unknown id', () => {
    expect(stepIndexOf(S, 'b')).toBe(1);
    expect(stepIndexOf(S, 'zzz')).toBe(0);
  });
  it('next and prev stop at the ends', () => {
    expect(nextStepId(S, 'a')).toBe('b');
    expect(nextStepId(S, 'c')).toBe('c');
    expect(prevStepId(S, 'b')).toBe('a');
    expect(prevStepId(S, 'a')).toBe('a');
  });
});
