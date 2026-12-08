import { describe, expect, it } from 'vitest';
import { DATA_VERSION } from '../../data/sources';
import { EMPTY_APP_DATA, buildAppData, buildRecordText, type RecordAppState } from '../recordText';
import type { RecordEntry } from '../recordTypes';

const at = (h: number, m: number) => new Date(2026, 11, 4, h, m).getTime();
const e = (id: string, section: RecordEntry['section'], h: number, m: number, text: string): RecordEntry => ({ id, section, atMs: at(h, m), text });

const base: RecordAppState = {
  patient: { ageYears: 40, sex: 'male', tbwKg: 70, heightCm: 175, creatinineUmolL: null },
  asaClass: null, asaEmergency: false, fastingStatus: null, scoreAnswers: {}, medsTaken: {}, medsDrugsPicked: {},
  anesthesiaTypes: ['ga', 'block'],
  laAdmins: [], blockReadings: [], guidelineSet: 'international',
};

describe('buildRecordText', () => {
  it('prints sections in the fixed order with a dash for empty ones and the footer', () => {
    const t = buildRecordText([], EMPTY_APP_DATA).split('\n');
    expect(t[0]).toBe('--- ANESTHESIA RECORD (identifiers must not be entered) ---');
    const heads = t.filter((l) => /^\[/.test(l));
    expect(heads).toEqual(['[PRE-OP]', '[INTRA-OP SUMMARY]', '[INDUCTION / AIRWAY]', '[MAINTENANCE]', '[EVENTS]', '[EMERGENCE]', '[POST-OP]']);
    expect(t.slice(t.indexOf('[INDUCTION / AIRWAY]'), t.indexOf('[INDUCTION / AIRWAY]') + 2)).toEqual(['[INDUCTION / AIRWAY]', '—']);
    expect(t[t.length - 1]).toBe(`No patient identifiers should be included. Draft clinical data ${DATA_VERSION}.`);
  });

  it('sorts entries by time within a section regardless of insertion order (Review Focus 6)', () => {
    const t = buildRecordText([e('1', 'events', 9, 30, 'late'), e('2', 'events', 8, 15, 'early')], EMPTY_APP_DATA);
    expect(t.indexOf('08:15  early')).toBeGreaterThan(-1);
    expect(t.indexOf('08:15  early')).toBeLessThan(t.indexOf('09:30  late'));
  });

  it('indents continuation lines of a multi-line entry and keeps long words intact (Review Focus 5)', () => {
    const long = 'x'.repeat(200);
    const t = buildRecordText([e('1', 'events', 8, 0, `line one\nline two\n${long}`)], EMPTY_APP_DATA);
    expect(t).toContain(`08:00  line one\n       line two\n       ${long}`);
  });

  it('puts pre-op entries after the pre-op note and never prints a dash there', () => {
    const t = buildRecordText([e('1', 'preop', 7, 45, 'consented')], { ...EMPTY_APP_DATA, preopNote: 'NOTE LINE' });
    const lines = t.split('\n');
    const i = lines.indexOf('[PRE-OP]');
    expect(lines.slice(i, i + 3)).toEqual(['[PRE-OP]', 'NOTE LINE', '07:45  consented']);
    expect(lines[i + 3]).toBe('[INTRA-OP SUMMARY]');
  });
});

describe('buildAppData', () => {
  it('lists logged local anesthetics with hand-computed mg and the case percent', () => {
    // Bupivacaine 0.5% x 20 mL = 100 mg. Plain limit at 70 kg = min(2 mg/kg x 70 = 140, 175) = 140 mg. 100 / 140 = 71.43 percent (>= CAUTION_FRACTION 0.7 -> Caution), shown as 71%.
    const app = buildAppData({
      ...base,
      laAdmins: [{ id: 'a', anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 20, withEpi: false, label: 'Block: Interscalene (L)' }],
    });
    expect(app.anesthesiaTypes).toEqual(['GA', 'Nerve block']);
    expect(app.laLines).toEqual(['Block: Interscalene (L): Bupivacaine 0.5% 20 mL = 100 mg']);
    expect(app.laCaseLine).toBe('Case local anesthetic: 71% of combined maximum (Caution)');
  });

  it('shows Below limit when combined local anesthetic fraction is below CAUTION_FRACTION', () => {
    // Bupivacaine 0.5% x 10 mL = 50 mg. Plain limit at 70 kg = min(2 mg/kg x 70 = 140, 175) = 140 mg. 50 / 140 = 35.71 percent (< 0.7 -> Below limit), shown as 36%.
    const app = buildAppData({
      ...base,
      laAdmins: [{ id: 'a', anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 10, withEpi: false, label: 'Block: Interscalene (L)' }],
    });
    expect(app.laLines).toEqual(['Block: Interscalene (L): Bupivacaine 0.5% 10 mL = 50 mg']);
    expect(app.laCaseLine).toBe('Case local anesthetic: 36% of combined maximum (Below limit)');
  });

  it('marks excluded-only case totals as Incomplete total instead of Below limit', () => {
    const app = buildAppData({
      ...base,
      patient: { ...base.patient, ageYears: 5, tbwKg: 20, heightCm: 110 },
      laAdmins: [{ id: 'a', anestheticId: 'ropivacaine', percent: 0.2, volumeMl: 5, withEpi: true, label: 'Block' }],
    });
    expect(app.laCaseLine).toBe('Case local anesthetic: 0% of combined maximum (Incomplete total); 1 entry without a sourced maximum not counted');
  });

  it('marks epinephrine, falls back to "Injection", and has no case line without a weight', () => {
    const app = buildAppData({
      ...base,
      patient: { ...base.patient, tbwKg: null },
      laAdmins: [{ id: 'a', anestheticId: 'lidocaine', percent: 1, volumeMl: 10, withEpi: true }],
    });
    expect(app.laLines).toEqual(['Injection: Lidocaine 1% 10 mL = 100 mg with epinephrine']);
    expect(app.laCaseLine).toBeNull();
  });

  it('lists block height readings with their times', () => {
    const app = buildAppData({ ...base, blockReadings: [{ level: 'T10', atMs: at(8, 30) }, { level: 'T6', atMs: at(8, 45) }] });
    expect(app.blockReadingLines).toEqual(['Block height 08:30: T10', 'Block height 08:45: T6']);
  });

  it('includes the pre-op note text from buildPreopNote', () => {
    expect(buildAppData(base).preopNote).toContain('PRE-OP ASSESSMENT NOTE');
  });

  it('drops the note\'s "No patient identifiers included." line, which is false for a record that holds typed text', () => {
    const lines = buildAppData(base).preopNote.split('\n');
    expect(lines).not.toContain('No patient identifiers included.');
    // Everything else is kept: the note now ends with its data-version line.
    expect(lines[lines.length - 1]).toBe(`App data version: ${DATA_VERSION}`);
  });
});

describe('intra-op summary in the full text', () => {
  it('prints the summary lines between PRE-OP and INDUCTION', () => {
    const app = buildAppData({
      ...base,
      laAdmins: [{ id: 'a', anestheticId: 'bupivacaine', percent: 0.5, volumeMl: 20, withEpi: false, label: 'Block: Interscalene (L)' }],
      blockReadings: [{ level: 'T10', atMs: at(8, 30) }],
    });
    const lines = buildRecordText([], app).split('\n');
    const i = lines.indexOf('[INTRA-OP SUMMARY]');
    expect(lines.slice(i, i + 5)).toEqual([
      '[INTRA-OP SUMMARY]',
      'Anesthesia types: GA, Nerve block',
      'Block: Interscalene (L): Bupivacaine 0.5% 20 mL = 100 mg',
      'Case local anesthetic: 71% of combined maximum (Caution)',
      'Block height 08:30: T10',
    ]);
    expect(lines[i + 5]).toBe('[INDUCTION / AIRWAY]');
  });
});
