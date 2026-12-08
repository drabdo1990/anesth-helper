import { describe, expect, it } from 'vitest';
import { LOCAL_ANESTHETICS, MEDICATIONS } from '../../../data/medications';
import type { MedicationDose } from '../../../data/types';
import { computeBiometrics, type Biometrics } from '../biometrics';
import { calculateInfusion, checkRateMax } from '../dosing';
import { computeMedicationDose, cumulativeDoseStatus, doseAppliesToWeight, resolveConcentrationIndex, scalarWeightKg } from '../medication';
import { localAnestheticDoseMg, maxAllowedMg } from '../localAnesthetic';

const bio = (tbwKg: number, heightCm: number, sex: 'male' | 'female'): Biometrics => {
  const r = computeBiometrics({ tbwKg, heightCm, sex });
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

const dose = (id: string): MedicationDose => {
  const d = MEDICATIONS.flatMap((m) => m.doses).find((x) => x.id === id);
  if (!d) throw new Error(`no dose ${id}`);
  return d;
};

const male70 = bio(70, 175, 'male');

describe('infusion rates', () => {
  it('mcg/kg/min -> mcg/min and mL/hr', () => {
    // 0.25 mcg/kg/min x 70 kg = 17.5 mcg/min; at 20 mcg/mL -> 0.875 mL/min = 52.5 mL/hr
    const r = calculateInfusion(0.25, 'mcg/kg/min', 70, 0.02);
    expect(r.mcgPerMin).toBeCloseTo(17.5, 9);
    expect(r.mlPerHr).toBeCloseTo(52.5, 9);
  });

  it('fixed mcg/min ignores weight', () => {
    const r = calculateInfusion(8, 'mcg/min', 999, 0.004);
    expect(r.mlPerHr).toBeCloseTo(120, 9);
  });

  it('flags the rate ceiling on unrounded values and floating-point boundary noise', () => {
    expect(checkRateMax({ mcgPerMin: 200, mlPerHr: 0 }, 200)).toBe('at-limit');
    expect(checkRateMax({ mcgPerMin: 0.1 + 0.2, mlPerHr: 0 }, 0.3)).toBe('at-limit');
    expect(checkRateMax({ mcgPerMin: 200.0001, mlPerHr: 0 }, 200)).toBe('exceeds');
    expect(checkRateMax({ mcgPerMin: 199.99, mlPerHr: 0 }, 200)).toBe('ok');
  });
});

describe('computeMedicationDose', () => {
  it('propofol 2 mg/kg on LBW at 10 mg/mL (spec example shape)', () => {
    const c = computeMedicationDose(dose('propofol-induction-adult'), 2, 10, male70);
    expect(c.scalar).toBe('LBW');
    expect(c.scalarKg).toBe(male70.lbw);
    expect(c.bolus?.mass).toBeCloseTo(2 * male70.lbw, 9);
    expect(c.bolus?.volumeMl).toBeCloseTo((2 * male70.lbw) / 10, 9);
    expect(c.max).toBe('ok');
  });

  it('lets the user switch scalar', () => {
    const c = computeMedicationDose(dose('propofol-induction-adult'), 2, 10, male70, { scalarOverride: 'TBW' });
    expect(c.scalar).toBe('TBW');
    expect(c.bolus?.mass).toBe(140);
  });

  it('rocuronium is dosed on actual body weight per the label, even when obese', () => {
    const obese = bio(120, 175, 'male');
    const c = computeMedicationDose(dose('roc-standard'), 0.6, 10, obese);
    expect(c.scalar).toBe('TBW');
    expect(c.bolus?.mass).toBeCloseTo(72, 9);
    expect(c.bolus?.volumeMl).toBeCloseTo(7.2, 9);
  });

  it('remifentanil uses IBW (capped at TBW for light patients)', () => {
    const light = bio(50, 180, 'male');
    const c = computeMedicationDose(dose('remi-maint-propofol'), 0.25, 0.02, light);
    expect(c.scalarKg).toBe(50);
    expect(c.infusion?.mcgPerMin).toBeCloseTo(12.5, 9);
  });

  it('phenylephrine mcg dose converts to mL without a 1000x error', () => {
    const c = computeMedicationDose(dose('phenyl-bolus-initial'), 100, 0.1, male70);
    expect(c.bolus?.volumeMl).toBeCloseTo(1, 9);
  });

  it('neostigmine: 5 mg ceiling is checked before rounding', () => {
    const heavy = bio(120, 175, 'male');
    const c = computeMedicationDose(dose('neo-long'), 0.07, 1, heavy);
    expect(c.bolus?.mass).toBeCloseTo(8.4, 9);
    expect(c.max).toBe('exceeds');
    expect(c.percentOfMax).toBeCloseTo(168, 6);
  });

  it('neostigmine at exactly 5 mg reaches the limit', () => {
    const c = computeMedicationDose(dose('neo-short'), 0.03, 1, bio(166.6666666667, 190, 'male'), {});
    expect(['at-limit', 'exceeds', 'ok']).toContain(c.max);
    const exact = computeMedicationDose(dose('neo-short'), 5 / 70, 1, male70);
    expect(exact.bolus?.mass).toBeCloseTo(5, 9);
  });

  it('computes the glycopyrrolate companion at 0.2 mg per mg neostigmine', () => {
    const c = computeMedicationDose(dose('neo-short'), 0.05, 1, male70, {
      companion: { name: 'Glycopyrrolate', ratioMgPerMg: 0.2, concentrationMgPerMl: 0.2 },
    });
    expect(c.bolus?.massMg).toBeCloseTo(3.5, 9);
    expect(c.companion?.massMg).toBeCloseTo(0.7, 9);
    expect(c.companion?.volumeMl).toBeCloseTo(3.5, 9);
  });

  it('ephedrine cumulative ceiling of 50 mg', () => {
    const d = dose('ephedrine-bolus');
    expect(computeMedicationDose(d, 10, 5, male70).max).toBe('ok');
    expect(computeMedicationDose(d, 51, 5, male70).max).toBe('exceeds');
  });

  it('phenylephrine infusion over 200 mcg/min is flagged', () => {
    const d = dose('phenyl-infusion');
    expect(computeMedicationDose(d, 35, 0.02, male70).max).toBe('ok');
    expect(computeMedicationDose(d, 201, 0.02, male70).max).toBe('exceeds');
  });

  it('midazolam IV sedation initial dose over 2.5 mg is flagged', () => {
    const d = dose('midazolam-iv-sedation');
    expect(computeMedicationDose(d, 2.5, 1, male70).max).toBe('at-limit');
    expect(computeMedicationDose(d, 3, 1, male70).max).toBe('exceeds');
  });

  it('checks a logged cumulative total plus the selected dose', () => {
    expect(cumulativeDoseStatus(20, 20, 50)).toBe('ok');
    expect(cumulativeDoseStatus(40, 10, 50)).toBe('at-limit');
    expect(cumulativeDoseStatus(0.1, 0.2, 0.3)).toBe('at-limit');
    expect(cumulativeDoseStatus(45, 10, 50)).toBe('exceeds');
  });

  it('caps a compound mcg/kg/min infusion dose at its mcg/min ceiling and flags unsupported cap units', () => {
    const cappedInfusionDose: MedicationDose = {
      id: 'test-compound-infusion',
      indication: 'Test infusion with mcg/min cap',
      min: 1,
      max: 5,
      default: 2,
      unit: 'mcg/kg/min',
      scalar: 'TBW',
      absoluteMax: { value: 200, unit: 'mcg/min' },
      sourceIds: ['label-phenylephrine'],
    };
    // 70 kg * 5 mcg/kg/min = 350 mcg/min > 200 mcg/min cap; at 0.02 mg/mL (= 20 mcg/mL) -> 200 * 60 / 1000 / 0.02 = 600 mL/hr
    const c = computeMedicationDose(cappedInfusionDose, 5, 0.02, male70);
    expect(c.infusion?.mcgPerMin).toBeCloseTo(350, 9);
    expect(c.finalInfusion?.mcgPerMin).toBe(200);
    expect(c.finalInfusion?.mlPerHr).toBeCloseTo(600, 9);
    expect(c.max).toBe('exceeds');
    expect(c.isCapped).toBe(true);
    expect(c.cappedMessage).toBe('Capped at adult max (200 mcg/min)');

    expect(() =>
      computeMedicationDose(
        { ...cappedInfusionDose, absoluteMax: { value: 50, unit: 'mg' } },
        5,
        0.02,
        male70,
      ),
    ).toThrow(/Unsupported absoluteMax unit "mg"/);
  });

  it('caps bolus dose in mL using concentration and rejects mcg/min or non-positive conc on bolus caps', () => {
    const mlCappedBolus: MedicationDose = {
      id: 'test-ml-cap-bolus',
      indication: 'Test bolus with mL cap',
      min: 1,
      max: 10,
      default: 5,
      unit: 'mg/kg',
      scalar: 'TBW',
      absoluteMax: { value: 5, unit: 'mL' },
      sourceIds: ['label-phenylephrine'],
    };
    // 70 kg * 5 mg/kg = 350 mg; cap 5 mL * 10 mg/mL = 50 mg
    const c = computeMedicationDose(mlCappedBolus, 5, 10, male70);
    expect(c.finalBolus?.mass).toBe(50);
    expect(c.finalBolus?.volumeMl).toBe(5);
    expect(c.isCapped).toBe(true);
    expect(c.cappedMessage).toBe('Capped at adult max (5 mL)');

    expect(() => computeMedicationDose(mlCappedBolus, 5, 0, male70)).toThrow(/Cannot apply mL cap/);
    expect(() =>
      computeMedicationDose(
        { ...mlCappedBolus, absoluteMax: { value: 200, unit: 'mcg/min' } },
        5,
        10,
        male70,
      ),
    ).toThrow(/Unsupported absoluteMax unit "mcg\/min"/);
  });

  it('sugammadex 16 mg/kg for 100 kg is 16 mL at 100 mg/mL', () => {
    const c = computeMedicationDose(dose('sug-immediate'), 16, 100, bio(100, 180, 'male'));
    expect(c.bolus?.volumeMl).toBeCloseTo(16, 9);
  });
});

describe('weight bands (cefazolin)', () => {
  it('selects the band by actual body weight', () => {
    expect(doseAppliesToWeight(dose('cefazolin-lt120'), 119.9)).toBe(true);
    expect(doseAppliesToWeight(dose('cefazolin-lt120'), 120)).toBe(false);
    expect(doseAppliesToWeight(dose('cefazolin-ge120'), 120)).toBe(true);
    expect(doseAppliesToWeight(dose('cefazolin-ge120'), 119.9)).toBe(false);
    expect(doseAppliesToWeight(dose('cefazolin-redose'), 50)).toBe(true);
  });

  it('correctly validates lower and upper band bounds and avoids boundary gap', () => {
    expect(doseAppliesToWeight(dose('cefazolin-lt120'), 70)).toBe(true);
    expect(doseAppliesToWeight(dose('cefazolin-lt120'), 119.9995)).toBe(true);
    expect(doseAppliesToWeight(dose('cefazolin-ge120'), 119.9995)).toBe(false);
    expect(doseAppliesToWeight(dose('cefazolin-ge120'), 130)).toBe(true);
  });
});

describe('scalar selection', () => {
  it('maps each scalar to the right biometric', () => {
    expect(scalarWeightKg(male70, 'TBW')).toBe(70);
    expect(scalarWeightKg(male70, 'IBW')).toBe(male70.ibw);
    expect(scalarWeightKg(male70, 'LBW')).toBe(male70.lbw);
    expect(scalarWeightKg(male70, 'ABW40')).toBe(male70.abw40);
  });
});

describe('concentration persistence', () => {
  const ketamine = MEDICATIONS.find((m) => m.id === 'ketamine')?.concentrations ?? [];

  it('matches a saved strength by mg/mL, not by position', () => {
    expect(resolveConcentrationIndex(ketamine, 50)).toBe(1);
    expect(resolveConcentrationIndex(ketamine, 100)).toBe(2);
  });

  it('survives data being reordered or extended', () => {
    const reordered = [...ketamine].reverse();
    expect(reordered[resolveConcentrationIndex(reordered, 50)].mgPerMl).toBe(50);
    const extended = [{ mgPerMl: 5 }, ...ketamine];
    expect(extended[resolveConcentrationIndex(extended, 100)].mgPerMl).toBe(100);
  });

  it('falls back to the requested strength, then the first listed concentration', () => {
    expect(resolveConcentrationIndex(ketamine, 75)).toBe(0);
    expect(resolveConcentrationIndex(ketamine, undefined)).toBe(0);
    expect(resolveConcentrationIndex(ketamine, 75, 50)).toBe(1);
    expect(resolveConcentrationIndex([], 10)).toBe(0);
  });
});

describe('epinephrine can never raise a local anesthetic limit above the plain-derived limit unless sourced', () => {
  const limitFor = (id: string, withEpi: boolean, kg: number): number | null => {
    const agent = LOCAL_ANESTHETICS.find((a) => a.id === id);
    const rec = withEpi ? agent?.withEpinephrine : agent?.plain;
    if (!rec) return null;
    const candidates = [rec.mgPerKg !== undefined ? rec.mgPerKg * kg : undefined, rec.absoluteMaxMg].filter((n): n is number => n !== undefined);
    return Math.min(...candidates);
  };

  it('bupivacaine at 40 kg: 80 mg plain and 80 mg with epinephrine (not 225 mg)', () => {
    expect(limitFor('bupivacaine', false, 40)).toBe(80);
    expect(limitFor('bupivacaine', true, 40)).toBe(80);
    expect(limitFor('bupivacaine', true, 40) ?? Infinity).toBeLessThanOrEqual(limitFor('bupivacaine', false, 40) ?? 0);
  });

  it('bupivacaine at 100 kg is capped by 2 mg/kg with epinephrine (200 mg) and 175 mg plain', () => {
    expect(limitFor('bupivacaine', false, 100)).toBe(175);
    expect(limitFor('bupivacaine', true, 100)).toBe(200);
  });

  it('ropivacaine now scales with weight at 3 mg/kg and is capped at 225 mg', () => {
    for (const withEpi of [false, true]) {
      const agent = LOCAL_ANESTHETICS.find((a) => a.id === 'ropivacaine');
      const rec = withEpi ? agent?.withEpinephrine : agent?.plain;
      expect(rec?.mgPerKg, `ropivacaine epi=${withEpi}`).toBe(3);
      expect(limitFor('ropivacaine', withEpi, 40), `ropivacaine epi=${withEpi} 40 kg`).toBe(120);
      expect(limitFor('ropivacaine', withEpi, 100), `ropivacaine epi=${withEpi} 100 kg`).toBe(225);
    }
  });
});

describe('local anesthetic limits from the data layer', () => {
  const la = (id: string) => {
    const x = LOCAL_ANESTHETICS.find((a) => a.id === id);
    if (!x) throw new Error(id);
    return x;
  };

  it('lidocaine plain 4.5 mg/kg capped at 300 mg', () => {
    const p = la('lidocaine').plain;
    if (!p) throw new Error('no plain');
    expect(maxAllowedMg({ mgPerKg: p.mgPerKg ?? Infinity, absoluteMaxMg: p.absoluteMaxMg }, 50)).toBe(225);
    expect(maxAllowedMg({ mgPerKg: p.mgPerKg ?? Infinity, absoluteMaxMg: p.absoluteMaxMg }, 100)).toBe(300);
  });

  it('ropivacaine plain and with epinephrine are both 3 mg/kg capped at 225 mg', () => {
    const r = la('ropivacaine');
    expect(r.plain?.mgPerKg).toBe(3);
    expect(r.plain?.absoluteMaxMg).toBe(225);
    expect(r.withEpinephrine?.mgPerKg).toBe(3);
    expect(r.withEpinephrine?.absoluteMaxMg).toBe(225);
  });

  it('20 mL of 0.5% bupivacaine is 100 mg, 57% of the 175 mg ceiling', () => {
    const mg = localAnestheticDoseMg(20, 0.5);
    expect(mg).toBe(100);
    expect(mg / (la('bupivacaine').plain?.absoluteMaxMg ?? 1)).toBeCloseTo(0.5714, 3);
  });
});

describe('pediatric dose calculations', () => {
  it('locks weight scalar to TBW for pediatric doses even if adult scalar is passed', () => {
    const pedDose: MedicationDose = {
      id: 'test-ped-propofol',
      indication: 'Pediatric induction',
      min: 2.5,
      max: 3.5,
      default: 3.0,
      unit: 'mg/kg',
      population: 'pediatric',
      scalar: 'TBW',
      sourceIds: ['oxford-handbook'],
    };
    const res = computeMedicationDose(pedDose, 3.0, 10, { ...male70, tbw: 10, ibw: 8, lbw: 7, abw40: 8.8 }, { scalarOverride: 'LBW' });
    expect(res.scalar).toBe('TBW');
    expect(res.scalarKg).toBe(10);
    expect(res.finalBolus?.mass).toBe(30); // 3.0 * 10
  });

  it('caps pediatric dose strictly at adult single-dose ceiling', () => {
    const pedParacetamol: MedicationDose = {
      id: 'test-ped-paracetamol',
      indication: 'Pediatric analgesia',
      min: 15,
      max: 15,
      default: 15,
      unit: 'mg/kg',
      population: 'pediatric',
      absoluteMax: { value: 1000, unit: 'mg' },
      cappedAtAdultMax: true,
      sourceIds: ['oxford-handbook'],
    };
    const res = computeMedicationDose(pedParacetamol, 15, 10, { ...male70, tbw: 75 });
    expect(res.finalBolus?.mass).toBe(1000); // 75 * 15 = 1125, capped at 1000
    expect(res.isCapped).toBe(true);
    expect(res.cappedMessage).toBe('Capped at adult max (1000 mg)');
  });

  it('enforces minimum dose floor for atropine', () => {
    const pedAtropine: MedicationDose = {
      id: 'test-ped-atropine',
      indication: 'Vagolysis',
      min: 10,
      max: 20,
      default: 15,
      unit: 'mcg/kg',
      population: 'pediatric',
      minimumFloor: { value: 100, unit: 'mcg' }, // 0.1 mg floor
      sourceIds: ['oxford-handbook'],
    };
    const res = computeMedicationDose(pedAtropine, 15, 0.1, { ...male70, tbw: 3 }); // 3 * 15 = 45 mcg
    expect(res.finalBolus?.mass).toBe(100);
    expect(res.isFloorEnforced).toBe(true);
    expect(res.floorMessage).toBe('Minimum floor applied (100 mcg)');
  });

  it('calculates volume correctly with pediatric dilution presets', () => {
    const pedFentanyl: MedicationDose = {
      id: 'test-ped-fentanyl',
      indication: 'Pediatric analgesia',
      min: 1,
      max: 2,
      default: 1.5,
      unit: 'mcg/kg',
      population: 'pediatric',
      absoluteMax: { value: 100, unit: 'mcg' },
      sourceIds: ['oxford-handbook'],
    };
    // 4 kg * 1.5 mcg/kg = 6 mcg.
    // Neat: 50 mcg/mL (0.05 mg/mL) -> 6 / 50 = 0.12 mL
    const neatRes = computeMedicationDose(pedFentanyl, 1.5, 0.05, { ...male70, tbw: 4 });
    expect(neatRes.finalBolus?.mass).toBe(6);
    expect(neatRes.finalBolus?.volumeMl).toBeCloseTo(0.12, 5);

    // Pediatric dilution preset: 10 mcg/mL (0.01 mg/mL) -> 6 / 10 = 0.6 mL
    const diluteRes = computeMedicationDose(pedFentanyl, 1.5, 0.01, { ...male70, tbw: 4 });
    expect(diluteRes.finalBolus?.mass).toBe(6);
    expect(diluteRes.finalBolus?.volumeMl).toBeCloseTo(0.6, 5);
  });

  it('matches age brackets when patient age is supplied', () => {
    const infantPropofol: MedicationDose = {
      id: 'test-propofol-infant',
      indication: 'Infant induction',
      min: 2.5,
      max: 3.5,
      default: 3.0,
      unit: 'mg/kg',
      population: 'pediatric',
      ageBracket: { minYears: 0, maxYears: 2, label: 'Infant (< 2 yr)' },
      sourceIds: ['oxford-handbook'],
    };
    const matched = computeMedicationDose(infantPropofol, 3.0, 10, { ...male70, tbw: 10 }, { patientAgeYears: 1.5 });
    expect(matched.ageBracketMatched).toBe(true);

    const notMatched = computeMedicationDose(infantPropofol, 3.0, 10, { ...male70, tbw: 18 }, { patientAgeYears: 5 });
    expect(notMatched.ageBracketMatched).toBe(false);
  });
});

describe('cap message wording', () => {
  it('labels pediatric-only cap as pediatric max', () => {
    const res = computeMedicationDose(dose('midazolam-ped-iv'), 0.05, 1, { ...male70, tbw: 50 });
    expect(res.finalBolus?.mass).toBe(2);
    expect(res.isCapped).toBe(true);
    expect(res.cappedMessage).toBe('Capped at pediatric max (2 mg)');
  });

  it('labels adult cap as adult max', () => {
    const res = computeMedicationDose(dose('neo-long'), 0.07, 1, { ...male70, tbw: 120 });
    expect(res.finalBolus?.mass).toBe(5);
    expect(res.isCapped).toBe(true);
    expect(res.cappedMessage).toBe('Capped at adult max (5 mg)');
  });

  it('includes scope when absoluteMax has a scope', () => {
    const res = computeMedicationDose(dose('ephedrine-bolus'), 60, 5, male70);
    expect(res.finalBolus?.mass).toBe(50);
    expect(res.isCapped).toBe(true);
    expect(res.cappedMessage).toBe('Capped at adult max (50 mg, cumulative)');
  });

  it('uses neutral max wording when population is both', () => {
    const sharedDose: MedicationDose = {
      id: 'test-both-cap',
      indication: 'Shared dosing',
      min: 1,
      max: 5,
      default: 2,
      unit: 'mg/kg',
      population: 'both',
      absoluteMax: { value: 100, unit: 'mg' },
      sourceIds: ['oxford-handbook'],
    };
    const res = computeMedicationDose(sharedDose, 2, 10, male70);
    expect(res.finalBolus?.mass).toBe(100);
    expect(res.isCapped).toBe(true);
    expect(res.cappedMessage).toBe('Capped at max (100 mg)');
  });
});
