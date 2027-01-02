import type { HomeworkAssignment, HomeworkStatus, HomeworkStore } from '../../guardian/homework';
import type { SqlClient } from '../sqlClient';

interface HomeworkRow extends Record<string, unknown> {
  id: string;
  learner_id: string;
  guardian_id: string;
  topic_id: string;
  topic_title: string;
  assigned_at: string;
  due_at: string;
  status: string;
  completed_at: string | null;
}

function toAssignment(row: HomeworkRow): HomeworkAssignment {
  return {
    id: row.id,
    learnerId: row.learner_id,
    guardianId: row.guardian_id,
    topicId: row.topic_id,
    topicTitle: row.topic_title,
    assignedAt: row.assigned_at,
    dueAt: row.due_at,
    status: row.status as HomeworkStatus,
    completedAt: row.completed_at,
  };
}

// TASK-089: homework in the canonical database. Ordering and the overdue flag
// stay in the domain, so the child's list is built one way for every store.
export class TursoHomeworkStore implements HomeworkStore {
  public constructor(private readonly sql: SqlClient) {}

  public async create(assignment: HomeworkAssignment): Promise<void> {
    await this.sql.execute(
      `INSERT INTO homework_assignments
         (id, learner_id, guardian_id, topic_id, topic_title, assigned_at, due_at, status, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        assignment.id,
        assignment.learnerId,
        assignment.guardianId,
        assignment.topicId,
        assignment.topicTitle,
        assignment.assignedAt,
        assignment.dueAt,
        assignment.status,
        assignment.completedAt,
      ],
    );
  }

  public async get(id: string): Promise<HomeworkAssignment | null> {
    const result = await this.sql.query(
      'SELECT id, learner_id, guardian_id, topic_id, topic_title, assigned_at, due_at, status, completed_at FROM homework_assignments WHERE id = ?',
      [id],
    );
    const row = result.rows[0] as HomeworkRow | undefined;
    return row ? toAssignment(row) : null;
  }

  public async listByLearner(learnerId: string): Promise<HomeworkAssignment[]> {
    const result = await this.sql.query(
      'SELECT id, learner_id, guardian_id, topic_id, topic_title, assigned_at, due_at, status, completed_at FROM homework_assignments WHERE learner_id = ?',
      [learnerId],
    );
    return (result.rows as HomeworkRow[]).map(toAssignment);
  }

  public async complete(id: string, completedAt: string): Promise<HomeworkAssignment | null> {
    await this.sql.execute(
      "UPDATE homework_assignments SET status = 'done', completed_at = ? WHERE id = ?",
      [completedAt, id],
    );
    return this.get(id);
  }
}
