import { getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import { isQuestionEligibleForStudentDelivery } from '../src/lib/questionBankPolicy';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';

const TARGET_PER_PURPOSE_PER_LEVEL = 20;
const INTERNAL_DIFFICULTY_LEVELS = Array.from({ length: 10 }, (_, index) => index + 1);
const REQUIRED_PURPOSES = [
  'guided_practice',
  'independent_check',
  'transfer',
  'retention_check',
] as const;

type RequiredPurpose = (typeof REQUIRED_PURPOSES)[number];
const topicById = new Map(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((topic) => [topic.id, topic]));
const eligible = getServerStaticFallbackCorpus().publicRecords.filter(isQuestionEligibleForStudentDelivery);
const questionIdsByTopic = new Map<string, Set<string>>();
const questionIdsByBucket = new Map<string, Set<string>>();
const unmappedQuestions: Array<{
  questionId: string;
  topic: string;
  subtopic: string;
  officialTopicId: string | null;
}> = [];

// One pass over the eligible corpus builds all topic and level/purpose counts.
for (const question of eligible) {
  const topicId = question.microTopicId ?? '';
  if (!topicById.has(topicId)) {
    unmappedQuestions.push({
      questionId: question.questionId,
      topic: question.topic,
      subtopic: question.subtopic,
      officialTopicId: question.officialTopicId ?? null,
    });
    continue;
  }

  const topicSet = questionIdsByTopic.get(topicId) ?? new Set<string>();
  topicSet.add(question.questionId);
  questionIdsByTopic.set(topicId, topicSet);

  const purpose = question.purpose as RequiredPurpose;
  if (!REQUIRED_PURPOSES.includes(purpose)) continue;
  const bucketKey = [topicId, question.difficultyLevel, purpose].join('|');
  const bucketSet = questionIdsByBucket.get(bucketKey) ?? new Set<string>();
  bucketSet.add(question.questionId);
  questionIdsByBucket.set(bucketKey, bucketSet);
}

const microTopics = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((microTopic) => {
  const matrix = INTERNAL_DIFFICULTY_LEVELS.map((level) => {
    const purposes = Object.fromEntries(REQUIRED_PURPOSES.map((purpose) => {
      const eligibleCount = questionIdsByBucket.get([microTopic.id, level, purpose].join('|'))?.size ?? 0;
      return [purpose, {
        eligible: eligibleCount,
        target: TARGET_PER_PURPOSE_PER_LEVEL,
        remaining: Math.max(0, TARGET_PER_PURPOSE_PER_LEVEL - eligibleCount),
      }];
    })) as Record<RequiredPurpose, { eligible: number; target: number; remaining: number }>;

    return {
      internalDifficultyLevel: level,
      studentFacingBand: level <= 3 ? 'Basic' : level <= 7 ? 'Medium' : 'Expert',
      purposes,
      totalEligible: REQUIRED_PURPOSES.reduce((sum, purpose) => sum + purposes[purpose].eligible, 0),
      totalTarget: REQUIRED_PURPOSES.length * TARGET_PER_PURPOSE_PER_LEVEL,
      totalRemaining: REQUIRED_PURPOSES.reduce((sum, purpose) => sum + purposes[purpose].remaining, 0),
    };
  });

  return {
    microTopicId: microTopic.id,
    grade: microTopic.grade,
    pathway: microTopic.pathway,
    strand: microTopic.strand,
    subStrand: microTopic.subStrand,
    parentTopic: microTopic.parentTopic,
    title: microTopic.title,
    scope: microTopic.scope,
    officialTopicId: microTopic.officialTopicId ?? null,
    officialSyllabusRef: microTopic.officialSyllabusRef ?? null,
    learningFocus: microTopic.learningFocus,
    existingEligibleQuestions: questionIdsByTopic.get(microTopic.id)?.size ?? 0,
    matrix,
    meetsMinimum: matrix.every((row) =>
      REQUIRED_PURPOSES.every((purpose) => row.purposes[purpose].eligible >= TARGET_PER_PURPOSE_PER_LEVEL)),
  };
});

const summary = microTopics.reduce((acc, microTopic) => {
  acc.microTopics += 1;
  acc.existingEligibleQuestions += microTopic.existingEligibleQuestions;
  if (!microTopic.meetsMinimum) acc.microTopicsBelowMinimum += 1;
  return acc;
}, {
  microTopics: 0,
  existingEligibleQuestions: 0,
  microTopicsBelowMinimum: 0,
});

console.log(JSON.stringify({
  complexity: 'O(eligible questions + taxonomy topics × fixed difficulty/purpose matrix)',
  targetPerPurposePerInternalLevel: TARGET_PER_PURPOSE_PER_LEVEL,
  internalDifficultyLevels: 10,
  requiredPurposes: REQUIRED_PURPOSES,
  questionsPerMicroTopic: INTERNAL_DIFFICULTY_LEVELS.length * REQUIRED_PURPOSES.length * TARGET_PER_PURPOSE_PER_LEVEL,
  taxonomyCounts: {
    total: SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.length,
    moeOfficial: SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.scope === 'moe_official').length,
    textbookSupportedExtensions: SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.scope === 'textbook_supported_extension').length,
    enrichmentCandidates: SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.scope === 'enrichment_candidate').length,
  },
  totalTargetQuestions: SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.length * INTERNAL_DIFFICULTY_LEVELS.length * REQUIRED_PURPOSES.length * TARGET_PER_PURPOSE_PER_LEVEL,
  eligibleCorpusQuestions: eligible.length,
  summary,
  unmappedQuestions,
  microTopics,
}, null, 2));
