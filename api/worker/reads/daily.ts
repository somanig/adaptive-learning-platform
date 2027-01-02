import { ContentRepository, type ContentStore } from '../../content';
import type { GradeLevel } from '../../content/types/domain';
import type { MasteryStore } from '../../learning';
import {
  buildDailyPlan,
  computeDailyBadges,
  DAILY_FOCUS_LIMIT,
  dailyProgress,
  type DailyBadge,
  type DailyFocusEvidence,
  type DailyFocusReason,
  type PracticeStore,
  singaporeToday,
} from '../../practice';

// The daily task reply for GET /api/me/daily. The task comes from learning
// engine evidence, the streak and badges come from this learner's own answered
// questions in Singapore time, and nothing here ranks or labels a child.
export interface DailyTaskFocus {
  objectiveId: string;
  title: string;
  reason: DailyFocusReason;
}

export interface DailyTaskReply {
  date: string;
  targetQuestions: number;
  focuses: DailyTaskFocus[];
  answeredToday: number;
  completedToday: boolean;
  streakDays: number;
  badges: DailyBadge[];
}

function evidenceOf(records: Awaited<ReturnType<MasteryStore['listMasteryByLearner']>>): DailyFocusEvidence[] {
  return records.map((record) => ({
    objectiveId: record.objectiveId,
    strength: record.strength,
    lastSeen: record.lastSeen,
    nextReviewAt: record.nextReviewAt,
  }));
}

export async function readDailyTask(
  masteryStore: MasteryStore,
  practiceStore: PracticeStore,
  contentStore: ContentStore,
  learnerId: string,
  level: GradeLevel | null,
  now: Date,
): Promise<DailyTaskReply> {
  if (typeof learnerId !== 'string' || !learnerId.trim()) throw new Error('learnerId is required.');
  const content = new ContentRepository(contentStore);
  const starterObjectiveIds = level === null
    ? []
    : content.getCurriculum()
        .filter((objective) => objective.level === level)
        .slice(0, DAILY_FOCUS_LIMIT)
        .map((objective) => objective.id);

  const [records, attempts] = await Promise.all([
    masteryStore.listMasteryByLearner(learnerId),
    practiceStore.listAttemptsByLearner(learnerId),
  ]);
  const plan = buildDailyPlan({
    date: singaporeToday(now),
    nowIso: now.toISOString(),
    evidence: evidenceOf(records),
    starterObjectiveIds,
  });
  const progress = dailyProgress(attempts, now, plan.targetQuestions);

  return {
    date: plan.date,
    targetQuestions: plan.targetQuestions,
    focuses: plan.focuses.map((focus) => ({
      objectiveId: focus.objectiveId,
      title: content.getObjective(focus.objectiveId)?.title ?? focus.objectiveId,
      reason: focus.reason,
    })),
    answeredToday: progress.answeredToday,
    completedToday: progress.completedToday,
    streakDays: progress.streakDays,
    badges: computeDailyBadges(progress.completionDates, progress.today),
  };
}
