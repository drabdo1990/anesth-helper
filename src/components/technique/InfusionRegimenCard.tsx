import React, { useState } from 'react';
import type { InfusionRegimen } from '../../data/infusionRegimens';
import { mgPerHour, mlPerHour } from '../../lib/calc/infusion';
import { NumericStepper } from '../ui/NumericStepper';
import { SourceBadge } from '../ui/SourceBadge';
import { UnitValue } from '../ui/UnitValue';
import { WarningBanner } from '../ui/WarningBanner';

const stepperConfig = (r: InfusionRegimen): { step: number; coarseStep: number; decimals: number } => {
  const span = r.range[1] - r.range[0];
  if (span <= 0.2) return { step: 0.005, coarseStep: 0.025, decimals: 3 };
  if (span <= 1) return { step: 0.05, coarseStep: 0.1, decimals: 2 };
  if (span <= 15) return { step: 1, coarseStep: 5, decimals: 0 };
  return { step: 5, coarseStep: 10, decimals: 0 };
};

const formatRate = (n: number): string => (n < 1 ? n.toFixed(2) : n.toFixed(1));

/** Shared infusion card: rate stepper bounded by the cited range, concentration chooser, mL/h result. */
export const InfusionRegimenCard: React.FC<{
  regimen: InfusionRegimen;
  weightKg: number | null;
  ariaLabel: string;
}> = ({ regimen: r, weightKg, ariaLabel }) => {
  const [rate, setRate] = useState<number | null>(r.defaultRate);
  const [concIdx, setConcIdx] = useState(0);

  const conc = r.concentrations[concIdx] ?? r.concentrations[0];
  const cfg = stepperConfig(r);
  const effectiveRate = rate ?? r.defaultRate;
  const mlh = weightKg !== null ? mlPerHour(effectiveRate, r.unit, weightKg, conc.mgPerMl) : null;
  const mgh = weightKg !== null ? mgPerHour(effectiveRate, r.unit, weightKg) : null;

  return (
    <section aria-label={ariaLabel} className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-clinical-card p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-bold text-slate-100">{r.drug}</p>
        <p className="font-mono text-xs text-slate-300">
          Cited range: {r.range[0]}–{r.range[1]} {r.unit}
        </p>
      </div>

      {r.note && <p className="text-xs text-slate-300">{r.note}</p>}
      {r.discrepancy && (
        <WarningBanner level="amber" title="Source range variation">
          {r.discrepancy}
        </WarningBanner>
      )}

      <NumericStepper
        label={`${r.drug} rate`}
        value={rate}
        unit={r.unit}
        step={cfg.step}
        coarseStep={cfg.coarseStep}
        min={r.range[0]}
        max={r.range[1]}
        decimals={cfg.decimals}
        onChange={setRate}
      />

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`${r.drug} concentration`}>
        {r.concentrations.map((c, idx) => (
          <button
            key={c.label}
            type="button"
            role="radio"
            aria-checked={idx === concIdx}
            onClick={() => setConcIdx(idx)}
            className={`min-h-[48px] rounded-xl border px-3 font-mono text-xs font-bold touch-manipulation ${
              idx === concIdx ? 'border-cyan-300 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {mlh !== null && mgh !== null ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950 p-3">
          <UnitValue label="Pump rate" value={formatRate(mlh)} unit="mL/h" size="lg" tone="cyan" />
          <p className="font-mono text-xs text-slate-300">
            {formatRate(mgh)} mg/h · TBW {weightKg!.toFixed(1)} kg
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-slate-950 p-3">
          <p className="text-xs font-semibold text-slate-300">Enter actual weight</p>
        </div>
      )}

      <SourceBadge sourceIds={r.sourceIds} />
    </section>
  );
};
