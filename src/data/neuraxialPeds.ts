// Pediatric neuraxial reference regimens (scaled per kg) and surgical target sensory dermatomes.
// Transcribed via the project NotebookLM notebook (Miller 6e, Hadzic 2e, Oxford Handbook, Fundamentals 4e, Clinical Cases).
// Reference only; never applied to a patient automatically. See docs/superpowers/sourcing/2026-12-02-neuraxial.md.

import type { Dermatome, NeuraxialPedsRegimen } from './types';

export interface NeuraxialTargetLevel {
  id: string;
  surgery: string;
  level: Dermatome;
  sourceIds: string[];
}

export const NEURAXIAL_PEDS_REGIMENS: NeuraxialPedsRegimen[] = [
  // ---- Pediatric Spinal ----
  {
    id: 'peds-sp-bupi-0-5kg',
    agent: 'Bupivacaine 0.5% (spinal)',
    anestheticId: 'bupivacaine',
    route: 'spinal',
    concPercent: 0.5,
    mgPerKg: [0.5, 0.5],
    mlPerKg: [0.1, 0.1],
    minKg: 0,
    maxKg: 5,
    ageNote: '0–5 kg (Miller Table 45-10); Oxford Handbook adds 0.06 mL for needle dead space.',
    sourceIds: ['miller-6e', 'oxford-handbook'],
  },
  {
    id: 'peds-sp-bupi-5-15kg',
    agent: 'Bupivacaine 0.5% (spinal)',
    anestheticId: 'bupivacaine',
    route: 'spinal',
    concPercent: 0.5,
    mgPerKg: [0.4, 0.4],
    mlPerKg: [0.08, 0.08],
    minKg: 5,
    maxKg: 15,
    ageNote: '5–15 kg (Miller Table 45-10).',
    sourceIds: ['miller-6e'],
  },
  {
    id: 'peds-sp-bupi-gt15kg',
    agent: 'Bupivacaine 0.5% (spinal)',
    anestheticId: 'bupivacaine',
    route: 'spinal',
    concPercent: 0.5,
    mgPerKg: [0.3, 0.3],
    mlPerKg: [0.06, 0.06],
    minKg: 15,
    ageNote: '>15 kg (Miller Table 45-10).',
    sourceIds: ['miller-6e'],
  },
  {
    id: 'peds-sp-ropi',
    agent: 'Ropivacaine 0.5% (spinal)',
    anestheticId: 'ropivacaine',
    route: 'spinal',
    concPercent: 0.5,
    mgPerKg: [0.5, 1],
    ageNote: 'Infants / small children (Hadzic Table 43-7).',
    sourceIds: ['hadzic-2e'],
  },

  // ---- Pediatric Caudal ----
  {
    id: 'peds-caudal-bupi-sacral',
    agent: 'Bupivacaine 0.25% — caudal sacral (Armitage)',
    anestheticId: 'bupivacaine',
    route: 'caudal',
    concPercent: 0.25,
    mlPerKg: [0.5, 0.5],
    ageNote: 'Sacral level (Armitage). Infants <1 yr: do not exceed 2 mg/kg (0.75 mL/kg of 0.25%).',
    sourceIds: ['oxford-handbook', 'miller-6e'],
  },
  {
    id: 'peds-caudal-bupi-lumbar',
    agent: 'Bupivacaine 0.25% — caudal lumbar (Armitage)',
    anestheticId: 'bupivacaine',
    route: 'caudal',
    concPercent: 0.25,
    mlPerKg: [1, 1],
    ageNote: 'Lumbar level (Armitage); children >1 yr (infants <1 yr max 2 mg/kg / 0.75 mL/kg of 0.25%).',
    sourceIds: ['oxford-handbook', 'miller-6e'],
  },
  {
    id: 'peds-caudal-bupi-thoracolumbar',
    agent: 'Bupivacaine 0.25% (diluted) — caudal thoracolumbar (Armitage)',
    anestheticId: 'bupivacaine',
    route: 'caudal',
    concPercent: 0.25,
    mlPerKg: [1.25, 1.25],
    concentrationVaries: true,
    ageNote: 'Thoracolumbar level: 0.25% diluted with 0.9% NaCl; if volume >20 mL, use 0.19% (3 parts 0.25% + 1 part NS) to minimize motor block.',
    sourceIds: ['oxford-handbook', 'fundamentals-4e'],
  },
  {
    id: 'peds-caudal-bupi-dilute',
    agent: 'Bupivacaine 0.125% — caudal dilute single-shot',
    anestheticId: 'bupivacaine',
    route: 'caudal',
    concPercent: 0.125,
    mlPerKg: [0.5, 1.25],
    maxMl: 20,
    ageNote: 'Children <20 kg: 0.5 mL/kg sacral, 1.0 mL/kg high lumbar (max volume 20 mL), 1.25 mL/kg low thoracic.',
    sourceIds: ['hadzic-2e'],
  },
  {
    id: 'peds-caudal-ropi',
    agent: 'Ropivacaine 0.2% — caudal single-shot',
    anestheticId: 'ropivacaine',
    route: 'caudal',
    concPercent: 0.2,
    mlPerKg: [0.5, 1.25],
    maxMl: 20,
    ageNote: 'Standard 1 mL/kg; children <20 kg: 0.5 mL/kg sacral, 1.0 mL/kg high lumbar, 1.25 mL/kg low thoracic (avoid volumes >20 mL).',
    sourceIds: ['hadzic-2e', 'miller-6e'],
  },

  // ---- Pediatric Epidural ----
  {
    id: 'peds-epi-bupi-lumbar',
    agent: 'Bupivacaine 0.25% — lumbar epidural bolus',
    anestheticId: 'bupivacaine',
    route: 'epidural',
    concPercent: 0.25,
    mlPerKg: [0.75, 0.75],
    ageNote: 'Intraoperative lumbar epidural bolus (Oxford Table 36.15); Hadzic cites 1.0 mg/kg loading bolus.',
    sourceIds: ['oxford-handbook', 'hadzic-2e'],
  },
  {
    id: 'peds-epi-bupi-thoracic',
    agent: 'Bupivacaine 0.25% — thoracic epidural bolus',
    anestheticId: 'bupivacaine',
    route: 'epidural',
    concPercent: 0.25,
    mlPerKg: [0.5, 0.5],
    ageNote: 'Intraoperative thoracic epidural bolus (Oxford Table 36.15).',
    sourceIds: ['oxford-handbook'],
  },
  {
    id: 'peds-epi-ropi',
    agent: 'Ropivacaine 0.2% — epidural loading bolus',
    anestheticId: 'ropivacaine',
    route: 'epidural',
    concPercent: 0.2,
    mgPerKg: [1, 1],
    ageNote: 'Initial bolus to establish epidural block; 0.1% infusion 0.2 mg/kg/h (infants) or 0.4 mg/kg/h (older children), max 48 h.',
    sourceIds: ['hadzic-2e'],
  },
];

