import type { LearningAttempt, ObjectiveMastery } from './types';

/** Reads immutable attempt evidence for one learner and objective. */
export interface AttemptsReader {
  listAttempts(learnerId: string, objectiveId: string): Promise<readonly LearningAttempt[]>;
}

/** Stores the current evidence-derived state for one learner and objective. */
export interface MasteryStore {
  getMastery(learnerId: string, objectiveId: string): Promise<ObjectiveMastery | null>;
  putMastery(mastery: ObjectiveMastery): Promise<void>;
}
