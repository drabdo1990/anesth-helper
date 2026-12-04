import React from 'react';
import type { Population } from '../../data/techniques/types';
import { INFUSION_REGIMENS, TIVA_INDUCTION_DOSES } from '../../data/infusionRegimens';
import { useAppStore } from '../../store/useAppStore';
import { infusionPopulationBanner } from '../../lib/population';
import { StepSection } from '../ui/StepFrame';
import { InfusionRegimenCard } from './InfusionRegimenCard';
import { NoSourceValue } from '../ui/NoSourceValue';
import { SourceBadge } from '../ui/SourceBadge';
import { WarningBanner } from '../ui/WarningBanner';

export const TivaPanel: React.FC<{ population: Population }> = ({ population }) => {
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);

  const banner = infusionPopulationBanner(population, ageYears);
  const maintenance = INFUSION_REGIMENS.filter((r) => r.use === 'tiva-maintenance' && r.population === population);
  const induction = TIVA_INDUCTION_DOSES.filter((d) => d.population === population);

  const pedsPropofol = INFUSION_REGIMENS.find((r) => r.id === 'tiva-propofol-peds');
  const minAgeYears = pedsPropofol?.minAgeYears;
  const pedsCaution = pedsPropofol?.pedsCaution;

  // Safety population is age-derived: the warning follows the entered age, not the displayed Adult/Pediatric switch.
  const propofolUnderMinAge = minAgeYears !== undefined && ageYears !== null && ageYears < minAgeYears;
  const ageUnknownInPediatricView = minAgeYears !== undefined && population === 'pediatric' && ageYears === null;

  return (
    <>
      <StepSection id={['prepare', 'dose']}>
        {banner && <WarningBanner level="amber">{banner}</WarningBanner>}

        {propofolUnderMinAge && (
          <>
            <WarningBanner level="red" title={`Propofol maintenance not recommended under ${minAgeYears} years`}>
              {pedsPropofol?.minAgeNote}
            </WarningBanner>
            {pedsPropofol?.minAgeSourceIds && <SourceBadge sourceIds={pedsPropofol.minAgeSourceIds} />}
          </>
        )}

        {ageUnknownInPediatricView && pedsPropofol?.minAgeMissingNote && (
          <WarningBanner level="amber">{pedsPropofol.minAgeMissingNote}</WarningBanner>
        )}

        {population === 'pediatric' && pedsCaution && (
          <>
            <WarningBanner level="amber" title={pedsCaution.title}>
              {pedsCaution.body}
            </WarningBanner>
            <SourceBadge sourceIds={pedsCaution.sourceIds} />
          </>
        )}
      </StepSection>

      <StepSection id="prepare">
        <WarningBanner level="info">Manual infusion only. No target-controlled infusion model in this version.</WarningBanner>

        <section aria-label="TIVA induction" className="flex flex-col gap-2">
          <h3 className="text-sm font-black uppercase tracking-wide text-slate-300">Induction</h3>
          {induction.length > 0 ? (
            induction.map((d) => (
              <section
                key={d.id}
                aria-label={`${d.drug} TIVA induction dose`}
                className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-clinical-card p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-bold text-slate-100">{d.drug}</p>
                  <p className="max-w-[60%] text-right font-mono text-xs text-slate-300">{d.doseText}</p>
                </div>
                {d.note && <p className="text-xs text-slate-300">{d.note}</p>}
                {d.discrepancy && (
                  <WarningBanner level="amber" title="Source dose variation">
                    {d.discrepancy}
                  </WarningBanner>
                )}
                <SourceBadge sourceIds={d.sourceIds} />
              </section>
            ))
          ) : (
            <NoSourceValue topic={`TIVA induction (${population})`} />
          )}
          <NoSourceValue
            topic="Dexmedetomidine TIVA adjunct: standard syringe concentration and pediatric maintenance rate not stated in the sources"
            compact
          />
        </section>
      </StepSection>

      <StepSection id="dose">
        <section aria-label="TIVA maintenance" className="flex flex-col gap-2">
          <h3 className="text-sm font-black uppercase tracking-wide text-slate-300">Maintenance</h3>
          {maintenance.length > 0 ? (
            maintenance.map((r) => (
              <InfusionRegimenCard key={r.id} regimen={r} weightKg={weightKg} ariaLabel={`${r.drug} TIVA infusion`} />
            ))
          ) : (
            <NoSourceValue topic={`TIVA maintenance infusion (${population})`} />
          )}
        </section>
      </StepSection>
    </>
  );
};