export const NEURAXIAL_TARGET_LEVELS: NeuraxialTargetLevel[] = [
  { id: 'target-cesarean', surgery: 'Cesarean delivery', level: 'T4', sourceIds: ['miller-6e', 'clinical-cases-anesth', 'fundamentals-4e'] },
  { id: 'target-upper-abd', surgery: 'Upper abdominal surgery', level: 'T4', sourceIds: ['hadzic-2e'] },
  { id: 'target-int-gyn-uro', surgery: 'Intestinal, gynecologic, and urologic surgery', level: 'T6', sourceIds: ['hadzic-2e'] },
  { id: 'target-turp', surgery: 'TURP (transurethral resection of the prostate)', level: 'T10', sourceIds: ['hadzic-2e', 'miller-6e', 'clinical-cases-anesth'] },
  { id: 'target-vaginal-delivery', surgery: 'Vaginal delivery / labor', level: 'T10', sourceIds: ['hadzic-2e', 'fundamentals-4e'] },
  { id: 'target-hip', surgery: 'Hip surgery / arthroplasty', level: 'T10', sourceIds: ['hadzic-2e'] },
  { id: 'target-lower-ext-orif', surgery: 'Lower extremity ORIF (femur, tibia, ankle, or foot)', level: 'T12', sourceIds: ['hadzic-2e'] },
  { id: 'target-thigh-amp', surgery: 'Thigh surgery and lower leg amputations', level: 'L1', sourceIds: ['hadzic-2e'] },
  { id: 'target-foot-ankle', surgery: 'Foot and ankle surgery', level: 'L2', sourceIds: ['hadzic-2e'] },
  { id: 'target-perineal', surgery: 'Perineal and anal surgery (saddle block, S2–S5)', level: 'S2', sourceIds: ['hadzic-2e'] },
];
