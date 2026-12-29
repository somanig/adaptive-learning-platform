import { isQuestionEligibleForStudentDelivery } from '../../src/lib/questionBankPolicy';
import type { GradeLevel, Pathway } from '../../src/types/domain';
import type { PublicQuestionRecord, QuestionPurpose } from '../../src/types/questionBank';
import { getServerStaticFallbackCorpus } from '../lib/questionBankStaticFallback';
import type { QuestionBankRepository } from '../lib/questionBankRepository';

export interface CalibratedSelectionRequest {
  objectiveId: string;
  level: GradeLevel;
  pathway: Pathway;
  purpose?: QuestionPurpose;
  targetLevel: number;
  exposedQuestionIds: string[];
  recentVariantFamilies: string[];
  recentFormats: string[];
  allowPurposeFallback: boolean;
}

// The checked-in P6 bank supplies the server-only calibration index. Verify
// the selected record against the active backing store before returning it.
export async function selectCalibratedP6Question(
  request: CalibratedSelectionRequest,
  repository: Pick<QuestionBankRepository, 'getPublicQuestionById' | 'getConfidentialQuestionDetail'>,
): Promise<{ question: PublicQuestionRecord; source: 'firestore' | 'injected_store' | 'static_fallback' } | null> {
  const corpus = getServerStaticFallbackCorpus();
  const exposed = new Set(request.exposedQuestionIds);
  const families = new Set(request.recentVariantFamilies);
  const candidates = corpus.publicRecords.filter((q) =>
    q.level === 'P6' && q.level === request.level && q.pathway === request.pathway &&
    q.objectiveId === request.objectiveId && isQuestionEligibleForStudentDelivery(q) &&
    (!request.purpose || q.purpose === request.purpose || request.allowPurposeFallback),
  ).flatMap((question) => {
    const level = corpus.confidentialById.get(question.questionId)?.internalDifficultyLevel;
    if (!Number.isInteger(level) || !level || level < 1 || level > 10) return [];
    const purposePenalty = request.purpose && question.purpose !== request.purpose ? 10_000 : 0;
    const penalty = purposePenalty + (exposed.has(question.questionId) || exposed.has(question.legacyItemId) ? 1000 : 0) +
      (families.has(question.variantFamilyId) ? 100 : 0) +
      (request.recentFormats.includes(question.format) ? 15 : 0) + Math.abs(level - request.targetLevel) * 2;
    return [{ question, level, penalty }];
  }).sort((a, b) => a.penalty - b.penalty || a.question.questionId.localeCompare(b.question.questionId));

  // Bound backing-store lookups when records have been withdrawn.
  for (const candidate of candidates.slice(0, 20)) {
    const found = await repository.getPublicQuestionById(candidate.question.questionId);
    if (!found.item || !isQuestionEligibleForStudentDelivery(found.item) ||
        found.item.objectiveId !== request.objectiveId || found.item.level !== request.level ||
        found.item.pathway !== request.pathway || found.item.purpose !== candidate.question.purpose) continue;
    if (found.source !== 'static_fallback') {
      const detail = await repository.getConfidentialQuestionDetail(candidate.question.questionId);
      if (detail.confidentialRecord?.internalDifficultyLevel !== candidate.level) continue;
    }
    return { question: found.item, source: found.source };
  }
  return null;
}
