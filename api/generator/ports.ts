import type { GeneratedCandidate } from './types';

export interface GeneratorStore {
  hasDuplicatePrompt(prompt: string): Promise<boolean>;
  saveCandidate(candidate: GeneratedCandidate): Promise<void>;
  flagForReview(candidateId: string): Promise<boolean>;
}

export interface GeneratorFlagStore {
  getGlobalEnabled(): Promise<boolean | null>;
  getObjectiveEnabled(objectiveId: string): Promise<boolean | null>;
  setGlobalEnabled(actorRole: unknown, enabled: unknown): Promise<void>;
  setObjectiveEnabled(actorRole: unknown, objectiveId: unknown, enabled: unknown): Promise<void>;
}
