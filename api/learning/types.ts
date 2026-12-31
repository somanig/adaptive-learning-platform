export type LearningState =
  | 'not_assessed' | 'evidence_gathering' | 'in_progress'
  | 'developing_with_support' | 'approaching_independent'
  | 'demonstrated_independently' | 'retention_check_due' | 'refresh_needed';

export type SessionKind = 'guided' | 'independent' | 'transfer' | 'retention' | 'diagnostic';
export type ItemSource = 'generated' | 'reviewed_bank';
export type AttemptOutcome = 'correct' | 'incorrect' | 'skipped' | 'invalid_format';
export type DifficultyBand = 'foundational' | 'standard' | 'stretch';
export type QuestionPurpose = 'guided_practice' | 'independent_check' | 'transfer' | 'retention_check';

export interface LearningAttempt {
  id: string;
  learnerId: string;
  objectiveId: string;
  sessionId: string;
  variantFamilyId: string;
  questionId: string;
  sessionKind: SessionKind;
  itemSource: ItemSource;
  purpose: QuestionPurpose;
  outcome: AttemptOutcome;
  difficulty: number;
  hintsUsed: number;
  maxHintLevel: number;
  retries: number;
  occurredAt: string;
}

export interface ObjectiveMastery {
  learnerId: string;
  objectiveId: string;
  state: LearningState;
  attempts: number;
  distinctEvidenceGroups: number;
  guidedCorrect: number;
  guidedTotal: number;
  independentCorrect: number;
  independentTotal: number;
  transferCorrect: number;
  transferTotal: number;
  retentionCorrect: number;
  retentionTotal: number;
  skippedCount: number;
  hintsUsed: number;
  maxHintLevelUsed: number;
  misconceptionTags: string[];
  evidenceGroupIds: string[];
  hasHistoricalDemonstration: boolean;
  lastObservedAt: string | null;
  updatedAt: string;
}

export interface MasteryUpdate {
  mastery: ObjectiveMastery;
  changed: boolean;
  reason: string;
}

export interface LearningQuestion {
  questionId: string;
  objectiveId: string;
  level: string;
  pathway: string;
  purpose: QuestionPurpose;
  format: string;
  difficulty: number;
  difficultyBand: DifficultyBand;
  variantFamilyId: string;
  publicationStatus: 'published' | 'unpublished_draft' | 'retired' | 'superseded';
  isActive: boolean;
  quarantineStatus: 'none' | 'quarantined_hint_leak' | 'quarantined_human_review' | 'quarantined_legacy_mapping';
  requiresHumanReview: boolean;
  source: 'reviewed_bank' | 'generated';
}

export interface ObjectiveDefinition {
  id: string;
  code: string;
  level: string;
  pathway: string;
  strand: string;
  prerequisites: string[];
}

export interface Recommendation {
  objective: ObjectiveDefinition;
  purpose: QuestionPurpose;
  reasonType: 'guided_practice' | 'independent_check' | 'transfer_check' | 'retention_check' | 'session_pause_prompt' | 'content_unavailable';
  ruleId: string;
  headline: string;
  rationale: string;
  selectedQuestion?: LearningQuestion;
}
