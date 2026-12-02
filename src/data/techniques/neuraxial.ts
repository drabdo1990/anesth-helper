import type { TechniqueRecord } from './types';

export const NEURAXIAL_TECHNIQUE: TechniqueRecord = {
  id: 'neuraxial',
  title: 'Neuraxial',
  phases: [
    { id: 'prepare', title: 'Prepare', steps: [] },
    { id: 'perform', title: 'Perform', steps: [] },
    { id: 'monitor', title: 'Monitor', steps: [] },
    { id: 'complications', title: 'Complications', steps: [] },
  ],
  timers: [],
  sourceIds: [],
};
