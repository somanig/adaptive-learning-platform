import type { GradeLevel, Pathway, TaskPurpose } from '../content/types/domain';
import type { QuestionFormat } from '../content/types/questionBank';
import { isQuestionEligibleForStudentDelivery } from '../content/lib/questionBankPolicy';
import type {
  CalibratedCandidate,
  CalibratedCandidateQuestion,
  CalibratedQuestionLookup,
} from './ports';
export interface CalibratedSelectionRequest {
  objectiveId: string;
  level: GradeLevel;
  pathway: Pathway;
  purpose?: TaskPurpose;
  targetLevel: number;
  exposedQuestionIds: string[];
  recentVariantFamilies: string[];
  recentFormats: QuestionFormat[];
  allowPurposeFallback: boolean;
}
export function rankCalibratedCandidates(
  candidates: readonly CalibratedCandidate[],
  request: CalibratedSelectionRequest,
): CalibratedCandidate[] {
  const exposed = new Set(request.exposedQuestionIds);
  const families = new Set(request.recentVariantFamilies);
  return candidates
    .filter((candidate) => {
      const q = candidate.question;
      return (
        q.level === request.level &&
        q.pathway === request.pathway &&
        q.objectiveId === request.objectiveId &&
        isQuestionEligibleForStudentDelivery(q) &&
        (!request.purpose || q.purpose === request.purpose || request.allowPurposeFallback) &&
        Number.isInteger(candidate.internalDifficultyLevel) &&
        candidate.internalDifficultyLevel >= 1 &&
        candidate.internalDifficultyLevel <= 10
      );
    })
    .map((candidate) => {
      const q = candidate.question;
      const purposePenalty =
        request.purpose && q.purpose !== request.purpose ? 10_000 : 0;
      const penalty =
        purposePenalty +
        (exposed.has(q.questionId) ||
        (q.legacyItemId !== undefined && exposed.has(q.legacyItemId))
          ? 1000
          : 0) +
        (families.has(q.variantFamilyId) ? 100 : 0) +
        (request.recentFormats.includes(q.format as QuestionFormat) ? 15 : 0) +
        Math.abs(candidate.internalDifficultyLevel - request.targetLevel) * 2;
      return { candidate, penalty };
    })
    .sort(
      (a, b) =>
        a.penalty - b.penalty ||
        a.candidate.question.questionId.localeCompare(b.candidate.question.questionId),
    )
    .map((entry) => entry.candidate);
}
export async function selectCalibratedQuestion(
  request: CalibratedSelectionRequest,
  candidates: readonly CalibratedCandidate[],
  lookup: CalibratedQuestionLookup,
): Promise<CalibratedCandidateQuestion | null> {
  const ranked = rankCalibratedCandidates(candidates, request);
  for (const candidate of ranked.slice(0, 20)) {
    const q = candidate.question;
    const found = await lookup.getPublicQuestion(q.questionId);
    if (
      !found ||
      !isQuestionEligibleForStudentDelivery(found) ||
      found.objectiveId !== request.objectiveId ||
      found.level !== request.level ||
      found.pathway !== request.pathway ||
      found.purpose !== q.purpose
    ) {
      continue;
    }
    const level = await lookup.getInternalDifficultyLevel(q.questionId);
    if (level !== candidate.internalDifficultyLevel) continue;
    return found;
  }
  return null;
}
