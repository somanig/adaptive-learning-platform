import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MOE_SYLLABUS_TOPICS } from './data/moeSyllabus2025';
import { evaluateDeterministicAnswer } from './lib/mathEvaluator';
import {
  getStaticFallbackPublicRecords,
  isQuestionEligibleForStudentDelivery,
} from './lib/questionBankPolicy';
import type {
  LearningObjective,
  MoeSyllabusTopic,
  PracticeItem,
} from './types/domain';
import type {
  ConfidentialQuestionRecord,
  PublicQuestionRecord,
  WorkedExampleCatalogRecord,
} from './types/questionBank';
import { CURRICULUM_OBJECTIVES } from './data/fullCurriculum';
import { P6_GENERATED_OBJECTIVES } from './data/generatedP6Objectives';
import {
  buildCanonicalQuestionBundle,
  buildWorkedExampleCatalogRecord,
  toPublicQuestion,
} from './lib/questionBankValidator';

const P6_STANDARD_GENERATED_PUBLIC_QUESTIONS = JSON.parse(
  readFileSync(resolve(process.cwd(), 'api/content/data/generatedP6QuestionBank.public.json'), 'utf8'),
) as PublicQuestionRecord[];
const P6_STANDARD_GENERATED_CONFIDENTIAL_QUESTIONS = JSON.parse(
  readFileSync(resolve(process.cwd(), 'api/content/data/generatedP6QuestionBank.private.json'), 'utf8'),
) as ConfidentialQuestionRecord[];

export interface StaticFallbackCorpus {
  publicRecords: readonly PublicQuestionRecord[];
  publicById: ReadonlyMap<string, PublicQuestionRecord>;
}

let cached: StaticFallbackCorpus | undefined;

export function getStaticFallbackCorpus(): StaticFallbackCorpus {
  if (!cached) {
    const publicRecords = getStaticFallbackPublicRecords();
    cached = {
      publicRecords,
      publicById: new Map(publicRecords.map((record) => [record.questionId, record])),
    };
  }
  return cached;
}

export function getStaticFallbackQuestion(
  questionId: string,
  allowUnpublished = false,
): PublicQuestionRecord | null {
  const record = getStaticFallbackCorpus().publicById.get(questionId);
  if (!record || (!allowUnpublished && !isQuestionEligibleForStudentDelivery(record))) {
    return null;
  }
  return record;
}

export interface ServerStaticFallbackCorpus {
  publicRecords: PublicQuestionRecord[];
  workedExamples: WorkedExampleCatalogRecord[];
  confidentialById: ReadonlyMap<string, ConfidentialQuestionRecord>;
  publicById: ReadonlyMap<string, PublicQuestionRecord>;
}

let cachedCorpus: ServerStaticFallbackCorpus | null = null;

function collectObjectivePracticeItems(obj: LearningObjective): PracticeItem[] {
  return [
    ...obj.guidedItems,
    ...obj.independentItems,
    ...(obj.transferItem ? [obj.transferItem] : []),
    ...(obj.retentionItem ? [obj.retentionItem] : []),
  ];
}

export function getGeneratedP6PublicQuestionRecords(): readonly PublicQuestionRecord[] {
  return P6_STANDARD_GENERATED_PUBLIC_QUESTIONS;
}

