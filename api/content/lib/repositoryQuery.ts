import type { NormalizedQuestionBankQuery } from '../ports';
import type {
  ConfidentialQuestionRecord,
  PublicQuestionRecord,
  QuestionBankQueryFilter,
  QuestionValidationResult,
  WorkedExampleCatalogRecord,
} from '../types/questionBank';
import { isQuestionEligibleForStudentDelivery } from './questionBankPolicy';

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 50;

export function normalizeQuestionBankQuery(
  raw: QuestionBankQueryFilter = {},
  allowUnpublished = false,
): NormalizedQuestionBankQuery {
  const requestedLimit = Number.isFinite(raw.limit) ? Number(raw.limit) : DEFAULT_PAGE_LIMIT;
  const limit = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(requestedLimit)));
  const includeUnpublished = allowUnpublished ? Boolean(raw.includeUnpublished) : false;

  // Non-privileged callers are always restricted to published + active items.
  const publicationStatus = allowUnpublished
    ? raw.publicationStatus ?? (includeUnpublished ? undefined : 'published')
    : 'published';

  return {
    cohort: raw.cohort,
    level: raw.level,
    pathway: raw.pathway,
    subject: raw.subject,
    officialTopicId: raw.officialTopicId?.trim() || undefined,
    topic: raw.topic?.trim() || undefined,
    objectiveId: raw.objectiveId?.trim() || undefined,
    purpose: raw.purpose,
    format: raw.format,
    difficultyBand: raw.difficultyBand,
    publicationStatus,
    approvalStatus: raw.approvalStatus,
    includeUnpublished,
    limit,
    cursor: raw.cursor?.trim() || null,
  };
}

export function matchesPublicFilter(
  rec: PublicQuestionRecord,
  filter: NormalizedQuestionBankQuery,
  allowUnpublished: boolean,
): boolean {
  if (!allowUnpublished || !filter.includeUnpublished) {
    if (filter.publicationStatus && rec.publicationStatus !== filter.publicationStatus) {
      return false;
    }
    if (!filter.publicationStatus && (rec.publicationStatus !== 'published' || !rec.isActive)) {
      return false;
    }
  } else if (filter.publicationStatus && rec.publicationStatus !== filter.publicationStatus) {
    return false;
  }

  if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(rec)) {
    return false;
  }

  if (filter.cohort && rec.cohort !== filter.cohort) return false;
  if (filter.level && rec.level !== filter.level) return false;
  if (filter.pathway && rec.pathway !== filter.pathway) return false;
  if (filter.subject && rec.subject !== filter.subject) return false;
  if (filter.officialTopicId && rec.officialTopicId !== filter.officialTopicId) return false;
  if (filter.topic && rec.topic !== filter.topic) return false;
  if (filter.objectiveId && rec.objectiveId !== filter.objectiveId) return false;
  if (filter.purpose && rec.purpose !== filter.purpose) return false;
  if (filter.format && rec.format !== filter.format) return false;
  if (filter.difficultyBand && rec.difficultyBand !== filter.difficultyBand) return false;
  if (filter.approvalStatus && rec.approvalStatus !== filter.approvalStatus) return false;

  return true;
}

/**
 * Firestore rejected undefined values, including nested optional fields. Keep the
 * same normalisation in memory so stored records match the prototype behaviour.
 */
export function stripUndefinedFields<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) =>
      item === undefined ? null : stripUndefinedFields(item),
    ) as T;
  }

  if (value && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return value;

    const cleaned: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (nested !== undefined) {
        cleaned[key] = stripUndefinedFields(nested);
      }
    }
    return cleaned as T;
  }

  return value;
}

export function isPublicRecordEqualExceptTimestamps(
  existing: PublicQuestionRecord,
  next: PublicQuestionRecord,
): boolean {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  void _ec;
  void _eu;
  void _nc;
  void _nu;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}

export function isConfidentialRecordEqualExceptTimestamps(
  existing: ConfidentialQuestionRecord,
  next: ConfidentialQuestionRecord,
): boolean {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  void _ec;
  void _eu;
  void _nc;
  void _nu;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}

export function isValidationRecordEqualExceptTimestamp(
  existing: QuestionValidationResult,
  next: QuestionValidationResult,
): boolean {
  const { checkedAt: _ec, ...existingRest } = existing;
  const { checkedAt: _nc, ...nextRest } = next;
  void _ec;
  void _nc;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}

export function isWorkedExampleEqualExceptTimestamps(
  existing: WorkedExampleCatalogRecord,
  next: WorkedExampleCatalogRecord,
): boolean {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  void _ec;
  void _eu;
  void _nc;
  void _nu;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}
