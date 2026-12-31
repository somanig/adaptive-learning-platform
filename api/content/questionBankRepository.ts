import type { ContentStore, NormalizedQuestionBankQuery } from './ports';
import type { CohortKey } from './types/domain';
import type {
  ConfidentialQuestionRecord,
  PaginatedQuestionBankResult,
  PublicQuestionRecord,
  QuestionBankMigrationReport,
  QuestionBankQueryFilter,
  QuestionValidationResult,
  QuestionVersionRecord,
  WorkedExampleCatalogRecord,
} from './types/questionBank';
import { isQuestionEligibleForStudentDelivery } from './lib/questionBankPolicy';
import { evaluateDeterministicAnswer } from './lib/mathEvaluator';
import {
  evaluateServerStaticQuestionAnswer,
  getServerStaticFallbackCorpus,
} from './staticFallback';
import { toPublicQuestion } from './lib/questionBankValidator';
import { getCheckSessionItem } from './reviewRelease';
import {
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  matchesPublicFilter,
  normalizeQuestionBankQuery,
} from './lib/repositoryQuery';

export { DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, normalizeQuestionBankQuery };
export type { NormalizedQuestionBankQuery } from './ports';
export type {
  UpsertBatchSummary,
  ValidationRecordQueryOptions,
  WorkedExampleQueryFilter,
} from './ports';
function getStaticFallbackCorpus() {
  return getServerStaticFallbackCorpus();
}

export class QuestionBankRepository {
  public constructor(
    private readonly options: {
      store?: ContentStore;
    } = {},
  ) {}

  private resolveStore(): ContentStore | null {
    return this.options.store ?? null;
  }

  public async queryPublicQuestions(
    rawFilter: QuestionBankQueryFilter = {},
    allowUnpublished = false,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
    const filter = normalizeQuestionBankQuery(rawFilter, allowUnpublished);
    const store = this.resolveStore();

    if (store) {
      const res = await store.queryPublic(filter, allowUnpublished);
      if (res.items.length > 0 || store.sourceKind === 'injected_store') {
        return res;
      }
      return this.queryStaticFallback(filter, allowUnpublished, 'content_store_no_matching_documents');
    }

    return this.queryStaticFallback(filter, allowUnpublished, 'firebase_admin_not_configured');
  }

