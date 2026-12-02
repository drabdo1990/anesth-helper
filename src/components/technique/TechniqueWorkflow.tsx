import React, { useEffect, useState } from 'react';
import { AlertOctagon } from 'lucide-react';
import type { PhaseId, Population, TechniquePhase, TechniqueRecord } from '../../data/techniques/types';
import { defaultPopulation } from '../../lib/population';
import { useAppStore } from '../../store/useAppStore';
import { ChecklistItem } from '../ui/ChecklistItem';
import { Timer } from '../ui/Timer';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SourceBadge } from '../ui/SourceBadge';
import { NoSourceValue } from '../ui/NoSourceValue';
import { WarningBanner } from '../ui/WarningBanner';
import { LaCaseSummary } from './LaCaseSummary';

const POPULATIONS: { value: Population; label: string }[] = [
  { value: 'adult', label: 'Adult' },
  { value: 'pediatric', label: 'Pediatric' },
];

export const TechniqueWorkflow: React.FC<{
  technique: TechniqueRecord;
  panel: (population: Population) => React.ReactNode;
}> = ({ technique, panel }) => {
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const checks = useAppStore((s) => s.checks);
  const toggleCheck = useAppStore((s) => s.toggleCheck);
  const openEmergency = useAppStore((s) => s.openEmergency);
  const [population, setPopulation] = useState<Population>(() => defaultPopulation(ageYears));
  const [phaseId, setPhaseId] = useState<PhaseId>('prepare');
  const [alertEvery, setAlertEvery] = useState<Record<string, number>>({});

  useEffect(() => {
    if (ageYears !== null) setPopulation(defaultPopulation(ageYears));
  }, [ageYears]);

  const visibleSteps = (phase: TechniquePhase) =>
    phase.steps.filter((s) => s.population === 'both' || s.population === population);

  const phase = technique.phases.find((p) => p.id === phaseId) ?? technique.phases[0];
  const steps = visibleSteps(phase);
  const sources = [...new Set(steps.flatMap((s) => s.sourceIds))];
  const showLastButton = phaseId === 'complications' && (technique.id === 'neuraxial' || technique.id === 'block');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-black">{technique.title}</h2>
        <SegmentedControl<Population> ariaLabel="Population" value={population} options={POPULATIONS} onChange={setPopulation} />
      </div>

      {ageYears !== null && ageYears < 18 && population === 'adult' && (
        <WarningBanner level="amber" title="Adult reference mode">
          Showing adult reference workflow for a pediatric patient.
        </WarningBanner>
      )}

      {panel(population)}

      <div className="flex flex-col gap-2">
        <div role="tablist" className="flex gap-1.5 overflow-x-auto pb-1">
          {technique.phases.map((p) => {
            const visible = visibleSteps(p);
            const ticked = visible.filter((s) => checks[s.id]).length;
            const selected = p.id === phase.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setPhaseId(p.id)}
                className={`min-h-[48px] shrink-0 rounded-xl border px-3 text-sm font-bold touch-manipulation ${
                  selected ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200' : 'border-clinical-border bg-clinical-card text-slate-400'
                }`}
              >
                {p.title} {ticked}/{visible.length}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" aria-label={phase.title} className="flex flex-col gap-2">
          {steps.length === 0 ? (
            <NoSourceValue topic={`${technique.title}: ${phase.title} (${population})`} />
          ) : (
            <>
              {steps.map((s) => (
                <ChecklistItem
                  key={s.id}
                  checked={!!checks[s.id]}
                  onToggle={() => toggleCheck(s.id)}
                  label={s.text}
                  note={s.note}
                  critical={s.critical}
                />
              ))}
              {sources.length > 0 && <SourceBadge sourceIds={sources} />}
            </>
          )}
          {showLastButton && (
            <button
              type="button"
              onClick={() => openEmergency('last')}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-red-500 px-3 font-black uppercase text-white touch-manipulation"
            >
              <AlertOctagon className="h-5 w-5" /> Open LAST crisis steps
            </button>
          )}
        </div>
      </div>

      {technique.timers.length > 0 && (
        <div className="flex flex-col gap-2">
          {technique.timers.map((t) => (
            <Timer
              key={t.id}
              id={t.id}
              label={t.label}
              alertEverySeconds={alertEvery[t.id] ?? 0}
              alertOptions={t.alertOptions}
              onAlertChange={(seconds) => setAlertEvery((prev) => ({ ...prev, [t.id]: seconds }))}
            />
          ))}
        </div>
      )}

      <LaCaseSummary population={population} />
    </div>
  );
};
