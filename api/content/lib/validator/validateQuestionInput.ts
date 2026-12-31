import type {
  LearningObjective,
  MoeSyllabusTopic,
  PracticeItem,
} from '../../types/domain';
import type {
  QuestionValidationIssue,
  QuestionValidationResult,
} from '../../types/questionBank';
import { evaluateDeterministicAnswer } from '../mathEvaluator';
import { checkHintForAnswerLeak } from '../hintAnswerLeak';
import {
  applyAuditClassifications,
  resolveQuarantineAndPublication,
} from '../questionBankAudit';
import {
  DIFFICULTY_AXES,
  mapApprovalToPublicationStatus,
} from './identifiers';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function validateQuestionInput(params: {
  questionId: string;
  objective: LearningObjective;
  item: PracticeItem;
  topicMap: Map<string, MoeSyllabusTopic>;
  collidingSourceItemId: boolean;
  checkedAt: string;
}): QuestionValidationResult {
  const { questionId, objective, item, topicMap, collidingSourceItemId, checkedAt } = params;
  const issues: QuestionValidationIssue[] = [];

  if (!VALID_ID_RE.test(questionId)) {
    issues.push({
      code: 'INVALID_QUESTION_ID',
      severity: 'error',
      field: 'questionId',
      message: `Question ID "${questionId}" violates Firestore safe identifier pattern.`,
    });
  }

  if (!objective.id || !VALID_ID_RE.test(objective.id)) {
    issues.push({
      code: 'INVALID_OBJECTIVE_ID',
      severity: 'error',
      field: 'objectiveId',
      message: `Objective ID "${objective.id}" is missing or malformed.`,
    });
  }

  if (!item.prompt || !item.prompt.trim()) {
    issues.push({
      code: 'EMPTY_PROMPT',
      severity: 'error',
      field: 'stem',
      message: 'Question stem cannot be empty.',
    });
  }

  if (!item.taskVersionId || !item.variantFamilyId) {
    issues.push({
      code: 'MISSING_VERSION_LINEAGE',
      severity: 'error',
      field: 'taskVersionId',
      message: 'Both taskVersionId and variantFamilyId are required.',
    });
  }

  // Objective & syllabus mapping checks
  const syllabusTopic = objective.officialTopicId
    ? topicMap.get(objective.officialTopicId)
    : undefined;
  if (!objective.officialTopicId || !syllabusTopic) {
    issues.push({
      code: 'MISSING_OR_UNKNOWN_SYLLABUS_TOPIC',
      severity: 'warning',
      field: 'officialTopicId',
      message: `Objective ${objective.id} has missing or unknown officialTopicId (${String(objective.officialTopicId)}).`,
    });
  } else if (
    syllabusTopic.level !== objective.level ||
    syllabusTopic.pathway !== objective.pathway
  ) {
    issues.push({
      code: 'COHORT_SYLLABUS_MISMATCH',
      severity: 'warning',
      field: 'cohort',
      message: `Objective cohort ${objective.level}_${objective.pathway} differs from official topic ${syllabusTopic.id} (${syllabusTopic.cohort}).`,
    });
  }

  if (objective.contentOrigin === 'legacy_demo_needs_remapping') {
    issues.push({
      code: 'LEGACY_DEMO_NEEDS_REMAPPING',
      severity: 'warning',
      field: 'legacyMappingFlag',
      message:
        objective.scopeNote ??
        `Objective ${objective.id} is marked legacy_demo_needs_remapping.`,
    });
  }

  if (collidingSourceItemId) {
    issues.push({
      code: 'DUPLICATE_SOURCE_ITEM_ID',
      severity: 'warning',
      field: 'legacyItemId',
      message: `Source item ID "${item.id}" appears on multiple objectives; canonical questionId disambiguated to "${questionId}".`,
    });
  }

  // Difficulty vector checks (all 9 WS02 axes must be 1..4 integers)
  for (const axis of DIFFICULTY_AXES) {
    const val = item.difficulty?.[axis];
    if (val !== 1 && val !== 2 && val !== 3 && val !== 4) {
      issues.push({
        code: 'INVALID_DIFFICULTY_AXIS',
        severity: 'error',
        field: `difficulty.${axis}`,
        message: `Difficulty axis ${axis} must be 1, 2, 3, or 4 (got ${String(val)}).`,
      });
    }
  }

  // Evaluator & answer-key checks
  let evaluatorSmokePassed = false;
  if (!item.evaluator || !item.evaluator.canonicalAnswer || !item.evaluator.canonicalAnswer.trim()) {
    issues.push({
      code: 'MISSING_CANONICAL_ANSWER',
      severity: 'error',
      field: 'evaluator.canonicalAnswer',
      message: 'Evaluator canonicalAnswer is required.',
    });
  } else {
    const evalOutcome = evaluateDeterministicAnswer(
      item.evaluator.canonicalAnswer,
      item.evaluator,
      false,
    );
    evaluatorSmokePassed = evalOutcome.outcome === 'correct' && evalOutcome.score === 1;
    if (!evaluatorSmokePassed) {
      issues.push({
        code: 'EVALUATOR_SMOKE_FAILED',
        severity: 'error',
        field: 'evaluator',
        message: `Evaluator self-check failed for canonicalAnswer "${item.evaluator.canonicalAnswer}": outcome=${evalOutcome.outcome}.`,
      });
    }
  }

  if (item.interactionType === 'single_choice') {
    const correctCount = item.options.filter((o) => o.isCorrect).length;
    if (item.options.length < 2) {
      issues.push({
        code: 'CHOICE_OPTIONS_TOO_FEW',
        severity: 'error',
        field: 'options',
        message: 'Single-choice question must have at least 2 options.',
      });
    }
    if (correctCount !== 1) {
      issues.push({
        code: 'CHOICE_CORRECT_COUNT_INVALID',
        severity: 'error',
        field: 'options',
        message: `Single-choice question must have exactly 1 correct option (found ${correctCount}).`,
      });
    }
  }

  // Hint checks
  if (!Array.isArray(item.hints) || item.hints.length !== 3 || item.hints.some((h) => !h || !h.trim())) {
    issues.push({
      code: 'MALFORMED_RAW_HINTS',
      severity: 'error',
      field: 'hints',
      message: 'Raw hints tuple must contain 3 non-empty strings.',
    });
  } else if (item.hints.some((h) => h.toLowerCase().includes('no hints available'))) {
    issues.push({
      code: 'LEGACY_PLACEHOLDER_HINTS_ARRAY',
      severity: 'warning',
      field: 'hints',
      message: 'Legacy independent item uses placeholder raw hints[]; progressive hintsSafe sourced from hintLadder.L0..L3.',
    });
  }

  const levels = ['L0', 'L1', 'L2', 'L3', 'L4'] as const;
  for (const lvl of levels) {
    const text = item.hintLadder?.[lvl];
    if (!text || !text.trim()) {
      issues.push({
        code: 'MISSING_HINT_LADDER_LEVEL',
        severity: 'error',
        field: `hintLadder.${lvl}`,
        message: `Hint ladder level ${lvl} is missing or empty.`,
      });
    } else if (lvl !== 'L4' && item.evaluator?.canonicalAnswer) {
      const numericLevel = Number(lvl.slice(1)) as 0 | 1 | 2 | 3;
      const leak = checkHintForAnswerLeak(
        text,
        item.evaluator.canonicalAnswer,
        numericLevel,
        item.prompt,
      );
      if (leak.leaked) {
        issues.push({
          code: 'HINT_ANSWER_LEAK_WARNING',
          severity: 'warning',
          field: `hintLadder.${lvl}`,
          message: `L${numericLevel} hint triggered leak guard (${leak.reason}).`,
        });
      }
    }
  }

  if (!item.solutionSummary || !item.solutionSummary.trim()) {
    issues.push({
      code: 'MISSING_WORKED_SOLUTION',
      severity: 'error',
      field: 'solutionSummary',
      message: 'Worked solution summary is required.',
    });
  }

  const auditedIssues = applyAuditClassifications(questionId, issues);
  const errorCount = auditedIssues.filter((i) => i.severity === 'error').length;
  const warningCount = auditedIssues.filter((i) => i.severity === 'warning').length;
  const baseLifecycle = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  const quarantine = resolveQuarantineAndPublication({
    questionId,
    basePublicationStatus: baseLifecycle.publicationStatus,
    baseIsActive: baseLifecycle.isActive,
    contentOrigin: objective.contentOrigin,
    issues: auditedIssues,
  });

  return {
    questionId,
    legacyItemId: item.id,
    objectiveId: objective.id,
    isValid: errorCount === 0,
    hasWarnings: warningCount > 0,
    errorCount,
    warningCount,
    issues: auditedIssues,
    evaluatorSmokePassed,
    quarantineStatus: quarantine.quarantineStatus,
    quarantineReason: quarantine.quarantineReason,
    requiresHumanReview: quarantine.requiresHumanReview,
    checkedAt,
  };
}
