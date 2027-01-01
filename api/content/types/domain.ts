import type { DifficultyBand, StudentDeliveredQuestion } from './questionBank';

export type UserRole = 'student' | 'parent' | 'reviewer' | 'admin';

export type GradeLevel = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6';

export type Pathway = 'Core' | 'Standard' | 'Foundation';

export type MathStrand =
  | 'Whole Numbers'
  | 'Fractions & Decimals'
  | 'Ratio & Percentage'
  | 'Measurement & Geometry'
  | 'Data Analysis'
  | 'Algebra';

export type VisualModelType =
  | 'number_bond'
  | 'place_value'
  | 'fraction_strips'
  | 'bar_model'
  | 'area_grid'
  | 'ratio_scaler'
  | 'percent_grid'
  | 'angle_dial'
  | 'algebra_balance';

// ---------- WS02 v0.7: 8 Official Objective-Level Learning States ----------
export type LearningState =
  | 'not_assessed'
  | 'evidence_gathering'
  | 'in_progress'
  | 'developing_with_support'
  | 'approaching_independent'
  | 'demonstrated_independently'
  | 'retention_check_due'
  | 'refresh_needed';

// Backward-compatible alias during incremental upgrades
export type MasteryStatus = LearningState;

// ---------- WS02 v0.7: 12 Official Student Intelligence Dimensions ----------
export type SlpDimension =
  | 'conceptual_understanding'
  | 'knowledge_retrieval'
  | 'procedural_fluency'
  | 'problem_interpretation'
  | 'representation_skills'
  | 'strategy_selection'
  | 'logical_reasoning'
  | 'multi_step_problem_solving'
  | 'transfer_of_learning'
  | 'self_monitoring'
  | 'response_to_feedback'
  | 'knowledge_retention';

export const SLP_DIMENSION_LABELS: Record<SlpDimension, string> = {
  conceptual_understanding: 'Conceptual understanding',
  knowledge_retrieval: 'Knowledge retrieval',
  procedural_fluency: 'Procedural fluency',
  problem_interpretation: 'Problem interpretation',
  representation_skills: 'Representation skills',
  strategy_selection: 'Strategy selection',
  logical_reasoning: 'Logical reasoning',
  multi_step_problem_solving: 'Multi-step problem solving',
  transfer_of_learning: 'Transfer of learning',
  self_monitoring: 'Self-monitoring',
  response_to_feedback: 'Response to feedback',
  knowledge_retention: 'Knowledge retention',
};

export type EvidenceConfidence = 'low' | 'moderate' | 'strong';

// ---------- WS03 v0.1: 9-Stage Content Lifecycle & Mapping Status ----------
export type ContentLifecycleStatus =
  | 'unmapped'
  | 'candidate'
  | 'draft'
  | 'in_review'
  | 'validated'
  | 'approved_published'
  | 'changes_requested'
  | 'superseded'
  | 'retired';

export type ReviewStatus = ContentLifecycleStatus;

// ---------- WS03 v0.1: 11-Level Configurable Curriculum Hierarchy ----------
export type CurriculumNodeType =
  | 'framework'
  | 'stage'
  | 'grade'
  | 'subject'
  | 'strand'
  | 'topic'
  | 'subtopic'
  | 'learning_objective'
  | 'knowledge_component'
  | 'skill'
  | 'observable_competency';

export interface OfficialSourceRecord {
  sourceId: string;
  title: string;
  authority: string;
  versionLabel: string;
  effectivePeriod: string;
  url: string;
  status: 'reference_only_unverified' | 'pending_official_validation';
  disclaimer: string;
}

export interface CurriculumNode {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
  nodeType: CurriculumNodeType;
  code: string;
  title: string;
  parentId: string | null;
  sourceId: string;
}

export interface PrerequisiteEdge {
  fromObjectiveId: string;
  toObjectiveId: string;
  type: 'required' | 'supporting' | 'recommended';
  rationale: string;
}

// ---------- WS02 §5.1 / WS03 §8: 9-Attribute Difficulty Vector ----------
export interface DifficultyVector {
  numberComplexity: 1 | 2 | 3 | 4;
  steps: 1 | 2 | 3 | 4;
  abstraction: 1 | 2 | 3 | 4;
  representation: 1 | 2 | 3 | 4;
  contextFamiliarity: 1 | 2 | 3 | 4;
  reasoningDemand: 1 | 2 | 3 | 4;
  languageLoad: 1 | 2 | 3 | 4;
  scaffolding: 1 | 2 | 3 | 4;
  transferDemand: 1 | 2 | 3 | 4;
}

