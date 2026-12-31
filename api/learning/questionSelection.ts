import { CURRICULUM_OBJECTIVES, getObjectiveById } from '../content/data/curriculum';
import type {
  CohortKey,
  GradeLevel,
  ObjectiveProgressRecord,
  Pathway,
  PracticeItem,
  TaskPurpose,
} from '../content/types/domain';
import type {
  DifficultyBand,
  QuestionFormat,
  StudentDeliveredQuestion,
} from '../content/types/questionBank';
import { QUARANTINED_QUESTION_IDS } from '../content/lib/questionBankPolicy';
import type { QuestionChooser } from './ports';
export interface ObjectivePoolCoverage {
  objectiveId: string;
  totalPublished: number;
  byPurpose: Record<TaskPurpose, number>;
  hasAnyPublished: boolean;
  hasGuided: boolean;
  hasIndependent: boolean;
  hasTransfer: boolean;
  hasRetention: boolean;
  questions: StudentDeliveredQuestion[];
}
export interface ContextSelectionParams {
  level: GradeLevel;
  pathway: Pathway;
  objectiveId: string;
  desiredPurpose?: TaskPurpose;
  allowPurposeFallback?: boolean;
  progress?: ObjectiveProgressRecord;
  preferredDifficultyBand?: DifficultyBand;
  exposedQuestionIds?: string[];
  recentVariantFamilies?: string[];
  recentFormats?: QuestionFormat[];
}
export interface ContextSelectionResult {
  question: StudentDeliveredQuestion | null;
  poolCoverage: ObjectivePoolCoverage;
  usedFallbackPurpose: boolean;
  insufficientPoolReason?: string;
}
export interface DiagnosticSelectionParams {
  level: GradeLevel;
  pathway: Pathway;
  progressMap: Record<string, ObjectiveProgressRecord>;
  maxBroad?: number;
  exposedQuestionIds?: string[];
  recentVariantFamilies?: string[];
}
export interface DiagnosticDeliveredTask {
  objective: (typeof CURRICULUM_OBJECTIVES)[number];
  question: StudentDeliveredQuestion;
  stage: 'broad' | 'targeted';
}
function toCohortKey(level: GradeLevel, pathway: Pathway): CohortKey {
  if (level === 'P5') return pathway === 'Foundation' ? 'P5_Foundation' : 'P5_Standard';
  if (level === 'P6') return pathway === 'Foundation' ? 'P6_Foundation' : 'P6_Standard';
  return level;
}
function difficultyDistance(a: DifficultyBand, b: DifficultyBand): number {
  const rank: Record<DifficultyBand, number> = { foundational: 0, standard: 1, stretch: 2 };
  return Math.abs(rank[a] - rank[b]);
}
function isQuarantined(question: StudentDeliveredQuestion): boolean {
  return (
    QUARANTINED_QUESTION_IDS.has(question.questionId) ||
    QUARANTINED_QUESTION_IDS.has(question.legacyItemId)
  );
}
export function toEvidencePracticeItemShell(
  q: StudentDeliveredQuestion,
  evaluatorVersion = 'qbank-server-eval-v1',
): PracticeItem {
  return {
    id: q.legacyItemId || q.questionId,
    microTopicId: q.microTopicId ?? undefined,
    taskVersionId: q.taskVersionId,
    variantFamilyId: q.variantFamilyId,
    purpose: q.purpose,
    interactionType: q.format,
    prompt: q.stem,
    contextLabel: q.contextLabel,
    inputPlaceholder: q.inputPlaceholder ?? undefined,
    unitLabel: q.unitLabel ?? undefined,
    options: [],
    hints: [q.hintsSafe.L0, q.hintsSafe.L1, q.hintsSafe.L2],
    hintLadder: { L0: q.hintsSafe.L0, L1: q.hintsSafe.L1, L2: q.hintsSafe.L2, L3: q.hintsSafe.L3, L4: '' },
    evaluator: {
      evaluatorId: `eval_${q.questionId}`,
      evaluatorVersion,
      evaluatorType:
        q.format === 'single_choice'
          ? 'exact_choice'
          : q.format === 'fraction_input'
            ? 'deterministic_fraction'
            : 'deterministic_numeric',
      canonicalAnswer: '',
    },
    difficulty: { ...q.difficulty },
    slpDimensions: [...q.slpDimensions],
    solutionSummary: '',
    keyTakeaway: '',
    isTransferVariant: q.isTransferVariant,
    isRetentionVariant: q.isRetentionVariant,
  };
}
export function inferTargetDifficultyBand(progress?: ObjectiveProgressRecord): DifficultyBand {
  if (!progress || progress.status === 'not_assessed' || progress.status === 'evidence_gathering') {
    return 'foundational';
  }
  if (progress.misconceptionTags.length > 0 || progress.status === 'refresh_needed' || progress.status === 'in_progress') {
    return 'foundational';
  }
  if (
    (progress.status === 'approaching_independent' ||
      progress.status === 'demonstrated_independently' ||
      progress.status === 'retention_check_due') &&
    progress.independentCorrect >= 1 &&
    progress.hintsUsed === 0
  ) {
    return progress.transferTotal > 0 || progress.independentCorrect >= 2 ? 'stretch' : 'standard';
  }
  return 'standard';
}
function computePoolCoverage(
  objectiveId: string,
  delivered: StudentDeliveredQuestion[],
): ObjectivePoolCoverage {
  const byPurpose: Record<TaskPurpose, number> = {
    diagnostic_broad: 0,
    diagnostic_targeted: 0,
    teaching: 0,
    guided_practice: 0,
    independent_check: 0,
    transfer: 0,
    retention_check: 0,
  };
  for (const q of delivered) byPurpose[q.purpose] = (byPurpose[q.purpose] ?? 0) + 1;
  return {
    objectiveId,
    totalPublished: delivered.length,
    byPurpose,
    hasAnyPublished: delivered.length > 0,
    hasGuided: byPurpose.guided_practice > 0,
    hasIndependent: byPurpose.independent_check > 0,
    hasTransfer: byPurpose.transfer > 0,
    hasRetention: byPurpose.retention_check > 0,
    questions: delivered,
  };
}
export function selectFromEligiblePool(
  deliveredPool: readonly StudentDeliveredQuestion[],
  params: ContextSelectionParams,
): ContextSelectionResult {
  const objectivePool = deliveredPool
    .filter(
      (q) =>
        q.objectiveId === params.objectiveId &&
        q.level === params.level &&
        q.pathway === params.pathway &&
        !isQuarantined(q),
    )
    .slice()
    .sort((a, b) => a.questionId.localeCompare(b.questionId));
  const coverage = computePoolCoverage(params.objectiveId, objectivePool);
  if (objectivePool.length === 0) {
    return {
      question: null,
      poolCoverage: coverage,
      usedFallbackPurpose: false,
      insufficientPoolReason: `No published student-safe questions are currently available for ${params.objectiveId}.`,
    };
  }
  const desiredPurpose = params.desiredPurpose;
  const exposedSet = new Set(params.exposedQuestionIds ?? []);
  const recentFamilies = new Set(params.recentVariantFamilies ?? []);
  const recentFormats = params.recentFormats ?? [];
  const targetBand = params.preferredDifficultyBand ?? inferTargetDifficultyBand(params.progress);
  let candidatePool = desiredPurpose ? objectivePool.filter((q) => q.purpose === desiredPurpose) : objectivePool;
  let usedFallbackPurpose = false;
  if (candidatePool.length === 0 && desiredPurpose) {
    if (params.allowPurposeFallback) {
      candidatePool = objectivePool;
      usedFallbackPurpose = true;
    } else {
      return {
        question: null,
        poolCoverage: coverage,
        usedFallbackPurpose: false,
        insufficientPoolReason: `No published ${desiredPurpose.replace(/_/g, ' ')} question is currently available for this topic.`,
      };
    }
  }
  const scored = candidatePool.map((q) => {
    const exposedPenalty = exposedSet.has(q.questionId) || exposedSet.has(q.legacyItemId) ? 1000 : 0;
    const familyPenalty = recentFamilies.has(q.variantFamilyId) ? 100 : 0;
    const formatIndex = recentFormats.lastIndexOf(q.format);
    const formatPenalty = formatIndex >= 0 ? 15 + formatIndex * 2 : 0;
    const diffPenalty = difficultyDistance(q.difficultyBand, targetBand) * 10;
    return { q, penalty: exposedPenalty + familyPenalty + formatPenalty + diffPenalty };
  });
  scored.sort((a, b) =>
    a.penalty !== b.penalty ? a.penalty - b.penalty : a.q.questionId.localeCompare(b.q.questionId),
  );
  return { question: scored[0]?.q ?? null, poolCoverage: coverage, usedFallbackPurpose };
}
export function selectDiagnosticFromEligiblePool(
  deliveredPool: readonly StudentDeliveredQuestion[],
  params: DiagnosticSelectionParams,
): DiagnosticDeliveredTask[] {
  const maxBroad = params.maxBroad ?? 3;
  const exposedSet = new Set(params.exposedQuestionIds ?? []);
  const recentFamilies = new Set(params.recentVariantFamilies ?? []);
  const cohort = toCohortKey(params.level, params.pathway);
  const byObjective = new Map<string, StudentDeliveredQuestion[]>();
  for (const q of deliveredPool) {
    if (q.cohort !== cohort || isQuarantined(q)) continue;
    const list = byObjective.get(q.objectiveId) ?? [];
    list.push(q);
    byObjective.set(q.objectiveId, list);
  }
  const pickBest = (
    questions: StudentDeliveredQuestion[],
    preferredPurposes: TaskPurpose[],
  ): StudentDeliveredQuestion | undefined => {
    if (questions.length === 0) return undefined;
    return [...questions].sort((a, b) => {
      const aExp = exposedSet.has(a.questionId) || exposedSet.has(a.legacyItemId) ? 1 : 0;
      const bExp = exposedSet.has(b.questionId) || exposedSet.has(b.legacyItemId) ? 1 : 0;
      if (aExp !== bExp) return aExp - bExp;
      const aFam = recentFamilies.has(a.variantFamilyId) ? 1 : 0;
      const bFam = recentFamilies.has(b.variantFamilyId) ? 1 : 0;
      if (aFam !== bFam) return aFam - bFam;
      const aP = preferredPurposes.indexOf(a.purpose);
      const bP = preferredPurposes.indexOf(b.purpose);
      if ((aP === -1 ? 99 : aP) !== (bP === -1 ? 99 : bP)) return (aP === -1 ? 99 : aP) - (bP === -1 ? 99 : bP);
      const aDiff = difficultyDistance(a.difficultyBand, 'foundational');
      const bDiff = difficultyDistance(b.difficultyBand, 'foundational');
      if (aDiff !== bDiff) return aDiff - bDiff;
      return a.questionId.localeCompare(b.questionId);
    })[0];
  };
  const levelPool = CURRICULUM_OBJECTIVES.filter(
    (o) => o.level === params.level && o.pathway === params.pathway,
  );
  const selected: DiagnosticDeliveredTask[] = [];
  const usedObjIds = new Set<string>();
  const seenStrands = new Set<string>();
  const preferredPurposes: TaskPurpose[] = ['diagnostic_broad', 'guided_practice', 'independent_check'];
  for (const obj of levelPool) {
    if (selected.length >= maxBroad) break;
    if (params.progressMap[obj.id]?.status === 'demonstrated_independently') continue;
    if (seenStrands.has(obj.strand)) continue;
    const picked = pickBest(byObjective.get(obj.id) ?? [], preferredPurposes);
    if (picked) {
      selected.push({ objective: obj, question: picked, stage: 'broad' });
      usedObjIds.add(obj.id);
      seenStrands.add(obj.strand);
    }
  }
  for (const obj of levelPool) {
    if (selected.length >= maxBroad) break;
    if (usedObjIds.has(obj.id)) continue;
    const picked = pickBest(byObjective.get(obj.id) ?? [], preferredPurposes);
    if (picked) {
      selected.push({ objective: obj, question: picked, stage: 'broad' });
      usedObjIds.add(obj.id);
    }
  }
  const allPublishedByObjective = new Map<string, StudentDeliveredQuestion[]>();
  for (const q of deliveredPool) {
    if (isQuarantined(q)) continue;
    const list = allPublishedByObjective.get(q.objectiveId) ?? [];
    list.push(q);
    allPublishedByObjective.set(q.objectiveId, list);
  }
  if (selected.length > 0) {
    for (const obj of levelPool) {
      if (selected.length >= maxBroad + 1) break;
      for (const preId of obj.prerequisites) {
        const preObj = getObjectiveById(preId);
        if (!preObj || usedObjIds.has(preObj.id) || params.progressMap[preObj.id]) continue;
        const picked = pickBest(allPublishedByObjective.get(preObj.id) ?? [], [
          'diagnostic_targeted',
          'guided_practice',
          'independent_check',
        ]);
        if (picked) {
          selected.push({ objective: preObj, question: picked, stage: 'targeted' });
          usedObjIds.add(preObj.id);
          break;
        }
      }
    }
  }
  return selected;
}
export function selectQuestion(
  chooser: QuestionChooser,
  params: ContextSelectionParams,
): ContextSelectionResult {
  const pool = chooser.listEligibleQuestions({
    objectiveId: params.objectiveId,
    level: params.level,
    pathway: params.pathway,
  });
  return selectFromEligiblePool(pool, params);
}
