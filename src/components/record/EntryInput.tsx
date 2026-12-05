import React from 'react';

/** The record's text box. Typing and the phone keyboard's microphone both work here. Project 2 adds an in-app microphone button inside this component. */
export const EntryInput: React.FC<{ value: string; onChange: (v: string) => void; label: string; onFocus?: () => void }> = ({ value, onChange, label, onFocus }) => (
  <textarea
    aria-label={label}
    value={value}
    rows={3}
    maxLength={2000}
    onChange={(e) => onChange(e.target.value)}
    onFocus={onFocus}
    className="min-h-[48px] w-full resize-y whitespace-pre-wrap break-words rounded-xl border border-clinical-border bg-clinical-card p-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
  />
);