  public async getPublicQuestionById(
    questionId: string,
    allowUnpublished = false,
  ): Promise<{ item: PublicQuestionRecord | null; source: 'firestore' | 'static_fallback' | 'injected_store' }> {
    const store = this.resolveStore();
    if (store) {
      const found = await store.getPublicById(questionId, allowUnpublished);
      if (found || store.sourceKind === 'injected_store') {
        return { item: found, source: store.sourceKind };
      }
      // A Firestore record that exists but is deliberately unpublished must suppress
      // the static copy; a genuinely absent record may safely use the validated static bank.
      const unpublishedOrInactive = await store.getPublicById(questionId, true);
      if (unpublishedOrInactive) {
        return { item: null, source: store.sourceKind };
      }
    }

    const staticRec = getStaticFallbackCorpus().publicRecords.find((q) => q.questionId === questionId) ?? null;
    if (!staticRec) return { item: null, source: 'static_fallback' };
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(staticRec)) {
      return { item: null, source: 'static_fallback' };
    }
    return { item: toPublicQuestion(staticRec), source: 'static_fallback' };
  }

  /**
   * Check-session lookup is stricter than the general published-catalog query:
   * it requires a released ContentItem, a current sign-off and a matching
   * objective release record. Static fallback is intentionally not eligible.
   */
  public async getReleasedCheckSessionQuestion(
    questionId: string,
  ): Promise<PublicQuestionRecord | null> {
    const store = this.resolveStore();
    if (!store) return null;
    const result = await getCheckSessionItem(store, questionId);
    return result.ok ? result.publicRecord ?? null : null;
  }

  public async evaluateQuestionSubmission(params: {
    questionId: string;
    rawInput: string;
    isSkipped: boolean;
    misconceptionCodesToRecheck?: string[];
    allowUnpublished?: boolean;
  }): Promise<{
    found: boolean;
    outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
    score: number;
    normalizedValue: string;
    feedback: string;
    misconceptionCode: string;
    /** Indexes into caller-supplied candidate codes that this task explicitly re-checks. */
    resolvedMisconceptionIndexes: number[];
    tutorNote: string;
    workingSummary: string;
    keyTakeaway: string;
    correctOptionId: string | null;
    evaluatorVersion: string;
    source: 'firestore' | 'injected_store' | 'static_fallback';
  } | null> {
    const allowUnpublished = Boolean(params.allowUnpublished);
    const pubLookup = await this.getPublicQuestionById(params.questionId, allowUnpublished);
    if (!pubLookup.item) {
      return null;
    }

    const store = this.resolveStore();
    if (store && (pubLookup.source === 'firestore' || pubLookup.source === 'injected_store')) {
      const confidential = await store.getConfidentialById(params.questionId);
      if (!confidential) {
        return null;
      }
      const evalRes = evaluateDeterministicAnswer(
        params.rawInput,
        confidential.evaluator,
        params.isSkipped,
      );
      const matchedOption = confidential.optionsConfidential.find(
        (o) => o.label === params.rawInput || o.id === params.rawInput,
      );
      const correctOption = confidential.optionsConfidential.find((o) => o.isCorrect);
      return {
        found: true,
        outcome: evalRes.outcome,
        score: evalRes.score,
        normalizedValue: evalRes.normalizedValue,
        feedback: evalRes.feedback,
        misconceptionCode:
          evalRes.outcome === 'correct' ? '' : matchedOption?.misconceptionCode ?? '',
        // Return only indexes into the caller's existing hypotheses, never the
        // confidential task mapping itself. This avoids disclosing internal codes.
        resolvedMisconceptionIndexes:
          evalRes.outcome === 'correct' &&
          !params.isSkipped &&
          ['independent_check', 'transfer', 'retention_check'].includes(pubLookup.item.purpose)
            ? (params.misconceptionCodesToRecheck ?? [])
                .slice(0, 8)
                .map((code, index) => code.length > 0 && confidential.misconceptionIds.includes(code) ? index : -1)
                .filter((index) => index >= 0)
            : [],
        tutorNote: matchedOption?.simulatedTutorNote ?? confidential.explanation,
        workingSummary: confidential.workedSolution,
        keyTakeaway: confidential.keyTakeaway,
        correctOptionId: params.isSkipped ? null : correctOption?.id ?? null,
        evaluatorVersion: confidential.evaluator.evaluatorVersion,
        source: store.sourceKind,
      };
    }

    const fallbackEval = evaluateServerStaticQuestionAnswer({
      questionId: params.questionId,
      rawInput: params.rawInput,
      isSkipped: params.isSkipped,
      allowUnpublished,
    });
    if (!fallbackEval || (!fallbackEval.eligibleForStudent && !allowUnpublished)) {
      return null;
    }
    return {
      found: true,
      outcome: fallbackEval.outcome,
      score: fallbackEval.score,
      normalizedValue: fallbackEval.normalizedValue,
      feedback: fallbackEval.feedback,
      misconceptionCode: fallbackEval.misconceptionCode,
      // Static fallback records do not carry a separately verified confidential mapping.
      resolvedMisconceptionIndexes: [],
      tutorNote: fallbackEval.tutorNote,
      workingSummary: fallbackEval.workingSummary,
      keyTakeaway: fallbackEval.keyTakeaway,
      correctOptionId: fallbackEval.correctOptionId,
      evaluatorVersion: fallbackEval.evaluatorVersion,
      source: 'static_fallback',
    };
  }

  public async getConfidentialQuestionDetail(questionId: string): Promise<{
    publicRecord: PublicQuestionRecord | null;
    confidentialRecord: ConfidentialQuestionRecord | null;
    validationRecord: QuestionValidationResult | null;
    versions: QuestionVersionRecord[];
    source: 'firestore' | 'injected_store' | 'unavailable';
  }> {
    const store = this.resolveStore();
    if (!store) {
      return {
        publicRecord: null,
        confidentialRecord: null,
        validationRecord: null,
        versions: [],
        source: 'unavailable',
      };
    }
    const [publicRecord, confidentialRecord, validationRecord, versions] = await Promise.all([
      store.getPublicById(questionId, true),
      store.getConfidentialById(questionId),
      store.getValidationById(questionId),
      store.listVersionsByQuestionId(questionId),
    ]);
    return {
      publicRecord,
      confidentialRecord,
      validationRecord,
      versions,
      source: store.sourceKind,
    };
  }

  public async queryValidationRecords(options: {
    onlyInvalid?: boolean;
    onlyWarnings?: boolean;
    limit?: number;
    cursor?: string | null;
  }): Promise<PaginatedQuestionBankResult<QuestionValidationResult> | null> {
    const store = this.resolveStore();
    if (!store) return null;
    return store.queryValidationRecords(options);
  }

  public async queryWorkedExamples(filter: {
    cohort?: CohortKey;
    objectiveId?: string;
    includeUnpublished?: boolean;
    limit?: number;
    cursor?: string | null;
  }, allowUnpublished = false): Promise<PaginatedQuestionBankResult<WorkedExampleCatalogRecord>> {
    const effectiveIncludeUnpublished = allowUnpublished ? Boolean(filter.includeUnpublished) : false;
    const store = this.resolveStore();
    if (store) {
      const res = await store.queryWorkedExamples({
        ...filter,
        includeUnpublished: effectiveIncludeUnpublished,
      });
      if (res.items.length > 0 || store.sourceKind === 'injected_store') {
        return res;
      }
    }

    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(filter.limit ?? DEFAULT_PAGE_LIMIT)));
    const matched = getStaticFallbackCorpus().workedExamples.filter((we) => {
      if (!effectiveIncludeUnpublished && we.publicationStatus !== 'published') return false;
      if (filter.cohort && we.cohort !== filter.cohort) return false;
      if (filter.objectiveId && we.objectiveId !== filter.objectiveId) return false;
      return true;
    });
    const startIdx = filter.cursor
      ? matched.findIndex((item) => item.workedExampleId > filter.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? matched.length : startIdx;
    const items = matched.slice(effectiveStart, effectiveStart + pageSize);
    const hasMore = effectiveStart + items.length < matched.length;
    return {
      items,
      totalMatched: matched.length,
      pageSize,
      nextCursor: hasMore && items.length > 0 ? items[items.length - 1].workedExampleId : null,
      hasMore,
      source: 'static_fallback',
      fallbackReason: store ? 'firestore_question_bank_empty' : 'firebase_admin_not_configured',
    };
  }

  public async listLatestMigrationReports(limit = 10): Promise<QuestionBankMigrationReport[] | null> {
    const store = this.resolveStore();
    if (!store) return null;
    return store.listLatestMigrationReports(limit);
  }

  private queryStaticFallback(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
    fallbackReason: string,
  ): PaginatedQuestionBankResult<PublicQuestionRecord> {
    const matched = getStaticFallbackCorpus().publicRecords.filter((rec) =>
      matchesPublicFilter(rec, filter, allowUnpublished),
    );
    const startIdx = filter.cursor
      ? matched.findIndex((item) => item.questionId > filter.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? matched.length : startIdx;
    const items = matched.slice(effectiveStart, effectiveStart + filter.limit).map(toPublicQuestion);
    const hasMore = effectiveStart + items.length < matched.length;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].questionId : null;

    return {
      items,
      totalMatched: matched.length,
      pageSize: filter.limit,
      nextCursor,
      hasMore,
      source: 'static_fallback',
      fallbackReason,
    };
  }
}
