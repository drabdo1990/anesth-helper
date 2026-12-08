import { describe, expect, it, vi } from 'vitest';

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

// What crosses a reload: preferences and anonymous checklist ticks only. Anything patient-related that
// ever lands in this list would be saved to localStorage, so the list is pinned exactly.
const PERSISTED_KEYS = [
  'guidelineSet',
  'preferredScalar',
  'concentrationChoice',
  'ventScenarioId',
  'recents',
  'checks',
  'audioEnabled',
  'creatinineUnit',
];

describe('persist contract', () => {
  it('stores only the preference keys, under the versioned app storage key', () => {
    const options = useAppStore.persist.getOptions();
    expect(options.name).toBe('anesthassist-storage');
    expect(options.version).toBe(4);
    const persisted = options.partialize!(useAppStore.getState());
    expect(Object.keys(persisted).sort()).toEqual([...PERSISTED_KEYS].sort());
  });

  it('drops legacy mhContact from a version-4 blob on hydrate and omits it on subsequent writes', async () => {
    const storeMap = new Map<string, string>();
    storeMap.set(
      'anesthassist-storage',
      JSON.stringify({
        state: {
          guidelineSet: 'international',
          preferredScalar: 'LBW',
          concentrationChoice: { propofol: 10 },
          ventScenarioId: 'ards',
          recents: ['propofol'],
          mhContact: '555-0199',
          checks: { 'pre-patient': true },
          audioEnabled: true,
          creatinineUnit: 'umol',
        },
        version: 4,
      }),
    );
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => void storeMap.set(k, v),
      removeItem: (k: string) => void storeMap.delete(k),
      clear: () => void storeMap.clear(),
      length: 1,
      key: () => null,
    });
    vi.resetModules();
    try {
      const { useAppStore: fresh } = await import('../useAppStore');
      expect(fresh.getState().mhContact).toBe('');
      expect(fresh.getState().preferredScalar).toBe('LBW');
      expect(fresh.getState().concentrationChoice).toEqual({ propofol: 10 });
      expect(fresh.getState().checks).toEqual({ 'pre-patient': true });
      fresh.getState().setMhContact('555-0199');
      fresh.getState().setAudioEnabled(false);
      const raw = storeMap.get('anesthassist-storage') ?? '';
      expect(raw).toContain('audioEnabled');
      expect(raw).not.toContain('mhContact');
      expect(raw).not.toContain('555-0199');
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});
