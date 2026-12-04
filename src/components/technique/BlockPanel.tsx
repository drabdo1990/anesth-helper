import React, { useEffect, useState } from 'react';
import type { Population } from '../../data/techniques/types';
import type { BlockRecord } from '../../data/types';
import { BLOCK_CATALOG } from '../../data/blockCatalog';
import { LOCAL_ANESTHETICS } from '../../data/medications';
import { useAppStore } from '../../store/useAppStore';
import { blockVolumeMl } from '../../lib/calc/blockVolume';
import { defaultPopulation } from '../../lib/population';
import { Chip } from '../ui/Chip';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SourceBadge } from '../ui/SourceBadge';
import { StepSection, useStepNav } from '../ui/StepFrame';
import { WarningBanner } from '../ui/WarningBanner';
import { LaLogForm } from './LaLogForm';

type Region = BlockRecord['region'];
type Side = 'left' | 'right' | 'both';

const REGIONS: { value: Region; label: string }[] = [
  { value: 'upper-limb', label: 'Upper limb' },
  { value: 'lower-limb', label: 'Lower limb' },
  { value: 'truncal', label: 'Truncal' },
  { value: 'head-neck', label: 'Head & neck' },
];

/** Display rounding only: 22.5 -> "22.5", 20 -> "20". */
const num = (n: number): string => `${Number(n.toFixed(2))}`;

/** One value when both bounds are equal, otherwise "lo–hi". */
const rangeText = (r: [number, number]): string => (r[0] === r[1] ? num(r[0]) : `${num(r[0])}–${num(r[1])}`);

const inPopulation = (b: BlockRecord, population: Population): boolean =>
  population === 'adult' ? b.population !== 'pediatric' : b.population !== 'adult';

const agentNames = (ids: string[]): string =>
  ids.map((id) => LOCAL_ANESTHETICS.find((a) => a.id === id)?.name ?? id).join(', ');

