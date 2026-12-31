import type { MisconceptionEvent, PracticeAttempt, PracticeSession, PracticeStore } from './ports';

function copy<T>(value: T): T { return structuredClone(value); }

export class MemoryPracticeStore implements PracticeStore {
  private readonly sessions = new Map<string, PracticeSession>();
  private readonly attempts = new Map<string, PracticeAttempt>();
  private readonly events = new Map<string, MisconceptionEvent>();

  public async createSession(session: PracticeSession): Promise<void> {
    if (this.sessions.has(session.id)) throw new Error('Session already exists.');
    this.sessions.set(session.id, copy(session));
  }
  public async getSession(id: string): Promise<PracticeSession | null> {
    const value = this.sessions.get(id); return value ? copy(value) : null;
  }
  public async finishSession(id: string, endedAt: string): Promise<PracticeSession | null> {
    const current = this.sessions.get(id);
    if (!current) return null;
    if (current.endedAt !== null) return copy(current);
    const updated = { ...current, endedAt }; this.sessions.set(id, updated); return copy(updated);
  }
  public async listSessionsByLearner(learnerId: string): Promise<PracticeSession[]> {
    return [...this.sessions.values()].filter((x) => x.learnerId === learnerId).map(copy);
  }
  public async getAttempt(id: string): Promise<PracticeAttempt | null> {
    const value = this.attempts.get(id); return value ? copy(value) : null;
  }
  public async createAttemptIfAbsent(attempt: PracticeAttempt): Promise<boolean> {
    if (this.attempts.has(attempt.id)) return false;
    this.attempts.set(attempt.id, copy(attempt)); return true;
  }
  public async listAttemptsByLearner(learnerId: string): Promise<PracticeAttempt[]> {
    return [...this.attempts.values()].filter((x) => x.learnerId === learnerId).map(copy);
  }
  public async saveMisconceptionEvent(event: MisconceptionEvent): Promise<void> {
    if (!this.events.has(event.id)) this.events.set(event.id, copy(event));
  }
  public async listMisconceptionEventsByLearner(learnerId: string): Promise<MisconceptionEvent[]> {
    return [...this.events.values()].filter((x) => x.learnerId === learnerId).map(copy);
  }
}
