import React from 'react';
import type { Population, TechniqueId } from '../../data/techniques/types';
import { TECHNIQUES } from '../../data/techniques';
import { TechniqueWorkflow } from './TechniqueWorkflow';

const PANELS: Record<TechniqueId, (p: Population) => React.ReactNode> = {
  neuraxial: () => null,
  block: () => null,
  sedation: () => null,
  tiva: () => null,
};

export const TechniqueView: React.FC<{ id: TechniqueId }> = ({ id }) => (
  <TechniqueWorkflow technique={TECHNIQUES[id]} panel={(population) => PANELS[id](population)} />
);
