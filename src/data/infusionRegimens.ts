// Cited sedation / MAC (and later TIVA) continuous infusion regimens and ASA sedation depth definitions.
// Transcribed via the project NotebookLM notebook (Miller 6e, Oxford Handbook 5e, Fundamentals 4e, Hadzic 2e, Clinical Cases 4e).
// See docs/superpowers/sourcing/2026-12-02-sedation.md.

import type { InfusionRateUnit } from '../lib/calc/infusion';

export interface InfusionRegimen {
  id: string;
  drug: string;
  use: 'sedation' | 'tiva-induction' | 'tiva-maintenance';
  population: 'adult' | 'pediatric';
  unit: InfusionRateUnit;
  range: [number, number];
  defaultRate: number;
  concentrations: { label: string; mgPerMl: number }[];
  note?: string;
  /** Recorded when uploaded sources cite differing ranges; never silently reconciled. */
  discrepancy?: string;
  sourceIds: string[];
}

export interface SedationDepth {
  id: 'minimal' | 'moderate' | 'deep';
  label: string;
  description: string;
  monitoring: string[];
  sourceIds: string[];
}

export const INFUSION_REGIMENS: InfusionRegimen[] = [
  // ---- Sedation / MAC — Adult ----
  {
    id: 'sed-propofol-adult',
    drug: 'Propofol',
    use: 'sedation',
    population: 'adult',
    unit: 'mcg/kg/min',
    range: [25, 75],
    defaultRate: 25,
    concentrations: [
      { label: '10 mg/mL (1%)', mgPerMl: 10 },
      { label: '5 mg/mL (0.5%)', mgPerMl: 5 },
      { label: '20 mg/mL (2%)', mgPerMl: 20 },
    ],
    note: 'Miller 6e Ch. 10 Table 10-3 & Ch. 12 p. 461 (25–75 mcg/kg/min for sedation during regional/topical anesthesia).',
    discrepancy: 'Miller Ch. 12 Table 12-6 cites 10–50 mcg/kg/min; Oxford Handbook Table 42.2 cites 0–3 mg/kg/h.',
    sourceIds: ['miller-6e', 'oxford-handbook', 'fundamentals-4e'],
  },
  {
    id: 'sed-ketamine-adult',
    drug: 'Ketamine',
    use: 'sedation',
    population: 'adult',
    unit: 'mcg/kg/min',
    range: [10, 20],
    defaultRate: 10,
    concentrations: [
      { label: '4 mg/mL (200 mg / 50 mL)', mgPerMl: 4 },
      { label: '10 mg/mL (500 mg / 50 mL)', mgPerMl: 10 },
    ],
    note: 'Miller 6e Ch. 12 Table 12-6 (sedation or analgesia maintenance infusion).',
    discrepancy: 'Stoelting Table 28.1 cites 0.1–0.2 mg/kg/h and Oxford Table 42.2 cites 0.2 mg/kg/h for analgesia.',
    sourceIds: ['miller-6e', 'oxford-handbook', 'fundamentals-4e'],
  },
  {
    id: 'sed-remifentanil-adult',
    drug: 'Remifentanil',
    use: 'sedation',
    population: 'adult',
    unit: 'mcg/kg/min',
    range: [0.025, 0.1],
    defaultRate: 0.025,
    concentrations: [{ label: '50 mcg/mL (2 mg / 40 mL)', mgPerMl: 0.05 }],
    note: 'Initial loading dose is not required for sedation (Miller 6e Table 12-6).',
    discrepancy: 'Miller Ch. 68 cites 0.05–0.15 mcg/kg/min; Ch. 11 cites 0.05–0.25 mcg/kg/min; Clinical Cases Ch. 57 cites 0.02–0.3 mcg/kg/min.',
    sourceIds: ['miller-6e', 'oxford-handbook', 'fundamentals-4e'],
  },

  // ---- Sedation / MAC — Pediatric ----
  {
    id: 'sed-ketamine-peds',
    drug: 'Ketamine',
    use: 'sedation',
    population: 'pediatric',
    unit: 'mg/kg/h',
    range: [0.05, 0.2],
    defaultRate: 0.05,
    concentrations: [{ label: '10 mg/mL', mgPerMl: 10 }],
    note: 'Second-line analgesia/sedation infusion in older children (Hadzic 2e Ch. 45 p. 855).',
    sourceIds: ['hadzic-2e', 'fundamentals-4e'],
  },
];

export const SEDATION_DEPTHS: SedationDepth[] = [
  {
    id: 'minimal',
    label: 'Minimal',
    description:
      'Anxiolysis: patient remains conscious with normal response to verbal stimulation; airway, spontaneous ventilation, and cardiovascular function are unaffected.',
    monitoring: [
      'Continuous pulse oximetry (SpO2)',
      'Continuous ECG display',
      'NIBP at least every 5 minutes',
      'Continual clinical observation of consciousness and ventilation by a dedicated observer',
    ],
    sourceIds: ['oxford-handbook', 'miller-6e', 'hadzic-2e'],
  },
  {
    id: 'moderate',
    label: 'Moderate',
    description:
      'Purposeful response to verbal commands or light tactile stimulation; patient independently maintains a patent airway and adequate spontaneous ventilation; cardiovascular function usually maintained.',
    monitoring: [
      'Continuous pulse oximetry (SpO2) and supplemental oxygen',
      'Continuous capnography (ETCO2) unless precluded by patient, procedure, or equipment',
      'Continuous ECG and NIBP at least every 5 minutes',
      'Dedicated observer monitoring level of consciousness and verbal/tactile responsiveness',
    ],
    sourceIds: ['miller-6e', 'oxford-handbook', 'hadzic-2e', 'clinical-cases-anesth'],
  },
  {
    id: 'deep',
    label: 'Deep',
    description:
      'Purposeful response only to repeated or painful stimulation (not simple withdrawal); airway maneuvers may be required, spontaneous ventilation may be inadequate, and state may inadvertently progress to general anesthesia.',
    monitoring: [
      'Reliable continuous capnography (ETCO2) for breath-by-breath confirmation of airway patency and respiratory drive',
      'Continuous pulse oximetry (SpO2) and routine supplemental oxygen',
      'Continuous ECG and NIBP at least every 5 minutes (more frequently if unstable)',
      'Dedicated observer with emergency airway equipment and pharmacologic antagonists immediately available',
    ],
    sourceIds: ['oxford-handbook', 'miller-6e', 'fundamentals-4e'],
  },
];
