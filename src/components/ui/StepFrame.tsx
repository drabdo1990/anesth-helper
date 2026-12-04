import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { clampIndex, nextStepId, prevStepId, stepIndexOf, type StepDef } from '../../lib/steps';
import { useAppStore } from '../../store/useAppStore';
import { Chip } from './Chip';

const StepContext = createContext<{ current: string; goTo: (id: string) => void }>({ current: '', goTo: () => {} });
export const useStepNav = () => useContext(StepContext);

/** Step id with a reset to the first step on New case. */
export const useStepState = (firstId: string): [string, (id: string) => void] => {
  const epoch = useAppStore((s) => s.caseEpoch);
  const [id, setId] = useState(firstId);
  useEffect(() => setId(firstId), [epoch, firstId]);
  return [id, setId];
};

/** Content for one or more steps. Always mounted (so state survives step changes) and hidden when not current. */
export const StepSection: React.FC<{ id: string | string[]; children: React.ReactNode }> = ({ id, children }) => {
  const { current } = useStepNav();
  const show = Array.isArray(id) ? id.includes(current) : id === current;
  return (
    <div className={show ? 'flex flex-col gap-3' : 'hidden'} aria-hidden={!show}>
      {children}
    </div>
  );
};

interface StepFrameProps {
  eyebrow: string;
  steps: StepDef[];
  current: string;
  onChange: (id: string) => void;
  context?: string;
  pinned?: React.ReactNode;
  children: React.ReactNode;
}

export const StepFrame: React.FC<StepFrameProps> = ({ eyebrow, steps, current, onChange, context, pinned, children }) => {
  const index = stepIndexOf(steps, current);
  const step = steps[index];
  const title = useRef<HTMLHeadingElement>(null);
  const activeSegment = useRef<HTMLButtonElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: 'start' });
  }, [step.id]);

  useEffect(() => {
    activeSegment.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [step.id]);

  const prev = steps[clampIndex(index - 1, steps.length)];
  const next = steps[clampIndex(index + 1, steps.length)];
  const navBtn =
    'flex min-h-[48px] flex-1 items-center justify-center rounded-xl border px-3 py-2 text-center text-sm font-semibold leading-tight touch-manipulation disabled:opacity-40';

  return (
    <StepContext.Provider value={{ current: step.id, goTo: onChange }}>
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-300">{eyebrow}</p>
          <h2 ref={title} tabIndex={-1} className="text-xl font-extrabold leading-tight outline-none">{step.title}</h2>
          <div className="mt-1 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-600 text-xs font-extrabold text-white">{index + 1}</span>
            <Chip variant="ok">of {steps.length}</Chip>
            {context && <span className="text-xs text-slate-400">{context}</span>}
          </div>
        </div>

        <div role="list" className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label={`${eyebrow} steps`}>
          {steps.map((s, i) => (
            <div key={s.id} role="listitem" className="min-w-[48px] flex-1">
              <button
                ref={s.id === step.id ? activeSegment : undefined}
                type="button"
                aria-label={`Step ${i + 1}: ${s.title}`}
                aria-current={s.id === step.id ? 'step' : undefined}
                onClick={() => onChange(s.id)}
                className="flex min-h-[48px] w-full items-center touch-manipulation"
              >
                <span className={`h-1.5 w-full rounded-full ${i <= index ? 'bg-emerald-500' : 'bg-slate-800'}`} />
              </button>
            </div>
          ))}
        </div>

        {pinned}
        {children}

        <div className="flex gap-2 pt-1">
          <button type="button" disabled={index === 0} onClick={() => onChange(prevStepId(steps, step.id))}
            className={`${navBtn} border-clinical-border bg-clinical-card text-slate-200`}>
            ‹ {index === 0 ? 'Back' : prev.title}
          </button>
          <button type="button" disabled={index === steps.length - 1} onClick={() => onChange(nextStepId(steps, step.id))}
            className={`${navBtn} border-cyan-700 bg-cyan-700 text-white`}>
            {index === steps.length - 1 ? 'Next' : next.title} ›
          </button>
        </div>
      </div>
    </StepContext.Provider>
  );
};
