import React, { useEffect, useState } from 'react';
import type { Population } from '../../data/techniques/types';
import { LOCAL_ANESTHETICS } from '../../data/medications';
import { useAppStore } from '../../store/useAppStore';
import { laCaseStatus, laMaxMg, laRoomMg, laVolumeCeilingMl } from '../../lib/calc/laCase';
import { defaultPopulation, limitPopulationBanner as getLimitPopulationBanner } from '../../lib/population';
import { NumericStepper } from '../ui/NumericStepper';
import { SegmentedControl } from '../ui/SegmentedControl';
import { WarningBanner } from '../ui/WarningBanner';
import { LaCaseSummary } from './LaCaseSummary';

/** Display rounding only: 140 -> "140", 12.5 -> "12.5". Never fed back into a calculation. */
const num = (n: number): string => `${Number(n.toFixed(1))}`;

/** Up to two decimals for small suggested volumes so the button label matches what it fills (e.g. 0.35 mL). */
const num2 = (n: number): string => `${Number(n.toFixed(2))}`;

/** Percent label without losing a printed concentration (0.25 -> "0.25", 0.5 -> "0.5"). */
const pct = (p: number): string => `${Number(p.toFixed(3))}`;

interface LaLogFormProps {
  /** The population the view is DISPLAYING; safety limits use the age-derived population. */
  population: Population;
  /** Omit to hide the route chooser; labelFor then receives ''. */
  routes?: { value: string; label: string }[];
  defaultRoute?: string;
  labelFor: (route: string) => string;
  /** When !ok the Log button is disabled and the message is shown above it. */
  gate?: { ok: boolean; message: string };
  /** Offers a button that fills the volume field; never fills automatically. */
  suggestedVolumeMl?: { ml: number; label: string };
  /** Applied to the planned dose and the logged volume (e.g. 2 for both sides). */
  volumeMultiplier?: number;
  /** Optional cited per-side volume ceiling (mL) for the selected block (age-derived); warns when exceeded. */
  volumeCeiling?: { ml: number; level: 'red' | 'amber' };
  /** When set, the epinephrine checkbox is disabled, unchecked, and this text is shown. */
  epinephrineForbidden?: string;
  onLogged?: () => void;
}

