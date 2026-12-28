import { getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import { isQuestionEligibleForStudentDelivery } from '../src/lib/questionBankPolicy';
import { MOE_SYLLABUS_TOPICS } from '../src/data/moeSyllabus2025';

const TARGET_PER_DIFFICULTY = 20;
const DIFFICULTY_BANDS = ['foundational', 'standard', 'stretch'] as const;

const corpus = getServerStaticFallbackCorpus();
const eligible = corpus.publicRecords.filter(isQuestionEligibleForStudentDelivery);
const report = MOE_SYLLABUS_TOPICS.map((topic) => {
  const questions = eligible.filter((question) => question.officialTopicId === topic.id);
  const byDifficulty = Object.fromEntries(
    DIFFICULTY_BANDS.map((band) => [
      band,
      new Set(questions.filter((question) => question.difficultyBand === band).map((question) => question.questionId)).size,
    ]),
  ) as Record<(typeof DIFFICULTY_BANDS)[number], number>;

  const gaps = Object.fromEntries(
    DIFFICULTY_BANDS.map((band) => [band, Math.max(0, TARGET_PER_DIFFICULTY - byDifficulty[band])]),
  );

  return {
    topicId: topic.id,
    cohort: topic.cohort,
    level: topic.level,
    pathway: topic.pathway,
    strand: topic.strand,
    topic: topic.topic,
    publishedEligibleTotal: questions.length,
    byDifficulty,
    gapsToMinimum: gaps,
    meetsMinimum: DIFFICULTY_BANDS.every((band) => byDifficulty[band] >= TARGET_PER_DIFFICULTY),
  };
});

const summary = report.reduce(
  (acc, topic) => {
    acc.topics += 1;
    acc.publishedEligibleQuestions += topic.publishedEligibleTotal;
    for (const band of DIFFICULTY_BANDS) acc.questionsByDifficulty[band] += topic.byDifficulty[band];
    for (const band of DIFFICULTY_BANDS) acc.remainingByDifficulty[band] += topic.gapsToMinimum[band];
    if (!topic.meetsMinimum) acc.topicsBelowMinimum += 1;
    return acc;
  },
  {
    topics: 0,
    publishedEligibleQuestions: 0,
    topicsBelowMinimum: 0,
    questionsByDifficulty: { foundational: 0, standard: 0, stretch: 0 },
    remainingByDifficulty: { foundational: 0, standard: 0, stretch: 0 },
  },
);

console.log(JSON.stringify({
  targetPerTopicPerDifficulty: TARGET_PER_DIFFICULTY,
  totalTargetQuestions: MOE_SYLLABUS_TOPICS.length * TARGET_PER_DIFFICULTY * DIFFICULTY_BANDS.length,
  summary,
  topics: report,
}, null, 2));
