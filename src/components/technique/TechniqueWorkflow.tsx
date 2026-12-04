import React, { useEffect, useState } from 'react';
import { AlertOctagon } from 'lucide-react';
import type { Population, TechniquePhase, TechniqueRecord } from '../../data/techniques/types';
import { defaultPopulation } from '../../lib/population';
import { useAppStore } from '../../store/useAppStore';
import { ChecklistItem } from '../ui/ChecklistItem';
import { Chip } from '../ui/Chip';
import { Timer } from '../ui/Timer';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SourceBadge } from '../ui/SourceBadge';
import { NoSourceValue } from '../ui/NoSourceValue';
import { WarningBanner } from '../ui/WarningBanner';
import { StepFrame, StepSection, useStepState } from '../ui/StepFrame';
import { LaCaseSummary } from './LaCaseSummary';

const POPULATIONS: { value: Population; label: string }[] = [
  { value: 'adult', label: 'Adult' },
  { value: 'pediatric', label: 'Pediatric' },
];

const TECH_STEPS = [
  { id: 'prepare', title: 'Prepare', phase: 'prepare' },
  { id: 'dose', title: 'Dose', phase: 'perform' },
  { id: 'monitor', title: 'Monitor', phase: 'monitor' },
  { id: 'complications', title: 'Complications', phase: 'complications' },
] as const;

export const TechniqueWorkflow: React.FC<{
  technique: TechniqueRecord;
  panel: (population: Population) => React.ReactNode;
}> = ({ technique, panel }) => {
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const checks = useAppStore((s) => s.checks);
  const toggleCheck = useAppStore((s) => s.toggleCheck);
  const openEmergency = useAppStore((s) => s.openEmergency);
  const timerAlertEvery = useAppStore((s) => s.timerAlertEvery);
  const setTimerAlertEvery = useAppStore((s) => s.setTimerAlertEvery);
  const [population, setPopulation] = useState<Population>(() => defaultPopulation(ageYears));
  const [stepId, setStepId] = useStepState('prepare');

  useEffect(() => {
    if (ageYears !== null) setPopulation(defaultPopulation(ageYears));
  }, [ageYears]);

  const visibleSteps = (phase: TechniquePhase) =>
    phase.steps.filter((s) => s.population === 'both' || s.population === population);

  const lastTechnique = technique.id === 'neuraxial' || technique.id === 'block';
  return (
    <StepFrame
      eyebrow={technique.title}
      steps={TECH_STEPS.map(({ id, title }) => ({ id, title }))}
      current={stepId}
      onChange={setStepId}
      context={population === 'adult' ? 'Adult' : 'Pediatric'}
      pinned={lastTechnique ? <LaCaseSummary population={population} /> : undefined}
    >
      <StepSection id="prepare">
        <SegmentedControl<Population> ariaLabel="Population" value={population} options={POPULATIONS} onChange={setPopulation} />
        {ageYears !== null && ageYears < 18 && population === 'adult' && (
          <WarningBanner level="amber" title="Adult reference mode">Showing adult reference workflow for a pediatric patient.</WarningBanner>
        )}
      </StepSection>

      {panel(population)}

      {TECH_STEPS.map(({ id, phase: phaseId }) => {
        const phase = technique.phases.find((p) => p.id === phaseId)!;
        const steps = visibleSteps(phase);
        const sources = [...new Set(steps.flatMap((s) => s.sourceIds))];
        const ticked = steps.filter((s) => checks[s.id]).length;
        // Checklist text is static (ticks live in the store), so only the current phase is mounted;
        // hidden copies would otherwise collide with text locators. Timers stay mounted below.
        if (id !== stepId) return null;
        return (
          <StepSection key={id} id={id}>
            <div role="group" aria-label={`${phase.title} checklist`} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-300">{phase.title} checklist</h3>
                <Chip variant={steps.length > 0 && ticked === steps.length ? 'ok' : 'info'}>{ticked}/{steps.length} ticked</Chip>
              </div>
              {steps.length === 0 ? (
                <NoSourceValue topic={`${technique.title}: ${phase.title} (${population})`} />
              ) : (
                <>
                  {steps.map((s) => (
                    <ChecklistItem key={s.id} checked={!!checks[s.id]} onToggle={() => toggleCheck(s.id)} label={s.text} note={s.note} critical={s.critical} />
                  ))}
                  {sources.length > 0 && <SourceBadge sourceIds={sources} />}
                </>
              )}
              {id === 'complications' && lastTechnique && (
                <button type="button" onClick={() => openEmergency('last')}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-red-500 px-3 font-black uppercase text-white touch-manipulation">
                  <AlertOctagon className="h-5 w-5" /> Open LAST crisis steps
                </button>
              )}
            </div>
          </StepSection>
        );
      })}

      {technique.timers.length > 0 && (
        <StepSection id="monitor">
          {technique.timers.map((t) => (
            <Timer key={t.id} id={t.id} label={t.label} alertEverySeconds={timerAlertEvery[t.id] ?? 0} alertOptions={t.alertOptions} onAlertChange={(seconds) => setTimerAlertEvery(t.id, seconds)} />
          ))}
        </StepSection>
      )}
    </StepFrame>
  );
};
