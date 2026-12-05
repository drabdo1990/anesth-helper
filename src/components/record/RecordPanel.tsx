import React, { useEffect, useState } from 'react';
import { Check, ClipboardCopy } from 'lucide-react';
import { copyText } from '../../lib/copyText';
import { RECORD_SECTIONS, type RecordEntry, type RecordSection } from '../../lib/recordTypes';
import { entryTimestamp, hhmm } from '../../lib/timeOfDay';
import { useAppStore } from '../../store/useAppStore';
import { useRecordStore } from '../../store/useRecordStore';
import { WarningBanner } from '../ui/WarningBanner';
import { EntryInput } from './EntryInput';
import { useRecordText } from './useRecordText';

const LABEL: Record<RecordSection, string> = {
  preop: 'Pre-op',
  induction: 'Induction / airway',
  maintenance: 'Maintenance',
  events: 'Events',
  emergence: 'Emergence',
  postop: 'Post-op',
};

const btn = 'min-h-[48px] rounded-xl border border-clinical-border bg-clinical-card px-3 text-sm font-bold text-slate-200 touch-manipulation disabled:opacity-40';
const timeCls = 'min-h-[48px] rounded-xl border border-clinical-border bg-clinical-card px-3 text-sm text-slate-100';

const EntryRow: React.FC<{ entry: RecordEntry }> = ({ entry }) => {
  const update = useRecordStore((s) => s.updateEntry);
  const remove = useRecordStore((s) => s.deleteEntry);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(entry.text);
  const [time, setTime] = useState(hhmm(entry.atMs));
  const [confirming, setConfirming] = useState(false);
  const shown = hhmm(entry.atMs);

  if (editing) {
    return (
      <div data-testid="record-entry" className="flex flex-col gap-2 rounded-xl border border-cyan-500/40 bg-clinical-card p-3">
        <EntryInput label="Edit entry text" value={text} onChange={setText} />
        <input type="time" aria-label="Edit entry time" value={time} onChange={(e) => setTime(e.target.value)} className={timeCls} />
        <div className="flex gap-2">
          <button type="button" disabled={text.trim() === ''} className={`${btn} flex-1`}
            onClick={() => {
              update(entry.id, { text, atMs: time === shown ? entry.atMs : (entryTimestamp(time, Date.now()) ?? entry.atMs) });
              setEditing(false);
            }}>Save entry</button>
          <button type="button" className={`${btn} flex-1`} onClick={() => { setText(entry.text); setTime(shown); setEditing(false); }}>Cancel edit</button>
        </div>
      </div>
    );
  }
  return (
    <div data-testid="record-entry" className="flex flex-col gap-2 rounded-xl border border-clinical-border bg-clinical-card p-3">
      <p className="whitespace-pre-wrap break-words text-sm text-slate-100">
        <span className="font-mono text-xs font-bold text-slate-400">{shown}</span>{'  '}{entry.text}
      </p>
      {confirming ? (
        <div role="group" aria-label={`Delete entry at ${shown}?`} className="flex flex-col gap-2">
          <p className="text-sm font-bold text-slate-100">Delete this entry?</p>
          <div className="flex gap-2">
            <button type="button" aria-label={`Confirm delete entry at ${shown}`} className={`${btn} flex-1`} onClick={() => remove(entry.id)}>Yes, delete</button>
            <button type="button" aria-label={`Keep entry at ${shown}`} className={`${btn} flex-1`} onClick={() => setConfirming(false)}>Keep</button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" aria-label={`Edit entry at ${shown}`} className={`${btn} flex-1`} onClick={() => { setText(entry.text); setTime(shown); setEditing(true); }}>Edit</button>
          <button type="button" aria-label={`Delete entry at ${shown}`} className={`${btn} flex-1`} onClick={() => setConfirming(true)}>Delete</button>
        </div>
      )}
    </div>
  );
};

const SectionBlock: React.FC<{ section: RecordSection }> = ({ section }) => {
  const entries = useRecordStore((s) => s.entries);
  const add = useRecordStore((s) => s.addEntry);
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const label = LABEL[section];
  const title = RECORD_SECTIONS.find((s) => s.id === section)?.title ?? label;
  const mine = entries.filter((e) => e.section === section).sort((a, b) => a.atMs - b.atMs);

  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <h4 className="text-sm font-extrabold uppercase tracking-wide text-slate-300">{title}</h4>
      {mine.map((e) => <EntryRow key={e.id} entry={e} />)}
      <EntryInput label={`${label} entry text`} value={text} onChange={setText} onFocus={() => setTime((t) => (t === '' ? hhmm(Date.now()) : t))} />
      <input type="time" aria-label={`${label} entry time`} value={time} onChange={(e) => setTime(e.target.value)} className={timeCls} />
      <button type="button" aria-label={`Add ${label} entry`} disabled={text.trim() === ''} className={btn}
        onClick={() => {
          const now = Date.now();
          add(section, text, entryTimestamp(time, now) ?? now);
          setText('');
          setTime('');
        }}>Add entry</button>
    </section>
  );
};

/** Typed, timed record entries for the given sections. Stored on the device only (see useRecordStore). */
export const RecordPanel: React.FC<{ sections: RecordSection[] }> = ({ sections }) => {
  const epoch = useAppStore((s) => s.caseEpoch);
  const build = useRecordText();
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [manualText, setManualText] = useState<string | null>(null);
  const entries = useRecordStore((s) => s.entries);
  useEffect(() => {
    setCopied('idle');
    setManualText(null);
  }, [entries]);

  return (
    <div className="mb-3 flex flex-col gap-3 rounded-2xl border border-clinical-border p-3">
      <h3 className="text-base font-extrabold text-slate-100">Anesthesia record</h3>
      <WarningBanner level="info">Do not enter names, hospital numbers or dates of birth.</WarningBanner>
      {sections.map((s) => <SectionBlock key={`${s}-${epoch}`} section={s} />)}
      <p className="text-xs text-slate-400">
        Entries stay on this device until New case, or until the app is next opened more than 24 hours after the first entry. Patient numbers are never saved: after a reload the pre-op and local anesthetic lines in the copied record are blank until you re-enter the patient bar.
      </p>
      <button
        type="button"
        onClick={async () => {
          const text = build();
          if (await copyText(text)) {
            setCopied('ok');
            setManualText(null);
          } else {
            setCopied('fail');
            setManualText(text);
          }
        }}
        className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-cyan-500 font-black uppercase text-black"
      >
        {copied === 'ok' ? <Check className="h-5 w-5" /> : <ClipboardCopy className="h-5 w-5" />}
        {copied === 'ok' ? 'Copied' : 'Copy full record'}
      </button>
      {copied === 'fail' && <WarningBanner level="red">Copy was blocked by the browser. Select the text below and copy it manually.</WarningBanner>}
      {manualText !== null && (
        <textarea
          readOnly
          aria-label="Record text to copy manually"
          rows={8}
          value={manualText}
          className="min-h-[48px] w-full resize-y whitespace-pre-wrap break-words rounded-xl border border-clinical-border bg-clinical-card p-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
        />
      )}
    </div>
  );
};
