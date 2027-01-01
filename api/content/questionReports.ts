import { createHash } from 'node:crypto';
import type { ContentStore, QuestionReport, QuestionReportReason } from './ports';

// The fixed list a child may choose from. No free text is accepted.
export const QUESTION_REPORT_REASONS: readonly QuestionReportReason[] = [
  'wrong_answer',
  'unclear_question',
  'typo_or_broken',
  'not_the_topic',
  'unsafe_or_unkind',
];

const REASON_SET = new Set<string>(QUESTION_REPORT_REASONS);
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
const QUEUE_LIMIT = 200;

export class QuestionReportInputError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'QuestionReportInputError';
  }
}

export interface SubmitQuestionReportInput {
  learnerId: string;
  itemId: unknown;
  reason: unknown;
  objectiveId?: unknown;
  at: Date;
}

export interface SubmitQuestionReportResult {
  report: QuestionReport;
  duplicate: boolean;
}

function readSafeId(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new QuestionReportInputError(`${field} is required.`);
  const trimmed = value.trim();
  if (!SAFE_ID.test(trimmed)) throw new QuestionReportInputError(`${field} is not valid.`);
  return trimmed;
}

export function isQuestionReportReason(value: unknown): value is QuestionReportReason {
  return typeof value === 'string' && REASON_SET.has(value);
}

// One report per child, item and UTC day. The id is a one-way hash, so the
// queue entry never stores or shows a learner id.
export function questionReportId(learnerId: string, itemId: string, at: Date): string {
  const day = at.toISOString().slice(0, 10);
  return createHash('sha256').update(`${learnerId}|${itemId}|${day}`).digest('hex');
}

export async function submitQuestionReport(
  store: ContentStore,
  input: SubmitQuestionReportInput,
): Promise<SubmitQuestionReportResult> {
  const learnerId = readSafeId(input.learnerId, 'learnerId');
  const itemId = readSafeId(input.itemId, 'itemId');
  if (!isQuestionReportReason(input.reason)) {
    throw new QuestionReportInputError('reason must be one of the fixed report reasons.');
  }
  const objectiveId = input.objectiveId === undefined || input.objectiveId === null
    ? null
    : readSafeId(input.objectiveId, 'objectiveId');
  if (!(input.at instanceof Date) || Number.isNaN(input.at.getTime())) {
    throw new QuestionReportInputError('at must be a valid time.');
  }
  const report: QuestionReport = {
    id: questionReportId(learnerId, itemId, input.at),
    itemId,
    objectiveId,
    reason: input.reason,
    status: 'open',
    at: input.at.toISOString(),
  };
  const inserted = await store.putQuestionReportIfAbsent(report);
  if (inserted) return { report, duplicate: false };
  const existing = await store.getQuestionReport(report.id);
  return { report: existing ?? report, duplicate: true };
}

export async function listQuestionReportsForReview(
  store: ContentStore,
): Promise<readonly QuestionReport[]> {
  const reports = await store.listQuestionReports();
  return reports.slice(0, QUEUE_LIMIT);
}
