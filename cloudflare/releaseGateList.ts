import type { Database as D1Database } from './database';
import {
  evaluateTopicReleaseGate,
  type ReleaseGateIssue,
  type TopicReleaseGate,
  type TopicRow,
} from './reviewRelease';

export interface TopicReleaseGateSummary {
  id: string;
  title: string;
  pathway: string;
  questionCount: number;
  released: boolean;
  gate: TopicReleaseGate;
}

interface TopicGateStats {
  topic_id: string;
  total: number;
  digest_mismatch: number;
  invalid: number;
  not_published: number;
  quarantined: number;
  needs_human_review: number;
  missing_signoff: number;
  rejected_signoff: number;
  approved_signoff: number;
}

// Cheap per-topic aggregate. It reads only the flags needed to rule a topic out,
// so the admin list never loads, hashes or evaluates the whole question bank.
// Malformed JSON is treated as a failed check instead of failing the query.
const GATE_STATS_SQL = `SELECT q.topic_id AS topic_id, COUNT(*) AS total,
  SUM(CASE WHEN q.digest <> t.digest THEN 1 ELSE 0 END) AS digest_mismatch,
  SUM(CASE WHEN q.valid <> 1 THEN 1 ELSE 0 END) AS invalid,
  SUM(CASE WHEN json_extract(CASE WHEN json_valid(q.public_json) THEN q.public_json ELSE '{}' END,'$.publicationStatus') IS NOT 'published' THEN 1 ELSE 0 END) AS not_published,
  SUM(CASE WHEN json_extract(CASE WHEN json_valid(q.public_json) THEN q.public_json ELSE '{}' END,'$.quarantineStatus') IS NOT 'none' THEN 1 ELSE 0 END) AS quarantined,
  SUM(CASE WHEN json_extract(CASE WHEN json_valid(q.public_json) THEN q.public_json ELSE '{}' END,'$.requiresHumanReview') = 1 THEN 1 ELSE 0 END) AS needs_human_review,
  SUM(CASE WHEN s.question_id IS NULL THEN 1 ELSE 0 END) AS missing_signoff,
  SUM(CASE WHEN s.question_id IS NOT NULL AND s.decision <> 'approved' THEN 1 ELSE 0 END) AS rejected_signoff,
  SUM(CASE WHEN s.decision = 'approved' THEN 1 ELSE 0 END) AS approved_signoff
  FROM questions q JOIN topics t ON t.id = q.topic_id
  LEFT JOIN question_signoffs s ON s.question_id = q.id AND s.review_pass = q.content_review_pass
  GROUP BY q.topic_id`;

function parseJsonObject(value: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function nonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function statsIssues(topicId: string, stats: TopicGateStats): ReleaseGateIssue[] {
  const issues: ReleaseGateIssue[] = [];
  const add = (count: number, code: string, message: string) => {
    if (Number(count) > 0) issues.push({ code: `summary:${code}`, message });
  };
  add(stats.digest_mismatch, 'topic_digest_mismatch',
    `${Number(stats.digest_mismatch)} question(s) in topic "${topicId}" do not match the current topic content digest.`);
  add(stats.invalid, 'question_invalid',
    `${Number(stats.invalid)} question(s) in topic "${topicId}" failed stored validation.`);
  add(stats.not_published, 'publication_status',
    `${Number(stats.not_published)} question(s) in topic "${topicId}" are not marked published.`);
  add(stats.quarantined, 'quarantine_clear',
    `${Number(stats.quarantined)} question(s) in topic "${topicId}" are quarantined.`);
  add(stats.needs_human_review, 'human_review_clear',
    `${Number(stats.needs_human_review)} question(s) in topic "${topicId}" still require additional human review.`);
  add(stats.missing_signoff, 'missing_signoff',
    `${Number(stats.missing_signoff)} question(s) in topic "${topicId}" have no sign-off for the current review pass.`);
  add(stats.rejected_signoff, 'rejected_signoff',
    `${Number(stats.rejected_signoff)} question(s) in topic "${topicId}" were not approved by a reviewer.`);
  return issues;
}

/** Lists every topic with a release-gate summary for the admin sign-off screen. */
export async function listTopicReleaseGates(db: D1Database): Promise<TopicReleaseGateSummary[]> {
  const [topics, stats] = await Promise.all([
    db.prepare(`SELECT id,digest,objective_json,question_count,release_digest,
      published_by,published_at FROM topics ORDER BY id`).all<TopicRow>(),
    db.prepare(GATE_STATS_SQL).all<TopicGateStats>(),
  ]);
  const statsByTopic = new Map(stats.results.map((row) => [row.topic_id, row]));
  const result: TopicReleaseGateSummary[] = [];
  for (const topic of topics.results) {
    const objective = parseJsonObject(topic.objective_json) ?? {};
    const row = statsByTopic.get(topic.id);
    const total = row ? Number(row.total) : 0;
    const released = Boolean(topic.release_digest && topic.release_digest === topic.digest);
    let gate: TopicReleaseGate;
    if (!row || total === 0) {
      const message = `Topic "${topic.id}" has no questions.`;
      gate = {
        topicId: topic.id, topicExists: true, canRelease: false,
        reasons: [message], issues: [{ code: 'topic_has_no_questions', message }],
        questionCount: 0, approvedCount: 0, digest: topic.digest, released,
      };
    } else {
      const issues = statsIssues(topic.id, row);
      gate = issues.length
        ? {
            topicId: topic.id, topicExists: true, canRelease: false,
            reasons: issues.map((issue) => issue.message), issues,
            questionCount: total, approvedCount: Number(row.approved_signoff),
            digest: topic.digest, released,
          }
        // Only a topic that passes every cheap check gets the full check
        // evaluation (evaluator self-check and content hashes).
        : await evaluateTopicReleaseGate(db, topic.id);
    }
    result.push({
      id: topic.id,
      title: nonEmptyString(objective.title) || topic.id,
      pathway: nonEmptyString(objective.pathway),
      questionCount: gate.questionCount,
      released: gate.released,
      gate,
    });
  }
  return result;
}
