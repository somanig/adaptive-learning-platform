import { getStaticFallbackPublicRecords } from './questionBankPolicy';
import type {
  PaginatedQuestionBankResult,
  PublicQuestionRecord,
  QuestionBankQueryFilter,
} from '../types/questionBank';
import type { QuestionBankClientAdapter, StudentAnswerEvaluationOutput } from './questionRepository';

/**
 * Student adapter for the checked-in static question catalogue and same-origin server evaluator.
 * Public question content remains static and answer-free in the browser; answer evaluation is
 * always delegated to /api/question-bank/evaluate, where the confidential record stays server-side.
 */
export function createQuestionBankClientAdapter(): QuestionBankClientAdapter {
  return {
    async queryPublic(filter: QuestionBankQueryFilter): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
      const records = getStaticFallbackPublicRecords()
        .filter((record) => !filter.cohort || record.cohort === filter.cohort)
        .filter((record) => !filter.level || record.level === filter.level)
        .filter((record) => !filter.pathway || record.pathway === filter.pathway)
        .filter((record) => !filter.officialTopicId || record.officialTopicId === filter.officialTopicId)
        .filter((record) => !filter.microTopicId || record.microTopicId === filter.microTopicId)
        .filter((record) => !filter.topic || record.topic === filter.topic)
        .filter((record) => !filter.objectiveId || record.objectiveId === filter.objectiveId)
        .filter((record) => !filter.purpose || record.purpose === filter.purpose)
        .filter((record) => !filter.format || record.format === filter.format)
        .filter((record) => !filter.difficultyBand || record.difficultyBand === filter.difficultyBand)
        .sort((a, b) => a.questionId.localeCompare(b.questionId));
      const cursorIndex = filter.cursor
        ? records.findIndex((record) => record.questionId > filter.cursor!)
        : 0;
      const start = filter.cursor && cursorIndex < 0 ? records.length : cursorIndex;
      const limit = Math.max(1, Math.min(50, Math.trunc(filter.limit ?? 20)));
      const items = records.slice(start, start + limit);
      const hasMore = start + items.length < records.length;
      return {
        items,
        totalMatched: records.length,
        pageSize: limit,
        nextCursor: hasMore && items.length > 0 ? items[items.length - 1].questionId : null,
        hasMore,
        source: 'static_fallback',
      };
    },
    async evaluateAnswer(params): Promise<StudentAnswerEvaluationOutput | null> {
      const response = await fetch('/api/question-bank/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!response.ok) return null;
      const payload = await response.json() as Record<string, unknown>;
      if (payload.found !== true) return null;
      const outcome = payload.outcome;
      if (!['correct', 'incorrect', 'skipped', 'invalid_format', 'partial'].includes(String(outcome))) return null;
      return {
        outcome: outcome as StudentAnswerEvaluationOutput['outcome'],
        verified: true,
        score: Number(payload.score ?? 0),
        normalizedValue: String(payload.normalizedValue ?? ''),
        feedback: String(payload.feedback ?? ''),
        misconceptionCode: String(payload.misconceptionCode ?? ''),
        resolvedMisconceptionIndexes: Array.isArray(payload.resolvedMisconceptionIndexes)
          ? payload.resolvedMisconceptionIndexes.filter((value): value is number => Number.isInteger(value) && Number(value) >= 0).slice(0, 8)
          : [],
        tutorNote: String(payload.tutorNote ?? ''),
        workingSummary: String(payload.workingSummary ?? ''),
        keyTakeaway: String(payload.keyTakeaway ?? ''),
        correctOptionId: typeof payload.correctOptionId === 'string' ? payload.correctOptionId : null,
        evaluatorVersion: String(payload.evaluatorVersion ?? 'server-evaluator'),
        source: payload.source === 'firestore' || payload.source === 'injected_store'
          ? payload.source
          : 'static_fallback',
      };
    },
  };
}
