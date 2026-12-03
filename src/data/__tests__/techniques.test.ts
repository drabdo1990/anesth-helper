import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '../techniques';
import { SOURCE_BY_ID } from '../sources';
import { BLOCK_CATALOG } from '../blockCatalog';
import { INFUSION_REGIMENS, SEDATION_DEPTHS, TIVA_INDUCTION_DOSES } from '../infusionRegimens';
import { NEURAXIAL_PEDS_REGIMENS } from '../neuraxialPeds';
import { NEURAXIAL_REGIMENS } from '../neuraxial';
import { LOCAL_ANESTHETICS } from '../medications';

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

  it('every catalogued block is cited and has a volume for each population it claims', () => {
    for (const b of BLOCK_CATALOG) {
      expect(b.sourceIds.length, b.id).toBeGreaterThan(0);
      if (b.population !== 'pediatric') expect(b.adultVolumeMl, `${b.id} adult volume`).toBeDefined();
      if (b.population !== 'adult') expect(b.pedsMlPerKg, `${b.id} peds mL/kg`).toBeDefined();
      for (const a of b.typicalAgents) expect(LOCAL_ANESTHETICS.some((x) => x.id === a), `${b.id}/${a}`).toBe(true);
    }
  });

  it('block workflow has the stop-before-you-block step marked critical', () => {
    expect(TECHNIQUES.block.phases[1].steps.some((s) => s.critical && /stop before you block/i.test(s.text))).toBe(true);
  });

  it('banded pediatric blocks have strictly ascending weights, non-decreasing mL, matching pedsMaxMl, and cite miller-6e', () => {
    const banded = BLOCK_CATALOG.filter((b) => b.pedsVolumeBands !== undefined);
    expect(banded.map((b) => b.id).sort()).toEqual([
      'axillary',
      'femoral',
      'infraclavicular',
      'interscalene',
      'popliteal-sciatic',
      'supraclavicular',
    ]);
    for (const b of banded) {
      const rows = b.pedsVolumeBands!;
      expect(rows.length, b.id).toBeGreaterThan(0);
      for (let i = 1; i < rows.length; i++) {
        expect(rows[i].weightKg, `${b.id} ascending weight`).toBeGreaterThan(rows[i - 1].weightKg);
        expect(rows[i].ml, `${b.id} non-decreasing ml`).toBeGreaterThanOrEqual(rows[i - 1].ml);
      }
      expect(b.pedsMaxMl, `${b.id} pedsMaxMl equals last band ml`).toBe(rows[rows.length - 1].ml);
      expect(b.sourceIds, `${b.id} cites miller-6e`).toContain('miller-6e');
    }
  });

  it('per-side flags appear only on blocks with the corresponding volume', () => {
    const adultPerSideIds = BLOCK_CATALOG.filter((b) => b.adultPerSide).map((b) => b.id).sort();
    const pedsPerSideIds = BLOCK_CATALOG.filter((b) => b.pedsPerSide).map((b) => b.id).sort();
    expect(adultPerSideIds).toEqual(['esp', 'ql', 'rectus-sheath', 'tap']);
    expect(pedsPerSideIds).toEqual(['penile', 'rectus-sheath']);
    for (const b of BLOCK_CATALOG) {
      if (b.adultPerSide) expect(b.adultVolumeMl, `${b.id} adultPerSide has adultVolumeMl`).toBeDefined();
      if (b.pedsPerSide) expect(b.pedsMlPerKg, `${b.id} pedsPerSide has pedsMlPerKg`).toBeDefined();
    }
  });

  it('infusion regimens have valid ranges, positive concentrations, and registered sources', () => {
    expect(INFUSION_REGIMENS.length).toBeGreaterThan(0);
    for (const r of INFUSION_REGIMENS) {
      expect(r.range[0], r.id).toBeLessThanOrEqual(r.defaultRate);
      expect(r.defaultRate, r.id).toBeLessThanOrEqual(r.range[1]);
      expect(r.concentrations.length, r.id).toBeGreaterThan(0);
      for (const c of r.concentrations) expect(c.mgPerMl, `${r.id}/${c.label}`).toBeGreaterThan(0);
      expect(r.sourceIds.length, r.id).toBeGreaterThan(0);
      for (const sid of r.sourceIds) expect(sid in SOURCE_BY_ID, `${r.id}/${sid}`).toBe(true);
    }
  });

  it('sedation depths are minimal, moderate, deep in order and cited; sedation has reassess timer', () => {
    expect(SEDATION_DEPTHS.map((d) => d.id)).toEqual(['minimal', 'moderate', 'deep']);
    for (const d of SEDATION_DEPTHS) {
      expect(d.monitoring.length, d.id).toBeGreaterThan(0);
      expect(d.sourceIds.length, d.id).toBeGreaterThan(0);
      for (const sid of d.sourceIds) expect(sid in SOURCE_BY_ID, `${d.id}/${sid}`).toBe(true);
    }
    const timer = TECHNIQUES.sedation.timers.find((t) => t.id === 'sedation-reassess');
    expect(timer?.alertOptions).toEqual([300, 600, 900]);
  });

  it('opens every infusion regimen at the low end of its cited range', () => {
    for (const r of INFUSION_REGIMENS) expect(r.defaultRate, r.id).toBe(r.range[0]);
  });

  it('has unique ids inside every catalogue and across all technique steps', () => {
    const duplicates = (label: string, ids: string[]): string[] => {
      const seen = new Set<string>();
      const dupes = new Set<string>();
      for (const id of ids) {
        if (seen.has(id)) dupes.add(id);
        else seen.add(id);
      }
      return [...dupes].map((id) => `${label}: ${id}`);
    };
    expect([
      ...duplicates('BLOCK_CATALOG', BLOCK_CATALOG.map((b) => b.id)),
      ...duplicates('INFUSION_REGIMENS', INFUSION_REGIMENS.map((r) => r.id)),
      ...duplicates('TIVA_INDUCTION_DOSES', TIVA_INDUCTION_DOSES.map((d) => d.id)),
      ...duplicates('NEURAXIAL_PEDS_REGIMENS', NEURAXIAL_PEDS_REGIMENS.map((r) => r.id)),
      ...duplicates('NEURAXIAL_REGIMENS', NEURAXIAL_REGIMENS.map((r) => r.id)),
      ...duplicates('SEDATION_DEPTHS', SEDATION_DEPTHS.map((d) => d.id)),
      ...duplicates('technique steps', all.flatMap((t) => t.phases.flatMap((p) => p.steps.map((s) => s.id)))),
    ]).toEqual([]);
  });
});

