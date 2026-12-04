import { beforeEach, describe, expect, it, vi } from 'vitest';

// Persist middleware only attaches its API when localStorage exists (same shim as assess.test.ts).
vi.hoisted(() => {
  if (typeof globalThis.localStorage === 'undefined') {
    globalThis.localStorage = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {},
      length: 0,
      key: () => null,
    };
  }
});

import { useAppStore } from '../useAppStore';
import { defaultPopulation } from '../../lib/population';

describe('anesthesia types state', () => {
  beforeEach(() => useAppStore.getState().newCase());

  it('starts with GA ticked', () => {
    expect(useAppStore.getState().anesthesiaTypes).toEqual(['ga']);
  });

  it('toggles types on and off', () => {
    const s = useAppStore.getState();
    s.toggleAnesthesiaType('block');
    expect(useAppStore.getState().anesthesiaTypes).toEqual(['ga', 'block']);
    s.toggleAnesthesiaType('ga');
    expect(useAppStore.getState().anesthesiaTypes).toEqual(['block']);
  });

  it('falls back to the first remaining view when the open view disappears', () => {
    const s = useAppStore.getState();
    s.toggleAnesthesiaType('block');
    s.setIntraopView('block');
    s.toggleAnesthesiaType('block');
    expect(useAppStore.getState().intraopView).toBe('dosing');
  });

  it('unticking a technique pauses and resets only that technique timers', () => {
    const s = useAppStore.getState();
    s.toggleAnesthesiaType('neuraxial');
    s.toggleAnesthesiaType('block');
    s.timerStart('neuraxial-onset');
    s.timerStart('neuraxial-bp');
    s.timerStart('block-onset');

    s.toggleAnesthesiaType('neuraxial');
    const n = useAppStore.getState();
    expect(n.timers['neuraxial-onset']).toMatchObject({ running: false, accumulatedMs: 0 });
    expect(n.timers['neuraxial-bp']).toMatchObject({ running: false, accumulatedMs: 0 });
    // A still-ticked technique keeps alerting (B2).
    expect(n.timers['block-onset'].running).toBe(true);

    // Re-ticking does not resurrect the old elapsed time.
    n.toggleAnesthesiaType('neuraxial');
    expect(useAppStore.getState().timers['neuraxial-bp']).toMatchObject({ running: false, accumulatedMs: 0 });
  });

  it('addLaEntry appends a labelled LA entry', () => {
    useAppStore.getState().addLaEntry({ anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 3, withEpi: false, label: 'Spinal' });
    const [a] = useAppStore.getState().laAdmins;
    expect(a).toMatchObject({ anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 3, withEpi: false, label: 'Spinal' });
  });

  it('New case resets types, view, LA entries, timers and ticks', () => {
    const s = useAppStore.getState();
    s.toggleAnesthesiaType('neuraxial');
    s.setIntraopView('neuraxial');
    s.addLaEntry({ anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 3, withEpi: false, label: 'Spinal' });
    s.timerStart('neuraxial-onset');
    s.toggleCheck('neuraxial-prepare-1');
    s.newCase();
    const n = useAppStore.getState();
    expect(n.anesthesiaTypes).toEqual(['ga']);
    expect(n.intraopView).toBe('dosing');
    expect(n.laAdmins).toEqual([]);
    expect(n.timers).toEqual({});
    expect(n.checks).toEqual({});
  });

  it('anesthesiaTypes is never persisted', () => {
    const persisted = useAppStore.persist.getOptions().partialize!(useAppStore.getState()) as Record<string, unknown>;
    expect(Object.keys(persisted)).not.toContain('anesthesiaTypes');
  });

  it('addBlockReading appends readings and undoBlockReading removes the last one', () => {
    const s = useAppStore.getState();
    expect(s.blockReadings).toEqual([]);
    s.addBlockReading('T10');
    s.addBlockReading('T6');
    const readings = useAppStore.getState().blockReadings;
    expect(readings.map((r) => r.level)).toEqual(['T10', 'T6']);
    expect(readings.every((r) => typeof r.atMs === 'number' && r.atMs > 0)).toBe(true);
    useAppStore.getState().undoBlockReading();
    expect(useAppStore.getState().blockReadings.map((r) => r.level)).toEqual(['T10']);
    useAppStore.getState().undoBlockReading();
    useAppStore.getState().undoBlockReading();
    expect(useAppStore.getState().blockReadings).toEqual([]);
  });

  it('New case clears block readings', () => {
    const s = useAppStore.getState();
    s.addBlockReading('T4');
    s.newCase();
    expect(useAppStore.getState().blockReadings).toEqual([]);
  });

  it('blockReadings is never persisted', () => {
    const persisted = useAppStore.persist.getOptions().partialize!(useAppStore.getState()) as Record<string, unknown>;
    expect(Object.keys(persisted)).not.toContain('blockReadings');
  });

  it('setTimerAlertEvery stores each timer interval and New case clears them', () => {
    const s = useAppStore.getState();
    expect(s.timerAlertEvery).toEqual({});
    s.setTimerAlertEvery('neuraxial-bp', 120);
    s.setTimerAlertEvery('neuraxial-onset', 300);
    expect(useAppStore.getState().timerAlertEvery).toEqual({ 'neuraxial-bp': 120, 'neuraxial-onset': 300 });
    useAppStore.getState().setTimerAlertEvery('neuraxial-bp', 0);
    expect(useAppStore.getState().timerAlertEvery['neuraxial-bp']).toBe(0);
    useAppStore.getState().newCase();
    expect(useAppStore.getState().timerAlertEvery).toEqual({});
  });

  it('timerAlertEvery is never persisted', () => {
    const persisted = useAppStore.persist.getOptions().partialize!(useAppStore.getState()) as Record<string, unknown>;
    expect(Object.keys(persisted)).not.toContain('timerAlertEvery');
  });

  it('newCase bumps caseEpoch so step screens return to step one; caseEpoch is not persisted', () => {
    const before = useAppStore.getState().caseEpoch;
    useAppStore.getState().newCase();
    expect(useAppStore.getState().caseEpoch).toBe(before + 1);
    const partial = useAppStore.persist.getOptions().partialize?.(useAppStore.getState()) ?? {};
    expect(Object.keys(partial)).not.toContain('caseEpoch');
  });

  it('defaultPopulation: under 18 is pediatric, otherwise adult (unknown age = adult)', () => {
    expect(defaultPopulation(5)).toBe('pediatric');
    expect(defaultPopulation(17.9)).toBe('pediatric');
    expect(defaultPopulation(18)).toBe('adult');
    expect(defaultPopulation(null)).toBe('adult');
  });
});
