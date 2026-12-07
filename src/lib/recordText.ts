// Plain-text export of the anesthesia record. Pure: callers pass the entries and a snapshot of app data.
// App data is computed when Copy is pressed and never stored by the record.

import { LOCAL_ANESTHETICS } from '../data/medications';
import { DATA_VERSION } from '../data/sources';
import type { AnesthesiaType } from '../data/techniques/types';
import type { BlockReading, LaAdmin } from '../store/useAppStore';
import { formatCasePercent, laCaseStatus } from './calc/laCase';
import { localAnestheticDoseMg } from './calc/localAnesthetic';
import type { Sex } from './calc/biometrics';
import { defaultPopulation } from './population';
import { buildPreopNote, type AsaClass, type FastingStatus } from './preopNote';
import { RECORD_SECTIONS, type RecordEntry } from './recordTypes';
import { hhmm } from './timeOfDay';

export interface RecordAppData {
  preopNote: string;
  anesthesiaTypes: string[];
  laLines: string[];
  laCaseLine: string | null;
  blockReadingLines: string[];
}

export const EMPTY_APP_DATA: RecordAppData = { preopNote: '', anesthesiaTypes: [], laLines: [], laCaseLine: null, blockReadingLines: [] };

export interface RecordAppState {
  patient: { ageYears: number | null; sex: Sex | null; tbwKg: number | null; heightCm: number | null; creatinineUmolL: number | null };
  asaClass: AsaClass | null;
  asaEmergency: boolean;
  fastingStatus: FastingStatus | null;
  scoreAnswers: Record<string, boolean>;
  medsTaken: Record<string, boolean>;
  medsDrugsPicked: Record<string, boolean>;
  anesthesiaTypes: AnesthesiaType[];
  laAdmins: LaAdmin[];
  blockReadings: BlockReading[];
  guidelineSet: 'international' | 'local';
}

// Same words as the chip bar in App.tsx.
const TYPE_LABEL: Record<AnesthesiaType, string> = { ga: 'GA', neuraxial: 'Neuraxial', block: 'Nerve block', sedation: 'Sedation/MAC', tiva: 'TIVA' };
// Same words as LaCaseSummary.
const STATUS_WORD = { safe: 'Below limit', caution: 'Caution', toxic: 'At or over 1.0' } as const;

/** Display rounding only; never fed back into a calculation. */
const show = (n: number): string => `${Number(n.toFixed(2))}`;

// The standalone note ends with this sentence, but a record holds typed free text, so the claim would be false here.
const NO_ID_LINE = 'No patient identifiers included.';

export const buildAppData = (s: RecordAppState): RecordAppData => {
  const note = buildPreopNote({
    ageYears: s.patient.ageYears,
    sex: s.patient.sex,
    tbwKg: s.patient.tbwKg,
    heightCm: s.patient.heightCm,
    creatinineUmolL: s.patient.creatinineUmolL,
    asaClass: s.asaClass,
    asaEmergency: s.asaEmergency,
    fasting: s.fastingStatus,
    scoreAnswers: s.scoreAnswers,
    medsTaken: s.medsTaken,
    medsDrugsPicked: s.medsDrugsPicked,
  });
  const preopNote = note.endsWith(`\n${NO_ID_LINE}`) ? note.slice(0, -(NO_ID_LINE.length + 1)) : note;

  const laLines = s.laAdmins.map((a) => {
    const agent = LOCAL_ANESTHETICS.find((x) => x.id === a.anestheticId)?.name ?? a.anestheticId;
    const mg = localAnestheticDoseMg(a.volumeMl, a.percent);
    return `${a.label ?? 'Injection'}: ${agent} ${a.percent}% ${show(a.volumeMl)} mL = ${show(mg)} mg${a.withEpi ? ' with epinephrine' : ''}`;
  });

  let laCaseLine: string | null = null;
  const w = s.patient.tbwKg;
  if (s.laAdmins.length > 0 && w !== null && w > 0) {
    const { total, status, excludedCount } = laCaseStatus(s.laAdmins, w, defaultPopulation(s.patient.ageYears), s.guidelineSet, s.patient.ageYears);
    laCaseLine = `Case local anesthetic: ${formatCasePercent(total)} of combined maximum (${STATUS_WORD[status]})`;
    if (excludedCount > 0) laCaseLine += `; ${excludedCount} ${excludedCount === 1 ? 'entry' : 'entries'} without a sourced maximum not counted`;
  }

  return {
    preopNote,
    anesthesiaTypes: s.anesthesiaTypes.map((t) => TYPE_LABEL[t]),
    laLines,
    laCaseLine,
    blockReadingLines: s.blockReadings.map((r) => `Block height ${hhmm(r.atMs)}: ${r.level}`),
  };
};

const entryLines = (entries: RecordEntry[]): string[] =>
  [...entries]
    .sort((a, b) => a.atMs - b.atMs)
    .map((e) => `${hhmm(e.atMs)}  ${e.text.split('\n').join('\n       ')}`);

export const buildRecordText = (entries: RecordEntry[], app: RecordAppData): string => {
  const out: string[] = ['--- ANESTHESIA RECORD (identifiers must not be entered) ---'];
  for (const { id, title } of RECORD_SECTIONS) {
    out.push(`[${title}]`);
    const mine = entryLines(entries.filter((e) => e.section === id));
    if (id === 'preop') {
      if (app.preopNote !== '') out.push(app.preopNote);
      out.push(...mine);
      // INTRA-OP SUMMARY sits between PRE-OP and INDUCTION.
      out.push('[INTRA-OP SUMMARY]');
      out.push(`Anesthesia types: ${app.anesthesiaTypes.length > 0 ? app.anesthesiaTypes.join(', ') : '—'}`);
      out.push(...app.laLines);
      if (app.laCaseLine !== null) out.push(app.laCaseLine);
      out.push(...app.blockReadingLines);
      continue;
    }
    out.push(...(mine.length > 0 ? mine : ['—']));
  }
  out.push(`No patient identifiers should be included. Draft clinical data ${DATA_VERSION}.`);
  return out.join('\n');
};
