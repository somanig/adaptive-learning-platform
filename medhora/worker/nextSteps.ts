import type { Client } from '@libsql/client/web';

type Db = Pick<Client, 'execute'>;

export type NextStepKind = 'try-again' | 'keep-going' | 'new-topic';

export type NextStep = {
  kind: NextStepKind;
  topic: string;
  sentence: string;
  correct: number;
  total: number;
};

export type TopicTally = {
  topic: string;
  correct: number;
  incorrect: number;
};

export type NextStepsReply = {
  steps: NextStep[];
};

export const MAX_NEXT_STEPS = 3;
const TRY_AGAIN_BELOW = 0.6;
const KEEP_GOING_BELOW = 0.85;

function numberValue(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function accuracyOf(tally: TopicTally): number {
  const total = tally.correct + tally.incorrect;
  return total === 0 ? 0 : tally.correct / total;
}

function answerSentence(correct: number, total: number): string {
  return `You have ${correct} right out of ${total} so far.`;
}

/**
 * Plain-word steps for the student page. Wording never carries internal
 * identifiers, mastery states, codes or ability labels.
 */
export function buildNextSteps(input: {
  curriculumTopics: readonly string[];
  tallies: readonly TopicTally[];
}): NextStep[] {
  const curriculumSet = new Set(input.curriculumTopics);
  const known = input.curriculumTopics.length > 0;
  const counts = new Map<string, TopicTally>();
  for (const tally of input.tallies) {
    if (known && !curriculumSet.has(tally.topic)) continue;
    const previous = counts.get(tally.topic);
    counts.set(tally.topic, {
      topic: tally.topic,
      correct: (previous?.correct ?? 0) + numberValue(tally.correct),
      incorrect: (previous?.incorrect ?? 0) + numberValue(tally.incorrect),
    });
  }

  const practised = [...counts.values()].map((tally) => {
    const total = tally.correct + tally.incorrect;
    return { tally, total, accuracy: accuracyOf(tally) };
  });

  const tryAgain = practised
    .filter((item) => item.total > 0 && item.accuracy < TRY_AGAIN_BELOW)
    .sort((a, b) => a.accuracy - b.accuracy || a.tally.topic.localeCompare(b.tally.topic));
  const keepGoing = practised
    .filter((item) => item.total > 0 && item.accuracy >= TRY_AGAIN_BELOW)
    .sort((a, b) => a.accuracy - b.accuracy || a.tally.topic.localeCompare(b.tally.topic));
  const untouched = input.curriculumTopics.filter((topic) => !counts.has(topic));

  const steps: NextStep[] = [];
  for (const item of tryAgain) {
    steps.push({
      kind: 'try-again',
      topic: item.tally.topic,
      sentence: `Have another go at ${item.tally.topic}. ${answerSentence(item.tally.correct, item.total)}`,
      correct: item.tally.correct,
      total: item.total,
    });
  }
  for (const item of keepGoing) {
    if (item.accuracy >= KEEP_GOING_BELOW) continue;
    steps.push({
      kind: 'keep-going',
      topic: item.tally.topic,
      sentence: `Keep going with ${item.tally.topic}. ${answerSentence(item.tally.correct, item.total)}`,
      correct: item.tally.correct,
      total: item.total,
    });
  }
  for (const topic of untouched) {
    steps.push({
      kind: 'new-topic',
      topic,
      sentence: `Start ${topic}. You have not tried it yet.`,
      correct: 0,
      total: 0,
    });
  }

  if (steps.length === 0) {
    const settled = practised
      .filter((item) => item.total > 0)
      .sort((a, b) => b.accuracy - a.accuracy || a.tally.topic.localeCompare(b.tally.topic))[0];
    if (settled) {
      steps.push({
        kind: 'keep-going',
        topic: settled.tally.topic,
        sentence: `Try another way to practise ${settled.tally.topic}. ${answerSentence(settled.tally.correct, settled.total)}`,
        correct: settled.tally.correct,
        total: settled.total,
      });
    }
  }

  return steps.slice(0, MAX_NEXT_STEPS);
}

export async function getStudentNextSteps(
  db: Db,
  uid: string,
  level: number,
  pathway: string,
): Promise<NextStepsReply> {
  const [topicRows, tallyRows] = await Promise.all([
    db.execute({
      sql: `SELECT DISTINCT topic FROM curriculum
        WHERE level = ? AND pathway = ? AND is_active = 1
        ORDER BY content_strand, topic`,
      args: [level, pathway],
    }),
    db.execute({
      sql: `SELECT COALESCE(c.topic, p.curriculum_id) AS topic,
          SUM(CASE WHEN p.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
          SUM(CASE WHEN p.outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect
        FROM practice_attempts p LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ? AND p.outcome IN ('correct','incorrect')
        GROUP BY COALESCE(c.topic, p.curriculum_id)`,
      args: [uid],
    }),
  ]);

  const curriculumTopics = topicRows.rows.map((row) => String(row.topic));
  const tallies = tallyRows.rows.map((row) => ({
    topic: String(row.topic),
    correct: numberValue(row.correct),
    incorrect: numberValue(row.incorrect),
  }));

  return { steps: buildNextSteps({ curriculumTopics, tallies }) };
}
