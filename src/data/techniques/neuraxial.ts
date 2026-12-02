import type { TechniqueRecord } from './types';

export const NEURAXIAL_TECHNIQUE: TechniqueRecord = {
  id: 'neuraxial',
  title: 'Neuraxial',
  phases: [
    {
      id: 'prepare',
      title: 'Prepare',
      steps: [
        {
          id: 'neuraxial-prepare-1',
          text: 'Establish wide-bore IV access, place standard monitors, and have airway and resuscitation equipment and drugs drawn up before positioning.',
          critical: true,
          population: 'adult',
          sourceIds: ['fundamentals-4e', 'hadzic-2e'],
        },
        {
          id: 'neuraxial-prepare-2',
          text: 'Don cap, mask, and sterile gloves, prep skin with alcohol-based chlorhexidine (e.g. 0.5% chlorhexidine), and inspect Tuohy needle, LOR syringe, catheter, and filter.',
          population: 'adult',
          sourceIds: ['hadzic-2e', 'fundamentals-4e'],
        },
        {
          id: 'neuraxial-prepare-3',
          text: "Position sitting or maximally flexed lateral and palpate Tuffier's line (iliac crests -> L4 / L4–L5) to puncture below the adult conus medullaris (typically L1, occasionally L2).",
          population: 'adult',
          sourceIds: ['fundamentals-4e', 'hadzic-2e'],
        },
        {
          id: 'neuraxial-prepare-4',
          text: 'Account for lower neonatal anatomy: at birth the spinal cord ends at L3 and the dural sac at S3–S4, ascending to adult levels (L1 and S1) by 1 year of age.',
          critical: true,
          population: 'pediatric',
          sourceIds: ['miller-6e', 'hadzic-2e'],
        },
        {
          id: 'neuraxial-prepare-5',
          text: 'Plan sedation state (caudal usually after GA induction; spinal awake, sedated, or anesthetized) and avoid extreme neck flexion in awake infants to prevent airway obstruction.',
          critical: true,
          population: 'pediatric',
          sourceIds: ['miller-6e', 'oxford-handbook', 'hadzic-2e'],
        },
      ],
    },
    {
      id: 'perform',
      title: 'Perform',
      steps: [
        {
          id: 'neuraxial-perform-1',
          text: 'Raise a 1% lidocaine skin wheal (2–3 mL subcutaneously) and insert the spinal introducer midline at a 10°–15° cephalad angle (L3–L4 or L4–L5) with tripod hand stabilization.',
          population: 'adult',
          sourceIds: ['fundamentals-4e', 'hadzic-2e', 'miller-6e'],
        },
        {
          id: 'neuraxial-perform-2',
          text: 'Confirm free clear CSF flow, aspirate ~0.2 mL CSF to confirm placement, inject local anesthetic slowly (0.2 to <0.5 mL/s), and re-aspirate to confirm subarachnoid position.',
          critical: true,
          population: 'adult',
          sourceIds: ['miller-6e', 'hadzic-2e', 'clinical-cases-anesth'],
        },
        {
          id: 'neuraxial-perform-3',
          text: 'For epidural placement, identify space using loss of resistance to saline (2–3 mL; avoid injecting air) and leave 3.5–5 cm of catheter in the space (max 5–6 cm; 2–3 cm for short cases).',
          population: 'adult',
          sourceIds: ['hadzic-2e', 'oxford-handbook', 'fundamentals-4e'],
        },
        {
          id: 'neuraxial-perform-4',
          text: 'Give epidural test dose: 3 mL of 1.5% lidocaine (45 mg) with 15 mcg epinephrine; positive IV = HR rise >=20% (or 10–25 bpm) within 1 min (or SBP rise >20 mmHg on beta-blockers); positive IT = significant motor block within 5 min.',
          critical: true,
          population: 'adult',
          sourceIds: ['hadzic-2e', 'miller-6e'],
        },
        {
          id: 'neuraxial-perform-5',
          text: 'Perform neonatal and young infant lumbar puncture strictly at L4–L5 or L5–S1 (below the conus medullaris) to avoid spinal cord trauma.',
          critical: true,
          population: 'pediatric',
          sourceIds: ['hadzic-2e', 'miller-6e'],
        },
        {
          id: 'neuraxial-perform-6',
          text: 'For pediatric caudal block, insert a 20–22G needle or cannula at 60°–70° through the sacrococcygeal ligament ("pop"), lower to 20°–30°, advance only 2–4 mm, and aspirate for blood or CSF.',
          critical: true,
          population: 'pediatric',
          sourceIds: ['hadzic-2e', 'oxford-handbook'],
        },
      ],
    },
    {
      id: 'monitor',
      title: 'Monitor',
      steps: [
        {
          id: 'neuraxial-monitor-1',
          text: 'Monitor ECG, SpO2, heart rate, and NIBP at 1-minute intervals initially after spinal block, or every 5 minutes for at least 20 minutes after every epidural bolus as the block develops over 15–20 minutes.',
          critical: true,
          population: 'adult',
          sourceIds: ['hadzic-2e', 'oxford-handbook', 'fundamentals-4e'],
        },
        {
          id: 'neuraxial-monitor-2',
          text: 'Assess motor block (leg movement) and dermatomal sensory level using cold, pinprick, or light touch until block height stabilizes for surgery.',
          population: 'adult',
          sourceIds: ['hadzic-2e', 'fundamentals-4e'],
        },
        {
          id: 'neuraxial-monitor-3',
          text: 'Expect hemodynamic stability in children <5–8 years; acute hypotension or bradycardia is abnormal and must immediately raise suspicion for total spinal or intravascular injection (LAST).',
          critical: true,
          population: 'pediatric',
          sourceIds: ['miller-6e', 'hadzic-2e'],
        },
        {
          id: 'neuraxial-monitor-4',
          text: 'In awake infants, assess sensory block height by response to cold, pinprick, or lack of response to surgical skin pinch.',
          population: 'pediatric',
          sourceIds: ['hadzic-2e'],
        },
        {
          id: 'neuraxial-monitor-5',
          text: 'Provide continuous apnea monitoring (pulse oximetry and impedance pneumography) for at least 12–24 hours postoperatively in former preterm infants (<50–60 weeks postconceptual age).',
          critical: true,
          population: 'pediatric',
          sourceIds: ['miller-6e', 'clinical-cases-anesth'],
        },
      ],
    },
    {
      id: 'complications',
      title: 'Complications',
      steps: [
        {
          id: 'neuraxial-complications-1',
          text: 'Hypotension / bradycardia: stop epidural infusion, give IV crystalloid bolus (10 mL/kg), elevate legs / Trendelenburg (left uterine displacement after 18–20 weeks gestation), give vasopressor (ephedrine 3–6 or 5–10 mg IV; phenylephrine 25–50 or 40–100 mcg IV), and atropine 0.4–0.5 mg IV for bradycardia.',
          critical: true,
          population: 'adult',
          sourceIds: ['hadzic-2e', 'fundamentals-4e', 'miller-6e', 'clinical-cases-anesth'],
        },
        {
          id: 'neuraxial-complications-2',
          text: 'Pediatric bradycardia / hypotension: treat hypoxia first with 100% O2 ventilation (start external cardiac compression if neonatal/infant HR <60 bpm); atropine 0.02 mg/kg IV (max 0.6 mg) if needed, and rule out total spinal or LAST.',
          critical: true,
          population: 'pediatric',
          sourceIds: ['oxford-handbook', 'miller-6e', 'hadzic-2e'],
        },
        {
          id: 'neuraxial-complications-3',
          text: 'High or total spinal: immediately support airway and ventilate with 100% O2 (intubate if indicated — full epidural dose in CSF may need 1–2 h ventilation), give IV fluids and escalating vasopressors/epinephrine; avoid reverse Trendelenburg.',
          critical: true,
          population: 'both',
          sourceIds: ['hadzic-2e', 'miller-6e'],
        },
        {
          id: 'neuraxial-complications-4',
          text: 'LAST: stop injection, call for 20% lipid emulsion, ventilate with 100% O2, treat seizures with benzodiazepines (avoid propofol if unstable), give 20% lipid 1.5 mL/kg IV over 1 min then 15 mL/kg/h (up to 2 repeat boluses every 5 min, double to 30 mL/kg/h if persistent, max 12 mL/kg); limit epinephrine boluses to <1 mcg/kg.',
          critical: true,
          population: 'both',
          sourceIds: ['fundamentals-4e', 'hadzic-2e', 'oxford-handbook', 'asra-last-2020'],
        },
        {
          id: 'neuraxial-complications-5',
          text: 'PDPH: start oral hydration and simple analgesia; if incapacitating and no contraindications (infection, pyrexia, coagulopathy, refusal), perform aseptic epidural blood patch with 15–20 mL (up to 25 mL) autologous blood in adults or 0.3 mL/kg in children.',
          population: 'both',
          sourceIds: ['fundamentals-4e', 'hadzic-2e', 'miller-6e', 'clinical-cases-anesth'],
        },
      ],
    },
  ],
  timers: [
    { id: 'neuraxial-onset', label: 'Block onset timer', alertOptions: [120, 300] },
    { id: 'neuraxial-bp', label: 'BP check reminder', alertOptions: [120, 180, 300] },
  ],
  sourceIds: ['hadzic-2e', 'miller-6e', 'oxford-handbook', 'fundamentals-4e', 'clinical-cases-anesth', 'asra-last-2020'],
};
