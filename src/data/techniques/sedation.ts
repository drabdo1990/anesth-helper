import type { TechniqueRecord } from './types';

export const SEDATION_TECHNIQUE: TechniqueRecord = {
  id: 'sedation',
  title: 'Sedation / MAC',
  phases: [
    {
      id: 'prepare',
      title: 'Prepare',
      steps: [
        {
          id: 'sedation-prepare-1',
          text: 'Ensure a designated individual (not performing the procedure) is assigned to monitor consciousness, ventilation, oxygenation, and hemodynamics throughout sedation.',
          critical: true,
          population: 'both',
          sourceIds: ['miller-6e'],
        },
        {
          id: 'sedation-prepare-2',
          text: 'Confirm supplemental oxygen, suction, emergency airway equipment (OPA/NPA, 2nd-generation SGA, intubation gear), and pharmacologic antagonists are immediately available.',
          critical: true,
          population: 'both',
          sourceIds: ['miller-6e', 'oxford-handbook', 'fundamentals-4e'],
        },
        {
          id: 'sedation-prepare-3',
          text: 'Apply standard monitors before starting sedation: pulse oximetry, continuous ECG, NIBP (at least every 5 min), and capnography (plus precordial stethoscope and temperature in children).',
          critical: true,
          population: 'both',
          sourceIds: ['miller-6e', 'hadzic-2e'],
        },
      ],
    },
    {
      id: 'perform',
      title: 'Perform',
      steps: [
        {
          id: 'sedation-perform-1',
          text: 'Provide supplemental oxygen via nasal cannula or mask for moderate and deep sedation, especially when combining benzodiazepines and opioids (higher apnea/hypoxemia risk).',
          critical: true,
          population: 'both',
          sourceIds: ['miller-6e', 'clinical-cases-anesth'],
        },
        {
          id: 'sedation-perform-2',
          text: 'Titrate sedative infusions carefully using the cited regimens in the panel (avoid unmonitored boluses); patients can progress rapidly from light to deep sedation or unconsciousness.',
          population: 'adult',
          sourceIds: ['miller-6e', 'oxford-handbook'],
        },
        {
          id: 'sedation-perform-3',
          text: 'In children, recognize that deep sedation closely approaches uncontrolled general anesthesia; avoid remifentanil without a secured airway and avoid ICU propofol sedation in children under 16 years.',
          critical: true,
          population: 'pediatric',
          sourceIds: ['oxford-handbook', 'miller-6e', 'fundamentals-4e'],
        },
      ],
    },
    {
      id: 'monitor',
      title: 'Monitor',
      steps: [
        {
          id: 'sedation-monitor-1',
          text: 'Monitor continuous capnography (ETCO2) to detect hypoventilation or apnea early before pulse oximetry desaturation occurs.',
          critical: true,
          population: 'both',
          sourceIds: ['hadzic-2e', 'miller-6e'],
        },
        {
          id: 'sedation-monitor-2',
          text: 'Reassess sedation depth, airway patency, and verbal/tactile responsiveness regularly, and record arterial blood pressure at least every 5 minutes (more frequently if unstable).',
          population: 'both',
          sourceIds: ['miller-6e', 'fundamentals-4e'],
        },
        {
          id: 'sedation-monitor-3',
          text: 'In infants and children, avoid neck flexion or extreme hyperextension and maintain continuous SpO2 and airway patency vigilance.',
          critical: true,
          population: 'pediatric',
          sourceIds: ['hadzic-2e', 'oxford-handbook'],
        },
      ],
    },
    {
      id: 'complications',
      title: 'Complications',
      steps: [
        {
          id: 'sedation-complications-1',
          text: 'Airway obstruction: halt stimulation, apply 100% O2, perform jaw thrust/chin lift, insert OPA (unconscious) or NPA (intact gag), apply CPAP (PEEP/CPAP in children), and escalate to SGA or intubation if obstruction persists.',
          critical: true,
          population: 'both',
          sourceIds: ['miller-6e', 'fundamentals-4e', 'oxford-handbook'],
        },
        {
          id: 'sedation-complications-2',
          text: 'Hypoventilation or apnea: stop sedative infusions, stimulate patient, apply 100% O2 with manual bag-valve positive-pressure ventilation, and consider naloxone or flumazenil (see Dosing) or definitive airway.',
          critical: true,
          population: 'both',
          sourceIds: ['oxford-handbook', 'miller-6e'],
        },
        {
          id: 'sedation-complications-3',
          text: 'Hypotension: stop sedative/vasodilator infusions, perform passive leg raise or Trendelenburg positioning, give IV crystalloid bolus, and titrate vasopressors/inotropes (see Dosing).',
          population: 'both',
          sourceIds: ['oxford-handbook'],
        },
        {
          id: 'sedation-complications-4',
          text: 'Pulmonary aspiration: tilt head-down (Trendelenburg), turn head to the side, suction pharynx immediately, secure airway with a cuffed ETT, and do NOT perform bronchial lavage.',
          critical: true,
          population: 'both',
          sourceIds: ['clinical-cases-anesth', 'fundamentals-4e'],
        },
        {
          id: 'sedation-complications-5',
          text: 'After reversal (naloxone or flumazenil; see Dosing): monitor closely for resedation because antagonist half-life is shorter than most opioids and benzodiazepines; note seizure risk with flumazenil in chronic benzodiazepine users.',
          population: 'both',
          sourceIds: ['miller-6e', 'oxford-handbook'],
        },
      ],
    },
  ],
  timers: [{ id: 'sedation-reassess', label: 'Sedation depth reassessment', alertOptions: [300, 600, 900] }],
  sourceIds: ['miller-6e', 'oxford-handbook', 'hadzic-2e', 'fundamentals-4e', 'clinical-cases-anesth'],
};
