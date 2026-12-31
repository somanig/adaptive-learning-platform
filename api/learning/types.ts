export type LearningState = 'not_assessed' | 'developing' | 'approaching' | 'mastered' | 'refresh_due';

export type SessionKind = 'practice' | 'check' | 'diagnostic';
export type ItemSource = 'generated' | 'reviewed_bank';

export interface LearningAttempt {
  id: string;
  learnerId: string;
  objectiveId: string;
  sessionKind: SessionKind;
  itemSource: ItemSource;
  correct: boolean;
  hintsUsed: number;
  occurredAt: string;
}

export interface ObjectiveMastery {
  learnerId: string;
  objectiveId: string;
  state: LearningState;
  generatedPracticeCount: number;
  reviewedCheckCount: number;
  reviewedCheckCorrect: number;
  lastAttemptAt: string | null;
  updatedAt: string;
}

export interface MasteryUpdate {
  mastery: ObjectiveMastery;
  changed: boolean;
  reason: string;
}
