import React from 'react';
import { listsFor } from '../lib/phases';
import { StepFrame, StepSection, useStepState } from '../components/ui/StepFrame';
import { MedsPanel } from '../components/MedsPanel';
import { PreopNotePanel } from '../components/PreopNotePanel';
import { AssessView } from './AssessView';
import { ChecklistsView } from './ChecklistsView';
import { RecordPanel } from '../components/record/RecordPanel';

const STEPS = [
  { id: 'assess', title: 'Assess' },
  { id: 'meds', title: 'Medications' },
  { id: 'fasting', title: 'Fasting' },
  { id: 'note', title: 'Note' },
];

/** Pre-op as four guided steps. Every section stays mounted, so typed values and ticks survive step changes. */
export const PreopView: React.FC = () => {
  const [step, setStep] = useStepState('assess');
  return (
    <StepFrame eyebrow="Pre-op" steps={STEPS} current={step} onChange={setStep}>
      <StepSection id="assess"><AssessView /></StepSection>
      <StepSection id="meds"><MedsPanel /></StepSection>
      <StepSection id="fasting"><ChecklistsView phaseLists={listsFor('preop')} /></StepSection>
      <StepSection id="note"><PreopNotePanel /><RecordPanel sections={['preop']} /></StepSection>
    </StepFrame>
  );
};
