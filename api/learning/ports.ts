import type {
  GradeLevel,
  HintLevel,
  LearningState,
  ObjectiveProgressRecord,
  Pathway,
  PracticeMethod,
} from '../content/types/domain';
import type {
  PublicationStatus,
  QuestionFormat,
  QuarantineStatus,
  StudentDeliveredQuestion,
} from '../content/types/questionBank';
import type { TaskPurpose } from '../content/types/domain';
import type { StudentPathway, PathwayStepState } from './pathwayPlan';
export type SessionKind = 'practice' | 'check' | 'diagnostic';
export type ItemSource = 'bank' | 'generated';
export type LearningMode = 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention';
export interface AttemptEvidence {
  attemptId: string;
  learnerId: string;
  objectiveId: string;
  sessionKind: SessionKind;
  itemSource: ItemSource;
  itemReleased: boolean;
  correct: boolean;
  skipped?: boolean;
  isInvalidFormat?: boolean;
  isUnavailable?: boolean;
  hintsUsed: number;
  maxHintLevel?: HintLevel;
  misconceptionCode?: string;
  resolvesMisconceptionCodes?: string[];
  mode?: LearningMode;
  evidenceGroupId?: string;
  difficulty?: number;
  /** Student-facing practice approach; not interchangeable with learning mode. */
  practiceMethod?: PracticeMethod;
  at: string;
}
export interface MasteryRecord {
  learnerId: string;
  objectiveId: string;
  state: LearningState;
  evidenceCount: number;
  lastSeen: string;
  nextReviewAt: string | null;
  strength: number;
  progress: ObjectiveProgressRecord;
}
export interface AttemptsReader {
  listRecentAttempts(learnerId: string, options?: { limit?: number }): Promise<AttemptEvidence[]>;
}
export interface MasteryStore {
  getMastery(learnerId: string, objectiveId: string): Promise<MasteryRecord | null>;
  saveMastery(record: MasteryRecord): Promise<void>;
  listMasteryByLearner(learnerId: string): Promise<MasteryRecord[]>;
  hasProcessedAttempt(learnerId: string, attemptId: string): Promise<boolean>;
  markAttemptProcessed(learnerId: string, attemptId: string): Promise<void>;
}
export type StoredPathway = {
  pathway: StudentPathway;
  progress: PathwayStepState[];
};

export interface PathwayStore {
  savePathway(entry: StoredPathway): Promise<void>;
  getPathway(learnerId: string, pathwayId: string): Promise<StoredPathway | null>;
  listPathwaysByLearner(learnerId: string): Promise<StoredPathway[]>;
}

export interface QuestionPoolQuery {
  objectiveId?: string;
  level?: GradeLevel;
  pathway?: Pathway;
}
export interface QuestionChooser {
  listEligibleQuestions(query?: QuestionPoolQuery): StudentDeliveredQuestion[];
}
export interface CalibratedCandidateQuestion {
  questionId: string;
  legacyItemId?: string;
  objectiveId: string;
  level: GradeLevel;
  pathway: Pathway;
  purpose?: TaskPurpose;
  format?: QuestionFormat;
  variantFamilyId: string;
  publicationStatus?: PublicationStatus;
  isActive?: boolean;
  quarantineStatus?: QuarantineStatus;
}
export interface CalibratedCandidate {
  question: CalibratedCandidateQuestion;
  internalDifficultyLevel: number;
}
export interface CalibratedQuestionLookup {
  getPublicQuestion(questionId: string): Promise<CalibratedCandidateQuestion | null>;
  getInternalDifficultyLevel(questionId: string): Promise<number | null>;
}
