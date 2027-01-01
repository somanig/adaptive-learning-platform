import type {
  AdaptiveConfig,
  AdaptiveRecommendation,
  ObjectiveProgressRecord,
  PracticeMethod,
} from '../content/types/domain';
import { chooseAdaptiveDifficulty, difficultyBandForLevel } from './calibratedDifficulty';
import { DEFAULT_ADAPTIVE_CONFIG } from './config';
import { applyRevisitDecay } from './masteryModel';
import type {
  AttemptEvidence,
  AttemptsReader,
  MasteryRecord,
  MasteryStore,
  QuestionChooser,
} from './ports';
import { runRecommendationPipeline, type SessionContext } from './recommendation';
import { applyAttemptToProgress, createMasteryRecord } from './rules';
import { assertOwnLearner, summarizeLearnerProgress, type LearnerProgressSummary } from './summary';
const EMPTY_CHOOSER: QuestionChooser = { listEligibleQuestions: () => [] };
function validateAttempt(attempt: AttemptEvidence): void {
  if (!attempt.attemptId.trim()) throw new Error('attemptId is required.');
  if (!attempt.learnerId.trim()) throw new Error('learnerId is required.');
  if (!attempt.objectiveId.trim()) throw new Error('objectiveId is required.');
  if (!Number.isInteger(attempt.hintsUsed) || attempt.hintsUsed < 0) {
    throw new Error('hintsUsed must be a non-negative integer.');
  }
  if (!Number.isFinite(Date.parse(attempt.at))) throw new Error('Attempt timestamp is invalid.');
  if (
    attempt.sessionKind !== 'practice' &&
    attempt.sessionKind !== 'check' &&
    attempt.sessionKind !== 'diagnostic'
  ) {
    throw new Error('Unknown session kind.');
  }
  if (attempt.itemSource !== 'bank' && attempt.itemSource !== 'generated') {
    throw new Error('Unknown item source.');
  }
  const allowedPracticeMethods: PracticeMethod[] = [
    'visual', 'guided', 'independent', 'error-detective', 'puzzle', 'real-world', 'two-ways', 'mastery',
  ];
  if (attempt.practiceMethod !== undefined && !allowedPracticeMethods.includes(attempt.practiceMethod)) {
    throw new Error('Unknown practice method.');
  }
}
export type NextSessionContext = Omit<SessionContext, 'chooser'>;
export class LearningEngine {
  public constructor(
    private readonly attemptsReader: AttemptsReader,
    private readonly masteryStore: MasteryStore,
    private readonly chooser: QuestionChooser = EMPTY_CHOOSER,
    private readonly config: AdaptiveConfig = DEFAULT_ADAPTIVE_CONFIG,
    private readonly clock: () => Date = () => new Date(),
  ) {}
  public async processAttempt(attempt: AttemptEvidence): Promise<MasteryRecord> {
    validateAttempt(attempt);
    if (await this.masteryStore.hasProcessedAttempt(attempt.learnerId, attempt.attemptId)) {
      const existing = await this.masteryStore.getMastery(
        attempt.learnerId,
        attempt.objectiveId,
      );
      if (existing) return existing;
    }
    const existing = await this.masteryStore.getMastery(
      attempt.learnerId,
      attempt.objectiveId,
    );
    const progress = applyAttemptToProgress(
      existing?.progress,
      attempt,
      this.config,
      attempt.at,
    );
    const record = createMasteryRecord(attempt.learnerId, attempt.objectiveId, progress);
    await this.masteryStore.saveMastery(record);
    await this.masteryStore.markAttemptProcessed(attempt.learnerId, attempt.attemptId);
    return record;
  }
  public async syncLearner(learnerId: string, limit = 20): Promise<MasteryRecord[]> {
    const recent = await this.attemptsReader.listRecentAttempts(learnerId, { limit });
    const oldestFirst = [...recent].reverse();
    for (const attempt of oldestFirst) {
      await this.processAttempt(attempt);
    }
    const nowIso = this.clock().toISOString();
    const records = await this.masteryStore.listMasteryByLearner(learnerId);
    return records.map((record) => applyRevisitDecay(record, nowIso));
  }
  public async getMastery(
    requesterLearnerId: string,
    learnerId: string,
    objectiveId: string,
  ): Promise<MasteryRecord | null> {
    assertOwnLearner(requesterLearnerId, learnerId);
    const record = await this.masteryStore.getMastery(learnerId, objectiveId);
    if (!record) return null;
    return applyRevisitDecay(record, this.clock().toISOString());
  }
  public async getProgressSummary(
    requesterLearnerId: string,
    learnerId: string,
  ): Promise<LearnerProgressSummary> {
    return summarizeLearnerProgress(
      this.masteryStore,
      requesterLearnerId,
      learnerId,
      this.clock().toISOString(),
    );
  }
  public async recommendNext(
    requesterLearnerId: string,
    learnerId: string,
    sessionCtx: NextSessionContext,
  ): Promise<AdaptiveRecommendation> {
    assertOwnLearner(requesterLearnerId, learnerId);
    const nowIso = this.clock().toISOString();
    const records = await this.masteryStore.listMasteryByLearner(learnerId);
    const progressMap: Record<string, ObjectiveProgressRecord> = {};
    for (const record of records) {
      progressMap[record.objectiveId] = applyRevisitDecay(record, nowIso).progress;
    }
    const recent = await this.attemptsReader.listRecentAttempts(learnerId, { limit: 20 });
    const difficultyHistory = recent
      .filter((attempt) => typeof attempt.difficulty === 'number')
      .map((attempt) => ({
        outcome: attempt.skipped
          ? 'skipped'
          : attempt.correct
            ? 'correct'
            : 'incorrect',
        difficulty: attempt.difficulty as number,
      }));
    const preferredDifficultyBand =
      sessionCtx.preferredDifficultyBand ??
      (difficultyHistory.length > 0
        ? difficultyBandForLevel(chooseAdaptiveDifficulty(difficultyHistory))
        : undefined);
    return runRecommendationPipeline(
      { ...sessionCtx, preferredDifficultyBand, chooser: this.chooser },
      progressMap,
      this.config,
    );
  }
}
