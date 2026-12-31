// In-memory CurriculumStore for tests. Upserts key on the same keys as the SQL
// tables, so a second load leaves the same row counts.

import type {
  CurriculumCounts,
  CurriculumStore,
  LegacyTopicMapRow,
  LevelRow,
  ObjectiveRow,
  StrandRow,
  SubjectRow,
} from './ports';

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryCurriculumStore implements CurriculumStore {
  private readonly subjects = new Map<string, SubjectRow>();
  private readonly levels = new Map<string, LevelRow>();
  private readonly strands = new Map<string, StrandRow>();
  private readonly objectives = new Map<string, ObjectiveRow>();
  private readonly legacyTopicMap = new Map<string, LegacyTopicMapRow>();

  public async upsertSubject(row: SubjectRow): Promise<void> {
    this.subjects.set(row.id, clone(row));
  }

  public async upsertLevel(row: LevelRow): Promise<void> {
    this.levels.set(row.id, clone(row));
  }

  public async upsertStrand(row: StrandRow): Promise<void> {
    this.strands.set(row.id, clone(row));
  }

  public async upsertObjective(row: ObjectiveRow): Promise<void> {
    this.objectives.set(row.id, clone(row));
  }

  public async upsertLegacyTopicMapping(row: LegacyTopicMapRow): Promise<void> {
    this.legacyTopicMap.set(row.pilotTopicId, clone(row));
  }

  public async getObjective(id: string): Promise<ObjectiveRow | null> {
    const row = this.objectives.get(id);
    return row ? clone(row) : null;
  }

  public async listObjectives(): Promise<ObjectiveRow[]> {
    return [...this.objectives.values()]
      .sort((a, b) => a.code.localeCompare(b.code))
      .map(clone);
  }

  public async getLegacyTopicMapping(pilotTopicId: string): Promise<LegacyTopicMapRow | null> {
    const row = this.legacyTopicMap.get(pilotTopicId);
    return row ? clone(row) : null;
  }

  public async listLegacyTopicMappings(): Promise<LegacyTopicMapRow[]> {
    return [...this.legacyTopicMap.values()]
      .sort((a, b) => a.pilotTopicId.localeCompare(b.pilotTopicId))
      .map(clone);
  }

  public async countRows(): Promise<CurriculumCounts> {
    return {
      subjects: this.subjects.size,
      levels: this.levels.size,
      strands: this.strands.size,
      objectives: this.objectives.size,
      legacyTopicMappings: this.legacyTopicMap.size,
    };
  }
}
