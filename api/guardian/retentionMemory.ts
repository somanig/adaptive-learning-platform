import type { RestorePointRef, RetentionStore, RetentionTarget } from './retentionPorts';

// In-memory RetentionStore for tests. It mirrors the SQL rules in
// api/adapters/turso/retention.ts, including the two guards that stop a run from
// leaving a row pointing at a row it just removed.

export interface MemoryAttempt {
  id: string;
  sessionId: string;
  at: string;
  response: string;
  misconceptionCode: string | null;
}

export interface MemorySession {
  id: string;
  startedAt: string;
}

export interface MemoryMisconceptionNote {
  id: string;
  attemptId: string;
  at: string;
}

export interface MemoryMasteryRow {
  learnerId: string;
  objectiveId: string;
  lastSeen: string;
}

export interface MemoryLedgerRow {
  learnerId: string;
  attemptId: string;
  appliedAt: string;
}

export interface MemoryAuditLine {
  id: string;
  action: string;
  at: string;
}

function olderThan(value: string, cutoff: string): boolean {
  return Date.parse(value) < Date.parse(cutoff);
}

export class MemoryRetentionStore implements RetentionStore {
  public sessions: MemorySession[] = [];
  public attempts: MemoryAttempt[] = [];
  public misconceptionNotes: MemoryMisconceptionNote[] = [];
  public mastery: MemoryMasteryRow[] = [];
  public ledger: MemoryLedgerRow[] = [];
  public auditLines: MemoryAuditLine[] = [];
  public readonly calls: RetentionTarget[] = [];
  private restorePoint: RestorePointRef | null = null;

  public setRestorePoint(point: RestorePointRef | null): void {
    this.restorePoint = point;
  }

  public async latestRestorePoint(): Promise<RestorePointRef | null> {
    return this.restorePoint;
  }

  public async expire(
    target: RetentionTarget,
    cutoff: string,
    limit: number,
    dryRun: boolean,
  ): Promise<number> {
    this.calls.push(target);
    const matching = this.matchingIds(target, cutoff).slice(0, limit);
    if (dryRun || matching.length === 0) return matching.length;
    this.apply(target, new Set(matching));
    return matching.length;
  }

  private matchingIds(target: RetentionTarget, cutoff: string): string[] {
    switch (target) {
      case 'attempt_answers':
        return this.attempts
          .filter((row) => olderThan(row.at, cutoff) && (row.response !== '' || row.misconceptionCode !== null))
          .map((row) => row.id);
      case 'misconception_notes':
        return this.misconceptionNotes.filter((row) => olderThan(row.at, cutoff)).map((row) => row.id);
      case 'practice_attempts':
        return this.attempts
          .filter((row) => olderThan(row.at, cutoff) && !this.hasNote(row.id))
          .map((row) => row.id);
      case 'practice_sessions':
        return this.sessions
          .filter((row) => olderThan(row.startedAt, cutoff) && !this.hasAttempt(row.id))
          .map((row) => row.id);
      case 'mastery_ledger':
        return this.ledger
          .filter((row) => olderThan(row.appliedAt, cutoff))
          .map((row) => row.learnerId + '|' + row.attemptId);
      case 'mastery_evidence':
        return this.mastery
          .filter((row) => olderThan(row.lastSeen, cutoff))
          .map((row) => row.learnerId + '|' + row.objectiveId);
      case 'request_audit_lines':
        return this.auditLines
          .filter((row) => row.action === 'api.request' && olderThan(row.at, cutoff))
          .map((row) => row.id);
      default:
        return [];
    }
  }

  private apply(target: RetentionTarget, ids: ReadonlySet<string>): void {
    switch (target) {
      case 'attempt_answers':
        this.attempts = this.attempts.map((row) =>
          ids.has(row.id) ? { ...row, response: '', misconceptionCode: null } : row);
        return;
      case 'misconception_notes':
        this.misconceptionNotes = this.misconceptionNotes.filter((row) => !ids.has(row.id));
        return;
      case 'practice_attempts':
        this.attempts = this.attempts.filter((row) => !ids.has(row.id));
        return;
      case 'practice_sessions':
        this.sessions = this.sessions.filter((row) => !ids.has(row.id));
        return;
      case 'mastery_ledger':
        this.ledger = this.ledger.filter((row) => !ids.has(row.learnerId + '|' + row.attemptId));
        return;
      case 'mastery_evidence':
        this.mastery = this.mastery.filter((row) => !ids.has(row.learnerId + '|' + row.objectiveId));
        return;
      case 'request_audit_lines':
        this.auditLines = this.auditLines.filter((row) => !ids.has(row.id));
        return;
      default:
        return;
    }
  }

  private hasNote(attemptId: string): boolean {
    return this.misconceptionNotes.some((row) => row.attemptId === attemptId);
  }

  private hasAttempt(sessionId: string): boolean {
    return this.attempts.some((row) => row.sessionId === sessionId);
  }
}
