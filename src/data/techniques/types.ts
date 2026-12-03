export type AnesthesiaType = 'ga' | 'neuraxial' | 'block' | 'sedation' | 'tiva';
export type TechniqueId = Exclude<AnesthesiaType, 'ga'>;
export type Population = 'adult' | 'pediatric';
export type StepPopulation = Population | 'both';

export interface TechniqueStep {
  id: string;
  text: string;
  note?: string;
  critical?: boolean;
  population: StepPopulation;
  sourceIds: string[];
}

export type PhaseId = 'prepare' | 'perform' | 'monitor' | 'complications';

export interface TechniquePhase {
  id: PhaseId;
  title: string;
  steps: TechniqueStep[];
}

export interface TechniqueTimer {
  id: string;
  label: string;
  /** Alert interval choices in seconds; omit for a plain stopwatch. */
  alertOptions?: number[];
}

export interface TechniqueRecord {
  id: TechniqueId;
  title: string;
  phases: TechniquePhase[];
  timers: TechniqueTimer[];
  sourceIds: string[];
}
