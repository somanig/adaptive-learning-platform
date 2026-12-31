// SQL adapter for CurriculumStore over a small SqlClient port. Every write is
// an upsert on the table key, so running the loader twice keeps the same rows.
// Every value goes through a parameter, never through string concatenation.

import type {
  CurriculumCounts,
  CurriculumStore,
  LegacyTopicMapRow,
  LevelRow,
  ObjectiveRow,
  SqlClient,
  SqlValue,
  StrandRow,
  SubjectRow,
} from './ports';

export const CURRICULUM_SQL = {
  upsertSubject:
    'INSERT INTO subjects (id, code, name) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET code = excluded.code, name = excluded.name',
  upsertLevel:
    'INSERT INTO levels (id, subject_id, code, sort_order) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET subject_id = excluded.subject_id, code = excluded.code, sort_order = excluded.sort_order',
  upsertStrand:
    'INSERT INTO strands (id, subject_id, name) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET subject_id = excluded.subject_id, name = excluded.name',
  upsertObjective:
    'INSERT INTO objectives (id, level_id, strand_id, code, title, syllabus_ref) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET level_id = excluded.level_id, strand_id = excluded.strand_id, code = excluded.code, title = excluded.title, syllabus_ref = excluded.syllabus_ref',
  upsertLegacyTopicMapping:
    'INSERT INTO legacy_topic_map (pilot_topic_id, objective_id) VALUES (?, ?) ON CONFLICT(pilot_topic_id) DO UPDATE SET objective_id = excluded.objective_id',
  selectObjective:
    'SELECT id, level_id, strand_id, code, title, syllabus_ref FROM objectives WHERE id = ?',
  listObjectives:
    'SELECT id, level_id, strand_id, code, title, syllabus_ref FROM objectives ORDER BY code',
  selectLegacyTopicMapping:
    'SELECT pilot_topic_id, objective_id FROM legacy_topic_map WHERE pilot_topic_id = ?',
  listLegacyTopicMappings:
    'SELECT pilot_topic_id, objective_id FROM legacy_topic_map ORDER BY pilot_topic_id',
  countRows:
    'SELECT (SELECT COUNT(*) FROM subjects) AS subjects, (SELECT COUNT(*) FROM levels) AS levels, (SELECT COUNT(*) FROM strands) AS strands, (SELECT COUNT(*) FROM objectives) AS objectives, (SELECT COUNT(*) FROM legacy_topic_map) AS legacy_topic_mappings',
} as const;

function readString(row: Record<string, SqlValue>, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') {
    throw new Error(`Expected text column ${key}`);
  }
  return value;
}

function readNullableString(row: Record<string, SqlValue>, key: string): string | null {
  const value = row[key];
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new Error(`Expected text column ${key}`);
  }
  return value;
}

function readNumber(row: Record<string, SqlValue>, key: string): number {
  const value = row[key];
  if (typeof value !== 'number') {
    throw new Error(`Expected numeric column ${key}`);
  }
  return value;
}

function toObjectiveRow(row: Record<string, SqlValue>): ObjectiveRow {
  return {
    id: readString(row, 'id'),
    levelId: readString(row, 'level_id'),
    strandId: readString(row, 'strand_id'),
    code: readString(row, 'code'),
    title: readString(row, 'title'),
    syllabusRef: readNullableString(row, 'syllabus_ref'),
  };
}

function toLegacyTopicMapRow(row: Record<string, SqlValue>): LegacyTopicMapRow {
  return {
    pilotTopicId: readString(row, 'pilot_topic_id'),
    objectiveId: readString(row, 'objective_id'),
  };
}

export function createSqlCurriculumStore(client: SqlClient): CurriculumStore {
  return {
    async upsertSubject(row: SubjectRow): Promise<void> {
      await client.execute(CURRICULUM_SQL.upsertSubject, [row.id, row.code, row.name]);
    },
    async upsertLevel(row: LevelRow): Promise<void> {
      await client.execute(CURRICULUM_SQL.upsertLevel, [row.id, row.subjectId, row.code, row.sortOrder]);
    },
    async upsertStrand(row: StrandRow): Promise<void> {
      await client.execute(CURRICULUM_SQL.upsertStrand, [row.id, row.subjectId, row.name]);
    },
    async upsertObjective(row: ObjectiveRow): Promise<void> {
      await client.execute(CURRICULUM_SQL.upsertObjective, [
        row.id,
        row.levelId,
        row.strandId,
        row.code,
        row.title,
        row.syllabusRef,
      ]);
    },
    async upsertLegacyTopicMapping(row: LegacyTopicMapRow): Promise<void> {
      await client.execute(CURRICULUM_SQL.upsertLegacyTopicMapping, [row.pilotTopicId, row.objectiveId]);
    },
    async getObjective(id: string): Promise<ObjectiveRow | null> {
      const rows = await client.query(CURRICULUM_SQL.selectObjective, [id]);
      const row = rows[0];
      return row ? toObjectiveRow(row) : null;
    },
    async listObjectives(): Promise<ObjectiveRow[]> {
      const rows = await client.query(CURRICULUM_SQL.listObjectives);
      return rows.map(toObjectiveRow);
    },
    async getLegacyTopicMapping(pilotTopicId: string): Promise<LegacyTopicMapRow | null> {
      const rows = await client.query(CURRICULUM_SQL.selectLegacyTopicMapping, [pilotTopicId]);
      const row = rows[0];
      return row ? toLegacyTopicMapRow(row) : null;
    },
    async listLegacyTopicMappings(): Promise<LegacyTopicMapRow[]> {
      const rows = await client.query(CURRICULUM_SQL.listLegacyTopicMappings);
      return rows.map(toLegacyTopicMapRow);
    },
    async countRows(): Promise<CurriculumCounts> {
      const rows = await client.query(CURRICULUM_SQL.countRows);
      const row = rows[0];
      if (!row) throw new Error('Expected one count row');
      return {
        subjects: readNumber(row, 'subjects'),
        levels: readNumber(row, 'levels'),
        strands: readNumber(row, 'strands'),
        objectives: readNumber(row, 'objectives'),
        legacyTopicMappings: readNumber(row, 'legacy_topic_mappings'),
      };
    },
  };
}
