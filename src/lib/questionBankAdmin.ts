import { isQuestionEligibleForStudentDelivery } from './questionBankPolicy';

export interface QuestionBankAdminFilters {
  cohort: string;
  purpose: string;
  publicationStatus: string;
  approvalStatus: string;
}

export interface SearchableQuestionRecord {
  questionId?: string;
  objectiveId?: string;
  objectiveCode?: string;
  objectiveTitle?: string;
  cohort?: string;
  purpose?: string;
  topic?: string;
  subtopic?: string;
  stem?: string;
  publicationStatus?: string;
  approvalStatus?: string;
  quarantineStatus?: string;
}

export function buildQuestionBankAdminQuery(
  filters: QuestionBankAdminFilters,
  cursor: string | null = null,
): string {
  const params = new URLSearchParams({ includeUnpublished: 'true', limit: '50' });
  if (filters.cohort !== 'all') params.set('cohort', filters.cohort);
  if (filters.purpose !== 'all') params.set('purpose', filters.purpose);
  if (filters.publicationStatus !== 'all') params.set('publicationStatus', filters.publicationStatus);
  if (filters.approvalStatus !== 'all') params.set('approvalStatus', filters.approvalStatus);
  if (cursor) params.set('cursor', cursor);
  return params.toString();
}

export function filterQuestionBankAdminRecords<T extends SearchableQuestionRecord>(
  records: T[],
  searchText: string,
): T[] {
  const needle = searchText.trim().toLowerCase();
  if (!needle) return records;
  return records.filter((record) => [
    record.questionId, record.objectiveId, record.objectiveCode, record.objectiveTitle,
    record.cohort, record.purpose, record.topic, record.subtopic, record.stem,
    record.publicationStatus, record.approvalStatus, record.quarantineStatus,
  ].filter(Boolean).join(' ').toLowerCase().includes(needle));
}


export interface QuestionBankCoverageRecord {
  questionId: string;
  legacyItemId?: string;
  purpose?: string;
  publicationStatus?: import('../types/questionBank').PublicationStatus;
  isActive?: boolean;
  quarantineStatus?: import('../types/questionBank').QuarantineStatus;
}

export interface QuestionBankPurposeCoverage {
  purpose: string;
  count: number;
}

export interface QuestionBankCoverageSnapshot {
  total: number;
  published: number;
  studentEligible: number;
  quarantineHeld: number;
  purposeCounts: QuestionBankPurposeCoverage[];
}

export function summarizeQuestionBankCoverage(
  records: QuestionBankCoverageRecord[],
  purposes: readonly string[],
): QuestionBankCoverageSnapshot {
  return {
    total: records.length,
    published: records.filter((record) => record.publicationStatus === 'published').length,
    studentEligible: records.filter((record) => isQuestionEligibleForStudentDelivery(record)).length,
    quarantineHeld: records.filter((record) => record.quarantineStatus !== 'none').length,
    purposeCounts: purposes.map((purpose) => ({
      purpose,
      count: records.filter((record) => record.purpose === purpose).length,
    })),
  };
}
