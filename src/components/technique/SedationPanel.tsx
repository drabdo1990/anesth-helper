import React, { useState } from 'react';
import type { Population } from '../../data/techniques/types';
import { INFUSION_REGIMENS, SEDATION_DEPTHS, type InfusionRegimen } from '../../data/infusionRegimens';
import { useAppStore } from '../../store/useAppStore';
import { mgPerHour, mlPerHour } from '../../lib/calc/infusion';
import { limitPopulationBanner } from '../../lib/population';
import { NoSourceValue } from '../ui/NoSourceValue';
import { NumericStepper } from '../ui/NumericStepper';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SourceBadge } from '../ui/SourceBadge';
import { UnitValue } from '../ui/UnitValue';
import { WarningBanner } from '../ui/WarningBanner';

type DepthId = (typeof SEDATION_DEPTHS)[number]['id'];

const stepperConfig = (r: InfusionRegimen): { step: number; coarseStep: number; decimals: number } => {
  const span = r.range[1] - r.range[0];
  if (span <= 0.2) return { step: 0.005, coarseStep: 0.025, decimals: 3 };
  if (span <= 1) return { step: 0.05, coarseStep: 0.1, decimals: 2 };
  if (span <= 15) return { step: 1, coarseStep: 5, decimals: 0 };
  return { step: 5, coarseStep: 10, decimals: 0 };
};

const formatRate = (n: number): string => (n < 1 ? n.toFixed(2) : n.toFixed(1));

const SedationRegimenCard: React.FC<{ regimen: InfusionRegimen; weightKg: number | null }> = ({ regimen: r, weightKg }) => {
  const [rate, setRate] = useState<number | null>(r.defaultRate);
  const [concIdx, setConcIdx] = useState(0);

  const conc = r.concentrations[concIdx] ?? r.concentrations[0];
  const cfg = stepperConfig(r);
  const effectiveRate = rate ?? r.defaultRate;
  const mlh = weightKg !== null ? mlPerHour(effectiveRate, r.unit, weightKg, conc.mgPerMl) : null;
  const mgh = weightKg !== null ? mgPerHour(effectiveRate, r.unit, weightKg) : null;

  return (
    <section aria-label={`${r.drug} sedation infusion`} className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-clinical-card p-3">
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

export const SedationPanel: React.FC<{ population: Population }> = ({ population }) => {
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const [depthId, setDepthId] = useState<DepthId>('moderate');

  const depth = SEDATION_DEPTHS.find((d) => d.id === depthId) ?? SEDATION_DEPTHS[1];
  const regimens = INFUSION_REGIMENS.filter((r) => r.use === 'sedation' && r.population === population);
  const banner = limitPopulationBanner(population, ageYears);

  return (
    <div className="flex flex-col gap-3">
      {banner && <WarningBanner level="amber">{banner}</WarningBanner>}

      <section aria-label="Target sedation depth" className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-clinical-card p-3">
        <SegmentedControl<DepthId>
          ariaLabel="Target depth"
          value={depthId}
          options={SEDATION_DEPTHS.map((d) => ({ value: d.id, label: d.label }))}
          onChange={setDepthId}
        />
        <p className="text-xs text-slate-200">{depth.description}</p>
        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
          {depth.monitoring.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <SourceBadge sourceIds={depth.sourceIds} />
      </section>

      <p className="text-xs text-slate-400">
        {weightKg !== null && weightKg > 0
          ? `Infusion rates calculated on actual body weight (TBW ${weightKg.toFixed(1)} kg).`
          : 'Enter actual weight (TBW) in the patient bar to calculate mL/h.'}
      </p>

      {regimens.length > 0 ? (
        regimens.map((r) => <SedationRegimenCard key={r.id} regimen={r} weightKg={weightKg} />)
      ) : (
        <NoSourceValue topic={`Sedation infusion regimens (${population})`} />
      )}

      <NoSourceValue
        topic={
          population === 'pediatric'
            ? 'Pediatric propofol, remifentanil, and dexmedetomidine sedation infusions (not sourced / contraindicated without secured airway or missing standard concentration)'
            : 'Dexmedetomidine syringe concentration (infusion rate cited, standard commercial concentration not stated in sources)'
        }
        compact
      />
    </div>
  );
};
