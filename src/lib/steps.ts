export interface StepDef { id: string; title: string }

export const clampIndex = (i: number, n: number): number => Math.min(Math.max(i, 0), Math.max(n - 1, 0));
export const stepIndexOf = (steps: StepDef[], id: string): number => Math.max(steps.findIndex((s) => s.id === id), 0);
export const nextStepId = (steps: StepDef[], id: string): string => steps[clampIndex(stepIndexOf(steps, id) + 1, steps.length)].id;
export const prevStepId = (steps: StepDef[], id: string): string => steps[clampIndex(stepIndexOf(steps, id) - 1, steps.length)].id;
