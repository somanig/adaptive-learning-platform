import type { EmailSender } from '../shared/email';
import type { MonthlySummary } from './monthlySummaryPorts';
import { sendWeeklyParentSummary, type WeeklyEmailLog } from './weeklyParentEmailSend';

// TASK-078: the whole week's run. One parent's failure never stops the rest, and
// a child with nothing to summarise is skipped rather than sent an empty email.
// The caller keeps the result: a run that quietly loses a parent is a bug.

export interface WeeklyRecipient {
  learnerId: string;
  to: string;
}

export interface SendWeeklyParentEmailsInput {
  sender: EmailSender;
  log: WeeklyEmailLog;
  from: string;
  nowIso: string;
  recipients: readonly WeeklyRecipient[];
  monthlyFor(learnerId: string): Promise<MonthlySummary | null>;
}

export type WeeklySkipReason = 'already_sent' | 'no_summary';

export interface WeeklyBatchResult {
  sent: WeeklyRecipient[];
  skipped: (WeeklyRecipient & { reason: WeeklySkipReason })[];
  failed: (WeeklyRecipient & { error: string })[];
}

export async function sendWeeklyParentEmails(
  input: SendWeeklyParentEmailsInput,
): Promise<WeeklyBatchResult> {
  const result: WeeklyBatchResult = { sent: [], skipped: [], failed: [] };

  for (const recipient of input.recipients) {
    const who = { learnerId: recipient.learnerId, to: recipient.to };
    try {
      const monthly = await input.monthlyFor(recipient.learnerId);
      if (!monthly) {
        result.skipped.push({ ...who, reason: 'no_summary' });
        continue;
      }
      const outcome = await sendWeeklyParentSummary({
        sender: input.sender,
        log: input.log,
        monthly,
        to: recipient.to,
        from: input.from,
        nowIso: input.nowIso,
      });
      if (outcome.sent) result.sent.push(who);
      else result.skipped.push({ ...who, reason: 'already_sent' });
    } catch (error) {
      result.failed.push({ ...who, error: error instanceof Error ? error.message : 'unknown error' });
    }
  }

  return result;
}
