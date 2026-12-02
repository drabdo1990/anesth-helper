import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { Population } from '../../data/techniques/types';
import { NEURAXIAL_TECHNIQUE } from '../../data/techniques/neuraxial';
import { NEURAXIAL_REGIMENS } from '../../data/neuraxial';
import { NEURAXIAL_PEDS_REGIMENS, NEURAXIAL_TARGET_LEVELS } from '../../data/neuraxialPeds';
import { LOCAL_ANESTHETICS } from '../../data/medications';
import type { Dermatome, NeuraxialPedsRegimen } from '../../data/types';
import { useAppStore } from '../../store/useAppStore';
import { laMaxMg, laRoomMg } from '../../lib/calc/laCase';
import { formatMg, formatMl } from '../../lib/calc/format';
import { bandLabel, regimenFitsWeight } from '../../lib/calc/pedsRegimen';
import { defaultPopulation } from '../../lib/population';
import { DERMATOMES, aboveTarget, blockTrend, isCervical } from '../../lib/calc/blockHeight';
import { NumericStepper } from '../ui/NumericStepper';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SourceBadge } from '../ui/SourceBadge';
import { WarningBanner } from '../ui/WarningBanner';
import { LaCaseSummary } from './LaCaseSummary';

type Mode = 'spinal' | 'epidural' | 'cse' | 'caudal';
type LogRoute = 'spinal' | 'epidural' | 'caudal';

const ADULT_CAPTION = 'Reference for a 70 kg adult; not scaled by weight';

/** Display rounding only: 140 -> "140", 12.5 -> "12.5". Never fed back into a calculation. */
const num = (n: number): string => `${Number(n.toFixed(1))}`;

const routeInMode = (route: string, mode: Mode): boolean =>
  mode === 'cse' ? route === 'spinal' || route === 'epidural' : route === mode;

const range = (r: [number, number], unit: string): string =>
  r[0] === r[1] ? `${num(r[0])} ${unit}` : `${num(r[0])}–${num(r[1])} ${unit}`;

const hhmm = (ms: number): string => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const TREND = {
  rising: { label: 'Rising', Icon: ArrowUp },
  falling: { label: 'Falling', Icon: ArrowDown },
  stable: { label: 'Stable', Icon: Minus },
} as const;

interface PedsFigures {
  ml?: [number, number];
  mg?: [number, number];
}

const pedsFigures = (r: NeuraxialPedsRegimen, weightKg: number): PedsFigures | null => {
  const ml = r.mlPerKg ? ([r.mlPerKg[0] * weightKg, r.mlPerKg[1] * weightKg] as [number, number]) : undefined;
  // The diluted thoracolumbar strength is not fixed by the source, so its mg is deliberately not computed.
  const mg = r.concentrationVaries
    ? undefined
    : r.mgPerKg
      ? ([r.mgPerKg[0] * weightKg, r.mgPerKg[1] * weightKg] as [number, number])
      : ml
        ? ([ml[0] * r.concPercent * 10, ml[1] * r.concPercent * 10] as [number, number])
        : undefined;
  return ml || mg ? { ml, mg } : null;
};

