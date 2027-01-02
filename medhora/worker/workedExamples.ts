import type { Client } from '@libsql/client/web';

// One worked example for a topic, read from the stored row so the student sees
// the same worked steps every time. The topic must exist in the curriculum for
// the student's own level and pathway, so a child cannot pull another level's
// example by changing the query string.

export type WorkedExample = {
  topic: string;
  problem: string;
  steps: string[];
  finalAnswer: string;
};

export type WorkedExampleResult =
  | { kind: 'found'; example: WorkedExample }
  | { kind: 'unknown-topic' }
  | { kind: 'missing' };

const MAX_TOPIC_LENGTH = 120;

export function validTopic(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const topic = value.trim();
  if (!topic || topic.length > MAX_TOPIC_LENGTH) return null;
  return topic;
}

function stepsFrom(value: unknown): string[] {
  try {
    const parsed: unknown = JSON.parse(String(value ?? '[]'));
    return Array.isArray(parsed) ? parsed.filter((step): step is string => typeof step === 'string') : [];
  } catch {
    return [];
  }
}

export async function readWorkedExample(
  db: Client,
  topic: string,
  level: number,
  pathway: string,
): Promise<WorkedExampleResult> {
  const inCurriculum = await db.execute({
    sql: 'SELECT 1 AS present FROM curriculum WHERE topic = ? AND level = ? AND pathway = ? AND is_active = 1 LIMIT 1',
    args: [topic, level, pathway],
  });
  if (inCurriculum.rows.length === 0) return { kind: 'unknown-topic' };

  const result = await db.execute({
    sql: `SELECT topic, problem, steps_json, final_answer
          FROM worked_examples
          WHERE topic = ? AND level = ? AND pathway = ?`,
    args: [topic, level, pathway],
  });
  const row = result.rows[0];
  if (!row) return { kind: 'missing' };

  const steps = stepsFrom(row.steps_json);
  if (steps.length === 0) return { kind: 'missing' };

  return {
    kind: 'found',
    example: {
      topic: String(row.topic),
      problem: String(row.problem),
      steps,
      finalAnswer: String(row.final_answer),
    },
  };
}
