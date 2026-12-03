import type { TechniqueId, TechniqueRecord } from './types';
import { NEURAXIAL_TECHNIQUE } from './neuraxial';
import { BLOCK_TECHNIQUE } from './blocks';
import { SEDATION_TECHNIQUE } from './sedation';
import { TIVA_TECHNIQUE } from './tiva';

export { NEURAXIAL_TECHNIQUE, BLOCK_TECHNIQUE, SEDATION_TECHNIQUE, TIVA_TECHNIQUE };

export const TECHNIQUES: Record<TechniqueId, TechniqueRecord> = {
  neuraxial: NEURAXIAL_TECHNIQUE,
  block: BLOCK_TECHNIQUE,
  sedation: SEDATION_TECHNIQUE,
  tiva: TIVA_TECHNIQUE,
};
