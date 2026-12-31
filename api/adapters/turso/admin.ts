import type {
  AdminReleaseRecord,
  AdminStore,
  AdminTopic,
  AdminUser,
  AuditLine,
  ReviewDecisionFilter,
  ReviewDecisionRecord,
  ReviewDecisionSaveResult,
  ReviewQueueItem,
} from '../../admin/ports';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readBooleanFlag, readInteger, readNullableText, readOptionalText, readText } from './rows';

function parseObject(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function textField(source: Record<string, unknown>, field: string): string {
  const value = source[field];
  return typeof value === 'string' ? value.trim() : '';
}

function mapUser(row: SqlRow): AdminUser {
  return {
    id: readText(row, 'id'),
    role: readText(row, 'role'),
    enabled: readBooleanFlag(row, 'enabled'),
    createdAt: readOptionalText(row, 'created_at') ?? '',
  };
}

function mapTopic(row: SqlRow): AdminTopic {
  const objective = parseObject(readOptionalText(row, 'objective_json') ?? null);
  return {
    id: readText(row, 'id'),
    title: textField(objective, 'title') || readText(row, 'id'),
    pathway: textField(objective, 'pathway'),
    digest: readText(row, 'digest'),
    questionCount: readInteger(row, 'question_count'),
  };
}

function mapQueueItem(row: SqlRow): ReviewQueueItem {
  const publicData = parseObject(readOptionalText(row, 'public_json') ?? null);
  const privateData = parseObject(readOptionalText(row, 'private_json') ?? null);
  const reviewData = parseObject(readOptionalText(row, 'review_json') ?? null);
  const evaluator = privateData.evaluator;
  const canonicalAnswer =
    evaluator && typeof evaluator === 'object' && !Array.isArray(evaluator)
      ? textField(evaluator as Record<string, unknown>, 'canonicalAnswer')
      : '';
  return {
    id: readText(row, 'id'),
    topicId: readText(row, 'topic_id'),
    ordinal: readInteger(row, 'ordinal'),
    purpose: readText(row, 'purpose'),
    prompt: textField(reviewData, 'prompt') || textField(reviewData, 'stem') || textField(publicData, 'stem'),
    answer: textField(reviewData, 'answer') || canonicalAnswer,
    digest: readText(row, 'digest'),
    reviewPass: readInteger(row, 'content_review_pass'),
    valid: readInteger(row, 'valid') === 1,
    publicationStatus: textField(publicData, 'publicationStatus'),
    quarantineStatus: textField(publicData, 'quarantineStatus'),
    requiresHumanReview: publicData.requiresHumanReview === true,
    answerSelfCheckPassed:
      publicData.answerSelfCheckPassed === true || reviewData.answerSelfCheckPassed === true,
  };
}

function mapDecision(row: SqlRow): ReviewDecisionRecord {
  const itemId = readText(row, 'question_id');
  const dimension = readText(row, 'dimension');
  const actorId = readText(row, 'uid');
  return {
    // The reviews table has no id column; the composite key gives a stable id.
    id: `${itemId}:${dimension}:${actorId}`,
    itemId,
    topicId: readText(row, 'topic_id'),
    dimension: dimension as ReviewDecisionRecord['dimension'],
    digest: readText(row, 'digest'),
    actorId,
    decision: readText(row, 'decision') as ReviewDecisionRecord['decision'],
    note: readText(row, 'note'),
    at: readText(row, 'updated_at'),
  };
}

function mapRelease(row: SqlRow): AdminReleaseRecord {
  const details = parseObject(readOptionalText(row, 'details_json') ?? null);
  const digest = readNullableText(row, 'digest');
  const releaseDigest = readNullableText(row, 'release_digest');
  const action = readText(row, 'action') === 'withdraw' ? 'withdraw' : 'release';
  return {
    id: readText(row, 'id'),
    batchId: readText(row, 'batch_id'),
    action,
    topicId: readText(row, 'topic_id'),
    digest,
    actorId: readText(row, 'actor_uid'),
    at: readText(row, 'acted_at'),
    note: readNullableText(row, 'note'),
    itemCount: typeof details.questionCount === 'number' ? details.questionCount : 0,
    approvedCount: typeof details.approvedCount === 'number' ? details.approvedCount : 0,
    active: action === 'release' && digest !== null && releaseDigest === digest,
  };
}

function mapAudit(row: SqlRow): AuditLine {
  return {
    id: readText(row, 'id'),
    actor: readNullableText(row, 'actor'),
    action: readText(row, 'action'),
    target: readNullableText(row, 'target'),
    at: readText(row, 'at'),
  };
}

// Turso implementation of AdminStore over the users, topics, questions,
// reviews and release_audit tables plus the shared audit_log. The admin module
// owns no migration; see REPORT.md for the schema mapping and gaps.
export class TursoAdminStore implements AdminStore {
  public constructor(private readonly sql: SqlClient) {}

  public async listUsers(): Promise<AdminUser[]> {
    const result = await this.sql.query(
      `SELECT u.uid AS id, u.role AS role, u.enabled AS enabled, p.created_at AS created_at
       FROM users u LEFT JOIN account_profiles p ON p.uid = u.uid ORDER BY u.uid ASC`,
    );
    return result.rows.map(mapUser);
  }

  public async getUser(id: string): Promise<AdminUser | null> {
    const result = await this.sql.query(
      `SELECT u.uid AS id, u.role AS role, u.enabled AS enabled, p.created_at AS created_at
       FROM users u LEFT JOIN account_profiles p ON p.uid = u.uid WHERE u.uid = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapUser(row) : null;
  }

  public async putUser(user: AdminUser): Promise<void> {
    await this.sql.execute(
      `INSERT INTO users (uid, role, enabled) VALUES (?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET role = excluded.role, enabled = excluded.enabled`,
      [user.id, user.role, user.enabled ? 1 : 0],
    );
  }

  public async listTopics(): Promise<AdminTopic[]> {
    const result = await this.sql.query(
      'SELECT id, objective_json, digest, question_count FROM topics ORDER BY id ASC',
    );
    return result.rows.map(mapTopic);
  }

  public async getTopic(topicId: string): Promise<AdminTopic | null> {
    const result = await this.sql.query(
      'SELECT id, objective_json, digest, question_count FROM topics WHERE id = ?',
      [topicId],
    );
    const row = result.rows[0];
    return row ? mapTopic(row) : null;
  }

  public async listReviewQueue(topicId?: string): Promise<ReviewQueueItem[]> {
    const columns =
      'id, topic_id, purpose, digest, ordinal, content_review_pass, valid, public_json, private_json, review_json';
    const result = topicId
      ? await this.sql.query(
        `SELECT ${columns} FROM questions WHERE topic_id = ? ORDER BY ordinal ASC, id ASC`,
        [topicId],
      )
      : await this.sql.query(
        `SELECT ${columns} FROM questions ORDER BY topic_id ASC, ordinal ASC, id ASC`,
      );
    return result.rows.map(mapQueueItem);
  }

  public async listReviewDecisions(filter: ReviewDecisionFilter = {}): Promise<ReviewDecisionRecord[]> {
    const clauses: string[] = [];
    const params: string[] = [];
    if (filter.itemId !== undefined) {
      clauses.push('r.question_id = ?');
      params.push(filter.itemId);
    }
    if (filter.topicId !== undefined) {
      clauses.push('q.topic_id = ?');
      params.push(filter.topicId);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await this.sql.query(
      `SELECT r.question_id, q.topic_id AS topic_id, r.dimension, r.digest, r.uid,
              r.decision, r.note, r.updated_at
       FROM reviews r JOIN questions q ON q.id = r.question_id ${where}
       ORDER BY r.updated_at ASC, r.question_id ASC, r.dimension ASC, r.uid ASC`,
      params,
    );
    return result.rows.map(mapDecision);
  }

  public async saveReviewDecision(record: ReviewDecisionRecord): Promise<ReviewDecisionSaveResult> {
    await this.sql.execute(
      `INSERT INTO reviews (question_id, dimension, digest, uid, decision, note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(question_id, dimension, uid) DO UPDATE SET digest = excluded.digest,
         decision = excluded.decision, note = excluded.note, updated_at = excluded.updated_at`,
      [
        record.itemId,
        record.dimension,
        record.digest,
        record.actorId,
        record.decision,
        record.note,
        record.at,
      ],
    );
    return 'saved';
  }

  public async listReleases(topicId?: string): Promise<AdminReleaseRecord[]> {
    const columns =
      'a.id, a.batch_id, a.action, a.topic_id, a.digest, a.actor_uid, a.acted_at, a.note, a.details_json, t.release_digest';
    const result = topicId
      ? await this.sql.query(
        `SELECT ${columns} FROM release_audit a LEFT JOIN topics t ON t.id = a.topic_id
         WHERE a.topic_id = ? ORDER BY a.acted_at ASC, a.id ASC`,
        [topicId],
      )
      : await this.sql.query(
        `SELECT ${columns} FROM release_audit a LEFT JOIN topics t ON t.id = a.topic_id
         ORDER BY a.acted_at ASC, a.id ASC`,
      );
    return result.rows.map(mapRelease);
  }

  public async commitReleases(
    records: readonly AdminReleaseRecord[],
    audits: readonly AuditLine[],
  ): Promise<void> {
    for (const record of records) {
      if (record.action === 'release') {
        await this.sql.execute(
          'UPDATE topics SET release_digest = ?, published_by = ?, published_at = ? WHERE id = ?',
          [record.digest, record.actorId, record.at, record.topicId],
        );
      } else {
        await this.sql.execute(
          'UPDATE topics SET release_digest = NULL, published_by = NULL, published_at = NULL WHERE id = ?',
          [record.topicId],
        );
      }
      await this.sql.execute(
        `INSERT INTO release_audit
           (id, batch_id, action, topic_id, digest, actor_uid, acted_at, note, details_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id,
          record.batchId,
          record.action,
          record.topicId,
          record.digest,
          record.actorId,
          record.at,
          record.note,
          JSON.stringify({ questionCount: record.itemCount, approvedCount: record.approvedCount }),
        ],
      );
    }
    for (const line of audits) await this.appendAudit(line);
  }

  public async appendAudit(line: AuditLine): Promise<void> {
    // Only the five safe audit columns are written. Extra fields are dropped.
    await this.sql.execute(
      'INSERT INTO audit_log (id, actor, action, target, at) VALUES (?, ?, ?, ?, ?)',
      [line.id, line.actor, line.action, line.target, line.at],
    );
  }

  public async listAudit(limit = 50): Promise<AuditLine[]> {
    const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;
    const result = await this.sql.query(
      'SELECT id, actor, action, target, at FROM audit_log ORDER BY at DESC, id DESC LIMIT ?',
      [safeLimit],
    );
    return result.rows.map(mapAudit);
  }
}
