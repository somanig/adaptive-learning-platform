import { studentFacingStateLabel } from './labels';
import { applyRevisitDecay, isRevisitDue } from './masteryModel';
import type { MasteryStore } from './ports';
export interface ObjectiveProgressView {
  objectiveId: string;
  label: string;
  revisitDue: boolean;
  nextReviewAt: string | null;
}
export interface LearnerProgressSummary {
  learnerId: string;
  objectives: ObjectiveProgressView[];
  revisitPrompts: { objectiveId: string; nextReviewAt: string }[];
}
export function assertOwnLearner(requesterLearnerId: string, learnerId: string): void {
  if (
    typeof requesterLearnerId !== 'string' ||
    typeof learnerId !== 'string' ||
    !requesterLearnerId ||
    !learnerId ||
    requesterLearnerId !== learnerId
  ) {
    throw new Error('A learner may only read their own mastery.');
  }
}
export async function summarizeLearnerProgress(
  store: MasteryStore,
  requesterLearnerId: string,
  learnerId: string,
  nowIso: string = new Date().toISOString(),
): Promise<LearnerProgressSummary> {
  assertOwnLearner(requesterLearnerId, learnerId);
  if (!Number.isFinite(Date.parse(nowIso))) throw new Error('nowIso must be a valid timestamp.');
  const records = await store.listMasteryByLearner(learnerId);
  const objectives = records
    .map((record) => {
      const decayed = applyRevisitDecay(record, nowIso);
      return {
        objectiveId: decayed.objectiveId,
        label: studentFacingStateLabel(decayed.state),
        revisitDue: isRevisitDue(decayed, nowIso),
        nextReviewAt: decayed.nextReviewAt,
      };
    })
    .sort((left, right) => left.objectiveId.localeCompare(right.objectiveId));
  const revisitPrompts = objectives.flatMap((view) =>
    view.revisitDue && view.nextReviewAt
      ? [{ objectiveId: view.objectiveId, nextReviewAt: view.nextReviewAt }]
      : [],
  );
  return { learnerId, objectives, revisitPrompts };
}