const PedsRegimenCard: React.FC<{
  regimen: NeuraxialPedsRegimen;
  weightKg: number | null;
  safetyPopulation: Population;
  ageYears: number | null;
  guidelineSet: 'international' | 'local';
}> = ({ regimen: r, weightKg, safetyPopulation, ageYears, guidelineSet }) => {
  const band = bandLabel(r);
  const hasWeight = weightKg !== null && weightKg > 0;
  const fits = hasWeight ? regimenFitsWeight(r, weightKg) : false;
  const figures = hasWeight && fits ? pedsFigures(r, weightKg) : null;
  const maxMg = hasWeight && fits ? laMaxMg(r.anestheticId, false, weightKg, safetyPopulation, guidelineSet, ageYears) : null;
  const above = maxMg !== null && figures?.mg !== undefined && Math.max(figures.mg[0], figures.mg[1]) > maxMg;
  const aboveVolume = r.maxMl !== undefined && figures?.ml !== undefined && figures.ml[1] > r.maxMl;

  return (
    <section aria-label={`${r.agent}${band ? ` (${band})` : ''}`} className="flex flex-col gap-1.5 rounded-2xl border border-slate-800 bg-clinical-card p-3">
      <p className="text-sm font-bold text-slate-100">{r.agent}</p>
      <p className="text-xs text-slate-300">
        {num(r.concPercent)}%
        {r.mgPerKg && ` · ${range(r.mgPerKg, 'mg/kg')}`}
        {r.mlPerKg && ` · ${range(r.mlPerKg, 'mL/kg')}`}
      </p>
      {band && <p className="text-xs font-semibold text-slate-200">Weight band: {band}</p>}
      {r.ageNote && <p className="text-xs text-slate-400">{r.ageNote}</p>}
      {!hasWeight ? (
        <p className="text-xs font-semibold text-slate-300">Enter actual weight to calculate</p>
      ) : !fits ? (
        <p className="text-xs font-semibold text-amber-200">Not for this weight (band {band})</p>
      ) : figures ? (
        <p className="font-mono text-xs text-cyan-200">
          At {weightKg.toFixed(1)} kg:{' '}
          {figures.ml ? `${formatMl(figures.ml[0])}${figures.ml[1] !== figures.ml[0] ? `–${formatMl(figures.ml[1])}` : ''} mL` : ''}
          {figures.mg &&
            `${figures.ml ? ' ' : ''}(${formatMg(figures.mg[0])}${figures.mg[1] !== figures.mg[0] ? `–${formatMg(figures.mg[1])}` : ''} mg)`}
        </p>
      ) : null}
      {hasWeight && fits && r.concentrationVaries && (
        <p className="text-xs font-semibold text-slate-300">Concentration varies (diluted): mg not calculated</p>
      )}
      {above ? (
        <p className="flex items-start gap-1 text-xs font-black text-red-300" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Above this app&apos;s pediatric maximum ({num(maxMg)} mg)
        </p>
      ) : hasWeight && fits && !r.concentrationVaries && maxMg === null ? (
        <p className="flex items-start gap-1 text-xs font-semibold text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> No sourced pediatric maximum in this app
        </p>
      ) : null}
      {aboveVolume && (
        <p className="flex items-start gap-1 text-xs font-black text-red-300" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Above the cited maximum volume ({num(r.maxMl!)} mL)
        </p>
      )}
      <SourceBadge sourceIds={r.sourceIds} />
    </section>
  );
};

