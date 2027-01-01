import type { StudentDeliveredQuestion } from '../content/types/questionBank';
import type {
  AttemptEvidence,
  AttemptsReader,
  MasteryRecord,
  MasteryStore,
  PathwayStore,
  QuestionChooser,
  QuestionPoolQuery,
  StoredPathway,
} from './ports';
function copy<T>(value: T): T {
  return structuredClone(value);
}
export class MemoryAttemptsReader implements AttemptsReader {
  private readonly attemptsByLearner = new Map<string, Map<string, AttemptEvidence>>();
  public addAttempt(attempt: AttemptEvidence): boolean {
    const list = this.attemptsByLearner.get(attempt.learnerId) ?? new Map<string, AttemptEvidence>();
    if (list.has(attempt.attemptId)) return false;
    list.set(attempt.attemptId, copy(attempt));
    this.attemptsByLearner.set(attempt.learnerId, list);
    return true;
  }
  public async listRecentAttempts(
    learnerId: string,
    options?: { limit?: number },
  ): Promise<AttemptEvidence[]> {
    const list = this.attemptsByLearner.get(learnerId);
    if (!list) return [];
    const limit = Math.max(0, options?.limit ?? 20);
    return [...list.values()]
      .sort(
        (left, right) =>
          Date.parse(right.at) - Date.parse(left.at) ||
          left.attemptId.localeCompare(right.attemptId),
      )
      .slice(0, limit)
      .map(copy);
  }
}
export class MemoryMasteryStore implements MasteryStore {
  private readonly records = new Map<string, MasteryRecord>();
  private readonly processed = new Set<string>();
  private static recordKey(learnerId: string, objectiveId: string): string {
    return `${learnerId}\u0000${objectiveId}`;
  }
  private static attemptKey(learnerId: string, attemptId: string): string {
    return `${learnerId}\u0000${attemptId}`;
  }
  public async getMastery(
    learnerId: string,
    objectiveId: string,
  ): Promise<MasteryRecord | null> {
    const value = this.records.get(MemoryMasteryStore.recordKey(learnerId, objectiveId));
    return value ? copy(value) : null;
  }
  public async saveMastery(record: MasteryRecord): Promise<void> {
    this.records.set(
      MemoryMasteryStore.recordKey(record.learnerId, record.objectiveId),
      copy(record),
    );
  }
  public async listMasteryByLearner(learnerId: string): Promise<MasteryRecord[]> {
    return [...this.records.values()]
      .filter((record) => record.learnerId === learnerId)
      .sort((left, right) => left.objectiveId.localeCompare(right.objectiveId))
      .map(copy);
  }
  public async hasProcessedAttempt(learnerId: string, attemptId: string): Promise<boolean> {
    return this.processed.has(MemoryMasteryStore.attemptKey(learnerId, attemptId));
  }
  public async markAttemptProcessed(learnerId: string, attemptId: string): Promise<void> {
    this.processed.add(MemoryMasteryStore.attemptKey(learnerId, attemptId));
  }
}
export class MemoryQuestionChooser implements QuestionChooser {
  private readonly questions: StudentDeliveredQuestion[];
  public constructor(questions: readonly StudentDeliveredQuestion[] = []) {
    this.questions = questions.map(copy);
  }
  public listEligibleQuestions(query: QuestionPoolQuery = {}): StudentDeliveredQuestion[] {
    return this.questions
      .filter(
        (q) =>
          (!query.objectiveId || q.objectiveId === query.objectiveId) &&
          (!query.level || q.level === query.level) &&
          (!query.pathway || q.pathway === query.pathway),
      )
      .map(copy);
  }
}

export class MemoryPathwayStore implements PathwayStore {
  private readonly pathways = new Map<string, StoredPathway>();
  private static key(learnerId: string, pathwayId: string): string {
    return `${learnerId}\u0000${pathwayId}`;
  }
  public async savePathway(entry: StoredPathway): Promise<void> {
    this.pathways.set(
      MemoryPathwayStore.key(entry.pathway.learnerId, entry.pathway.pathwayId),
      copy(entry),
    );
  }
  public async getPathway(learnerId: string, pathwayId: string): Promise<StoredPathway | null> {
    const value = this.pathways.get(MemoryPathwayStore.key(learnerId, pathwayId));
    return value ? copy(value) : null;
  }
  public async listPathwaysByLearner(learnerId: string): Promise<StoredPathway[]> {
    return [...this.pathways.values()]
      .filter((entry) => entry.pathway.learnerId === learnerId)
      .sort(
        (left, right) =>
          Date.parse(right.pathway.createdAt) - Date.parse(left.pathway.createdAt) ||
          left.pathway.pathwayId.localeCompare(right.pathway.pathwayId),
      )
      .map(copy);
  }
}
