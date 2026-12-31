import type { LearningAttempt, MasteryUpdate, ObjectiveMastery } from './types';
import type { AttemptsReader, MasteryStore } from './ports';

function emptyMastery(learnerId: string, objectiveId: string, now: string): ObjectiveMastery {
  return {
    learnerId,
    objectiveId,
    state: 'not_assessed',
    generatedPracticeCount: 0,
    reviewedCheckCount: 0,
    reviewedCheckCorrect: 0,
    lastAttemptAt: null,
    updatedAt: now,
  };
}

/**
 * Apply one attempt without treating generated practice as proof of mastery.
 * Only a correct, unassisted check from the reviewed bank can confirm mastery.
 */
export function applyAttempt(
  current: ObjectiveMastery | null,
  attempt: LearningAttempt,
): MasteryUpdate {
  const previous = current ?? emptyMastery(attempt.learnerId, attempt.objectiveId, attempt.occurredAt);
  if (previous.learnerId !== attempt.learnerId || previous.objectiveId !== attempt.objectiveId) {
    throw new Error('Attempt and mastery keys do not match.');
  }
  if (!Number.isFinite(Date.parse(attempt.occurredAt))) {
    throw new Error('Attempt timestamp is invalid.');
  }

  const generatedPracticeCount = previous.generatedPracticeCount +
    (attempt.sessionKind === 'practice' && attempt.itemSource === 'generated' ? 1 : 0);
  const isReviewedCheck = attempt.sessionKind === 'check' && attempt.itemSource === 'reviewed_bank';
  const reviewedCheckCount = previous.reviewedCheckCount + (isReviewedCheck ? 1 : 0);
  const reviewedCheckCorrect = previous.reviewedCheckCorrect +
    (isReviewedCheck && attempt.correct && attempt.hintsUsed === 0 ? 1 : 0);

  let state = previous.state;
  let reason = 'Evidence recorded; the current state is unchanged.';
  if (isReviewedCheck && attempt.correct && attempt.hintsUsed === 0) {
    state = 'mastered';
    reason = 'A correct, unassisted reviewed-bank check confirmed mastery.';
  } else if (isReviewedCheck && !attempt.correct) {
    state = previous.state === 'mastered' ? 'refresh_due' : 'developing';
    reason = previous.state === 'mastered'
      ? 'A later reviewed-bank check indicates that a revisit is due.'
      : 'The reviewed-bank check indicates that more practice may help.';
  } else if (attempt.sessionKind === 'practice' && attempt.correct) {
    state = previous.state === 'not_assessed' ? 'developing' : previous.state;
    reason = 'Practice adds evidence but cannot confirm mastery.';
  } else if (attempt.sessionKind === 'practice' && generatedPracticeCount >= 3 && previous.state === 'developing') {
    state = 'approaching';
    reason = 'Several generated practice attempts build evidence towards mastery.';
  }

  const mastery: ObjectiveMastery = {
    ...previous,
    state,
    generatedPracticeCount,
    reviewedCheckCount,
    reviewedCheckCorrect,
    lastAttemptAt: attempt.occurredAt,
    updatedAt: attempt.occurredAt,
  };
  return { mastery, changed: state !== previous.state, reason };
}

export async function recordAttempt(
  attempts: AttemptsReader,
  store: MasteryStore,
  attempt: LearningAttempt,
): Promise<MasteryUpdate> {
  const existingAttempts = await attempts.listAttempts(attempt.learnerId, attempt.objectiveId);
  if (existingAttempts.some((item) => item.id === attempt.id)) {
    const existing = await store.getMastery(attempt.learnerId, attempt.objectiveId);
    if (!existing) throw new Error('Duplicate attempt exists without mastery state.');
    return { mastery: existing, changed: false, reason: 'Duplicate attempt ignored.' };
  }
  const current = await store.getMastery(attempt.learnerId, attempt.objectiveId);
  const update = applyAttempt(current, attempt);
  await store.putMastery(update.mastery);
  return update;
}
