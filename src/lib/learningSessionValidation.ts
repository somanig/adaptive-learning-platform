const LESSON_STAGES: ReadonlySet<string> = new Set([
  'learn',
  'worked',
  'guided',
  'independent',
  'transfer',
  'retention',
  'summary',
]);

const DIAGNOSTIC_STAGES: ReadonlySet<string> = new Set([
  'diag_broad',
  'diag_targeted',
  'diag_done',
]);

const SESSION_STATUSES: ReadonlySet<string> = new Set(['active', 'paused', 'completed']);

/**
 * A cloud session is resumable only when its type, stage and lifecycle status
 * form a known combination. Invalid legacy/tampered documents are ignored
 * rather than being used to reconstruct an arbitrary UI state.
 */
export function isRestorableLearningSessionRecord(
  sessionType: unknown,
  stage: unknown,
  status: unknown,
): boolean {
  if (typeof stage !== 'string' || typeof status !== 'string' || !SESSION_STATUSES.has(status)) {
    return false;
  }

  if (sessionType === 'lesson') return LESSON_STAGES.has(stage);
  if (sessionType === 'diagnostic') return DIAGNOSTIC_STAGES.has(stage);
  return false;
}
