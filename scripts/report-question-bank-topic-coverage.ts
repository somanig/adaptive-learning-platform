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

const corpus = getServerStaticFallbackCorpus();
const eligible = corpus.publicRecords.filter(isQuestionEligibleForStudentDelivery);

const microTopics = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((microTopic) => {
  const questions = eligible.filter((question) => question.microTopicId === microTopic.id);
  const matrix = INTERNAL_DIFFICULTY_LEVELS.map((level) => {
    const purposes = Object.fromEntries(REQUIRED_PURPOSES.map((purpose) => {
      const count = new Set(questions
        .filter((question) => question.difficultyLevel === level && question.purpose === purpose)
        .map((question) => question.questionId)).size;
      return [purpose, {
        eligible: count,
        target: TARGET_PER_PURPOSE_PER_LEVEL,
        remaining: Math.max(0, TARGET_PER_PURPOSE_PER_LEVEL - count),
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
    existingEligibleQuestions: questions.length,
    matrix,
    meetsMinimum: matrix.every((row) =>
      REQUIRED_PURPOSES.every((purpose) => row.purposes[purpose].eligible >= TARGET_PER_PURPOSE_PER_LEVEL)),
  };
});

const unmappedQuestions = eligible
  .filter((question) => !question.microTopicId || !SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.some((topic) => topic.id === question.microTopicId))
  .map((question) => ({
    questionId: question.questionId,
    topic: question.topic,
    subtopic: question.subtopic,
    officialTopicId: question.officialTopicId,
  }));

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
  summary,
  unmappedQuestions,
  microTopics,
}, null, 2));
