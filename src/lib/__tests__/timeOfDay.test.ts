import { describe, expect, it } from 'vitest';
import { entryTimestamp, hhmm } from '../timeOfDay';

const at = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo, d, h, mi, 0, 0).getTime();

describe('hhmm', () => {
  it('formats local time with zero padding', () => {
    expect(hhmm(at(2026, 11, 4, 8, 5))).toBe('08:05');
    expect(hhmm(at(2026, 11, 4, 23, 59))).toBe('23:59');
  });
});

describe('entryTimestamp', () => {
  const now = at(2026, 11, 4, 0, 30); // 00:30, just after midnight
  it('uses today for a time in the past', () => {
    expect(entryTimestamp('00:10', now)).toBe(at(2026, 11, 4, 0, 10));
  });
  it('keeps a time up to exactly 60 minutes ahead on today', () => {
    expect(entryTimestamp('01:20', now)).toBe(at(2026, 11, 4, 1, 20));
    expect(entryTimestamp('01:30', now)).toBe(at(2026, 11, 4, 1, 30));
  });
  it('takes a time more than 60 minutes ahead as yesterday (case running past midnight)', () => {
    expect(entryTimestamp('01:31', now)).toBe(at(2026, 11, 3, 1, 31));
    expect(entryTimestamp('23:50', now)).toBe(at(2026, 11, 3, 23, 50));
  });
  it('rejects anything that is not HH:MM', () => {
    for (const bad of ['', '8:5', '24:00', '12:60', 'ab:cd', '12:5', ' 08:10']) expect(entryTimestamp(bad, now)).toBeNull();
  });
});
