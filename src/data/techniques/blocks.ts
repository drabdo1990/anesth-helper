import type { TechniqueRecord } from './types';

export const BLOCK_TECHNIQUE: TechniqueRecord = {
  id: 'block',
  title: 'Nerve block',
  phases: [
    { id: 'prepare', title: 'Prepare', steps: [] },
    { id: 'perform', title: 'Perform', steps: [] },
    { id: 'monitor', title: 'Monitor', steps: [] },
    { id: 'complications', title: 'Complications', steps: [] },
  ],
  timers: [],
  sourceIds: [],
};
