import type { EmailMessage, EmailSender } from '../shared/email';
import { buildWeeklyParentEmail } from '../shared/parentWeeklyEmail';
import type { MonthlySummary } from './monthlySummaryPorts';
import { buildWeeklyParentSummary, weekWindowFor, type WeeklyParentSummary } from './weeklyParentSummary';

// TASK-078: send one weekly email per parent, per child, per week. The log is a
// port so the worker can keep it in Turso and a test can keep it in memory. A
// second run in the same week sends nothing: a parent never gets the same week
// twice because a cron ran twice.

export interface WeeklyEmailLog {
  hasSent(key: string): Promise<boolean>;
  record(key: string, sentAt: string): Promise<void>;
}

export interface SendWeeklyParentSummaryInput {
  sender: EmailSender;
  log: WeeklyEmailLog;
  monthly: MonthlySummary;
  to: string;
  from: string;
  nowIso: string;
}

export type WeeklySendOutcome =
  | { sent: true; key: string; message: EmailMessage; summary: WeeklyParentSummary }
  | { sent: false; key: string; reason: 'already_sent' };

/**
 * A stable reference for a parent's address. The log stores this, never the
 * address itself, so the send history cannot become a second copy of contact
 * details.
 */
export async function parentRefFor(to: string): Promise<string> {
  const normalised = to.trim().toLowerCase();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalised));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function weeklyEmailKey(learnerId: string, parentRef: string, weekOf: string): string {
  return `${learnerId}:${parentRef}:${weekOf}`;
}

export async function sendWeeklyParentSummary(
  input: SendWeeklyParentSummaryInput,
): Promise<WeeklySendOutcome> {
  const window = weekWindowFor(input.nowIso);
  const key = weeklyEmailKey(input.monthly.learnerId, await parentRefFor(input.to), window.weekOf);
  if (await input.log.hasSent(key)) return { sent: false, key, reason: 'already_sent' };

  const summary = buildWeeklyParentSummary(input.monthly, input.nowIso);
  const message = buildWeeklyParentEmail(summary, input.from, input.to);
  await input.sender.send(message);
  await input.log.record(key, input.nowIso);
  return { sent: true, key, message, summary };
}
