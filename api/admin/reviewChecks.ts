import type { ReviewCheck, ReviewQueueItem } from './ports';

/**
 * Ported from cloudflare/reviewRelease.ts evaluateQuestionChecks. The checks
 * use stored flags and the deterministic answer self-check result only.
 */
export function evaluateReviewChecks(item: ReviewQueueItem): ReviewCheck[] {
  const checks: ReviewCheck[] = [];

  checks.push({
    code: 'question_valid',
    label: 'Stored validation marks the question valid',
    passed: item.valid,
    message: item.valid
      ? 'Stored validation marks the question valid.'
      : 'Stored validation marks the question invalid.',
  });

  const published = item.publicationStatus === 'published';
  checks.push({
    code: 'publication_status',
    label: 'Publication status is published',
    passed: published,
    message: published
      ? 'Publication status is published.'
      : `Publication status must be published (got ${item.publicationStatus}).`,
  });

  const quarantineClear = item.quarantineStatus === 'none';
  checks.push({
    code: 'quarantine_clear',
    label: 'Question is not quarantined',
    passed: quarantineClear,
    message: quarantineClear
      ? 'Question is not quarantined.'
      : `Quarantine status must be none (got ${item.quarantineStatus}).`,
  });

  checks.push({
    code: 'human_review_clear',
    label: 'Question does not require an additional human-review flag',
    passed: !item.requiresHumanReview,
    message: !item.requiresHumanReview
      ? 'No extra human-review flag is set.'
      : 'Question is flagged as requiring additional human review.',
  });

  checks.push({
    code: 'valid_answer',
    label: 'Answer is valid',
    passed: item.answerSelfCheckPassed,
    message: item.answerSelfCheckPassed
      ? 'Canonical answer passes the deterministic evaluator self-check.'
      : 'Evaluator self-check failed.',
  });

  return checks;
}

export function allChecksPass(checks: readonly ReviewCheck[]): boolean {
  return checks.every((check) => check.passed);
}