// ---------- WS03 §7 & §9: Task Purpose, Interaction & Deterministic Evaluator ----------
export type TaskPurpose =
  | 'diagnostic_broad'
  | 'diagnostic_targeted'
  | 'teaching'
  | 'guided_practice'
  | 'independent_check'
  | 'transfer'
  | 'retention_check';

export type InteractionType = 'single_choice' | 'numeric_input' | 'fraction_input';

export interface EvaluatorSpec {
  evaluatorId: string;
  evaluatorVersion: string;
  evaluatorType: 'exact_choice' | 'deterministic_numeric' | 'deterministic_fraction';
  canonicalAnswer: string;
  acceptedEquivalents?: string[];
  unit?: string;
  tolerance?: number;
  allowEquivalentForms?: boolean;
  requireSimplified?: boolean;
  stemAllowedNumbers?: string[];
}

// ---------- WS06 §7: 5-Level Hint Ladder (L0–L4) ----------
export type HintLevel = 0 | 1 | 2 | 3 | 4;

export interface HintLadder {
  L0: string; // Nudge / Focus
  L1: string; // Concept Cue
  L2: string; // Strategic Step
  L3: string; // Partial Scaffold (answer blanked)
  L4: string; // Parallel Worked Solution (marked as supported)
}

export interface WorkedStep {
  title: string;
  expression: string;
  explanation: string;
}

export interface AnswerOption {
  id: string;
  label: string;
  isCorrect: boolean;
  misconceptionCode?: string;
  misconceptionSummary?: string;
  simulatedTutorNote: string;
}

export interface PracticeItem {
  id: string;
  /** Stable ID from SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG. */
  microTopicId?: string;
  taskVersionId: string;
  variantFamilyId: string;
  purpose: TaskPurpose;
  interactionType: InteractionType;
  prompt: string;
  contextLabel: string;
  inputPlaceholder?: string;
  unitLabel?: string;
  options: AnswerOption[];
  hints: [string, string, string];
  hintLadder: HintLadder;
  evaluator: EvaluatorSpec;
  difficulty: DifficultyVector;
  slpDimensions: SlpDimension[];
  solutionSummary: string;
  keyTakeaway: string;
  isTransferVariant?: boolean;
  isRetentionVariant?: boolean;
  misconceptionHintsByCode?: Record<string, string>;
}

export interface VisualModelConfig {
  type: VisualModelType;
  caption: string;
  defaultA: number;
  defaultB: number;
  defaultC?: number;
  labelA?: string;
  labelB?: string;
  unit?: string;
}

export type MoeStrand =
  | 'Number and Algebra'
  | 'Measurement and Geometry'
  | 'Statistics';

export type ContentOrigin =
  | 'official_syllabus_mapped'
  | 'original_instructional_strategy'
  | 'legacy_demo_needs_remapping'
  | 'temp_demo';

export type CohortKey =
  | 'P1'
  | 'P2'
  | 'P3'
  | 'P4'
  | 'P5_Standard'
  | 'P5_Foundation'
  | 'P6_Standard'
  | 'P6_Foundation';

export interface MoeLearningOutcome {
  ref: string; // e.g. '1.1', '2.3'
  statement: string;
  subPoints?: string[];
  noCalculator?: boolean;
}

export interface MoeSyllabusTopic {
  id: string; // stable opaque topic ID e.g. 'moe25_p6s_ratio_1'
  cohort: CohortKey;
  level: GradeLevel;
  pathway: Pathway;
  strand: MoeStrand;
  subStrand: string;
  topicNumber: number;
  topic: string;
  pdfPage: number;
  syllabusVersion: string;
  outcomes: MoeLearningOutcome[];
  prerequisites: string[]; // other MoeSyllabusTopic IDs
  relatedSkills: string[];
  relatedProcesses: string[];
  mappedObjectiveIds: string[]; // IDs in CURRICULUM_OBJECTIVES
  validationStatus:
    | 'extracted_from_official_pdf'
    | 'mapped_to_original_content'
    | 'educator_review_pending'
    | 'educator_validated';
}

