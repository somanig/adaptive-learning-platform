import type { HomeworkAssignment, HomeworkStore } from './homework';

export class MemoryHomeworkStore implements HomeworkStore {
  private readonly rows = new Map<string, HomeworkAssignment>();

  public constructor(seed: readonly HomeworkAssignment[] = []) {
    for (const assignment of seed) this.rows.set(assignment.id, { ...assignment });
  }

  public async create(assignment: HomeworkAssignment): Promise<void> {
    if (this.rows.has(assignment.id)) throw new Error(`Homework ${assignment.id} already exists.`);
    this.rows.set(assignment.id, { ...assignment });
  }

  public async get(id: string): Promise<HomeworkAssignment | null> {
    const row = this.rows.get(id);
    return row ? { ...row } : null;
  }

  public async listByLearner(learnerId: string): Promise<HomeworkAssignment[]> {
    return [...this.rows.values()].filter((row) => row.learnerId === learnerId).map((row) => ({ ...row }));
  }

  public async complete(id: string, completedAt: string): Promise<HomeworkAssignment | null> {
    const row = this.rows.get(id);
    if (!row) return null;
    const updated: HomeworkAssignment = { ...row, status: 'done', completedAt };
    this.rows.set(id, updated);
    return { ...updated };
  }
}
