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
  /** Minimum recommended patient age (years) for maintenance infusion, when restricted by sources. */
  minAgeYears?: number;
  minAgeNote?: string;
  minAgeMissingNote?: string;
  minAgeSourceIds?: string[];
  pedsCaution?: { title: string; body: string; sourceIds: string[] };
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

  // ---- TIVA — Adult ----
  {
    id: 'tiva-propofol-adult',
    drug: 'Propofol',
    use: 'tiva-maintenance',
    population: 'adult',
    unit: 'mg/kg/h',
    range: [6, 10],
    defaultRate: 6,
    concentrations: [
      { label: '10 mg/mL (1%)', mgPerMl: 10 },
      { label: '5 mg/mL (0.5%)', mgPerMl: 5 },
      { label: '20 mg/mL (2%)', mgPerMl: 20 },
    ],
    note: 'Oxford 5e Ch. 16 Table 16.3 p. 414: manual Bristol scheme runs 10 mg/kg/h for 10 min, 8 mg/kg/h for 10 min, then 6 mg/kg/h for maintenance; Ch. 42 Table 42.2 p. 1214 cites 6–10 mg/kg/h.',
    discrepancy:
      'Miller 6e Ch. 12 Table 12-6 p. 460 and Ch. 10 Table 10-3 p. 321 cite 50–150 mcg/kg/min (equivalent to 3–9 mg/kg/h); Fundamentals 4e Ch. 30 p. 620 cites 4–12 mg/kg/h; Clinical Cases 4e Table 77.2 p. 466 prints 0.5–2.0 mg/kg/min (recorded as printed, not used), while its p. 467 prose prints 0.1–0.2 mg/kg/min, equivalent to 6–12 mg/kg/h.',
    sourceIds: ['oxford-handbook', 'miller-6e', 'fundamentals-4e', 'clinical-cases-anesth'],
  },
  {
    id: 'tiva-remifentanil-adult',
    drug: 'Remifentanil',
    use: 'tiva-maintenance',
    population: 'adult',
    unit: 'mcg/kg/min',
    range: [0.1, 0.4],
    defaultRate: 0.1,
    concentrations: [{ label: '50 mcg/mL (2 mg / 40 mL)', mgPerMl: 0.05 }],
    note: 'Miller 6e Ch. 12 Table 12-6 p. 460 cites 0.1–0.4 mcg/kg/min; Oxford 5e Ch. 16 Table 16.3 p. 414 gives 0.5 mcg/kg/min for 3 min then 0.25 mcg/kg/min for maintenance. The default is the cited low end; the 0.25 mcg/kg/min maintenance step is reachable with the stepper.',
    discrepancy:
      'Miller Ch. 11 Table 11-9 p. 412 and Oxford Ch. 42 Table 42.2 p. 1214 cite 0.1–1.0 mcg/kg/min; Miller Ch. 12 p. 461 cites 0.05–0.4 mcg/kg/min; Fundamentals 4e Ch. 30 p. 645 cites 0.05–2 mcg/kg/min.',
    sourceIds: ['miller-6e', 'oxford-handbook', 'fundamentals-4e'],
  },

  // ---- TIVA — Pediatric ----
  {
    id: 'tiva-propofol-peds',
    drug: 'Propofol',
    use: 'tiva-maintenance',
    population: 'pediatric',
    unit: 'mg/kg/h',
    range: [4, 15],
    defaultRate: 4,
    concentrations: [{ label: '10 mg/mL (1%)', mgPerMl: 10 }],
    note: 'Oxford 5e Ch. 42 Table 42.1 p. 1204 cites 4–15 mg/kg/h and marks maintenance not recommended under 3 years; Pediatric pocket guide p. 3 gives a 15–12–9–6 mg/kg/h step-down (lower every 10 min); OR pediatric text Ch. 3.1 p. 38 cites about 5–15 mg/kg/h. The default is the cited low end; the step-down starts at 15, so the user must move the stepper deliberately to choose that rate.',
    discrepancy:
      'Oxford cites 4–15 mg/kg/h, the OR pediatric text cites 5–15 mg/kg/h, and the pediatric pocket guide starts at 15 and steps down to 6; Oxford also states maintenance is not recommended under 3 years. Ranges are recorded, not reconciled.',
    minAgeYears: 3,
    minAgeNote:
      'Oxford 5e Table 42.1 p. 1204: "NR maintenance <3y" (not recommended). The calculator stays available for the clinician\'s judgment; use the cited range and titrate to effect.',
    minAgeMissingNote: 'Age not entered: propofol maintenance is not recommended under 3 years (Oxford 5e)',
    minAgeSourceIds: ['oxford-handbook'],
    pedsCaution: {
      title: 'Pediatric propofol caution',
      body: 'Prolonged or high-dose propofol infusion can cause propofol infusion syndrome (metabolic acidosis, rhabdomyolysis, hepatomegaly, lipaemia, and cardiac failure). Fundamentals 4e Ch. 30 p. 620: propofol is not suitable for critical-care sedation in children under 16. Oxford 5e Table 42.1 p. 1204: maintenance infusion not recommended under 3 years. During anesthesia the risk is described as exceptionally low (Oxford 5e Ch. 16 p. 418).',
      sourceIds: ['fundamentals-4e', 'oxford-handbook', 'miller-6e'],
    },
    sourceIds: ['oxford-handbook', 'peds-pocket-guide', 'or-peds-anesthesia'],
  },
  {
    id: 'tiva-remifentanil-peds',
    drug: 'Remifentanil',
    use: 'tiva-maintenance',
    population: 'pediatric',
    unit: 'mcg/kg/min',
    range: [0.25, 1],
    defaultRate: 0.25,
    concentrations: [{ label: '50 mcg/mL (2 mg / 40 mL)', mgPerMl: 0.05 }],
    note: 'Pediatric pocket guide p. 3 cites maintenance TIVA 0.25–1 mcg/kg/min; Miller 6e Ch. 60 p. 2378 gives 0.5 mcg/kg/min after a 0.5–1.0 mcg/kg start and notes children need about twice the adult infusion rate. The default is the cited low end; the 0.5 mcg/kg/min starting step is reachable with the stepper.',
    sourceIds: ['peds-pocket-guide', 'miller-6e'],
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

/** Induction for TIVA is a bolus; it is deliberately not modelled as an infusion rate. */
export interface TivaInductionDose {
  id: string;
  drug: string;
  population: 'adult' | 'pediatric';
  doseText: string;
  note?: string;
  discrepancy?: string;
  sourceIds: string[];
}

export const TIVA_INDUCTION_DOSES: TivaInductionDose[] = [
  {
    id: 'tiva-propofol-induction-adult',
    drug: 'Propofol',
    population: 'adult',
    doseText: '1–2 mg/kg IV bolus',
    note: 'Miller 6e Ch. 12 Table 12-6 p. 460 (loading dose 1000–2000 mcg/kg); Oxford 5e Ch. 16 Table 16.3 p. 414 uses a 1 mg/kg induction bolus for the manual scheme.',
    discrepancy:
      'Clinical Cases 4e Table 77.2 p. 466 and Fundamentals 4e Ch. 30 p. 620 cite 2–2.5 mg/kg; Oxford Ch. 42 Table 42.1 p. 1204 cites 2–3 mg/kg.',
    sourceIds: ['miller-6e', 'oxford-handbook', 'clinical-cases-anesth', 'fundamentals-4e'],
  },
  {
    id: 'tiva-remifentanil-induction-adult',
    drug: 'Remifentanil',
    population: 'adult',
    doseText: '0.5–1.0 mcg/kg IV bolus',
    note: 'Miller 6e Ch. 12 Table 12-6 p. 460 loading dose.',
    discrepancy:
      'Miller Ch. 11 Table 11-9 p. 412 cites 1–2 mcg/kg; Fundamentals 4e Ch. 30 p. 645 cites 1 mcg/kg over at least 30 s.',
    sourceIds: ['miller-6e', 'fundamentals-4e'],
  },
  {
    id: 'tiva-propofol-induction-peds',
    drug: 'Propofol',
    population: 'pediatric',
    doseText: '2–4 mg/kg IV bolus',
    note: 'Oxford 5e Ch. 42 Table 42.1 p. 1204.',
    discrepancy:
      'Pediatric pocket guide p. 3 cites 3–6 mg/kg; Oxford Ch. 36 p. 920 cites 3–5 mg/kg; OR pediatric text Ch. 3.1 p. 37 cites about 3–5 mg/kg infused for induction.',
    sourceIds: ['oxford-handbook', 'peds-pocket-guide', 'or-peds-anesthesia'],
  },
  {
    id: 'tiva-remifentanil-induction-peds',
    drug: 'Remifentanil',
    population: 'pediatric',
    doseText: '1–3 mcg/kg with a muscle relaxant; 4 mcg/kg without relaxation (over 6 months)',
    note: 'Pediatric pocket guide p. 3.',
    sourceIds: ['peds-pocket-guide'],
  },
];