export const LaLogForm: React.FC<LaLogFormProps> = ({
  population,
  routes = [],
  defaultRoute = '',
  labelFor,
  gate,
  suggestedVolumeMl,
  volumeMultiplier = 1,
  volumeCeiling,
  epinephrineForbidden,
  onLogged,
}) => {
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const guidelineSet = useAppStore((s) => s.guidelineSet);
  const admins = useAppStore((s) => s.laAdmins);
  const addLaEntry = useAppStore((s) => s.addLaEntry);

  const [agentId, setAgentId] = useState(LOCAL_ANESTHETICS[0].id);
  const [percent, setPercent] = useState(LOCAL_ANESTHETICS[0].concentrationsPercent[0]);
  const [volumeMl, setVolumeMl] = useState<number | null>(null);
  const [withEpi, setWithEpi] = useState(false);
  const [route, setRoute] = useState(defaultRoute);

  // A route that only exists in one population (e.g. Caudal) must not survive a population switch.
  useEffect(() => {
    setRoute((r) => (routes.some((x) => x.value === r) ? r : defaultRoute));
    // routes/defaultRoute follow the population prop; keying on it avoids re-running on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [population]);

  const agent = LOCAL_ANESTHETICS.find((a) => a.id === agentId) ?? LOCAL_ANESTHETICS[0];
  const effectiveEpi = epinephrineForbidden ? false : withEpi;

  // Safety numbers always follow the entered age; the manual switch only changes what is displayed.
  const safetyPopulation = defaultPopulation(ageYears);
  const limitPopulationBanner = getLimitPopulationBanner(population, ageYears);

  const validWeight = weightKg !== null && weightKg > 0;
  const agentMax = validWeight ? laMaxMg(agentId, effectiveEpi, weightKg, safetyPopulation, guidelineSet, ageYears) : null;
  const excludedCount = validWeight ? laCaseStatus(admins, weightKg, safetyPopulation, guidelineSet, ageYears).excludedCount : 0;
  const room = validWeight ? laRoomMg(agentId, effectiveEpi, admins, weightKg, safetyPopulation, guidelineSet, ageYears) : null;
  const roomMl = laVolumeCeilingMl(room, percent, volumeMultiplier);
  const plannedMg = (volumeMl ?? 0) * percent * 10 * volumeMultiplier;

  const pickAgent = (id: string) => {
    const next = LOCAL_ANESTHETICS.find((a) => a.id === id) ?? LOCAL_ANESTHETICS[0];
    setAgentId(next.id);
    setPercent(next.concentrationsPercent[0]);
  };

  return (
    <section aria-label="Log injection" className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-3">
      {limitPopulationBanner && <WarningBanner level="amber">{limitPopulationBanner}</WarningBanner>}

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Log agent">
        {LOCAL_ANESTHETICS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={a.id === agentId}
            onClick={() => pickAgent(a.id)}
            className={`min-h-[48px] rounded-xl border px-3 text-xs font-bold touch-manipulation ${
              a.id === agentId ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {a.name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Log concentration percent">
        {agent.concentrationsPercent.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={p === percent}
            onClick={() => setPercent(p)}
            className={`min-h-[48px] rounded-xl border px-3 font-mono text-sm font-bold touch-manipulation ${
              p === percent ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {p}% <span className="text-[10px] text-slate-400">({num(p * 10)} mg/mL)</span>
          </button>
        ))}
      </div>

      {routes.length > 0 && <SegmentedControl<string> ariaLabel="Injection route" value={route} options={routes} onChange={setRoute} />}

      <NumericStepper label="Volume" value={volumeMl} unit="mL" step={1} coarseStep={5} min={0} max={500} decimals={2} onChange={setVolumeMl} />
      {volumeMultiplier > 1 && <p className="text-xs font-semibold text-amber-200">x{volumeMultiplier} (both sides)</p>}
      {suggestedVolumeMl && (
        <button
          type="button"
          onClick={() => setVolumeMl(suggestedVolumeMl.ml)}
          className="min-h-[48px] rounded-xl border border-cyan-500/60 bg-cyan-950 px-3 text-xs font-bold text-cyan-100 touch-manipulation"
        >
          Use {num2(suggestedVolumeMl.ml)} mL ({suggestedVolumeMl.label})
        </button>
      )}

      <label className="flex min-h-[48px] items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-semibold text-slate-200">
        <input
          type="checkbox"
          className="h-6 w-6"
          checked={effectiveEpi}
          disabled={!!epinephrineForbidden}
          onChange={(e) => setWithEpi(e.target.checked)}
        />
        Contains epinephrine
      </label>
      {epinephrineForbidden && <p className="text-xs font-semibold text-amber-200">{epinephrineForbidden}</p>}

      {!validWeight ? (
        <p className="text-xs text-slate-300">Enter actual weight to calculate the remaining maximum.</p>
      ) : agentMax === null ? (
        <WarningBanner level="amber" title="No sourced maximum">
          No sourced maximum for this agent in this population: this entry will NOT be counted in the case total.
        </WarningBanner>
      ) : room === null ? (
        <p className="font-mono text-xs text-amber-200">
          Room cannot be calculated: {excludedCount} logged {excludedCount === 1 ? 'entry has' : 'entries have'} no sourced maximum
        </p>
      ) : (
        <p className="font-mono text-xs text-slate-300">
          Room left before combined maximum: {num(room)} mg ≈{' '}
          {volumeMultiplier > 1
            ? `${num(roomMl ?? 0)} mL per side (both sides)`
            : `${num(roomMl ?? 0)} mL`}{' '}
          at {pct(percent)}%
        </p>
      )}

      {volumeCeiling && volumeMl !== null && volumeMl > volumeCeiling.ml && (
        <WarningBanner level={volumeCeiling.level} title="Volume above cited block ceiling">
          Above the cited volume for this block ({num(volumeCeiling.ml)} mL).
        </WarningBanner>
      )}

      {room !== null && plannedMg > room && (
        <WarningBanner level="red" title="Planned dose above the remaining maximum">
          Planned dose exceeds the remaining combined maximum (room {num(room)} mg).
        </WarningBanner>
      )}

      {gate && !gate.ok && <p className="text-xs font-semibold text-amber-200">{gate.message}</p>}

      <button
        type="button"
        disabled={volumeMl === null || volumeMl <= 0 || (gate !== undefined && !gate.ok)}
        onClick={() => {
          addLaEntry({
            anestheticId: agentId,
            percent,
            volumeMl: (volumeMl ?? 0) * volumeMultiplier,
            withEpi: effectiveEpi,
            label: labelFor(route),
          });
          onLogged?.();
        }}
        className="min-h-[48px] rounded-xl bg-cyan-500 font-black uppercase text-black touch-manipulation disabled:opacity-40"
      >
        Log injection
      </button>

      <LaCaseSummary population={population} hideLimitBanner />
    </section>
  );
};
