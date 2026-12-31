import type { AdaptiveRecommendation, GradeLevel, Pathway } from '../../content/types/domain';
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
import { nextItemFromRecommendation, type NextItem } from './nextItem';
import { revisitPromptFor, type RevisitPrompt } from './revisit';

export interface LearningWireDeps {
  practiceStore: PracticeStore;
  answerChecker: AnswerChecker;
  contentStore: ContentStore;
  engine: LearningEngine;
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

/**
 * Records one practice attempt, applies it once to the learning engine and
 * returns the updated mastery plus the next item.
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

  const recorded = await recordAttempt(deps.practiceStore, deps.answerChecker, input);
  const { attempt } = recorded;
  const metadata = await itemMetadata(deps.contentStore, attempt);
  const released = session.kind === 'check' ? true : metadata.released;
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
    mode: input.mode,
    evidenceGroupId: input.evidenceGroupId,
    at: attempt.at,
  };

  const mastery = await deps.engine.processAttempt(evidence);
  const recommendation = await deps.engine.recommendNext(attempt.learnerId, attempt.learnerId, {
    grade: input.grade,
    pathway: input.pathway,
  });
  const nowIso = (deps.clock ?? (() => new Date()))().toISOString();
  return {
    attempt,
    duplicate: recorded.duplicate,
    outcome: recorded.outcome,
    mastery,
    nextItem: nextItemFromRecommendation(recommendation),
    recommendation,
    revisit: revisitPromptFor(mastery, nowIso),
  };
}
