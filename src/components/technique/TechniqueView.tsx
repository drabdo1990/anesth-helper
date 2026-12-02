import React from 'react';
import type { TechniqueId } from '../../data/techniques/types';

const TITLE: Record<TechniqueId, string> = { neuraxial: 'Neuraxial', block: 'Nerve block', sedation: 'Sedation / MAC', tiva: 'TIVA' };
export const TechniqueView: React.FC<{ id: TechniqueId }> = ({ id }) => <h2 className="text-lg font-black">{TITLE[id]}</h2>;
