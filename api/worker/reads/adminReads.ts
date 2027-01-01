import type { ContentStore } from '../../content';
import type { PracticeStore } from '../../practice';
import { readMedhoraSummary, type MedhoraSummary } from './summary';

// Admin read shapes from the MEDHORA Worker: GET /api/admin/summary,
// GET /api/admin/students and GET /api/admin/students/:uid.
export interface AdminSummary {
  students: number;
  attempts: number;
  correct: number;
  incorrect: number;
  activeDaysLast7: number;
  objectivesPractised: number;
  curriculumObjectives: number;
}

export interface AdminStudent {
  uid: string;
  displayName: string;
  level: number | null;
  pathway: string | null;
  attempts: number;
  lastActive: string | null;
}

export interface AdminStudentDetail extends MedhoraSummary {
  student: {
    uid: string;
    displayName: string;
    level: number | null;
    pathway: string | null;
  };
}

// Read-only aggregate queries for the admin screen. No admin module (TASK-019)
// and no Turso adapter for it (TASK-022) are on main yet, so these aggregates
// sit behind a small read port in api/worker. The production factory wires it
// when the admin module lands; this task adds no write method.
export interface AdminReads {
  summary(): Promise<AdminSummary>;
  listStudents(search: string): Promise<AdminStudent[]>;
  getStudent(uid: string): Promise<AdminStudent | null>;
}

export async function readAdminStudentDetail(
  reads: AdminReads,
  practiceStore: PracticeStore,
  contentStore: ContentStore,
  uid: string,
  now: Date,
): Promise<AdminStudentDetail | null> {
  const row = await reads.getStudent(uid);
  if (!row) return null;
  const summary = await readMedhoraSummary(practiceStore, contentStore, uid, now);
  return {
    student: {
      uid: row.uid,
      displayName: row.displayName,
      level: row.level,
      pathway: row.pathway,
    },
    ...summary,
  };
}
