import type { TechniqueRecord } from './types';

export const TIVA_TECHNIQUE: TechniqueRecord = {
  id: 'tiva',
  title: 'TIVA',
  phases: [
    { id: 'prepare', title: 'Prepare', steps: [] },
    { id: 'perform', title: 'Perform', steps: [] },
    { id: 'monitor', title: 'Monitor', steps: [] },
    { id: 'complications', title: 'Complications', steps: [] },
  ],
  timers: [],
  sourceIds: [],
};
