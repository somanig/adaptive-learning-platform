import type { QuestionBankQueryFilter, PublicQuestionRecord, QuestionPurpose } from '../../src/types/questionBank';
import { evaluateDeterministicAnswer } from '../../src/lib/mathEvaluator';
import {
  buildReviewedBundle, findManagedQuestion, getP6ReviewCatalog, isCurrentRelease,
  type P6ReviewStore, type ReviewTopic,
} from './p6CollaborativeReview';

export async function releasedP6Topics(store: P6ReviewStore, objectiveId?: string): Promise<ReviewTopic[]> {
  const topics = [...getP6ReviewCatalog().values()].filter((t) => !objectiveId || t.objective.id === objectiveId);
  const states = await store.getProgress(topics.map((t) => t.id));
  return topics.filter((t,i) => isCurrentRelease(t, states[i]?.release ?? undefined));
}

function eligibleQuestion(topic: ReviewTopic, id: string) {
  // The worked example is visible in the lesson and cannot serve as evidence.
  return topic.questions.find((q) => q.questionId === id && q.questionId !== topic.questions.find((x) => x.purpose === 'guided_practice')?.questionId);
}

export async function getReleasedP6Question(store: P6ReviewStore, id: string) {
  const match = findManagedQuestion(id);
  if (!match || !eligibleQuestion(match.topic, id) || !isCurrentRelease(match.topic, await store.getRelease(match.topic.id))) return null;
  const bundle = buildReviewedBundle(match.topic, match.question);
  if (!bundle.validationRecord.isValid || !bundle.validationRecord.evaluatorSmokePassed ||
      bundle.publicRecord.quarantineStatus !== 'none' || bundle.publicRecord.requiresHumanReview) return null;
  return bundle;
}

export async function queryReleasedP6(store: P6ReviewStore, filter: QuestionBankQueryFilter) {
  const topics = (await releasedP6Topics(store, filter.objectiveId)).filter((t) =>
    (!filter.pathway || t.objective.pathway === filter.pathway) &&
    (!filter.microTopicId || t.id === filter.microTopicId) &&
    (!filter.officialTopicId || t.objective.officialTopicId === filter.officialTopicId) &&
    (!filter.cohort || filter.cohort === (t.objective.pathway === 'Foundation' ? 'P6_Foundation' : 'P6_Standard')) &&
    (!filter.topic || t.objective.topic === filter.topic));
  const rows = topics.flatMap((t) => t.questions.filter((q) =>
    q.questionId !== t.questions.find((x) => x.purpose === 'guided_practice')?.questionId &&
    (!filter.purpose || q.purpose === filter.purpose) && (!filter.format || q.format === filter.format),
  ).map((q) => ({ t, q }))).sort((a,b) => a.q.questionId.localeCompare(b.q.questionId));
  // Band is derived by the canonical validator, so apply it before pagination.
  const records = filter.difficultyBand ? rows.map(({t,q}) => buildReviewedBundle(t,q).publicRecord)
    .filter((q) => q.difficultyBand === filter.difficultyBand) : null;
  const entries: Array<{id: string; record?: PublicQuestionRecord; index?: number}> = records
    ? records.map((record) => ({ id: record.questionId, record }))
    : rows.map(({q},index) => ({ id: q.questionId, index }));
  const after = filter.cursor ? entries.filter((r) => r.id.localeCompare(filter.cursor!) > 0) : entries;
  const limit = Math.max(1, Math.min(50, filter.limit ?? 20));
  const page = after.slice(0, limit);
  const items = page.map((r) => r.record ?? buildReviewedBundle(rows[r.index!].t, rows[r.index!].q).publicRecord);
  return { items, totalMatched: entries.length, pageSize: limit, hasMore: after.length > limit,
    nextCursor: after.length > limit ? page[page.length-1].id : null, source: 'static_fallback' as const };
}

export async function selectReleasedP6(store: P6ReviewStore, params: {
  objectiveId: string; pathway: string; purpose?: QuestionPurpose; targetLevel: number;
  exposedQuestionIds: string[]; recentVariantFamilies: string[]; recentFormats: string[]; allowPurposeFallback: boolean;
}) {
  const topic = (await releasedP6Topics(store, params.objectiveId)).find((t) => t.objective.pathway === params.pathway);
  if (!topic) return null;
  const example = topic.questions.find((q) => q.purpose === 'guided_practice')?.questionId;
  const candidates = topic.questions.filter((q) => q.questionId !== example &&
    (!params.purpose || q.purpose === params.purpose || params.allowPurposeFallback));
  const score = (q: typeof candidates[number]) =>
    (params.purpose && q.purpose !== params.purpose ? 10000 : 0) +
    (params.exposedQuestionIds.includes(q.questionId) ? 1000 : 0) +
    (params.recentVariantFamilies.includes(q.variantFamilyId) ? 100 : 0) +
    (params.recentFormats.includes(q.format) ? 15 : 0) +
    Math.abs((q.internalDifficultyLevel ?? 5) - params.targetLevel)*2;
  const q = candidates.sort((a,b) => score(a)-score(b) || a.questionId.localeCompare(b.questionId))[0];
  return q ? buildReviewedBundle(topic, q).publicRecord : null;
}

export async function evaluateReleasedP6(store: P6ReviewStore, id: string, rawInput: string, skipped: boolean) {
  const bundle = await getReleasedP6Question(store, id);
  if (!bundle) return null;
  const c = bundle.confidentialRecord;
  const result = evaluateDeterministicAnswer(rawInput, c.evaluator, skipped);
  return { found: true, outcome: result.outcome, score: result.score, normalizedValue: result.normalizedValue,
    feedback: result.feedback, misconceptionCode: '', resolvedMisconceptionIndexes: [],
    tutorNote: c.explanation, workingSummary: c.workedSolution, keyTakeaway: c.keyTakeaway,
    correctOptionId: skipped ? null : c.optionsConfidential.find((o) => o.isCorrect)?.id ?? null,
    evaluatorVersion: c.evaluator.evaluatorVersion, source: 'static_fallback' as const };
}
