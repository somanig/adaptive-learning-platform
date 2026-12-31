// Real schema names and role names read from the repository.
// Legacy attempts: medhora/migrations/0004_practice.sql (practice_attempts).
// Merged attempts: api/practice/migrations/0001_practice.sql (attempts, sessions).
// Roles: medhora/migrations/0001_users_and_profiles.sql (users.role check).
// The unified role set is student, guardian, reviewer, admin
// (docs/ARCHITECTURE.md sections 5.3 and 8).

export const LEGACY_ATTEMPT_TABLE = 'practice_attempts';

export const LEGACY_ATTEMPT_COLUMNS = [
  'id',
  'uid',
  'curriculum_id',
  'question_json',
  'difficulty',
  'answer_text',
  'outcome',
  'created_at',
] as const;

export const MERGED_ATTEMPT_TABLE = 'attempts';

export const MERGED_ATTEMPT_MERGE_COLUMNS = [
  'id',
  'session_id',
  'learner_id',
  'generated_item_id',
  'response',
  'correct',
  'time_ms',
  'hints_used',
  'at',
  'legacy_source',
  'legacy_practice_attempt_id',
  'legacy_question_json',
  'legacy_difficulty',
  'legacy_curriculum_id',
] as const;

export const SESSION_TABLE = 'sessions';

export const SESSION_MERGE_COLUMNS = [
  'id',
  'learner_id',
  'kind',
  'objective_id',
  'started_at',
  'ended_at',
  'legacy_source',
] as const;

export const USERS_TABLE = 'users';

export const RUN_LOG_TABLE = 'merge_run_log';

export const RUN_LOG_COLUMNS = [
  'id',
  'kind',
  'mode',
  'before_count',
  'after_count',
  'status',
  'recorded_at',
] as const;

// Roles accepted before the rename. Any other value is refused.
export const KNOWN_USER_ROLES = ['student', 'guardian', 'reviewer', 'admin', 'parent'] as const;

// Roles accepted after the rename. "parent" must be gone.
export const ROLE_AFTER_RENAME = ['student', 'guardian', 'reviewer', 'admin'] as const;

export const LEGACY_ROLE = 'parent';
export const GUARDIAN_ROLE = 'guardian';

export const LEGACY_SOURCE = 'medhora_practice_attempts';
export const LEGACY_SESSION_PREFIX = 'legacy-practice-session-';
export const LEGACY_GENERATED_ITEM_PREFIX = 'legacy-';

export const LEGACY_OUTCOMES = ['correct', 'incorrect', 'skipped'] as const;

export const DEFAULT_BATCH_SIZE = 500;
export const MAX_BATCH_SIZE = 5000;
