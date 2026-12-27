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
