import React from 'react';

export type ChipVariant = 'ok' | 'info' | 'caution' | 'danger';

const STYLE: Record<ChipVariant, string> = {
  ok: 'bg-emerald-500/15 text-emerald-300',
  info: 'bg-cyan-500/15 text-cyan-300',
  caution: 'bg-amber-500/15 text-amber-300',
  danger: 'bg-red-500/15 text-red-300',
};

/** Status chip. Meaning is always in the text; the tint is decoration only. */
export const Chip: React.FC<{ variant: ChipVariant; children: React.ReactNode }> = ({ variant, children }) => (
  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${STYLE[variant]}`}>{children}</span>
);
