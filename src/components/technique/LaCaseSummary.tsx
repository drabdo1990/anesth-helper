import React from 'react';
import type { Population } from '../../data/techniques/types';
import { useAppStore } from '../../store/useAppStore';
import { WarningBanner } from '../ui/WarningBanner';
import { laCaseStatus } from '../../lib/calc/laCase';
import { defaultPopulation } from '../../lib/population';

const STATUS_STYLE = {
  safe: { badge: 'bg-emerald-500/20 text-emerald-300', word: 'Below limit' },
  caution: { badge: 'bg-amber-500 text-black', word: 'Caution' },
  toxic: { badge: 'bg-red-500 text-white', word: 'At or over 1.0' },
} as const;

export const LaCaseSummary: React.FC<{ population: Population; hideLimitBanner?: boolean }> = ({ population, hideLimitBanner = false }) => {
  const admins = useAppStore((s) => s.laAdmins);
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const guidelineSet = useAppStore((s) => s.guidelineSet);

  // Safety numbers always follow the entered age; the view's manual switch only changes what is displayed.
  const safetyPopulation = defaultPopulation(ageYears);
  const limitPopulationBanner =
    ageYears === null
      ? 'Age not entered: local anesthetic limits use adult values. Enter age.'
      : population !== safetyPopulation
        ? `Showing the ${population === 'adult' ? 'Adult' : 'Pediatric'} view; local anesthetic limits use ${safetyPopulation === 'adult' ? 'adult' : 'pediatric'} values from the entered age.`
        : null;

  if (weightKg === null || weightKg <= 0) {
    return (
      <div className="flex flex-col gap-2">
        {!hideLimitBanner && limitPopulationBanner && <WarningBanner level="amber">{limitPopulationBanner}</WarningBanner>}
        <div className="rounded-2xl border border-slate-800 bg-clinical-card p-3 text-sm text-slate-300">
          Case local anesthetic: Enter actual weight to see the combined maximum.
        </div>
      </div>
    );
  }

  const { total, status, excludedCount } = laCaseStatus(admins, weightKg, safetyPopulation, guidelineSet, ageYears);
  const style = STATUS_STYLE[status];
  return (
    <div className="flex flex-col gap-2">
      {!hideLimitBanner && limitPopulationBanner && <WarningBanner level="amber">{limitPopulationBanner}</WarningBanner>}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-clinical-card p-3">
        <span className="text-sm font-semibold text-slate-200">
          Case local anesthetic: {Math.round(total * 100)}% of combined maximum
        </span>
        <span className={`rounded-lg px-2 py-1 text-xs font-black uppercase ${style.badge}`}>{style.word}</span>
      </div>
      {excludedCount > 0 && (
        <WarningBanner level="red" title="Total is underestimated">
          {excludedCount} entr{excludedCount === 1 ? 'y has' : 'ies have'} no sourced maximum for the chosen epinephrine option and {excludedCount === 1 ? 'is' : 'are'} NOT included in the total.
        </WarningBanner>
      )}
    </div>
  );
};
