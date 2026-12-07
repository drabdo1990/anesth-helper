import { describe, expect, it } from 'vitest';
import { PERIOP_RULES } from '../../data/periopMeds';
import { isDrugPickable, shownDrugs } from '../calc/periopMeds';

describe('drug picker', () => {
  it('is offered only for classes that list two or more real drugs', () => {
    expect(PERIOP_RULES.filter(isDrugPickable).map((r) => r.id)).toEqual(['sglt2i', 'doac', 'asra-ufh', 'asra-doac', 'asra-antiplatelet']);
  });

  it('keys picks by class, so apixaban in one DOAC class does not pick it in the other', () => {
    const [label, asra] = ['doac', 'asra-doac'].map((id) => PERIOP_RULES.find((r) => r.id === id)!);
    const picked = { 'doac:apixaban': true };
    expect(shownDrugs(label, picked).map((d) => d.id)).toEqual(['apixaban']);
    expect(shownDrugs(asra, picked)).toEqual([]);
  });
});
