import { GuardianError } from './errors';
import type { RetentionRule, RetentionTarget } from './retentionPorts';

// The retention schedule: what is kept, for how long, and what happens after.
// docs/RETENTION_POLICY.md shows the same table in plain words.

// No rule may keep less than this, so a bad edit cannot wipe a child's recent work.
export const RETENTION_FLOOR_DAYS = 30;
export const MAX_KEEP_DAYS = 3650;

// Order matters. A note about a mistake goes before the attempt it points at, and
// an attempt goes before its session, so no run leaves a row pointing at a row it
// just removed.
export const RETENTION_POLICY: readonly RetentionRule[] = [
  {
    target: 'attempt_answers',
    label: 'The answer a child typed on a practice attempt',
    action: 'anonymise',
    keepDays: 90,
    reason:
      'The learning engine has read the answer by then, and the right or wrong mark stays for progress.',
  },
  {
    target: 'misconception_notes',
    label: 'The saved note of which mistake was made',
    action: 'delete',
    keepDays: 730,
    reason: 'A mistake note only helps while the child is still working on that objective.',
  },
  {
    target: 'practice_attempts',
    label: 'One row per answered question',
    action: 'delete',
    keepDays: 730,
    reason: 'Two years is longer than any child stays on one primary level.',
  },
  {
    target: 'practice_sessions',
    label: 'One row per practice or check session',
    action: 'delete',
    keepDays: 730,
    reason: 'A session row only groups the attempts inside it.',
  },
  {
    target: 'mastery_ledger',
    label: 'The list of attempts the learning engine has already applied',
    action: 'delete',
    keepDays: 730,
    reason: 'The list only stops a second apply, and that cannot happen two years later.',
  },
  {
    target: 'mastery_evidence',
    label: 'Mastery evidence for one objective',
    action: 'delete',
    keepDays: 730,
    reason: 'Evidence older than two years no longer describes what the child can do now.',
  },
  {
    target: 'request_audit_lines',
    label: 'Routine request audit lines',
    action: 'delete',
    keepDays: 90,
    reason: 'One line per API request holds no child data and is only kept to trace a fault.',
  },
];

// Kept for as long as the account exists, or until a guardian asks for deletion.
export const RETAINED_WITHOUT_EXPIRY: readonly { label: string; reason: string }[] = [
  {
    label: 'Accounts, profiles and role rows',
    reason: 'A closed account is removed through the guardian deletion request, not by age.',
  },
  {
    label: 'Guardian links and consent records',
    reason: 'Proof of consent must stay while the link and the account exist.',
  },
  {
    label: 'Export and delete requests',
    reason: 'They hold no child identifier and show that a request was answered.',
  },
  {
    label: 'Decision audit lines',
    reason:
      'Deletions, exports, retention runs, releases and admin changes must stay readable.',
  },
  {
    label: 'Content, questions, reviews and releases',
    reason: 'Not child data, and the review record must stay.',
  },
];

/** The ISO cut-off: rows older than this have passed their keep period. */
export function cutoffBefore(now: Date, keepDays: number): string {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new GuardianError('invalid_input', 400, 'The run time is not a valid date.');
  }
  if (!Number.isInteger(keepDays) || keepDays < 0) {
    throw new GuardianError('invalid_input', 400, 'A keep period must be a whole number of days.');
  }
  return new Date(now.getTime() - keepDays * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * A policy is safe to run only when every rule names a target once, keeps data for
 * at least the floor, and says what it does in a full sentence.
 */
export function validateRetentionPolicy(
  policy: readonly RetentionRule[] = RETENTION_POLICY,
): void {
  if (policy.length === 0) {
    throw new GuardianError('invalid_input', 500, 'The retention policy is empty.');
  }
  const seen = new Set<RetentionTarget>();
  for (const rule of policy) {
    if (seen.has(rule.target)) {
      throw new GuardianError('invalid_input', 500, `Two retention rules for ${rule.target}.`);
    }
    seen.add(rule.target);
    if (rule.action !== 'delete' && rule.action !== 'anonymise') {
      throw new GuardianError('invalid_input', 500, `Unknown action for ${rule.target}.`);
    }
    if (
      !Number.isInteger(rule.keepDays)
      || rule.keepDays < RETENTION_FLOOR_DAYS
      || rule.keepDays > MAX_KEEP_DAYS
    ) {
      throw new GuardianError(
        'invalid_input',
        500,
        `${rule.target} must keep data for ${RETENTION_FLOOR_DAYS} to ${MAX_KEEP_DAYS} days.`,
      );
    }
    if (rule.label.trim() === '' || rule.reason.trim() === '') {
      throw new GuardianError('invalid_input', 500, `${rule.target} needs a label and a reason.`);
    }
  }
}
