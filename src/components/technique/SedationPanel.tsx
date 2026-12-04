import React, { useState } from 'react';
import type { Population } from '../../data/techniques/types';
import { INFUSION_REGIMENS, SEDATION_DEPTHS } from '../../data/infusionRegimens';
import { useAppStore } from '../../store/useAppStore';
import { infusionPopulationBanner } from '../../lib/population';
import { StepSection } from '../ui/StepFrame';
import { InfusionRegimenCard } from './InfusionRegimenCard';
import { NoSourceValue } from '../ui/NoSourceValue';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SourceBadge } from '../ui/SourceBadge';
import { WarningBanner } from '../ui/WarningBanner';

type DepthId = (typeof SEDATION_DEPTHS)[number]['id'];

export const SedationPanel: React.FC<{ population: Population }> = ({ population }) => {
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const [depthId, setDepthId] = useState<DepthId>('moderate');

  const depth = SEDATION_DEPTHS.find((d) => d.id === depthId) ?? SEDATION_DEPTHS[1];
  const regimens = INFUSION_REGIMENS.filter((r) => r.use === 'sedation' && r.population === population);
  const banner = infusionPopulationBanner(population, ageYears);

  return (
    <>
      {banner && (
        <StepSection id={['prepare', 'dose']}>
          <WarningBanner level="amber">{banner}</WarningBanner>
        </StepSection>
      )}

      <StepSection id="prepare">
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
      </StepSection>

      <StepSection id="dose">
        <p className="text-xs text-slate-400">
          {weightKg !== null && weightKg > 0
            ? `Infusion rates calculated on actual body weight (TBW ${weightKg.toFixed(1)} kg).`
            : 'Enter actual weight (TBW) in the patient bar to calculate mL/h.'}
        </p>

        {regimens.length > 0 ? (
          regimens.map((r) => (
            <InfusionRegimenCard key={r.id} regimen={r} weightKg={weightKg} ariaLabel={`${r.drug} sedation infusion`} />
          ))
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
      </StepSection>
    </>
  );
};
