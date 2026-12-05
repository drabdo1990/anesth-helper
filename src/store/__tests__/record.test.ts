import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory localStorage so persist can be exercised (the test environment is node).
const mem = vi.hoisted(() => {
  const m = new Map<string, string>();
  const store = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    length: 0,
    key: () => null,
  };
  // defineProperty, because newer Node versions already define a (warning) localStorage getter.
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  return m;
});

import { RECORD_MAX_AGE_MS, initRecordExpiry, isRecordExpired, useRecordStore } from '../useRecordStore';
import { useAppStore } from '../useAppStore';

const HOUR = 60 * 60 * 1000;
const s = () => useRecordStore.getState();

describe('record store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 9, 0, 0));
    s().clear();
    mem.clear();
  });
  afterEach(() => vi.useRealTimers());

  it('adds trimmed entries and sets startedAtMs from the real clock on the first add', () => {
    s().addEntry('preop', '  NPO since midnight  ', new Date(2026, 11, 4, 8, 2).getTime());
    expect(s().entries).toHaveLength(1);
    expect(s().entries[0]).toMatchObject({ section: 'preop', text: 'NPO since midnight', atMs: new Date(2026, 11, 4, 8, 2).getTime() });
    expect(s().startedAtMs).toBe(Date.now());
    vi.setSystemTime(new Date(2026, 11, 4, 10, 0, 0));
    s().addEntry('events', 'second');
    expect(s().startedAtMs).toBe(new Date(2026, 11, 4, 9, 0, 0).getTime());
  });

  it('ignores empty and whitespace-only text (Review Focus 1)', () => {
    s().addEntry('preop', '');
    s().addEntry('preop', '   \n  ');
    expect(s().entries).toHaveLength(0);
    expect(s().startedAtMs).toBeNull();
  });

  it('updates text and time, rejects an empty update, and gives every entry a unique id', () => {
    s().addEntry('events', 'a');
    s().addEntry('events', 'b');
    const [a, b] = s().entries;
    expect(a.id).not.toBe(b.id);
    s().updateEntry(a.id, { text: ' changed ', atMs: 123 });
    expect(s().entries[0]).toMatchObject({ text: 'changed', atMs: 123 });
    s().updateEntry(a.id, { text: '   ' });
    expect(s().entries[0].text).toBe('changed');
  });

  it('deleting the last entry resets startedAtMs', () => {
    s().addEntry('events', 'a');
    s().addEntry('events', 'b');
    const [a, b] = s().entries;
    s().deleteEntry(a.id);
    expect(s().startedAtMs).not.toBeNull();
    s().deleteEntry(b.id);
    expect(s().entries).toEqual([]);
    expect(s().startedAtMs).toBeNull();
  });

  it('clear empties everything', () => {
    s().addEntry('events', 'a');
    s().clear();
    expect(s().entries).toEqual([]);
    expect(s().startedAtMs).toBeNull();
  });

  it('expiry boundary: 23 h 59 m keeps, exactly 24 h keeps, 24 h plus 1 ms wipes', () => {
    const t0 = Date.now();
    expect(isRecordExpired(null, t0)).toBe(false);
    expect(isRecordExpired(t0, t0 + RECORD_MAX_AGE_MS - 60_000)).toBe(false);
    expect(isRecordExpired(t0, t0 + RECORD_MAX_AGE_MS)).toBe(false);
    expect(isRecordExpired(t0, t0 + RECORD_MAX_AGE_MS + 1)).toBe(true);
    s().addEntry('events', 'a');
    s().expireIfStale(t0 + RECORD_MAX_AGE_MS);
    expect(s().entries).toHaveLength(1);
    s().expireIfStale(t0 + RECORD_MAX_AGE_MS + 1);
    expect(s().entries).toHaveLength(0);
  });

  it('wipes a stale record on rehydrate and keeps a fresh one', async () => {
    const entry = { id: 'rec-x', section: 'events', atMs: 1, text: 'old' };
    mem.set('anesthassist-record', JSON.stringify({ state: { startedAtMs: Date.now() - 25 * HOUR, entries: [entry] }, version: 1 }));
    await useRecordStore.persist.rehydrate();
    expect(s().entries).toEqual([]);
    mem.set('anesthassist-record', JSON.stringify({ state: { startedAtMs: Date.now() - 23 * HOUR, entries: [entry] }, version: 1 }));
    await useRecordStore.persist.rehydrate();
    expect(s().entries).toHaveLength(1);
  });

  it('wipes when the page becomes visible again after 24 h (Review Focus 3)', () => {
    let listener: () => void = () => {};
    const doc = { visibilityState: 'visible', addEventListener: (_: 'visibilitychange', cb: () => void) => { listener = cb; } };
    initRecordExpiry(doc);
    s().addEntry('events', 'a');
    vi.setSystemTime(Date.now() + RECORD_MAX_AGE_MS + 1000);
    listener();
    expect(s().entries).toEqual([]);
  });

  it('persists only startedAtMs and entries under its own key', () => {
    s().addEntry('events', 'a');
    const saved = JSON.parse(mem.get('anesthassist-record') ?? '{}');
    expect(Object.keys(saved.state).sort()).toEqual(['entries', 'startedAtMs']);
    expect(saved.version).toBe(1);
  });

  it('New case clears the record and nothing else changes in the record key', () => {
    s().addEntry('events', 'a');
    useAppStore.getState().newCase();
    expect(s().entries).toEqual([]);
    expect(s().startedAtMs).toBeNull();
  });
});
