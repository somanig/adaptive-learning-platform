import type {
  AdaptiveRecommendation,
  GradeLevel,
  Pathway,
  TaskPurpose,
} from '../../content/types/domain';
import type { ContentStore } from '../../content/ports';
import { recordAttempt, type RecordAttemptInput, type RecordAttemptResult } from '../../practice/attempts';
import type { AnswerChecker, PracticeAttempt, PracticeStore } from '../../practice/ports';
import type { LearningEngine } from '../engine';
import type {
  AttemptEvidence,
  ItemSource,
  LearningMode,
  MasteryRecord,
} from '../ports';
import { requireCheckSessionQuestion } from './checkHandling';
import {
  canResolveMisconception,
  resolvedCodesFromIndexes,
  type QuestionBankFacts,
} from './misconceptionRecheck';
import { nextItemFromRecommendation, type NextItem } from './nextItem';
import { pickDueRevisit, revisitPromptFor, type RevisitPrompt } from './revisit';
import { resolveLearningMode } from './sessionMode';

export interface LearningWireDeps {
  practiceStore: PracticeStore;
  answerChecker: AnswerChecker;
  contentStore: ContentStore;
  engine: LearningEngine;
  /**
   * Content question-bank lookups. Without it the delivered item's purpose is
   * unknown, so the mode falls back to the caller and no hypothesis is cleared.
   */
  questionBank?: QuestionBankFacts;
  clock?: () => Date;
}

export interface SubmitAttemptInput extends RecordAttemptInput {
  grade: GradeLevel;
  pathway: Pathway;
  mode?: LearningMode;
  evidenceGroupId?: string;
}

export interface SubmitAttemptResult {
  attempt: PracticeAttempt;
  duplicate: boolean;
  outcome: RecordAttemptResult['outcome'];
  mode: LearningMode;
  resolvedMisconceptionCodes: string[];
  mastery: MasteryRecord;
  nextItem: NextItem;
  recommendation: AdaptiveRecommendation;
  revisit: RevisitPrompt | null;
}

function itemMetadata(
  contentStore: ContentStore,
  attempt: PracticeAttempt,
): Promise<{ source: ItemSource; released: boolean }> {
  if (attempt.generatedItemId) {
    return Promise.resolve({ source: 'generated', released: false });
  }
  if (!attempt.itemId) {
    return Promise.resolve({ source: 'bank', released: false });
  }
  return contentStore.getItem(attempt.itemId).then((item) => ({
    source: 'bank' as const,
    released: item?.source === 'bank' && item.status === 'released',
  }));
}

async function deliveredPurpose(
  questionBank: QuestionBankFacts | undefined,
  itemId: string | null | undefined,
): Promise<TaskPurpose | undefined> {
  if (!questionBank || !itemId) return undefined;
  const lookup = await questionBank.getPublicQuestionById(itemId, true);
  return lookup.item?.purpose;
}

async function priorMisconceptionCodes(
  engine: LearningEngine,
  learnerId: string,
  objectiveId: string,
): Promise<string[]> {
  const prior = await engine.getMastery(learnerId, learnerId, objectiveId);
  return [...(prior?.progress.misconceptionTags ?? [])];
}

function misconceptionCodeFor(
  input: SubmitAttemptInput,
  evaluation: { misconceptionCode: string } | null,
): string | null {
  if (input.misconceptionCode) return input.misconceptionCode;
  const code = evaluation?.misconceptionCode;
  return code && code.length > 0 ? code : null;
}

/**
 * Records one practice attempt, applies it once to the learning engine and
 * returns the updated mastery plus the next item.
 *
 * The delivered item's purpose sets the learning mode, so a transfer or
 * retention item carries the right evidence without the caller naming it. A
 * correct unassisted re-check on such an item clears only the learner's own
 * hypotheses that the item's confidential map confirms.
 */
export async function submitAttempt(
  deps: LearningWireDeps,
  input: SubmitAttemptInput,
): Promise<SubmitAttemptResult> {
  const session = await deps.practiceStore.getSession(input.sessionId);
  if (!session) throw new Error('Practice session not found.');
  if (session.learnerId !== input.learnerId) throw new Error('Session does not belong to this learner.');
  if (session.kind === 'check') {
    if (!input.itemId) throw new Error('Check sessions use released bank items only.');
    await requireCheckSessionQuestion(deps.contentStore, input.itemId);
  }

  const purpose = await deliveredPurpose(deps.questionBank, input.itemId);
  const mode = resolveLearningMode({
    requestedMode: input.mode,
    itemPurpose: purpose,
    sessionKind: session.kind,
  });
  const candidateCodes = await priorMisconceptionCodes(
    deps.engine,
    input.learnerId,
    session.objectiveId,
  );
  const evaluation =
    deps.questionBank && input.itemId && !input.skipped
      ? await deps.questionBank.evaluateQuestionSubmission({
          questionId: input.itemId,
          rawInput: input.response,
          isSkipped: false,
          misconceptionCodesToRecheck: candidateCodes.slice(0, 8),
        })
      : null;

  const recorded = await recordAttempt(deps.practiceStore, deps.answerChecker, {
    ...input,
    misconceptionCode: misconceptionCodeFor(input, evaluation),
  });
  const { attempt } = recorded;
  const metadata = await itemMetadata(deps.contentStore, attempt);
  const released = session.kind === 'check' ? true : metadata.released;
  const resolvedMisconceptionCodes = canResolveMisconception({
    correct: attempt.correct,
    hintsUsed: attempt.hintsUsed,
    mode,
    candidateCodes,
  })
    ? resolvedCodesFromIndexes(candidateCodes, evaluation?.resolvedMisconceptionIndexes)
    : [];

  const evidence: AttemptEvidence = {
    attemptId: attempt.id,
    learnerId: attempt.learnerId,
    objectiveId: session.objectiveId,
    sessionKind: session.kind,
    itemSource: metadata.source,
    itemReleased: released,
    correct: attempt.correct,
    skipped: attempt.outcome === 'skipped',
    hintsUsed: attempt.hintsUsed,
    misconceptionCode: attempt.misconceptionCode ?? undefined,
    resolvesMisconceptionCodes:
      resolvedMisconceptionCodes.length > 0 ? resolvedMisconceptionCodes : undefined,
    mode,
    evidenceGroupId: input.evidenceGroupId,
    at: attempt.at,
  };

  const mastery = await deps.engine.processAttempt(evidence);
  const recommendation = await deps.engine.recommendNext(attempt.learnerId, attempt.learnerId, {
    grade: input.grade,
    pathway: input.pathway,
  });
  const nowIso = (deps.clock ?? (() => new Date()))().toISOString();
  const summary = await deps.engine.getProgressSummary(attempt.learnerId, attempt.learnerId);
  const revisit =
    pickDueRevisit(summary.revisitPrompts, recommendation.objective.id, session.objectiveId) ??
    revisitPromptFor(mastery, nowIso);
  return {
    attempt,
    duplicate: recorded.duplicate,
    outcome: recorded.outcome,
    mode,
    resolvedMisconceptionCodes,
    mastery,
    nextItem: nextItemFromRecommendation(recommendation),
    recommendation,
    revisit,
  };
}
