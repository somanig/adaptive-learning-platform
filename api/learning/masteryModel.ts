import type {
  LearningState,
  LearningStateHistoryEntry,
  ObjectiveProgressRecord,
} from '../content/types/domain';
import type { MasteryRecord } from './ports';
export function masteryStrength(progress: ObjectiveProgressRecord): number {
  const score = progress.evidenceScore;
  if (typeof score !== 'number' || !Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(1, score));
}
export function isRevisitDue(
  record: Pick<MasteryRecord, 'state' | 'nextReviewAt'>,
  nowIso: string,
): boolean {
  if (!record.nextReviewAt) return false;
  if (
    record.state !== 'demonstrated_independently' &&
    record.state !== 'retention_check_due'
  ) {
    return false;
  }
  return Date.parse(record.nextReviewAt) <= Date.parse(nowIso);
}
export function applyRevisitDecay(record: MasteryRecord, nowIso: string): MasteryRecord {
  const due =
    record.state === 'demonstrated_independently' &&
    record.nextReviewAt !== null &&
    isRevisitDue(record, nowIso);
  if (!due) return record;
  const state: LearningState = 'retention_check_due';
  const entry: LearningStateHistoryEntry = {
    state,
    changedAt: nowIso,
    reason: 'Spaced revisit interval elapsed; short retrieval check suggested.',
    ruleVersion: 'slp-ws02-v0.7-qualitative',
    evidenceGroupIds: record.progress.evidenceGroupIds.slice(-4),
  };
  const progress: ObjectiveProgressRecord = {
    ...record.progress,
    status: state,
    updatedAt: nowIso,
    stateHistory: [...record.progress.stateHistory, entry].slice(-20),
  };
  return { ...record, state, progress };
}
