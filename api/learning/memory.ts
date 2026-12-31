import type { LearningAttempt, ObjectiveMastery } from './types';
import type { AttemptsReader, MasteryStore } from './ports';

/** Small in-memory adapters for deterministic unit tests and local simulations. */
export class InMemoryLearningStore implements AttemptsReader, MasteryStore {
  private readonly attempts = new Map<string, LearningAttempt>();
  private readonly mastery = new Map<string, ObjectiveMastery>();

  private key(learnerId: string, objectiveId: string): string {
    return JSON.stringify([learnerId, objectiveId]);
  }

  async appendAttempt(attempt: LearningAttempt): Promise<void> {
    if (this.attempts.has(attempt.id)) return;
    this.attempts.set(attempt.id, { ...attempt });
  }

  async listAttempts(learnerId: string, objectiveId: string): Promise<readonly LearningAttempt[]> {
    return [...this.attempts.values()]
      .filter((item) => item.learnerId === learnerId && item.objectiveId === objectiveId)
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  }

  async getMastery(learnerId: string, objectiveId: string): Promise<ObjectiveMastery | null> {
    const value = this.mastery.get(this.key(learnerId, objectiveId));
    return value ? { ...value } : null;
  }

  async putMastery(value: ObjectiveMastery): Promise<void> {
    this.mastery.set(this.key(value.learnerId, value.objectiveId), { ...value });
  }
}