export const BlockPanel: React.FC<{ population: Population }> = ({ population }) => {
  const weightKg = useAppStore((s) => s.patient.tbwKg);
  const ageYears = useAppStore((s) => s.patient.ageYears);

  const blocks = BLOCK_CATALOG.filter((b) => inPopulation(b, population));
  const regions = REGIONS.filter((r) => blocks.some((b) => b.region === r.value));

  const [region, setRegion] = useState<Region>(regions[0]?.value ?? 'upper-limb');
  const [blockId, setBlockId] = useState<string | null>(null);
  const [side, setSide] = useState<Side | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const { goTo } = useStepNav();

  // The displayed population filters the list; a block that no longer exists must not stay selected.
  useEffect(() => {
    setSide(null);
    setConfirmed(false);
    setBlockId((id) => (id && blocks.some((b) => b.id === id) ? id : null));
    if (!regions.some((r) => r.value === region)) setRegion(regions[0]?.value ?? 'upper-limb');
    // blocks/regions follow the population prop; keying on it avoids re-running on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [population]);

  const block = blocks.find((b) => b.id === blockId) ?? null;
  const perSide = block ? (population === 'adult' ? !!block.adultPerSide : !!block.pedsPerSide) : false;
  const volume = block ? blockVolumeMl(block, population, weightKg) : null;
  const safetyPopulation = defaultPopulation(ageYears);
  const safetyVolume = block ? blockVolumeMl(block, safetyPopulation, weightKg) : null;
  const banded = !!block?.pedsVolumeBands?.length && population === 'pediatric' && weightKg !== null && weightKg > 0;
  const volumeMultiplier = side === 'both' ? 2 : 1;

  const selectBlock = (id: string) => {
    setBlockId(id);
    setSide(null);
    setConfirmed(false);
  };

  // A block card from another region must not sit under the new region's list.
  const selectRegion = (next: Region) => {
    setRegion(next);
    setBlockId(null);
    setSide(null);
    setConfirmed(false);
  };

  const selectSide = (next: Side) => {
    setSide(next);
    setConfirmed(false);
  };

  const sideOptions: { value: Side; label: string }[] = perSide
    ? [
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' },
        { value: 'both', label: 'Both sides' },
      ]
    : [
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' },
      ];

  const entryLabel = (() => {
    if (!block) return 'Block';
    const s = side === 'left' ? 'L' : side === 'right' ? 'R' : 'bilateral';
    return `Block: ${block.name} (${s})`;
  })();

  const perSideSuffix = perSide ? ' per side' : '';

  return (
    <>
      <StepSection id="prepare">
      <SegmentedControl<Region> ariaLabel="Block region" value={region} options={regions} onChange={selectRegion} />

      <section aria-label="Block selection" className="flex flex-col gap-2">
        <div role="radiogroup" aria-label="Block" className="flex flex-wrap gap-1.5">
          {blocks
            .filter((b) => b.region === region)
            .map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={b.id === blockId}
                onClick={() => selectBlock(b.id)}
                className={`min-h-[48px] rounded-xl border px-3 text-xs font-bold touch-manipulation ${
                  b.id === blockId ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                {b.name}
              </button>
            ))}
        </div>

        {block && (
          <section aria-label={block.name} className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-clinical-card p-3">
            <p className="text-sm font-bold text-slate-100">{block.name}</p>
            <ul className="list-disc pl-5 text-xs text-slate-300">
              {block.indications.map((ind) => (
                <li key={ind}>{ind}</li>
              ))}
            </ul>
            <p className="text-xs text-slate-400">Typical agents: {agentNames(block.typicalAgents)}</p>

            {volume ? (
              <p className="font-mono text-sm font-semibold text-cyan-200">
                {banded
                  ? `Weight-band volume (Miller Table 45-11): ${num(volume[0])} mL${perSideSuffix}`
                  : `Cited volume: ${rangeText(volume)} mL${perSideSuffix}`}
              </p>
            ) : population === 'pediatric' ? (
              <div className="flex flex-col gap-1">
                <p className="text-xs font-semibold text-slate-300">Enter actual weight to calculate</p>
                {block.pedsMlPerKg && (
                  <p className="font-mono text-xs text-slate-400">
                    {rangeText(block.pedsMlPerKg)} mL/kg
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs font-semibold text-slate-300">Cited volume not specified in this build.</p>
            )}

            {volume && population === 'pediatric' && !banded && block.pedsMlPerKg && (
              <p className="font-mono text-xs text-slate-400">
                {rangeText(block.pedsMlPerKg)} mL/kg
              </p>
            )}

            {block.cautions.map((c) => (
              <WarningBanner key={c} level="amber">
                {c}
              </WarningBanner>
            ))}
            <SourceBadge sourceIds={block.sourceIds} />

            <SegmentedControl<Side> ariaLabel="Side" value={side} options={sideOptions} onChange={selectSide} />
            <label className="flex min-h-[48px] items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-semibold text-slate-200">
              <input type="checkbox" className="h-6 w-6" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
              Site and side confirmed (stop before you block)
            </label>
          </section>
        )}
      </section>
      </StepSection>

      <StepSection id="dose">
        {block ? (
          <>
            {/* Do not reuse entryLabel here: with no side chosen it reads "(bilateral)", which is misleading next to a side prompt. */}
            <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-200">
              <span>{block.name}{' · '}</span>
              <Chip variant={side !== null && confirmed ? 'ok' : 'caution'}>
                {side === 'left'
                  ? confirmed ? 'Left · confirmed' : 'Left · not confirmed'
                  : side === 'right'
                    ? confirmed ? 'Right · confirmed' : 'Right · not confirmed'
                    : side === 'both'
                      ? confirmed ? 'Both sides · confirmed' : 'Both sides · not confirmed'
                      : 'side not chosen'}
              </Chip>
            </p>
            <LaLogForm
              key={block.id}
              population={population}
              labelFor={() => entryLabel}
              gate={{
                ok: side !== null && confirmed,
                message: 'Choose a side and confirm the site and side before logging.',
              }}
              suggestedVolumeMl={volume ? { ml: volume[0], label: banded ? 'weight-band volume' : 'low end of the cited volume' } : undefined}
              volumeMultiplier={volumeMultiplier}
              volumeCeiling={safetyVolume ? { ml: safetyVolume[1], level: safetyPopulation === 'pediatric' ? 'red' : 'amber' } : undefined}
              epinephrineForbidden={
                block.noEpinephrine ? block.cautions.find((c) => /NEVER add epinephrine/i.test(c)) : undefined
              }
              onLogged={() => setConfirmed(false)}
            />
          </>
        ) : (
          <div className="flex flex-col gap-2 rounded-2xl border border-clinical-border bg-clinical-card p-3">
            <p className="text-sm text-slate-200">Choose a block and confirm the site and side on Prepare before dosing.</p>
            <button type="button" onClick={() => goTo('prepare')} className="min-h-[48px] rounded-xl bg-cyan-700 px-3 font-bold text-white touch-manipulation">Go to Prepare</button>
          </div>
        )}
      </StepSection>
    </>
  );
};
