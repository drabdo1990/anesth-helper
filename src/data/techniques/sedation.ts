import type { TechniqueRecord } from './types';

export const SEDATION_TECHNIQUE: TechniqueRecord = {
  id: 'sedation',
  title: 'Sedation / MAC',
  phases: [
    { id: 'prepare', title: 'Prepare', steps: [] },
    { id: 'perform', title: 'Perform', steps: [] },
    { id: 'monitor', title: 'Monitor', steps: [] },
    { id: 'complications', title: 'Complications', steps: [] },
  ],
  timers: [],
  sourceIds: [],
};
