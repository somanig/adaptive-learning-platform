// Daily health evaluation for the owner email. It uses the same 24-hour
// window for both alert conditions and never includes learner data.

export const DAILY_HEALTH_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DAILY_ERROR_RATE_THRESHOLD = 0.05;

export type DailyHealthReason = 'error_rate_high' | 'no_successful_answers';

export interface DailyHealthCounts {
  requests: number;
  errors: number;
  successfulAnswers: number;
}

export interface DailyHealthReport extends DailyHealthCounts {
  status: 'ok' | 'alert';
  errorRate: number;
  reasons: readonly DailyHealthReason[];
  windowMs: number;
  checkedAt: string;
}

function wholeCount(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${field} must be a whole number of 0 or more.`);
  }
  return value;
}

/**
 * Evaluates one 24-hour health window. A request is successful at the platform
 * level when it did not answer 5xx; a successful answer is a correct practice
 * attempt. The function is pure so the scheduled job and tests share one rule.
 */
export function evaluateDailyHealth(
  counts: DailyHealthCounts,
  checkedAt: Date = new Date(),
): DailyHealthReport {
  const requests = wholeCount(counts.requests, 'requests');
  const errors = wholeCount(counts.errors, 'errors');
  const successfulAnswers = wholeCount(counts.successfulAnswers, 'successfulAnswers');
  if (errors > requests) {
    throw new RangeError('errors cannot be greater than requests.');
  }
  if (Number.isNaN(checkedAt.getTime())) {
    throw new RangeError('checkedAt must be a valid date.');
  }

  const errorRate = requests === 0 ? 0 : errors / requests;
  const reasons: DailyHealthReason[] = [];
  if (requests > 0 && errorRate >= DAILY_ERROR_RATE_THRESHOLD) {
    reasons.push('error_rate_high');
  }
  if (successfulAnswers === 0) {
    reasons.push('no_successful_answers');
  }

  return {
    status: reasons.length > 0 ? 'alert' : 'ok',
    requests,
    errors,
    successfulAnswers,
    errorRate,
    reasons,
    windowMs: DAILY_HEALTH_WINDOW_MS,
    checkedAt: checkedAt.toISOString(),
  };
}
