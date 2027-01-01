import type { AdminReads, AdminStudent, AdminSummary } from '../reads/adminReads';

// In-memory admin read port for route tests. Made-up sample rows only.
export class MemoryAdminReads implements AdminReads {
  private summaryData: AdminSummary = {
    students: 0,
    attempts: 0,
    correct: 0,
    incorrect: 0,
    activeDaysLast7: 0,
    objectivesPractised: 0,
    curriculumObjectives: 0,
  };
  private students: AdminStudent[] = [];

  public setSummary(summary: AdminSummary): void {
    this.summaryData = structuredClone(summary);
  }

  public seedStudent(student: AdminStudent): void {
    this.students.push(structuredClone(student));
  }

  public async summary(): Promise<AdminSummary> {
    return structuredClone(this.summaryData);
  }

  public async listStudents(search: string): Promise<AdminStudent[]> {
    const term = search.trim().toLowerCase();
    return this.students
      .filter(
        (student) =>
          term === '' ||
          student.displayName.toLowerCase().includes(term) ||
          student.uid.toLowerCase().includes(term),
      )
      .sort((left, right) => left.displayName.localeCompare(right.displayName) || left.uid.localeCompare(right.uid))
      .slice(0, 200)
      .map((student) => structuredClone(student));
  }

  public async getStudent(uid: string): Promise<AdminStudent | null> {
    const found = this.students.find((student) => student.uid === uid);
    return found ? structuredClone(found) : null;
  }
}
