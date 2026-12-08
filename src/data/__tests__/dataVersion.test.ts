import { describe, expect, it } from 'vitest';
import { currentVersion, dataHash } from '../../../scripts/data-fingerprint.mjs';
import { DATA_STATUS, DATA_VERSION } from '../sources';
import lock from './dataVersion.lock.json';

describe('DATA_VERSION lock', () => {
  it('src/data is unchanged since DATA_VERSION was last bumped', () => {
    const hash = dataHash();
    expect(currentVersion(), 'script reads the same version as the app').toBe(DATA_VERSION);
    // An edit without a bump is the dangerous case: the change would ship labelled as the old version.
    if (hash !== lock.hash && DATA_VERSION === lock.version) {
      throw new Error(
        'src/data changed: bump DATA_VERSION in src/data/sources.ts, then run node scripts/data-fingerprint.mjs --update',
      );
    }
    // Version bumped but the lock not refreshed (or refreshed for other content).
    if (hash !== lock.hash || DATA_VERSION !== lock.version) {
      throw new Error('lock is stale: run node scripts/data-fingerprint.mjs --update');
    }
  });
});

describe('clinician sign-off', () => {
  // Bumping DATA_VERSION must force someone to revisit the status: an old sign-off cannot cover new data.
  it('names the exact data version it covers', () => {
    expect(DATA_STATUS).toContain(`data version ${DATA_VERSION}.`);
  });
});
