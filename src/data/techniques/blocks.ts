import type { TechniqueRecord } from './types';

export const BLOCK_TECHNIQUE: TechniqueRecord = {
  id: 'block',
  title: 'Nerve block',
  phases: [
    {
      id: 'prepare',
      title: 'Prepare',
      steps: [
        {
          id: 'block-prepare-1',
          text: 'Document preoperative neurologic deficits and comorbidities, obtain informed consent (plus assent in cognitively capable children), establish IV access, apply standard monitors, and ensure resuscitation equipment and 20% lipid emulsion are immediately available.',
          critical: true,
          population: 'both',
          sourceIds: ['hadzic-2e', 'miller-6e'],
        },
        {
          id: 'block-prepare-2',
          text: 'Perform pediatric peripheral nerve blocks under deep sedation or after general anesthesia induction (supported by ADARPEF safety data) to prevent sudden movement.',
          population: 'pediatric',
          sourceIds: ['hadzic-2e'],
        },
        {
          id: 'block-prepare-3',
          text: 'Align operator hands, block site, and ultrasound screen in one line of sight, perform a pre-block scout scan with color Doppler to map vessels, and use alcohol-based skin prep, sterile gloves, and a sterile probe cover.',
          population: 'both',
          sourceIds: ['regional-us-notebook', 'hadzic-2e'],
        },
      ],
    },
    {
      id: 'perform',
      title: 'Perform',
      steps: [
        {
          id: 'block-perform-1',
          text: 'Stop before you block: pause immediately before needle insertion to verify patient identity, consent, surgical site marking, block type, and side with an assistant.',
          critical: true,
          population: 'both',
          sourceIds: ['hadzic-2e'],
        },
        {
          id: 'block-perform-2',
          text: 'Keep the needle tip continuously visualized on ultrasound (never advance if tip is not localized) and confirm position with a small hydrolocation test injection (<=0.5 mL) showing clear fluid spread.',
          critical: true,
          population: 'both',
          sourceIds: ['hadzic-2e', 'regional-us-notebook'],
        },
        {
          id: 'block-perform-3',
          text: 'Aspirate before injecting and between small increments (3–5 mL in adults, 0.5–2 mL in small children), inject slowly (10–15 mL/min), and visualize injectate spread continuously to exclude intravascular injection.',
          critical: true,
          population: 'both',
          sourceIds: ['miller-6e', 'hadzic-2e', 'regional-us-notebook'],
        },
        {
          id: 'block-perform-4',
          text: 'Stop injecting immediately and reposition if opening injection pressure exceeds 15 psi, unusual resistance occurs, the nerve expands on ultrasound, or the patient reports sharp pain or severe paresthesia.',
          critical: true,
          population: 'both',
          sourceIds: ['hadzic-2e', 'miller-6e', 'regional-us-notebook'],
        },
      ],
    },
    {
      id: 'monitor',
      title: 'Monitor',
      steps: [
        {
          id: 'block-monitor-1',
          text: 'Maintain continuous direct observation and standard monitoring for at least 30 minutes after block completion to detect early or delayed local anesthetic systemic toxicity.',
          critical: true,
          population: 'both',
          sourceIds: ['clinical-cases-anesth', 'hadzic-2e'],
        },
        {
          id: 'block-monitor-2',
          text: 'Assess sensory and motor block onset every 5–10 minutes until surgical anesthesia or expected analgesic distribution is established.',
          population: 'adult',
          sourceIds: ['hadzic-2e'],
        },
        {
          id: 'block-monitor-3',
          text: 'Protect the insensate extremity from pressure injury, burns, and falls (sling, heel padding, or knee immobilizer for femoral blocks) until full sensorimotor recovery.',
          population: 'both',
          sourceIds: ['hadzic-2e'],
        },
      ],
    },
    {
      id: 'complications',
      title: 'Complications',
      steps: [
        {
          id: 'block-complications-1',
          text: 'LAST: stop injecting immediately, call for help and 20% lipid emulsion, maintain airway and ventilate with 100% O2, control seizures, and open the LAST crisis screen (button below) for lipid rescue dosing.',
          critical: true,
          population: 'both',
          sourceIds: ['oxford-handbook', 'hadzic-2e', 'asra-last-2020'],
        },
        {
          id: 'block-complications-2',
          text: 'Pneumothorax (periclavicular/thoracic blocks; may present up to 24 h later): give 100% O2, assess with lung ultrasound or upright chest radiograph, and perform immediate decompression if tension physiology develops.',
          critical: true,
          population: 'both',
          sourceIds: ['miller-6e'],
        },
        {
          id: 'block-complications-3',
          text: 'Arterial puncture: withdraw needle immediately, apply firm continuous manual compression for at least 5 minutes, and monitor distal perfusion and hematoma formation.',
          population: 'both',
          sourceIds: ['oxford-handbook', 'hadzic-2e'],
        },
        {
          id: 'block-complications-4',
          text: 'Suspected nerve injury: halt injection immediately on severe paresthesia or pain and withdraw slightly; for persistent postoperative deficits, document distribution and obtain neurology consultation (EMG/nerve conduction studies/MRI).',
          population: 'both',
          sourceIds: ['hadzic-2e', 'oxford-handbook'],
        },
      ],
    },
  ],
  timers: [{ id: 'block-onset', label: 'Block onset timer', alertOptions: [300, 600] }],
  sourceIds: ['hadzic-2e', 'miller-6e', 'oxford-handbook', 'clinical-cases-anesth', 'asra-last-2020', 'regional-us-notebook'],
};
