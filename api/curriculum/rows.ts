// Turns MEDHORA objective rows into the five section 5.1 table shapes.

import { CurriculumError } from './errors';
import type { LevelRow, ObjectiveRow, StrandRow, SubjectRow } from './ports';
import type { MedhoraObjectiveSource } from './source';

/** The master list starts with one subject. Values are data, not table names. */
export const MASTER_SUBJECT: SubjectRow = { id: 'maths', code: 'maths', name: 'Mathematics' };
export const SOURCE_SUBJECT_SLUG = 'mathematics';

export interface CurriculumTableRows {
  subject: SubjectRow;
  levels: LevelRow[];
  strands: StrandRow[];
  objectives: ObjectiveRow[];
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * The MEDHORA rows use level numbers (1..6) and content strand names. Levels get
 * codes P<number> and strand ids get a slug, with the subject id as prefix.
 */
export function buildCurriculumRows(source: readonly MedhoraObjectiveSource[]): CurriculumTableRows {
  if (source.length === 0) {
    throw new CurriculumError('invalid_source', 400, 'No curriculum objectives in source');
  }

  const levelNumbers = new Set<number>();
  const strandNames = new Set<string>();
  for (const row of source) {
    if (row.subject !== SOURCE_SUBJECT_SLUG) {
      throw new CurriculumError('invalid_source', 400, `Unsupported subject in source: ${row.subject}`);
    }
    levelNumbers.add(row.level);
    strandNames.add(row.contentStrand);
  }

  const levels: LevelRow[] = [...levelNumbers]
    .sort((a, b) => a - b)
    .map((level) => {
      const code = `P${level}`;
      return {
        id: `${MASTER_SUBJECT.id}-${code.toLowerCase()}`,
        subjectId: MASTER_SUBJECT.id,
        code,
        sortOrder: level,
      };
    });
  const levelIdByCode = new Map(levels.map((level) => [Number(level.code.slice(1)), level.id]));

  const strands: StrandRow[] = [...strandNames]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({
      id: `${MASTER_SUBJECT.id}-${slugify(name)}`,
      subjectId: MASTER_SUBJECT.id,
      name,
    }));
  const strandIdByName = new Map(strands.map((strand) => [strand.name, strand.id]));

  const seenCodes = new Set<string>();
  const objectives: ObjectiveRow[] = source.map((row) => {
    if (seenCodes.has(row.objectiveCode)) {
      throw new CurriculumError('invalid_source', 400, `Duplicate objective code: ${row.objectiveCode}`);
    }
    seenCodes.add(row.objectiveCode);
    const levelId = levelIdByCode.get(row.level);
    const strandId = strandIdByName.get(row.contentStrand);
    if (!levelId || !strandId) {
      throw new CurriculumError('invalid_source', 400, `Unmapped level or strand for ${row.objectiveCode}`);
    }
    return {
      id: row.objectiveCode,
      levelId,
      strandId,
      code: row.objectiveCode,
      title: row.objectiveText,
      syllabusRef: row.notes,
    };
  });

  return { subject: MASTER_SUBJECT, levels, strands, objectives };
}
