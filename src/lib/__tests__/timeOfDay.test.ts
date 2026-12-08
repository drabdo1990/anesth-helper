import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('entryTimestamp across DST transitions (America/New_York)', () => {
  const prevTz = process.env.TZ;

  afterEach(() => {
    vi.useRealTimers();
    if (prevTz === undefined) delete process.env.TZ;
    else process.env.TZ = prevTz;
  });

  it('handles spring-forward (2026-03-08 02:00 jumps to 03:00) using elapsed milliseconds and preserving wall clock', () => {
    process.env.TZ = 'America/New_York';
    vi.useFakeTimers();

    // At 03:15 EDT, 01:50 EST is 25 real minutes earlier -> stays on 2026-03-08
    vi.setSystemTime(new Date(2026, 2, 8, 3, 15, 0, 0));
    const t1 = entryTimestamp('01:50', Date.now())!;
    expect(hhmm(t1)).toBe('01:50');
    expect(new Date(t1).getDate()).toBe(8);

    // At 01:30 EST, 03:15 EDT is only 45 real minutes ahead (<= 1 h) -> stays on 2026-03-08
    vi.setSystemTime(new Date(2026, 2, 8, 1, 30, 0, 0));
    const t2 = entryTimestamp('03:15', Date.now())!;
    expect(hhmm(t2)).toBe('03:15');
    expect(new Date(t2).getDate()).toBe(8);

    // At 00:30 EST, 23:50 is > 1 h ahead -> rolls back to 2026-03-07 23:50
    vi.setSystemTime(new Date(2026, 2, 8, 0, 30, 0, 0));
    const t3 = entryTimestamp('23:50', Date.now())!;
    expect(hhmm(t3)).toBe('23:50');
    expect(new Date(t3).getDate()).toBe(7);

    // At 00:30 EST, 02:30 falls in today's non-existent gap (becomes 03:30 EDT > 1 h ahead) -> rolls back to 2026-03-07 02:30 preserved!
    const t4 = entryTimestamp('02:30', Date.now())!;
    expect(hhmm(t4)).toBe('02:30');
    expect(new Date(t4).getDate()).toBe(7);
  });

  it('handles fall-back (2026-11-01 01:00-01:59 repeats) using elapsed milliseconds and preserving wall clock', () => {
    process.env.TZ = 'America/New_York';
    vi.useFakeTimers();

    vi.setSystemTime(new Date(2026, 10, 1, 1, 30, 0, 0));
    const yesterday = entryTimestamp('23:50', Date.now())!;
    expect(hhmm(yesterday)).toBe('23:50');
    expect(new Date(yesterday).getDate()).toBe(31);

    const earlierToday = entryTimestamp('00:45', Date.now())!;
    expect(hhmm(earlierToday)).toBe('00:45');
    expect(new Date(earlierToday).getDate()).toBe(1);
  });
});