export interface MoeFrameworkMetadata {
  sourceId: string;
  title: string;
  editionLabel: string;
  updatedDate: string;
  copyrightNotice: string;
  pdfPath: string;
  totalPages: number;
  cohortTransitionNote: string;
  pathwayStructureNote: string;
  keyFocusAreas: string[];
  recurringThemes: { name: string; question: string; page: number }[];
  bigIdeas: { name: string; mainThemes: string; summary: string; page: number }[];
  pentagonComponents: { name: string; summary: string; page: number }[];
  skills: string[];
  processes: string[];
  competencies21cc: string[];
  pedagogyPhases: { phase: string; approaches: string[]; page: number }[];
  assessmentTypes: { kind: string; methods: string[]; page: number }[];
  disclaimer: string;
}

export interface CohortCompletenessStats {
  cohort: CohortKey;
  label: string;
  level: GradeLevel;
  pathway: Pathway;
  pdfPages: string;
  officialTopicsExtracted: number;
  topicsInDatabase: number;
  topicsWithContent: number;
  objectivesMapped: number;
  objectivesCreated: number;
  officialOutcomesCount: number;
  originalTeachingCompleted: number;
  practiceQuestionsCompleted: number;
  independentVerificationCompleted: number;
  adaptiveIntegrationCompleted: number;
  curriculumReviewCompleted: number;
  outstandingGapTopics: string[];
  misplacedOrDriftAlerts: string[];
  percentTopicsWithContent: number;
}

export interface ObjectiveCompletenessFlags {
  hasConceptSteps: boolean;
  hasWorkedExampleSteps: boolean;
  hasVisual: boolean;
  hasMisconceptions: boolean;
  hasGuidedItems: boolean;
  hasIndependentItems: boolean;
  hasTransferItem: boolean;
  hasRetentionItem: boolean;
  hasL0ToL4Hints: boolean;
  hasEvaluatorConfigured: boolean;
}

export interface SampleTaskMeta {
  taskVersionId: string;
  variantFamilyId: string;
  evaluatorVersion: string;
}

export interface ObjectiveEditorialSafetyItem {
  questionId: string;
  purpose: TaskPurpose;
  publicationStatus: 'unpublished_draft' | 'published' | 'retired' | 'superseded';
  quarantineStatus:
    | 'none'
    | 'quarantined_hint_leak'
    | 'quarantined_legacy_mapping'
    | 'quarantined_human_review';
  isActive: boolean;
  requiresHumanReview: boolean;
}

export interface LearningObjective {
  id: string;
  code: string;
  version: string;
  sourceId: string;
  sourceMappingNote: string;
  // Official MOE Oct 2025 syllabus provenance (optional for backwards compatibility)
  moeStrand?: MoeStrand;
  moeSubStrand?: string;
  officialTopicId?: string;
  officialSyllabusRef?: string;
  officialPdfPage?: number;
  contentOrigin?: ContentOrigin;
  scopeNote?: string;
  title: string;
  level: GradeLevel;
  pathway: Pathway;
  strand: MathStrand;
  topic: string;
  subtopic: string;
  knowledgeComponents: string[];
  skills: string[];
  observableCompetency: string;
  slpDimensions: SlpDimension[];
  difficultyVector: DifficultyVector;
  estimatedMinutes: number;
  prerequisites: string[];
  summary: string;
  conceptSteps: string[];
  visual: VisualModelConfig;
  workedExample: {
    problem: string;
    steps: WorkedStep[];
    finalAnswer: string;
  };
  guidedItems: PracticeItem[];
  independentItems: PracticeItem[];
  transferItem?: PracticeItem;
  retentionItem?: PracticeItem;
  completenessFlags?: ObjectiveCompletenessFlags;
  sampleTaskMeta?: SampleTaskMeta;
  editorialSafetySummary?: ObjectiveEditorialSafetyItem[];
  parentHomeActivity: {
    title: string;
    setting: string;
    steps: string;
  };
  commonMisconceptions: {
    code: string;
    title: string;
    remediation: string;
  }[];
  initialReviewStatus: ContentLifecycleStatus;
  authorId?: string;
}

