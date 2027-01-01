import type { MasteryRecord } from '../ports';

export interface RevisitPrompt {
  objectiveId: string;
  nextReviewAt: string;
  due: boolean;
}

export interface RevisitDue {
  objectiveId: string;
  nextReviewAt: string;
}

/**
 * Picks the due revisit that should lead the next activity. The recommendation's
 * own objective wins when it is due; otherwise the earliest due revisit does.
 */
export function pickDueRevisit(
  prompts: readonly RevisitDue[],
  preferredObjectiveId?: string,
  fallbackObjectiveId?: string,
): RevisitPrompt | null {
  if (prompts.length === 0) return null;
  const ordered = [...prompts].sort(
    (left, right) =>
      Date.parse(left.nextReviewAt) - Date.parse(right.nextReviewAt) ||
      left.objectiveId.localeCompare(right.objectiveId),
  );
  const chosen =
    ordered.find((prompt) => prompt.objectiveId === preferredObjectiveId) ??
    ordered.find((prompt) => prompt.objectiveId === fallbackObjectiveId) ??
    ordered[0];
  return {
    objectiveId: chosen.objectiveId,
    nextReviewAt: chosen.nextReviewAt,
    due: true,
  };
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
