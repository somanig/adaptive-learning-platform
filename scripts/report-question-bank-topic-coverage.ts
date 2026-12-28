import { getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import { isQuestionEligibleForStudentDelivery } from '../src/lib/questionBankPolicy';
import { MOE_SYLLABUS_TOPICS } from '../src/data/moeSyllabus2025';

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

const topics = MOE_SYLLABUS_TOPICS.map((topic) => {
  const topicQuestions = eligible.filter((question) => question.officialTopicId === topic.id);
  const subtopicNames = [...new Set(topicQuestions.map((question) => question.subtopic).filter(Boolean))].sort();
  const missingDifficultyLevel = topicQuestions.filter(
    (question) => !Number.isInteger(question.difficultyLevel)
      || question.difficultyLevel! < 1
      || question.difficultyLevel! > 10,
  ).length;

  const matrix = INTERNAL_DIFFICULTY_LEVELS.map((level) => {
    const purposes = Object.fromEntries(REQUIRED_PURPOSES.map((purpose) => {
      const count = new Set(topicQuestions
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
    topicId: topic.id,
    cohort: topic.cohort,
    level: topic.level,
    pathway: topic.pathway,
    strand: topic.strand,
    subStrand: topic.subStrand,
    topic: topic.topic,
    officialOutcomes: topic.outcomes.map((outcome) => ({
      ref: outcome.ref,
      statement: outcome.statement,
      subPoints: outcome.subPoints ?? [],
    })),
    existingQuestionCount: topicQuestions.length,
    currentlyUnclassifiedDifficultyCount: missingDifficultyLevel,
    mappedQuestionSubtopics: subtopicNames,
    matrix,
    meetsMinimum: matrix.every((row) =>
      REQUIRED_PURPOSES.every((purpose) => row.purposes[purpose].eligible >= TARGET_PER_PURPOSE_PER_LEVEL)),
  };
});

const summary = topics.reduce((acc, topic) => {
  acc.officialTopics += 1;
  acc.officialSyllabusOutcomes += topic.officialOutcomes.length;
  acc.existingEligibleQuestions += topic.existingQuestionCount;
  acc.unclassifiedDifficultyQuestions += topic.currentlyUnclassifiedDifficultyCount;
  if (!topic.meetsMinimum) acc.topicsBelowMinimum += 1;
  return acc;
}, {
  officialTopics: 0,
  officialSyllabusOutcomes: 0,
  existingEligibleQuestions: 0,
  unclassifiedDifficultyQuestions: 0,
  topicsBelowMinimum: 0,
});

console.log(JSON.stringify({
  targetPerPurposePerInternalLevel: TARGET_PER_PURPOSE_PER_LEVEL,
  internalDifficultyLevels: 10,
  requiredPurposes: REQUIRED_PURPOSES,
  questionsPerTopic: INTERNAL_DIFFICULTY_LEVELS.length * REQUIRED_PURPOSES.length * TARGET_PER_PURPOSE_PER_LEVEL,
  officialTopicTarget: MOE_SYLLABUS_TOPICS.length * INTERNAL_DIFFICULTY_LEVELS.length * REQUIRED_PURPOSES.length * TARGET_PER_PURPOSE_PER_LEVEL,
  summary,
  topics,
}, null, 2));
