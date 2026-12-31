import type {
  AttemptRecord,
  MisconceptionEventRecord,
  PracticeStore,
  SessionRecord,
} from './ports';

export class MemoryPracticeStore implements PracticeStore {
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly attempts = new Map<string, AttemptRecord>();
  private readonly misconceptions: MisconceptionEventRecord[] = [];

  async createSession(session: SessionRecord): Promise<void> {
    this.sessions.set(session.id, { ...session });
  }

  async getSession(sessionId: string): Promise<SessionRecord | null> {
    const found = this.sessions.get(sessionId);
    return found ? { ...found } : null;
  }

  async endSession(sessionId: string, endedAt: string): Promise<SessionRecord | null> {
    const existing = this.sessions.get(sessionId);
    if (!existing) return null;
    const updated: SessionRecord = { ...existing, endedAt };
    this.sessions.set(sessionId, updated);
    return { ...updated };
  }

  async listSessionsByLearner(learnerId: string): Promise<SessionRecord[]> {
    const result: SessionRecord[] = [];
    for (const session of this.sessions.values()) {
      if (session.learnerId === learnerId) result.push({ ...session });
    }
    return result;
  }

  async getAttempt(attemptId: string): Promise<AttemptRecord | null> {
    const found = this.attempts.get(attemptId);
    return found ? { ...found } : null;
  }

  async saveAttempt(attempt: AttemptRecord): Promise<void> {
    this.attempts.set(attempt.id, { ...attempt });
  }

  async listAttemptsByLearner(learnerId: string): Promise<AttemptRecord[]> {
    const result: AttemptRecord[] = [];
    for (const attempt of this.attempts.values()) {
      if (attempt.learnerId === learnerId) result.push({ ...attempt });
    }
    return result;
  }

  async saveMisconceptionEvent(event: MisconceptionEventRecord): Promise<void> {
    this.misconceptions.push({ ...event });
  }

  async listMisconceptionEventsByLearner(learnerId: string): Promise<MisconceptionEventRecord[]> {
    return this.misconceptions
      .filter((event) => event.learnerId === learnerId)
      .map((event) => ({ ...event }));
  }
}