describe('TIVA', () => {
  it('monitor phase covers IV line/cannula patency and EEG/BIS/depth monitoring, both cited', () => {
    const monitor = TECHNIQUES.tiva.phases.find((p) => p.id === 'monitor');
    expect(monitor).toBeDefined();
    const text = monitor!.steps.map((s) => s.text).join('\n');
    expect(text).toMatch(/line|cannula/i);
    expect(text).toMatch(/EEG|BIS|depth/i);
    for (const s of monitor!.steps) expect(s.sourceIds.length, s.id).toBeGreaterThan(0);
  });

  it('has a TIVA line-check timer with 10 and 15 minute alerts', () => {
    const timer = TECHNIQUES.tiva.timers.find((t) => t.id === 'tiva-line-check');
    expect(timer?.alertOptions).toEqual([600, 900]);
  });

  it('every TIVA regimen satisfies the infusion invariants and both populations have a maintenance regimen', () => {
    const tiva = INFUSION_REGIMENS.filter((r) => r.use === 'tiva-induction' || r.use === 'tiva-maintenance');
    expect(tiva.length).toBeGreaterThan(0);
    for (const r of tiva) {
      expect(r.range[0], r.id).toBeLessThanOrEqual(r.defaultRate);
      expect(r.defaultRate, r.id).toBeLessThanOrEqual(r.range[1]);
      expect(r.concentrations.length, r.id).toBeGreaterThan(0);
      for (const c of r.concentrations) expect(c.mgPerMl, `${r.id}/${c.label}`).toBeGreaterThan(0);
      expect(r.sourceIds.length, r.id).toBeGreaterThan(0);
      for (const sid of r.sourceIds) expect(sid in SOURCE_BY_ID, `${r.id}/${sid}`).toBe(true);
    }
    expect(tiva.some((r) => r.population === 'adult' && r.use === 'tiva-maintenance')).toBe(true);
    expect(tiva.some((r) => r.population === 'pediatric' && r.use === 'tiva-maintenance')).toBe(true);
  });

  it('every TIVA step cites at least one registered source', () => {
    for (const p of TECHNIQUES.tiva.phases) {
      for (const s of p.steps) {
        expect(s.sourceIds.length, s.id).toBeGreaterThan(0);
        for (const sid of s.sourceIds) expect(sid in SOURCE_BY_ID, `${s.id}/${sid}`).toBe(true);
      }
    }
  });

  it('TIVA induction doses are cited, registered, and cover both populations', () => {
    expect(TIVA_INDUCTION_DOSES.length).toBeGreaterThan(0);
    for (const d of TIVA_INDUCTION_DOSES) {
      expect(d.sourceIds.length, d.id).toBeGreaterThan(0);
      for (const sid of d.sourceIds) expect(sid in SOURCE_BY_ID, `${d.id}/${sid}`).toBe(true);
    }
    expect(TIVA_INDUCTION_DOSES.some((d) => d.population === 'adult')).toBe(true);
    expect(TIVA_INDUCTION_DOSES.some((d) => d.population === 'pediatric')).toBe(true);
  });
});
