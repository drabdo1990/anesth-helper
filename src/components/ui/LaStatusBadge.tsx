import React from 'react';
import { LA_STATUS_WORD, type LaCaseStatusKind } from '../../lib/calc/laCase';
import type { ValueTone } from './UnitValue';
import { WarningBanner } from './WarningBanner';

export const LA_STATUS_UI: Record<LaCaseStatusKind, { word: string; badge: string; tone: ValueTone; bar: string }> = {
  safe: { word: LA_STATUS_WORD.safe, badge: 'bg-emerald-500/20 text-emerald-300', tone: 'emerald', bar: 'bg-emerald-500' },
  incomplete: { word: LA_STATUS_WORD.incomplete, badge: 'bg-amber-500 text-black', tone: 'amber', bar: 'bg-amber-500' },
  caution: { word: LA_STATUS_WORD.caution, badge: 'bg-amber-500 text-black', tone: 'amber', bar: 'bg-amber-500' },
  toxic: { word: LA_STATUS_WORD.toxic, badge: 'bg-red-500 text-white', tone: 'red', bar: 'bg-red-500' },
};

export const LaStatusBadge: React.FC<{ status: LaCaseStatusKind }> = ({ status }) => (
  <span className={`rounded-lg px-2 py-1 text-xs font-bold ${LA_STATUS_UI[status].badge}`}>
    {LA_STATUS_UI[status].word}
  </span>
);

export const LaUnderestimatedBanner: React.FC<{ excludedCount: number }> = ({ excludedCount }) => {
  if (excludedCount <= 0) return null;
  return (
    <WarningBanner level="red" title="Total is underestimated">
      {excludedCount} entr{excludedCount === 1 ? 'y has' : 'ies have'} no sourced maximum for the chosen epinephrine option and {excludedCount === 1 ? 'is' : 'are'} NOT included in the total.
    </WarningBanner>
  );
};
