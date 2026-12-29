import type {
  PaginatedQuestionBankResult, PublicQuestionRecord, QuestionBankQueryFilter,
} from '../types/questionBank';
import type { QuestionBankClientAdapter, StudentAnswerEvaluationOutput } from './questionRepository';

export interface StudentQuestionAdapterOptions {
  fetchImpl?: typeof fetch;
  getAuthToken?: () => Promise<string | null>;
}

async function currentStudentToken(): Promise<string | null> {
  const { auth } = await import('./firebase');
  await auth.authStateReady();
  return auth.currentUser ? auth.currentUser.getIdToken() : null;
}

/** Questions and answer checks use the same server-side publication boundary. */
export function createQuestionBankClientAdapter(options: StudentQuestionAdapterOptions = {}): QuestionBankClientAdapter {
  const fetchFn = options.fetchImpl ?? fetch;
  return {
    managedP6: import.meta.env?.VITE_APP_ENV === 'production',
    async queryPublic(filter: QuestionBankQueryFilter): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
      const params = new URLSearchParams();
      const keys = ['cohort', 'level', 'pathway', 'officialTopicId', 'microTopicId', 'topic',
        'objectiveId', 'purpose', 'format', 'difficultyBand', 'cursor'] as const;
      for (const key of keys) if (filter[key]) params.set(key, String(filter[key]));
      if (filter.limit) params.set('limit', String(Math.max(1, Math.min(50, filter.limit))));
      const response = await fetchFn('/api/question-bank/public?' + params.toString());
      if (!response.ok) throw new Error('QUESTION_BANK_UNAVAILABLE');
      const body = await response.json() as PaginatedQuestionBankResult<PublicQuestionRecord>;
      if (!Array.isArray(body.items)) throw new Error('INVALID_QUESTION_BANK_RESPONSE');
      return body;
    },
    async selectCalibratedP6(params) {
      const response = await fetchFn('/api/question-bank/select-p6', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params),
      });
      if (!response.ok) throw new Error('QUESTION_SELECTION_UNAVAILABLE');
      const body = await response.json() as { question: PublicQuestionRecord | null; source: 'firestore' | 'injected_store' | 'static_fallback' | null };
      return body.question && body.source ? { question: body.question, source: body.source } : null;
    },
    async evaluateAnswer(params): Promise<StudentAnswerEvaluationOutput | null> {
      let token: string | null;
      try { token = await (options.getAuthToken ?? currentStudentToken)(); } catch { return null; }
      // CI may intercept requests with synthetic fixtures. The server still requires authentication.
      const fixture = import.meta.env?.VITE_E2E_ALLOW_ANONYMOUS_EVALUATION === 'true' && import.meta.env?.VITE_APP_ENV === 'staging';
      if (!token && !fixture) return { outcome: 'unavailable', verified: false, unavailableReason: 'auth_required', score: 0, normalizedValue: '', feedback: 'Please sign in with a verified account before checking an answer.', misconceptionCode: '', tutorNote: '', workingSummary: '', keyTakeaway: '', correctOptionId: null, evaluatorVersion: 'unavailable', source: 'unavailable' };
      const response = await fetchFn('/api/question-bank/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify(params),
      });
      if (!response.ok) return null;
      const payload = await response.json() as Record<string, unknown>;
      if (payload.found !== true || !['correct', 'incorrect', 'skipped', 'invalid_format', 'partial'].includes(String(payload.outcome))) return null;
      return {
        outcome: payload.outcome as StudentAnswerEvaluationOutput['outcome'], verified: true,
        score: Number(payload.score ?? 0), normalizedValue: String(payload.normalizedValue ?? ''),
        feedback: String(payload.feedback ?? ''), misconceptionCode: String(payload.misconceptionCode ?? ''),
        resolvedMisconceptionIndexes: Array.isArray(payload.resolvedMisconceptionIndexes)
          ? payload.resolvedMisconceptionIndexes.filter((value): value is number => Number.isInteger(value) && Number(value) >= 0).slice(0, 8) : [],
        tutorNote: String(payload.tutorNote ?? ''), workingSummary: String(payload.workingSummary ?? ''),
        keyTakeaway: String(payload.keyTakeaway ?? ''),
        correctOptionId: typeof payload.correctOptionId === 'string' ? payload.correctOptionId : null,
        evaluatorVersion: String(payload.evaluatorVersion ?? 'server-evaluator'),
        source: payload.source === 'firestore' || payload.source === 'injected_store' ? payload.source : 'static_fallback',
      };
    },
  };
}
