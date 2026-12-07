import { CARDIAC_RULES } from '../../data/periopCardiac';
import type { PeriopDrug, PeriopMedRule, PeriopTiming } from '../../data/periopMeds';

export const medDrugKey = (ruleId: string, drugId: string): string => `${ruleId}:${drugId}`;

/** A class offers a drug picker when it lists two or more drugs. The cardiac cards' entries are guideline texts, not drugs. */
export const isDrugPickable = (rule: PeriopMedRule): boolean => rule.drugs.length >= 2 && !CARDIAC_RULES.includes(rule);

/** A pickable class shows only the drugs picked for this patient; any other class shows all of its entries. */
export const shownDrugs = (rule: PeriopMedRule, picked: Record<string, boolean>): PeriopDrug[] =>
  isDrugPickable(rule) ? rule.drugs.filter((d) => picked[medDrugKey(rule.id, d.id)]) : rule.drugs;

/** 'always': no CrCl condition, shown to everyone. 'unknown': conditional, but no CrCl yet, so the line stays visible. */
export type TimingMatch = 'yes' | 'no' | 'unknown' | 'always';

export interface MatchedTiming {
  timing: PeriopTiming;
  match: TimingMatch;
}

/**
 * Marks which label timing fits the patient's creatinine clearance (mL/min, unrounded).
 * Nothing is ever removed: without a CrCl every conditional line stays visible, so the longer interval is never hidden.
 */
export const matchTimings = (drug: PeriopDrug, crclMlPerMin: number | null): MatchedTiming[] =>
  drug.timings.map((timing) => {
    if (timing.crclMin === undefined && timing.crclBelow === undefined) return { timing, match: 'always' };
    if (crclMlPerMin === null) return { timing, match: 'unknown' };
    const fits =
      (timing.crclMin === undefined || crclMlPerMin >= timing.crclMin) &&
      (timing.crclBelow === undefined || crclMlPerMin < timing.crclBelow);
    return { timing, match: fits ? 'yes' : 'no' };
  });
