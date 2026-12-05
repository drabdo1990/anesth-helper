import React from 'react';
import { SourceBadge } from '../ui/SourceBadge';

type PanelTone = 'cyan' | 'ok' | 'amber' | 'red';

interface PanelProps {
  title: string;
  basis?: string;
  sourceIds?: string[];
  tone?: PanelTone;
  children: React.ReactNode;
}

// Literal class strings only: Tailwind purges anything built by interpolation.
const TONE: Record<PanelTone, string> = {
  cyan: 'border-clinical-cyan shadow-card',
  ok: 'border-clinical-emerald shadow-card',
  amber: 'border-clinical-amber shadow-card',
  red: 'border-clinical-red shadow-card',
};

/** Flat instrument card: one hairline frame, a plain title, no decoration. */
export const Panel: React.FC<PanelProps> = ({ title, basis, sourceIds, tone, children }) => (
  <section className={`relative flex flex-col gap-2 rounded-xl border bg-clinical-card p-4 ${tone ? TONE[tone] : 'border-clinical-border-light'}`}>
    <div className="flex items-start justify-between gap-2">
      <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
      {basis && <span className="shrink-0 rounded-md border border-clinical-border-light px-1.5 py-0.5 text-xs font-semibold text-slate-300">Basis: {basis}</span>}
    </div>
    {children}
    {sourceIds && <SourceBadge sourceIds={sourceIds} />}
  </section>
);
