import React from 'react';
import type { Population, TechniqueId } from '../../data/techniques/types';
import { TECHNIQUES } from '../../data/techniques';
import { TechniqueWorkflow } from './TechniqueWorkflow';
import { NeuraxialPanel } from './NeuraxialPanel';
import { BlockPanel } from './BlockPanel';

const PANELS: Record<TechniqueId, (p: Population) => React.ReactNode> = {
  neuraxial: (population) => <NeuraxialPanel population={population} />,
  block: (population) => <BlockPanel population={population} />,
  sedation: () => null,
  tiva: () => null,
};

export const TechniqueView: React.FC<{ id: TechniqueId }> = ({ id }) => (
  <TechniqueWorkflow technique={TECHNIQUES[id]} panel={(population) => PANELS[id](population)} />
);
