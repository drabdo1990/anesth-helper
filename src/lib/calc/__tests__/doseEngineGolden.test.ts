import { describe, expect, it } from 'vitest';
import { MEDICATIONS } from '../../../data/medications';
import { computeBiometrics } from '../biometrics';
import { computeMedicationDose } from '../medication';

const TEST_WEIGHTS = [4, 20, 50, 70, 120];
const TEST_AGES = [0.5, 5, 14, 40];

describe('unified dose engine golden invariants across MEDICATIONS', () => {
  it('computes expected scalar, raw vs capped/floored mass, volume, and age bracket for every bolus dose', () => {
    const failures: string[] = [];

    for (const med of MEDICATIONS) {
      const conc = med.concentrations[0].mgPerMl;
      for (const dose of med.doses) {
        if (dose.unit === 'mcg/kg/min' || dose.unit === 'mcg/min') continue;
        const points = [dose.min, dose.default, dose.max].filter((v): v is number => v !== undefined);
        const doseValues = points.length > 0 ? [...new Set(points)] : [0];
        const isPerKg = dose.unit === 'mg/kg' || dose.unit === 'mcg/kg';
        const isMcg = dose.unit === 'mcg' || dose.unit === 'mcg/kg';

        for (const tbwKg of TEST_WEIGHTS) {
          const bioRes = computeBiometrics({ tbwKg, heightCm: 170, sex: 'male' });
          const bio = bioRes.ok
            ? bioRes.value
            : { tbw: tbwKg, bmi: 0, pbw: 0, ibw: tbwKg, abw40: tbwKg, lbw: tbwKg };

          for (const ageYears of TEST_AGES) {
            for (const val of doseValues) {
              const res = computeMedicationDose(dose, val, conc, bio, { patientAgeYears: ageYears });
              const expectedScalar = !isPerKg
                ? undefined
                : dose.population === 'pediatric'
                  ? 'TBW'
                  : (dose.scalar ?? 'TBW');
              const expectedWeight = expectedScalar ? bio[expectedScalar.toLowerCase() as 'tbw' | 'ibw' | 'lbw' | 'abw40'] : tbwKg;
              const rawMass = isPerKg ? val * expectedWeight : val;
              let expectedMass = rawMass;
              let expectedCap = false;
              if (dose.absoluteMax) {
                const capInUnit =
                  dose.absoluteMax.unit === 'mg' && isMcg
                    ? dose.absoluteMax.value * 1000
                    : dose.absoluteMax.unit === 'mcg' && !isMcg
                      ? dose.absoluteMax.value / 1000
                      : dose.absoluteMax.value;
                if (rawMass > capInUnit + 1e-9) {
                  expectedMass = capInUnit;
                  expectedCap = true;
                }
              }
              let expectedFloor = false;
              if (dose.minimumFloor) {
                const floorInUnit =
                  dose.minimumFloor.unit === 'mg' && isMcg
                    ? dose.minimumFloor.value * 1000
                    : dose.minimumFloor.unit === 'mcg' && !isMcg
                      ? dose.minimumFloor.value / 1000
                      : dose.minimumFloor.value;
                if (expectedMass < floorInUnit - 1e-9) {
                  expectedMass = floorInUnit;
                  expectedFloor = true;
                }
              }
              const expectedVol = (isMcg ? expectedMass / 1000 : expectedMass) / conc;

              const tag = `${med.id}/${dose.id} w=${tbwKg} age=${ageYears} val=${val}`;
              if (res.scalar !== expectedScalar) failures.push(`${tag}: scalar ${res.scalar} != ${expectedScalar}`);
              if (Math.abs((res.finalBolus?.mass ?? 0) - expectedMass) > 1e-9) {
                failures.push(`${tag}: mass ${res.finalBolus?.mass} != ${expectedMass}`);
              }
              if (Math.abs((res.finalBolus?.volumeMl ?? 0) - expectedVol) > 1e-9) {
                failures.push(`${tag}: vol ${res.finalBolus?.volumeMl} != ${expectedVol}`);
              }
              if (res.isCapped !== expectedCap) failures.push(`${tag}: isCapped ${res.isCapped} != ${expectedCap}`);
              if (res.isFloorEnforced !== expectedFloor) {
                failures.push(`${tag}: isFloorEnforced ${res.isFloorEnforced} != ${expectedFloor}`);
              }
            }
          }
        }
      }
    }

    expect(failures).toEqual([]);
  });
});
