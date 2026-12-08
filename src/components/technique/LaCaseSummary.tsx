import React from 'react';
import type { Population } from '../../data/techniques/types';
import { useAppStore } from '../../store/useAppStore';
import { WarningBanner } from '../ui/WarningBanner';
import { LaStatusBadge, LaUnderestimatedBanner } from '../ui/LaStatusBadge';
import { formatCasePercent, laCaseStatus } from '../../lib/calc/laCase';
import { defaultPopulation, limitPopulationBanner as getLimitPopulationBanner } from '../../lib/population';

export const LaCaseSummary: React.FC<{ population: Population; hideLimitBanner?: boolean }> = ({ population, hideLimitBanner = false }) => {
  const admins = useAppStore((s) => s.laAdmins);
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const guidelineSet = useAppStore((s) => s.guidelineSet);

  // Safety numbers always follow the entered age; the view's manual switch only changes what is displayed.
  const safetyPopulation = defaultPopulation(ageYears);
  const limitPopulationBanner = getLimitPopulationBanner(population, ageYears);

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
  return (
    <div className="flex flex-col gap-2">
      {!hideLimitBanner && limitPopulationBanner && <WarningBanner level="amber">{limitPopulationBanner}</WarningBanner>}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-clinical-card p-3">
        <span className="text-sm font-semibold text-slate-200">
          Case local anesthetic: {formatCasePercent(total)} of combined maximum
        </span>
        <LaStatusBadge status={status} />
      </div>
      <LaUnderestimatedBanner excludedCount={excludedCount} />
    </div>
  );
};
