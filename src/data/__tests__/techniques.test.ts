import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '../techniques';
import { SOURCE_BY_ID } from '../sources';

const all = Object.values(TECHNIQUES);

describe('technique records', () => {
  it('has exactly the four techniques with the four phases in order', () => {
    expect(Object.keys(TECHNIQUES).sort()).toEqual(['block', 'neuraxial', 'sedation', 'tiva']);
    for (const t of all) expect(t.phases.map((p) => p.id)).toEqual(['prepare', 'perform', 'monitor', 'complications']);
  });

  it('every step cites at least one registered source and has a valid population', () => {
    const bad: string[] = [];
    for (const t of all) for (const p of t.phases) for (const s of p.steps) {
      if (s.sourceIds.length === 0 || s.sourceIds.some((id) => !(id in SOURCE_BY_ID))) bad.push(`${t.id}/${s.id}: sources`);
      if (!['adult', 'pediatric', 'both'].includes(s.population)) bad.push(`${t.id}/${s.id}: population`);
      if (s.text.trim().length < 10) bad.push(`${t.id}/${s.id}: text too short`);
    }
    expect(bad).toEqual([]);
  });

  it('neuraxial has adult and pediatric steps in every phase except possibly complications', () => {
    const t = TECHNIQUES.neuraxial;
    for (const p of t.phases.slice(0, 3)) {
      expect(p.steps.some((s) => s.population !== 'pediatric'), `${p.id} adult`).toBe(true);
      expect(p.steps.some((s) => s.population !== 'adult'), `${p.id} pediatric`).toBe(true);
    }
    expect(t.timers.map((x) => x.id)).toEqual(['neuraxial-onset', 'neuraxial-bp']);
  });

  it('no step restates LAST lipid dosing (the SOS LAST screen is the single source)', () => {
    const text = all.flatMap((t) => t.phases.flatMap((p) => p.steps.map((s) => s.text))).join('\n');
    expect(text).not.toMatch(/mL\/kg\/h|1\.5 mL\/kg|over 1 min/i);
  });

  it('step and timer ids are unique across all techniques and prefixed by the technique id', () => {
    const ids = all.flatMap((t) => [...t.phases.flatMap((p) => p.steps.map((s) => s.id)), ...t.timers.map((x) => x.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of all) for (const id of [...t.phases.flatMap((p) => p.steps.map((s) => s.id)), ...t.timers.map((x) => x.id)]) {
      expect(id.startsWith(`${t.id}-`), id).toBe(true);
    }
  });
});
