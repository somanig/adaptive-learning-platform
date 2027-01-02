import type { EmailMessage } from './email';
import type { DailyHealthReason, DailyHealthReport } from './health';

const REASON_TEXT: Readonly<Record<DailyHealthReason, string>> = {
  error_rate_high: 'Server errors were 5% or more of requests.',
  no_successful_answers: 'No successful answers were recorded in the last 24 hours.',
};

function address(value: string, field: string): string {
  const text = value.trim();
  if (text === '' || text.length > 320 || /[\r\n]/.test(text)) {
    throw new RangeError(`${field} must be a single email address.`);
  }
  return text;
}

function percent(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`;
}

/** Builds the plain-text daily email. It carries counts and fixed reasons only. */
export function buildDailyHealthEmail(
  report: DailyHealthReport,
  from: string,
  to: string,
): EmailMessage {
  const subject = report.status === 'alert'
    ? '[MEDHORA] Daily health alert'
    : '[MEDHORA] Daily health check: OK';
  const reasons = report.reasons.map((reason) => `- ${REASON_TEXT[reason]}`);
  const lines = [
    'MEDHORA daily health check',
    '',
    `Checked at: ${report.checkedAt}`,
    'Window: last 24 hours',
    `Status: ${report.status.toUpperCase()}`,
    '',
    `Requests: ${report.requests}`,
    `Server errors (5xx): ${report.errors}`,
    `Error rate: ${percent(report.errorRate)}`,
    `Successful answers: ${report.successfulAnswers}`,
    '',
    reasons.length > 0 ? 'Alert reasons:' : 'No alert conditions were met.',
    ...reasons,
    '',
    'This message is generated automatically. It contains aggregate counts only.',
    'It does not contain learner names, answers, scores or progress.',
  ];
  return {
    from: address(from, 'from'),
    to: address(to, 'to'),
    subject,
    text: lines.join('\n'),
  };
}
