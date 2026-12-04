import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { Population } from '../../data/techniques/types';
import { NEURAXIAL_TECHNIQUE } from '../../data/techniques/neuraxial';
import { NEURAXIAL_REGIMENS } from '../../data/neuraxial';
import { NEURAXIAL_PEDS_REGIMENS, NEURAXIAL_TARGET_LEVELS } from '../../data/neuraxialPeds';
import type { Dermatome, NeuraxialPedsRegimen } from '../../data/types';
import { useAppStore } from '../../store/useAppStore';
import { laMaxMg } from '../../lib/calc/laCase';
import { formatMg, formatMl } from '../../lib/calc/format';
import { bandLabel, regimenFitsWeight } from '../../lib/calc/pedsRegimen';
import { defaultPopulation } from '../../lib/population';
import { DERMATOMES, aboveTarget, blockTrend, isCervical } from '../../lib/calc/blockHeight';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SourceBadge } from '../ui/SourceBadge';
import { StepSection } from '../ui/StepFrame';
import { WarningBanner } from '../ui/WarningBanner';
import { LaLogForm } from './LaLogForm';

type Mode = 'spinal' | 'epidural' | 'cse' | 'caudal';

const ADULT_CAPTION = 'Reference for a 70 kg adult; not scaled by weight';

/** Display rounding only: 140 -> "140", 12.5 -> "12.5". Never fed back into a calculation. */
const num = (n: number): string => `${Number(n.toFixed(1))}`;

/** Pediatric cards only: small volumes need two decimals. The shared format helpers serve the Dosing tab. */
const pedsMl = (ml: number): string => (ml < 1 ? ml.toFixed(2) : formatMl(ml));
const pedsMg = (mg: number): string => (mg < 10 ? mg.toFixed(2) : formatMg(mg));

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
          {figures.ml ? `${pedsMl(figures.ml[0])}${figures.ml[1] !== figures.ml[0] ? `–${pedsMl(figures.ml[1])}` : ''} mL` : ''}
          {figures.mg &&
            `${figures.ml ? ' ' : ''}(${pedsMg(figures.mg[0])}${figures.mg[1] !== figures.mg[0] ? `–${pedsMg(figures.mg[1])}` : ''} mg)`}
        </p>
      ) : null}
      {hasWeight && fits && r.concentrationVaries && (
        <p className="text-xs font-semibold text-slate-300">Concentration varies (diluted): mg not calculated</p>
      )}
      {above ? (
        <p className="flex items-start gap-1 text-xs font-black text-red-300" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Above this app&apos;s {safetyPopulation} maximum ({num(maxMg)} mg)
        </p>
      ) : hasWeight && fits && !r.concentrationVaries && maxMg === null ? (
        <p className="flex items-start gap-1 text-xs font-semibold text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> No sourced {safetyPopulation} maximum in this app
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
  const readings = useAppStore((s) => s.blockReadings);
  const addBlockReading = useAppStore((s) => s.addBlockReading);
  const undoBlockReading = useAppStore((s) => s.undoBlockReading);

  const [mode, setMode] = useState<Mode>('spinal');
  const [targetId, setTargetId] = useState('');
  const [level, setLevel] = useState<Dermatome | null>(null);

  // A pediatric-only choice must not survive a switch to the adult population.
  useEffect(() => {
    if (population !== 'pediatric') setMode((m) => (m === 'caudal' ? 'spinal' : m));
  }, [population]);

  const target = NEURAXIAL_TARGET_LEVELS.find((l) => l.id === targetId);
  const last = readings[readings.length - 1];
  const trend = blockTrend(readings);
  const TrendIcon = trend === 'none' ? null : TREND[trend].Icon;

  // Safety numbers always follow the entered age; the manual switch only changes what is displayed.
  const safetyPopulation = defaultPopulation(ageYears);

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
  const logRouteOptions: { value: string; label: string }[] = [
    { value: 'spinal', label: 'Spinal' },
    { value: 'epidural', label: 'Epidural' },
    ...(population === 'pediatric' ? [{ value: 'caudal', label: 'Caudal' }] : []),
  ];

  return (
    <>
      <StepSection id="prepare">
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
      </StepSection>

      <StepSection id="dose">
        <LaLogForm
          population={population}
          routes={logRouteOptions}
          defaultRoute="spinal"
          labelFor={(r) => r[0].toUpperCase() + r.slice(1)}
        />
      </StepSection>
      <StepSection id="monitor">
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

        <p className="text-xs text-slate-400">See the Complications step for hypotension and high/total spinal steps.</p>
      </section>
      </StepSection>
    </>
  );
};
