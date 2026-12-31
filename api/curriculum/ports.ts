// Store and SQL ports for the curriculum module. Tables are generic, so no
// table or column name assumes one subject or one level range.

export type SqlValue = string | number | null;

export interface SqlClient {
  execute(sql: string, params?: readonly SqlValue[]): Promise<void>;
  query(sql: string, params?: readonly SqlValue[]): Promise<ReadonlyArray<Record<string, SqlValue>>>;
}

export interface SubjectRow {
  id: string;
  code: string;
  name: string;
}

export interface LevelRow {
  id: string;
  subjectId: string;
  code: string;
  sortOrder: number;
}

export interface StrandRow {
  id: string;
  subjectId: string;
  name: string;
}

export interface ObjectiveRow {
  id: string;
  levelId: string;
  strandId: string;
  code: string;
  title: string;
  syllabusRef: string | null;
}

export interface LegacyTopicMapRow {
  pilotTopicId: string;
  objectiveId: string;
}

export interface CurriculumCounts {
  subjects: number;
  levels: number;
  strands: number;
  objectives: number;
  legacyTopicMappings: number;
}

export interface CurriculumStore {
  upsertSubject(row: SubjectRow): Promise<void>;
  upsertLevel(row: LevelRow): Promise<void>;
  upsertStrand(row: StrandRow): Promise<void>;
  upsertObjective(row: ObjectiveRow): Promise<void>;
  upsertLegacyTopicMapping(row: LegacyTopicMapRow): Promise<void>;
  getObjective(id: string): Promise<ObjectiveRow | null>;
  listObjectives(): Promise<ObjectiveRow[]>;
  getLegacyTopicMapping(pilotTopicId: string): Promise<LegacyTopicMapRow | null>;
  listLegacyTopicMappings(): Promise<LegacyTopicMapRow[]>;
  countRows(): Promise<CurriculumCounts>;
}