export function getServerStaticFallbackCorpus(): ServerStaticFallbackCorpus {
  if (cachedCorpus) return cachedCorpus;

  const topicMap = new Map<string, MoeSyllabusTopic>(
    MOE_SYLLABUS_TOPICS.map((t) => [t.id, t]),
  );
  const legacyIdOccurrences = new Map<
    string,
    Array<{ objectiveId: string; itemId: string }>
  >();

  for (const obj of CURRICULUM_OBJECTIVES) {
    for (const item of collectObjectivePracticeItems(obj)) {
      const list = legacyIdOccurrences.get(item.id) ?? [];
      list.push({ objectiveId: obj.id, itemId: item.id });
      legacyIdOccurrences.set(item.id, list);
    }
  }

  const timestampIso = '2026-01-01T00:00:00.000Z';
  const publicRecords: PublicQuestionRecord[] = [];
  const workedExamples: WorkedExampleCatalogRecord[] = [];
  const confidentialById = new Map<string, ConfidentialQuestionRecord>();
  const publicById = new Map<string, PublicQuestionRecord>();

  for (const obj of CURRICULUM_OBJECTIVES) {
    const we = buildWorkedExampleCatalogRecord(obj, timestampIso);
    if (we) workedExamples.push(we);

    for (const item of collectObjectivePracticeItems(obj)) {
      const occurrences = legacyIdOccurrences.get(item.id) ?? [];
      const collidingSourceItemId = occurrences.length > 1;
      const collisionGroupQuestionIds = collidingSourceItemId
        ? occurrences.map((occ) => `${occ.objectiveId}__${occ.itemId}`)
        : [item.id];
      const questionId = collidingSourceItemId ? `${obj.id}__${item.id}` : item.id;

      const bundle = buildCanonicalQuestionBundle({
        questionId,
        objective: obj,
        item,
        topicMap,
        collidingSourceItemId,
        collisionGroupQuestionIds,
        timestampIso,
      });

      const pub = toPublicQuestion(bundle.publicRecord);
      publicRecords.push(pub);
      publicById.set(pub.questionId, pub);
      confidentialById.set(
        bundle.confidentialRecord.questionId,
        bundle.confidentialRecord,
      );
    }
  }

  // Generated P6 Standard banks are split into student-safe public records and server-only evaluators.
  for (const objective of P6_GENERATED_OBJECTIVES) {
    const workedExample = buildWorkedExampleCatalogRecord(objective, timestampIso);
    if (workedExample) workedExamples.push(workedExample);
  }
  for (const pub of P6_STANDARD_GENERATED_PUBLIC_QUESTIONS) {
    publicRecords.push(pub);
    publicById.set(pub.questionId, pub);
  }
  for (const confidential of P6_STANDARD_GENERATED_CONFIDENTIAL_QUESTIONS) {
    confidentialById.set(confidential.questionId, confidential);
  }

  publicRecords.sort((a, b) => a.questionId.localeCompare(b.questionId));
  workedExamples.sort((a, b) => a.workedExampleId.localeCompare(b.workedExampleId));

  cachedCorpus = {
    publicRecords,
    workedExamples,
    confidentialById,
    publicById,
  };
  return cachedCorpus;
}

export interface ServerStaticEvaluationResult {
  found: boolean;
  eligibleForStudent: boolean;
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
  score: number;
  normalizedValue: string;
  feedback: string;
  misconceptionCode: string;
  tutorNote: string;
  workingSummary: string;
  keyTakeaway: string;
  correctOptionId: string | null;
  evaluatorVersion: string;
}

/**
 * Server-only deterministic evaluation fallback used when the content store is
 * unavailable or unpopulated. Never runs or ships inside the browser bundle.
 */
export function evaluateServerStaticQuestionAnswer(params: {
  questionId: string;
  rawInput: string;
  isSkipped: boolean;
  allowUnpublished?: boolean;
}): ServerStaticEvaluationResult | null {
  const { publicById, confidentialById } = getServerStaticFallbackCorpus();
  const publicRec = publicById.get(params.questionId);
  const confidential = confidentialById.get(params.questionId);
  if (!publicRec || !confidential) return null;

  const eligible = isQuestionEligibleForStudentDelivery(publicRec);
  if (!eligible && !params.allowUnpublished) {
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
    eligibleForStudent: eligible,
    outcome: evalRes.outcome,
    score: evalRes.score,
    normalizedValue: evalRes.normalizedValue,
    feedback: evalRes.feedback,
    misconceptionCode:
      evalRes.outcome === 'correct' ? '' : matchedOption?.misconceptionCode ?? '',
    tutorNote: matchedOption?.simulatedTutorNote ?? confidential.explanation,
    workingSummary: confidential.workedSolution,
    keyTakeaway: confidential.keyTakeaway,
    correctOptionId: params.isSkipped ? null : correctOption?.id ?? null,
    evaluatorVersion: confidential.evaluator.evaluatorVersion,
  };
}
