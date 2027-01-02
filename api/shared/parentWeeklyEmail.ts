import type { EmailMessage } from './email';
import type { WeeklyParentSummary } from '../guardian/weeklyParentSummary';

// TASK-078: the weekly parent email. Plain text only, so nothing renders as a
// score or a judgement: the child's work appears as words and counts, and the
// month is named as the month. A parent's address is checked before it is used.

function address(value: string, field: string): string {
  const text = value.trim();
  if (text === '' || text.length > 320 || /[\r\n]/.test(text) || !text.includes('@')) {
    throw new RangeError(`${field} must be a single email address.`);
  }
  return text;
}

export function buildWeeklyParentEmail(
  summary: WeeklyParentSummary,
  from: string,
  to: string,
): EmailMessage {
  const subject = summary.isEmpty
    ? `A quiet ${summary.monthLabel}: a plan for this week`
    : `This week in practice: ${summary.monthLabel}`;
  const lines = [
    'Hello,',
    '',
    `Here is the update for the ${summary.weekLabel}.`,
    '',
    ...summary.lines,
    '',
    'You can open the parent dashboard at any time to see the same details.',
    '',
    'MEDHORA',
  ];
  return {
    from: address(from, 'from'),
    to: address(to, 'to'),
    subject,
    text: lines.join('\n'),
  };
}