// ---------- WS05 §8 / WS02: 6-Layer Evidence Separation ----------
export interface StudentResponse {
  responseId: string;
  idempotencyKey: string;
  sessionId: string;
  objectiveId: string;
  taskId: string;
  taskVersionId: string;
  questionId?: string;
  questionVersion?: string;
  officialTopicId?: string | null;
  /** Fine-grained curriculum node used for question selection and SLP evidence. */
  microTopicId?: string | null;
  cohort?: CohortKey;
  difficulty?: DifficultyVector;
  difficultyVersion?: string;
  deliveredAt?: string;
  retries?: number;
  evaluatorVersion: string;
  mode: 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention';
  interactionType: InteractionType;
  rawInput: string;
  isSkipped: boolean;
  isInvalidFormat: boolean;
  createdAt: string;
}

export interface ResponseEvent {
  eventId: string;
  responseId?: string;
  sessionId: string;
  eventType:
    | 'hint_opened'
    | 'explanation_viewed'
    | 'paused'
    | 'resumed'
    | 'skipped'
    | 'retry_started'
    | 'invalid_input'
    | 'fatigue_pause_offered';
  hintLevel?: HintLevel;
  payload?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface EvaluationResult {
  evaluationId: string;
  responseId: string;
  evaluatorId: string;
  evaluatorVersion: string;
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
  score: number; // 0..1 deterministic
  normalizedValue: string;
  feedback: string;
  misconceptionCode: string;
  createdAt: string;
}

/** The eight student-facing practice approaches supported by MEDHORA. */
export type PracticeMethod =
  | 'visual'
  | 'guided'
  | 'independent'
  | 'error-detective'
  | 'puzzle'
  | 'real-world'
  | 'two-ways'
  | 'mastery';

export interface EvidenceRecord {
  /** The method used to present this learning activity, separate from independence mode. */
  practiceMethod?: PracticeMethod;
  evidenceId: string;
  responseId: string;
  evaluationId: string;
  objectiveId: string;
  questionId?: string;
  questionVersion?: string;
  officialTopicId?: string | null;
  microTopicId?: string | null;
  cohort?: CohortKey;
  difficulty?: DifficultyVector;
  difficultyVersion?: string;
  deliveredAt?: string;
  retries?: number;
  hintUsage?: { count: number; maxLevel: HintLevel };
  variantFamilyId: string;
  evidenceGroupId: string;
  purpose: TaskPurpose;
  independenceFlag: boolean;
  supportLevel: HintLevel;
  correct: boolean;
  isSkipped: boolean;
  slpDimensions: SlpDimension[];
  createdAt: string;
}

export interface EvidenceInterpretation {
  interpretationId: string;
  evidenceId: string;
  objectiveId: string;
  slpDimension: SlpDimension;
  provisionalHypothesis: string;
  misconceptionCode?: string;
  internalConfidence: EvidenceConfidence;
  ruleVersion: string;
  createdAt: string;
}

export interface LearningStateHistoryEntry {
  state: LearningState;
  changedAt: string;
  reason: string;
  ruleVersion: string;
  evidenceGroupIds: string[];
}

export interface EvidenceCriteriaStatus {
  sufficientEvidence: boolean;
  independenceMet: boolean;
  varietyMet: boolean;
  coverageMet: boolean;
  consistencyMet: boolean;
  transferMet: boolean;
  noUnresolvedContradiction: boolean;
}

export interface ObjectiveProgressRecord {
  objectiveId: string;
  status: LearningState;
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
  maxHintLevelUsed: HintLevel;
  confidence: EvidenceConfidence;
  misconceptionTags: string[]; // Internal/adult only — NEVER shown to students
  criteria: EvidenceCriteriaStatus;
  evidenceGroupIds: string[];
  /** Distinct practice approaches observed; descriptive evidence, not a mastery shortcut. */
  practiceMethodsUsed?: PracticeMethod[];
  hasHistoricalDemonstration: boolean;
  nextReviewDueAt?: string;
  lastObservedAt: string;
  stateHistory: LearningStateHistoryEntry[];
  updatedAt: string;
  /** @deprecated retained only for cloud/demo backwards compatibility */
  evidenceScore?: number;
}

export interface AttemptRecord {
  attemptId: string;
  idempotencyKey?: string;
  objectiveId: string;
  mode: 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention';
  itemId: string;
  questionId?: string;
  questionVersion?: string;
  officialTopicId?: string | null;
  cohort?: CohortKey;
  purpose?: TaskPurpose;
  difficulty?: DifficultyVector;
  difficultyVersion?: string;
  deliveredAt?: string;
  retries?: number;
  hintUsage?: { count: number; maxLevel: HintLevel };
  taskVersionId?: string;
  variantFamilyId?: string;
  evidenceGroupId?: string;
  evaluatorVersion?: string;
  correct: boolean;
  isSkipped?: boolean;
  hintsUsed: number;
  supportLevel?: HintLevel;
  independenceFlag?: boolean;
  misconceptionCode: string;
  rawInput?: string;
  createdAt: string;
}

// ---------- WS04 §12 / STU-11: Resumable Learning Session ----------
export interface DiagnosticTaskReference {
  questionId: string;
  taskVersionId: string;
  objectiveId: string;
  stage: 'broad' | 'targeted';
}

export interface LearningSessionHint {
  level: HintLevel;
  text: string;
  wasFallback: boolean;
}

export interface LearningSessionResult {
  outcome: 'correct' | 'incorrect' | 'skipped' | 'partial';
  feedback: string;
  detailNote: string;
  summaryLine: string;
  correctOptionId: string | null;
}

export interface LearningSession {
  sessionId: string;
  learnerId: string;
  sessionType: 'diagnostic' | 'lesson';
  objectiveId?: string;
  stage: 'learn' | 'worked' | 'guided' | 'independent' | 'transfer' | 'retention' | 'summary' | 'diag_broad' | 'diag_targeted' | 'diag_done';
  status: 'active' | 'paused' | 'completed';
  currentIndex: number;
  draftInput?: string;
  hintsRevealed?: number;
  diagnosticAnswers?: Record<string, { outcome: string; objectiveId: string; isSkipped: boolean }>;
  // Exact immutable task identity/order for diagnostic recovery.
  diagnosticTaskRefs?: DiagnosticTaskReference[];
  // Exact current lesson question version; never silently re-select on resume.
  activeQuestionId?: string;
  activeTaskVersionId?: string;
  // Session-local selection history prevents repeats after restoration.
  sessionExposedQuestionIds?: string[];
  sessionVariantFamilyIds?: string[];
  sessionFormats?: string[];
  retries?: number;
  uncertaintyCount?: number;
  deliveredAt?: string;
  showBreakPrompt?: boolean;
  revealedHints?: LearningSessionHint[];
  practisedCount?: number;
  independentTriesCount?: number;
  skippedCount?: number;
  sessionResult?: LearningSessionResult;
  startedAt: string;
  updatedAt: string;
}

// ---------- WS04 / WS05: Minimal Guardian Consent & Learner Context ----------
export interface ConsentRecord {
  consentId: string;
  learnerId: string;
  guardianLabel: string;
  coreLearningConsent: boolean;
  aiSimulationNoticeAccepted: boolean;
  contextConfirmed: boolean;
  contextStatus: 'confirmed' | 'provisional_unconfirmed';
  policyVersion: string;
  status: 'active' | 'revoked';
  updatedAt: string;
}

export interface SyntheticLearner {
  profileId: string;
  alias: string;
  level: GradeLevel;
  pathway: Pathway;
  contextStatus: 'confirmed' | 'provisional_unconfirmed';
  isSynthetic: true;
  dailyTargetMinutes: number;
  weeklyMinutesLogged: number;
  lastActiveDate: string;
  priorityStrand: string;
  guardianNote: string;
  hasCompletedInitialSampling: boolean;
  progress: Record<string, ObjectiveProgressRecord>;
  attempts: AttemptRecord[];
  // 6-layer internal evidence store (synthetic local/demo)
  studentResponses: StudentResponse[];
  responseEvents: ResponseEvent[];
  evaluationResults: EvaluationResult[];
  evidenceRecords: EvidenceRecord[];
  evidenceInterpretations: EvidenceInterpretation[];
}

export interface ContentReviewRecord {
  reviewId: string;
  objectiveId: string;
  status: ContentLifecycleStatus;
  notes: string;
  misconceptionFlag: boolean;
  noMoeClaimVerified: boolean;
  authorId: string;
  reviewerId: string;
  reviewerEmail: string;
  version: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomDraftTask {
  id: string;
  objectiveId: string;
  title: string;
  prompt: string;
  interactionType: InteractionType;
  canonicalAnswer: string;
  hintL0: string;
  hintL1: string;
  hintL2: string;
  status: ContentLifecycleStatus;
  authorId: string;
  createdAt: string;
}

// ---------- WS06 v0.2: Configurable Proposal Weights (NOT approved WS02 formulas) ----------
export interface RecommendationWeights {
  wMisconception: number;
  wReviewDue: number;
  wActive: number;
  wNew: number;
  wExtension: number;
  varietyWindow: number;
  maxSuggestedMinutes: number;
}

export interface AdaptiveConfig {
  configVersion: string;
  slpAlgorithmVersion: string;
  spacedReviewDays: number;
  enforceNoSelfRating: boolean;
  showSimulatedAiLabel: boolean;
  showNoMoeDisclaimer: boolean;
  proposalWeights: RecommendationWeights;
  // Kept for backwards compatibility with deployed Firestore doc schema
  independentWeight: number;
  hintPenalty: number;
  consolidatingThreshold: number;
  demonstratedThreshold: number;
  updatedBy: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  logId: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

// ---------- WS06 v0.2: AI Provenance Metadata (Zero PII / Zero Chat Transcripts) ----------
export interface AIProvenanceRecord {
  schemaVersion: '2.0.0';
  requestId: string;
  correlationId: string;
  idempotencyKey: string;
  timestampUtc: string;
  status: 'DELIVERED' | 'FALLBACK_USED' | 'BLOCKED_SAFETY' | 'BLOCKED_ANSWER_LEAK';
  curriculumVersion: string;
  taskVersionId: string;
  hintLevel: HintLevel;
  providerId: 'mock_adapter' | 'static_ws03';
  modelVersion: string;
  promptVersion: string;
  fallbackUsed: boolean;
  validationOutcome:
    | 'PASS_NO_ANSWER_LEAK'
    | 'ANSWER_LEAK_BLOCKED'
    | 'SAFETY_DISTRESS_ESCALATED'
    | 'PII_REDACTED_PASS'
    | 'STATIC_FALLBACK';
  recommendationId?: string;
  recommendationRuleId?: string;
}

// ---------- WS06 §8: 9-Step Deterministic Recommendation Output ----------
export interface AdaptiveRecommendation {
  recommendationId: string;
  objective: LearningObjective;
  selectedTask?: PracticeItem;
  selectedQuestion?: StudentDeliveredQuestion;
  targetDifficultyBand?: DifficultyBand;
  poolAvailability?: {
    hasPublishedTasks: boolean;
    availablePurposes: TaskPurpose[];
    insufficientPoolMessage?: string;
  };
  reasonType:
    | 'diagnostic_sampling'
    | 'prerequisite_bridge'
    | 'remediation'
    | 'guided_practice'
    | 'independent_check'
    | 'transfer_check'
    | 'retention_check'
    | 'next_ready'
    | 'session_pause_prompt';
  studentPurposeLabel: 'Get started' | 'Learn' | 'Practise' | 'Try independently' | 'New challenge' | 'Revisit' | 'Take a break';
  ruleId: string;
  configVersion: string;
  slpAlgorithmVersion: string;
  candidatesEvaluated: number;
  headline: string;
  studentHeadline: string;
  rationale: string;
  studentRationale: string;
  estimatedMinutes: number;
  prerequisiteBridgeId?: string;
  activeMisconception?: string; // Internal / adult only
}

// ---------- WS08 / WS09 / WS10 Governance Records ----------
export interface RtmEntry {
  id: string;
  workspace: string;
  requirement: string;
  status: 'implemented_demo' | 'partial_demo' | 'simulated' | 'deferred' | 'blocked_external';
  implementationNote: string;
  evidenceRef: string;
}

export interface ReleaseGate {
  id: string;
  workspace: 'WS08' | 'WS09' | 'WS10';
  name: string;
  status: 'prototype_pass' | 'partial' | 'not_executed' | 'blocked_external';
  owner: string;
  note: string;
}

export interface CostItem {
  category: string;
  currentDemoMode: string;
  targetStackRef: string;
  verifiedCost: string;
  notes: string;
}