export const NeuraxialPanel: React.FC<{ population: Population }> = ({ population }) => {
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);
  const guidelineSet = useAppStore((s) => s.guidelineSet);
  const admins = useAppStore((s) => s.laAdmins);
  const addLaEntry = useAppStore((s) => s.addLaEntry);
  const readings = useAppStore((s) => s.blockReadings);
  const addBlockReading = useAppStore((s) => s.addBlockReading);
  const undoBlockReading = useAppStore((s) => s.undoBlockReading);

  const [mode, setMode] = useState<Mode>('spinal');
  const [agentId, setAgentId] = useState(LOCAL_ANESTHETICS[0].id);
  const [percent, setPercent] = useState(LOCAL_ANESTHETICS[0].concentrationsPercent[0]);
  const [volumeMl, setVolumeMl] = useState<number | null>(null);
  const [withEpi, setWithEpi] = useState(false);
  const [logRoute, setLogRoute] = useState<LogRoute>('spinal');
  const [targetId, setTargetId] = useState('');
  const [level, setLevel] = useState<Dermatome | null>(null);

  // A pediatric-only choice must not survive a switch to the adult population.
  useEffect(() => {
    if (population !== 'pediatric') {
      setMode((m) => (m === 'caudal' ? 'spinal' : m));
      setLogRoute((r) => (r === 'caudal' ? 'spinal' : r));
    }
  }, [population]);

  const agent = LOCAL_ANESTHETICS.find((a) => a.id === agentId) ?? LOCAL_ANESTHETICS[0];
  const target = NEURAXIAL_TARGET_LEVELS.find((l) => l.id === targetId);
  const last = readings[readings.length - 1];
  const trend = blockTrend(readings);
  const TrendIcon = trend === 'none' ? null : TREND[trend].Icon;

  const pickAgent = (id: string) => {
    const next = LOCAL_ANESTHETICS.find((a) => a.id === id) ?? LOCAL_ANESTHETICS[0];
    setAgentId(next.id);
    setPercent(next.concentrationsPercent[0]);
  };

  // Safety numbers always follow the entered age; the manual switch only changes what is displayed.
  const safetyPopulation = defaultPopulation(ageYears);
  const limitPopulationBanner =
    ageYears === null
      ? 'Age not entered: local anesthetic limits use adult values. Enter age.'
      : population !== safetyPopulation
        ? `Showing the ${population === 'adult' ? 'Adult' : 'Pediatric'} view; local anesthetic limits use ${safetyPopulation === 'adult' ? 'adult' : 'pediatric'} values from the entered age.`
        : null;

  const room = weightKg !== null && weightKg > 0 ? laRoomMg(agentId, withEpi, admins, weightKg, safetyPopulation, guidelineSet, ageYears) : null;
  const plannedMg = (volumeMl ?? 0) * percent * 10;

  const spinalSources =
    NEURAXIAL_TECHNIQUE.phases
      .find((p) => p.id === 'complications')
      ?.steps.find((s) => s.id === 'neuraxial-complications-3')?.sourceIds ?? [];

  const modeOptions: { value: Mode; label: string }[] = [
    { value: 'spinal', label: 'Spinal' },
    { value: 'epidural', label: 'Epidural' },
    { value: 'cse', label: 'CSE' },
    ...(population === 'pediatric' ? [{ value: 'caudal' as const, label: 'Caudal' }] : []),
  ];
  const logRouteOptions: { value: LogRoute; label: string }[] = [
    { value: 'spinal', label: 'Spinal' },
    { value: 'epidural', label: 'Epidural' },
    ...(population === 'pediatric' ? [{ value: 'caudal' as const, label: 'Caudal' }] : []),
  ];

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl<Mode> ariaLabel="Neuraxial technique" value={mode} options={modeOptions} onChange={setMode} />

      <section aria-label="Regimens" className="flex flex-col gap-2">
        {population === 'adult' ? (
          <>
            <p className="text-xs font-semibold text-amber-200">{ADULT_CAPTION}</p>
            {NEURAXIAL_REGIMENS.filter((r) => routeInMode(r.route, mode)).map((r) => (
              <div key={r.id} className="flex flex-col gap-1 rounded-2xl border border-slate-800 bg-clinical-card p-3">
                <p className="text-sm font-bold text-slate-100">{r.agent}</p>
                <p className="text-xs text-slate-300">
                  {r.concLabel} · {range(r.volumeMl, 'mL')} · {range(r.totalDoseMg, 'mg')}
                  {r.baricity ? ` · ${r.baricity}` : ''}
                  {r.glucosePercent !== undefined ? ` ${num(r.glucosePercent)}% glucose` : ''}
                  {r.durationMin ? ` · ${range(r.durationMin, 'min')}` : ''}
                  {r.onsetMin ? ` · onset ${range(r.onsetMin, 'min')}` : ''}
                </p>
                {r.discrepancy && <WarningBanner level="amber">{r.discrepancy}</WarningBanner>}
                <SourceBadge sourceIds={r.sourceIds} />
              </div>
            ))}
          </>
        ) : (
          NEURAXIAL_PEDS_REGIMENS.filter((r) => routeInMode(r.route, mode)).map((r) => (
            <PedsRegimenCard
              key={r.id}
              regimen={r}
              weightKg={weightKg}
              safetyPopulation={safetyPopulation}
              ageYears={ageYears}
              guidelineSet={guidelineSet}
            />
          ))
        )}
      </section>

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

        <SegmentedControl<LogRoute> ariaLabel="Injection route" value={logRoute} options={logRouteOptions} onChange={setLogRoute} />

        <NumericStepper label="Volume" value={volumeMl} unit="mL" step={1} coarseStep={5} min={0} max={500} decimals={1} onChange={setVolumeMl} />

        <label className="flex min-h-[48px] items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-semibold text-slate-200">
          <input type="checkbox" className="h-6 w-6" checked={withEpi} onChange={(e) => setWithEpi(e.target.checked)} />
          Contains epinephrine
        </label>

        {weightKg === null || weightKg <= 0 ? (
          <p className="text-xs text-slate-300">Enter actual weight to calculate the remaining maximum.</p>
        ) : room === null ? (
          <WarningBanner level="amber" title="No sourced maximum">
            No sourced maximum for this agent in this population: this entry will NOT be counted in the case total.
          </WarningBanner>
        ) : (
          <p className="font-mono text-xs text-slate-300">
            Room left before combined maximum: {num(room)} mg ≈ {num(room / (percent * 10))} mL at {num(percent)}%
          </p>
        )}

        {room !== null && plannedMg > room && (
          <WarningBanner level="red" title="Planned dose above the remaining maximum">
            Planned dose exceeds the remaining combined maximum (room {num(room)} mg).
          </WarningBanner>
        )}

        <button
          type="button"
          disabled={volumeMl === null || volumeMl <= 0}
          onClick={() => addLaEntry({ anestheticId: agentId, percent, volumeMl: volumeMl ?? 0, withEpi, label: logRoute[0].toUpperCase() + logRoute.slice(1) })}
          className="min-h-[48px] rounded-xl bg-cyan-500 font-black uppercase text-black touch-manipulation disabled:opacity-40"
        >
          Log injection
        </button>

        <LaCaseSummary population={population} />
      </section>

      <section aria-label="Block height" className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-3">
        <label className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Target level</span>
          <select
            aria-label="Target level"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="min-h-[48px] min-w-0 flex-1 bg-transparent text-right text-sm font-semibold text-slate-100"
          >
            <option value="">No target</option>
            {NEURAXIAL_TARGET_LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.surgery} ({l.level})
              </option>
            ))}
          </select>
        </label>
        {target && <SourceBadge sourceIds={target.sourceIds} />}

        <div role="group" aria-label="Sensory level" className="flex gap-1.5 overflow-x-auto pb-1">
          {DERMATOMES.map((d) => (
            <button
              key={d}
              type="button"
              aria-label={`Select ${d}`}
              aria-pressed={d === level}
              onClick={() => setLevel(d)}
              className={`min-h-[48px] min-w-[48px] shrink-0 rounded-xl border font-mono text-sm font-bold touch-manipulation ${
                d === level ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={level === null}
            onClick={() => level && addBlockReading(level)}
            className="min-h-[48px] rounded-xl bg-cyan-500 font-black uppercase text-black touch-manipulation disabled:opacity-40"
          >
            Record level
          </button>
          <button
            type="button"
            disabled={readings.length === 0}
            onClick={undoBlockReading}
            className="min-h-[48px] rounded-xl border border-slate-700 bg-slate-900 font-bold uppercase text-slate-300 touch-manipulation disabled:opacity-40"
          >
            Undo last reading
          </button>
        </div>

        {readings.length === 0 ? (
          <p className="text-center text-xs text-slate-400">No readings yet</p>
        ) : (
          <ol aria-label="Readings" className="flex flex-col gap-1">
            {readings.map((r, i) => (
              <li key={`${r.atMs}-${i}`} className="flex items-center justify-between rounded-lg bg-slate-900 px-2 py-1 text-sm text-slate-200">
                <span className="font-mono text-xs text-slate-400">{hhmm(r.atMs)}</span>
                <span className="font-black">{r.level}</span>
              </li>
            ))}
          </ol>
        )}

        {trend !== 'none' && TrendIcon && (
          <p className="flex items-center gap-1 text-xs font-semibold text-slate-200">
            <TrendIcon className="h-4 w-4" /> {TREND[trend].label}
          </p>
        )}

        {last && target && aboveTarget(last.level, target.level) && (
          <WarningBanner level="red" title="Level above target">
            Last reading {last.level} is above the {target.surgery} target {target.level}.
          </WarningBanner>
        )}
        {last && isCervical(last.level) && (
          <WarningBanner level="red" title="Cervical level: high spinal risk">
            Prepare for airway support and hypotension. <SourceBadge sourceIds={spinalSources} />
          </WarningBanner>
        )}

        <p className="text-xs text-slate-400">See the Complications tab below for hypotension and high/total spinal steps.</p>
      </section>
    </div>
  );
};
