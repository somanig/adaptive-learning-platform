export type GeneratorStrand = 'Number and Algebra' | 'Measurement and Geometry' | 'Statistics';

export interface GeneratedCandidate {
  id: string;
  objectiveId: string;
  templateId: string;
  templateVersion: string;
  strand: GeneratorStrand;
  prompt: string;
  answer: string;
  seed: number;
  parameters: Readonly<Record<string, number | string>>;
}

export interface StudentGeneratedQuestion {
  id: string;
  objectiveId: string;
  templateId: string;
  templateVersion: string;
  strand: GeneratorStrand;
  prompt: string;
  masteryEligible: false;
  source: 'approved_template';
}

export interface GeneratorTemplate {
  readonly id: string;
  readonly version: string;
  readonly strand: GeneratorStrand;
  readonly approved: true;
  generate(seed: number, objectiveId: string): GeneratedCandidate;
  computeAnswer(parameters: Readonly<Record<string, number | string>>): string;
}

export interface GenerationResult {
  question: StudentGeneratedQuestion;
  reviewStatus: 'in_review';
}
