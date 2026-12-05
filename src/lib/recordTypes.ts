export type RecordSection = 'preop' | 'induction' | 'maintenance' | 'events' | 'emergence' | 'postop';

export interface RecordEntry {
  id: string;
  section: RecordSection;
  atMs: number;
  text: string;
}

/** Fixed order, used by the export and by the panels. */
export const RECORD_SECTIONS: { id: RecordSection; title: string }[] = [
  { id: 'preop', title: 'PRE-OP' },
  { id: 'induction', title: 'INDUCTION / AIRWAY' },
  { id: 'maintenance', title: 'MAINTENANCE' },
  { id: 'events', title: 'EVENTS' },
  { id: 'emergence', title: 'EMERGENCE' },
  { id: 'postop', title: 'POST-OP' },
];
