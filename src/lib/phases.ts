import { CHECKLISTS } from '../data/checklists';
import type { ChecklistRecord } from '../data/types';
import type { AnesthesiaType, TechniqueId } from '../data/techniques/types';

export type AppTab = 'preop' | 'plans' | 'intraop' | 'postop' | 'conditions';
export type IntraopView = 'dosing' | 'airway' | 'vent' | 'neuraxial' | 'block' | 'sedation' | 'tiva' | 'lists';

export const VIEW_LABEL: Record<IntraopView, string> = {
  dosing: 'Dosing', airway: 'Airway', vent: 'Vent', neuraxial: 'Neuraxial', block: 'Block', sedation: 'Sedation', tiva: 'TIVA', lists: 'Lists',
};

export const isTechniqueView = (v: IntraopView): v is TechniqueId =>
  v === 'neuraxial' || v === 'block' || v === 'sedation' || v === 'tiva';

const PREOP_IDS = ['fasting-npo'];
const POSTOP_IDS = ['emergence'];

const phaseOf = (c: ChecklistRecord): AppTab =>
  PREOP_IDS.includes(c.id) ? 'preop' : POSTOP_IDS.includes(c.id) ? 'postop' : 'intraop';

/** Intra-op takes every list not claimed by pre-op or post-op, so a new list is never left out. */
export const listsFor = (tab: AppTab): ChecklistRecord[] => CHECKLISTS.filter((c) => phaseOf(c) === tab);

/** Scores and dose math need the biometric header; the checklists and the handoff do not. Post-op shows it for the Apfel score (sex and age). */
export const needsBiometrics = (tab: AppTab, view: IntraopView): boolean =>
  tab === 'preop' || tab === 'postop' || (tab === 'intraop' && view !== 'lists');

const ORDER: { type: AnesthesiaType; views: IntraopView[] }[] = [
  { type: 'ga', views: ['dosing', 'airway', 'vent'] },
  { type: 'neuraxial', views: ['neuraxial'] },
  { type: 'block', views: ['block'] },
  { type: 'sedation', views: ['sedation'] },
  { type: 'tiva', views: ['tiva'] },
];

/** Intra-op views for the ticked anesthesia types, in a fixed order; Lists is always last. */
export const viewsFor = (types: AnesthesiaType[]): IntraopView[] => [
  ...ORDER.filter((o) => types.includes(o.type)).flatMap((o) => o.views),
  'lists',
];
