import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { decimalPlaces } from '../../lib/calc/format';
import { KeypadModal } from '../KeypadModal';

interface NumericStepperProps {
  label: string;
  value: number | null;
  unit: string;
  step: number;
  min: number;
  max: number;
  decimals?: number;
  /** Placeholder shown while value is null. */
  emptyText?: string;
  onChange: (value: number) => void;
  /** Extra coarse step buttons, e.g. [5] adds -5 / +5. */
  coarseStep?: number;
  allowKeypad?: boolean;
  keypadTitle?: string;
}

export type StepperCommitKind = 'exact' | 'clamped-min' | 'clamped-max' | 'rounded';

export interface StepperCommitResult {
  value: number;
  kind: StepperCommitKind;
}

/** Shows at least `decimals` places, preserving extra significant decimals so saved and displayed values match. */
export const formatStepperValue = (value: number, decimals: number): string => {
  const clean = Number(value.toFixed(4));
  const dp = Math.max(decimals, decimalPlaces(clean));
  return clean.toFixed(dp);
};

export const commitStepperValue = (raw: number, min: number, max: number, decimals: number): StepperCommitResult => {
  const rounded = Number(raw.toFixed(decimals));
  if (raw < min || rounded < min) return { value: min, kind: 'clamped-min' };
  if (raw > max || rounded > max) return { value: max, kind: 'clamped-max' };
  if (Math.abs(raw - rounded) > 1e-9) return { value: rounded, kind: 'rounded' };
  return { value: rounded, kind: 'exact' };
};

export const stepperNoticeText = (result: StepperCommitResult, decimals: number, unit: string): string | null => {
  switch (result.kind) {
    case 'clamped-min':
      return `Adjusted to minimum (${formatStepperValue(result.value, decimals)} ${unit})`;
    case 'clamped-max':
      return `Adjusted to maximum (${formatStepperValue(result.value, decimals)} ${unit})`;
    case 'rounded':
      return `Rounded to ${formatStepperValue(result.value, decimals)} ${unit}`;
    case 'exact':
      return null;
  }
};

export const NumericStepper: React.FC<NumericStepperProps> = ({
  label,
  value,
  unit,
  step,
  min,
  max,
  decimals = 0,
  emptyText = 'Tap to enter',
  onChange,
  coarseStep,
  allowKeypad = true,
  keypadTitle,
}) => {
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const applyRaw = (raw: number) => {
    const res = commitStepperValue(raw, min, max, decimals);
    setNotice(stepperNoticeText(res, decimals, unit));
    onChange(res.value);
  };
  const bump = (delta: number) => {
    const base = value ?? min;
    applyRaw(base + delta);
  };

  const btn =
    'min-h-[48px] min-w-[48px] rounded-xl bg-slate-800 active:bg-slate-700 text-slate-100 font-mono font-bold flex items-center justify-center select-none touch-manipulation border border-slate-700/60 disabled:opacity-40';

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-slate-400">{label}</span>
      <div className="flex items-stretch gap-1.5">
        {coarseStep ? (
          <button type="button" className={`${btn} text-xs`} onClick={() => bump(-coarseStep)} disabled={value === null} aria-label={`Decrease ${label} by ${coarseStep}`}>
            -{coarseStep}
          </button>
        ) : null}
        <button type="button" className={btn} onClick={() => bump(-step)} disabled={value === null} aria-label={`Decrease ${label}`}>
          <Minus className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => allowKeypad && setKeypadOpen(true)}
          className="flex-1 min-h-[48px] rounded-xl bg-slate-950 border border-slate-700 hover:border-cyan-500/60 flex items-baseline justify-center gap-1 px-2 touch-manipulation"
          aria-label={`Enter ${label}`}
        >
          {value === null ? (
            <span className="self-center text-sm text-slate-400">{emptyText}</span>
          ) : (
            <>
              <span className="text-2xl font-mono font-bold text-cyan-300 tabular-nums">{formatStepperValue(value, decimals)}</span>
              <span className="text-xs font-semibold text-slate-400">{unit}</span>
            </>
          )}
        </button>
        <button type="button" className={btn} onClick={() => bump(step)} disabled={value === null} aria-label={`Increase ${label}`}>
          <Plus className="w-5 h-5" />
        </button>
        {coarseStep ? (
          <button type="button" className={`${btn} text-xs`} onClick={() => bump(coarseStep)} disabled={value === null} aria-label={`Increase ${label} by ${coarseStep}`}>
            +{coarseStep}
          </button>
        ) : null}
      </div>
      {notice && <p role="status" className="text-xs text-amber-300">{notice}</p>}
      {allowKeypad && (
        <KeypadModal
          title={keypadTitle ?? `Enter ${label}`}
          initialValue={value ?? min}
          unit={unit}
          min={min}
          max={max}
          allowDecimal={decimals > 0}
          isOpen={keypadOpen}
          onClose={() => setKeypadOpen(false)}
          onConfirm={applyRaw}
        />
      )}
    </div>
  );
};
