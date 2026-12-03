import React from 'react';
import type { Population } from '../../data/techniques/types';
import { INFUSION_REGIMENS, TIVA_INDUCTION_DOSES } from '../../data/infusionRegimens';
import { useAppStore } from '../../store/useAppStore';
import { limitPopulationBanner } from '../../lib/population';
import { InfusionRegimenCard } from './InfusionRegimenCard';
import { NoSourceValue } from '../ui/NoSourceValue';
import { SourceBadge } from '../ui/SourceBadge';
import { WarningBanner } from '../ui/WarningBanner';

export const TivaPanel: React.FC<{ population: Population }> = ({ population }) => {
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);

  const banner = limitPopulationBanner(population, ageYears);
  const maintenance = INFUSION_REGIMENS.filter((r) => r.use === 'tiva-maintenance' && r.population === population);
  const induction = TIVA_INDUCTION_DOSES.filter((d) => d.population === population);

  // Safety population is age-derived: the warning follows the entered age, not the displayed Adult/Pediatric switch.
  const propofolUnderThree = ageYears !== null && ageYears < 3;
  const ageUnknownInPediatricView = population === 'pediatric' && ageYears === null;

  return (
    <div className="flex flex-col gap-3">
      <WarningBanner level="info">Manual infusion only. No target-controlled infusion model in this version.</WarningBanner>

      {banner && <WarningBanner level="amber">{banner}</WarningBanner>}

      {population === 'pediatric' && (
        <>
          <WarningBanner level="amber" title="Pediatric propofol caution">
            Prolonged or high-dose propofol infusion can cause propofol infusion syndrome (metabolic acidosis, rhabdomyolysis,
            hepatomegaly, lipaemia, and cardiac failure). Fundamentals 4e Ch. 30 p. 620: propofol is not suitable for
            critical-care sedation in children under 16. Oxford 5e Table 42.1 p. 1204: maintenance infusion not recommended
            under 3 years. During anesthesia the risk is described as exceptionally low (Oxford 5e Ch. 16 p. 418).
          </WarningBanner>
          <SourceBadge sourceIds={['fundamentals-4e', 'oxford-handbook', 'miller-6e']} />
        </>
      )}

      {propofolUnderThree && (
        <>
          <WarningBanner level="red" title="Propofol maintenance not recommended under 3 years">
            Oxford 5e Table 42.1 p. 1204: "NR maintenance &lt;3y" (not recommended). The calculator stays available for the
            clinician's judgment; use the cited range and titrate to effect.
          </WarningBanner>
          <SourceBadge sourceIds={['oxford-handbook']} />
        </>
      )}

      {ageUnknownInPediatricView && (
        <WarningBanner level="amber">
          Age not entered: propofol maintenance is not recommended under 3 years (Oxford 5e)
        </WarningBanner>
      )}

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
          topic="Dexmedetomidine TIVA adjunct (adult rate cited as 0.4–0.7 mcg/kg/h; standard syringe concentration and pediatric maintenance rate not stated)"
          compact
        />
      </section>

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
    </div>
  );
};
