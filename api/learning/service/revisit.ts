import type { MasteryRecord } from '../ports';

export interface RevisitPrompt {
  objectiveId: string;
  nextReviewAt: string;
  due: boolean;
}

/** Spaced revisit comes only from the mastery record's next_review_at value. */
export function nextReviewDate(record: MasteryRecord | null): string | null {
  return record?.nextReviewAt ?? null;
}

export function revisitPromptFor(
  record: MasteryRecord | null,
  nowIso: string,
): RevisitPrompt | null {
  if (!record) return null;
  const nextReviewAt = nextReviewDate(record);
  if (!nextReviewAt) return null;
  const reviewMs = Date.parse(nextReviewAt);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(reviewMs) || !Number.isFinite(nowMs)) return null;
  return {
    objectiveId: record.objectiveId,
    nextReviewAt,
    due: reviewMs <= nowMs,
  };
}
