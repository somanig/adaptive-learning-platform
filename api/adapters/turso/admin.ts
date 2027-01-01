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
import { readInteger, readNullableText, readText } from './rows';

const USER_COLUMNS = 'id, role, enabled, created_at';
const TOPIC_COLUMNS = 'id, title, pathway, digest, question_count';
const QUEUE_COLUMNS =
  'id, topic_id, ordinal, purpose, prompt, answer, digest, review_pass, valid, publication_status, '
  + 'quarantine_status, requires_human_review, answer_self_check_passed';
const DECISION_COLUMNS = 'id, item_id, topic_id, dimension, digest, actor_id, decision, note, at';
const RELEASE_COLUMNS =
  'id, batch_id, action, topic_id, digest, actor_id, at, note, item_count, approved_count, active';
const AUDIT_COLUMNS = 'id, actor, action, target, at';

function mapUser(row: SqlRow): AdminUser {
  return {
    id: readText(row, 'id'),
    role: readText(row, 'role'),
    enabled: readInteger(row, 'enabled') === 1,
    createdAt: readText(row, 'created_at'),
  };
}

function mapTopic(row: SqlRow): AdminTopic {
  return {
    id: readText(row, 'id'),
    title: readText(row, 'title'),
    pathway: readText(row, 'pathway'),
    digest: readText(row, 'digest'),
    questionCount: readInteger(row, 'question_count'),
  };
}

function mapQueueItem(row: SqlRow): ReviewQueueItem {
  return {
    id: readText(row, 'id'),
    topicId: readText(row, 'topic_id'),
    ordinal: readInteger(row, 'ordinal'),
    purpose: readText(row, 'purpose'),
    prompt: readText(row, 'prompt'),
    answer: readText(row, 'answer'),
    digest: readText(row, 'digest'),
    reviewPass: readInteger(row, 'review_pass'),
    valid: readInteger(row, 'valid') === 1,
    publicationStatus: readText(row, 'publication_status'),
    quarantineStatus: readText(row, 'quarantine_status'),
    requiresHumanReview: readInteger(row, 'requires_human_review') === 1,
    answerSelfCheckPassed: readInteger(row, 'answer_self_check_passed') === 1,
  };
}

function mapDecision(row: SqlRow): ReviewDecisionRecord {
  return {
    id: readText(row, 'id'),
    itemId: readText(row, 'item_id'),
    topicId: readText(row, 'topic_id'),
    dimension: readText(row, 'dimension') as ReviewDecisionRecord['dimension'],
    digest: readText(row, 'digest'),
    actorId: readText(row, 'actor_id'),
    decision: readText(row, 'decision') as ReviewDecisionRecord['decision'],
    note: readText(row, 'note'),
    at: readText(row, 'at'),
  };
}

function mapRelease(row: SqlRow): AdminReleaseRecord {
  return {
    id: readText(row, 'id'),
    batchId: readText(row, 'batch_id'),
    action: readText(row, 'action') as AdminReleaseRecord['action'],
    topicId: readText(row, 'topic_id'),
    digest: readNullableText(row, 'digest'),
    actorId: readText(row, 'actor_id'),
    at: readText(row, 'at'),
    note: readNullableText(row, 'note'),
    itemCount: readInteger(row, 'item_count'),
    approvedCount: readInteger(row, 'approved_count'),
    active: readInteger(row, 'active') === 1,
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

// Turso implementation of AdminStore. Users, topics, review queue items,
// review decisions and releases live in admin-prefixed tables from
// migrations/0001_domain_tables.sql. Audit lines reuse the shared audit_log
// table, which has the same five columns.
export class TursoAdminStore implements AdminStore {
  public constructor(private readonly sql: SqlClient) {}

  public async listUsers(): Promise<AdminUser[]> {
    const result = await this.sql.query(`SELECT ${USER_COLUMNS} FROM platform_users ORDER BY id ASC`);
    return result.rows.map(mapUser);
  }

  public async getUser(id: string): Promise<AdminUser | null> {
    const result = await this.sql.query(
      `SELECT ${USER_COLUMNS} FROM platform_users WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapUser(row) : null;
  }

  public async putUser(user: AdminUser): Promise<void> {
    await this.sql.execute(
      `INSERT INTO platform_users (id, role, enabled, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET role = excluded.role, enabled = excluded.enabled, created_at = excluded.created_at`,
      [user.id, user.role, user.enabled ? 1 : 0, user.createdAt],
    );
  }

  public async listTopics(): Promise<AdminTopic[]> {
    const result = await this.sql.query(`SELECT ${TOPIC_COLUMNS} FROM admin_topics ORDER BY id ASC`);
    return result.rows.map(mapTopic);
  }

  public async getTopic(topicId: string): Promise<AdminTopic | null> {
    const result = await this.sql.query(
      `SELECT ${TOPIC_COLUMNS} FROM admin_topics WHERE id = ?`,
      [topicId],
    );
    const row = result.rows[0];
    return row ? mapTopic(row) : null;
  }

  public async listReviewQueue(topicId?: string): Promise<ReviewQueueItem[]> {
    const result = topicId === undefined
      ? await this.sql.query(
        `SELECT ${QUEUE_COLUMNS} FROM admin_review_queue_items ORDER BY ordinal ASC, id ASC`,
      )
      : await this.sql.query(
        `SELECT ${QUEUE_COLUMNS} FROM admin_review_queue_items WHERE topic_id = ? ORDER BY ordinal ASC, id ASC`,
        [topicId],
      );
    return result.rows.map(mapQueueItem);
  }

  public async listReviewDecisions(filter: ReviewDecisionFilter = {}): Promise<ReviewDecisionRecord[]> {
    const clauses: string[] = [];
    const params: string[] = [];
    if (filter.itemId !== undefined) {
      clauses.push('item_id = ?');
      params.push(filter.itemId);
    }
    if (filter.topicId !== undefined) {
      clauses.push('topic_id = ?');
      params.push(filter.topicId);
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const result = await this.sql.query(
      `SELECT ${DECISION_COLUMNS} FROM admin_review_decisions${where} ORDER BY rowid ASC`,
      params,
    );
    return result.rows.map(mapDecision);
  }

  public async saveReviewDecision(record: ReviewDecisionRecord): Promise<ReviewDecisionSaveResult> {
    // One effective decision per reviewer, item and dimension; a newer decision replaces it.
    await this.sql.execute(
      `DELETE FROM admin_review_decisions
       WHERE item_id = ? AND dimension = ? AND actor_id = ?`,
      [record.itemId, record.dimension, record.actorId],
    );
    await this.sql.execute(
      `INSERT INTO admin_review_decisions
         (id, item_id, topic_id, dimension, digest, actor_id, decision, note, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id, record.itemId, record.topicId, record.dimension, record.digest,
        record.actorId, record.decision, record.note, record.at,
      ],
    );
    return 'saved';
  }

  public async listReleases(topicId?: string): Promise<AdminReleaseRecord[]> {
    const result = topicId === undefined
      ? await this.sql.query(`SELECT ${RELEASE_COLUMNS} FROM admin_releases ORDER BY rowid ASC`)
      : await this.sql.query(
        `SELECT ${RELEASE_COLUMNS} FROM admin_releases WHERE topic_id = ? ORDER BY rowid ASC`,
        [topicId],
      );
    return result.rows.map(mapRelease);
  }

  public async commitReleases(
    records: readonly AdminReleaseRecord[],
    audits: readonly AuditLine[],
  ): Promise<void> {
    for (const record of records) {
      // A new release or withdrawal replaces the topic's active record.
      await this.sql.execute(
        'UPDATE admin_releases SET active = 0 WHERE topic_id = ? AND active = 1',
        [record.topicId],
      );
      await this.sql.execute(
        `INSERT INTO admin_releases
           (id, batch_id, action, topic_id, digest, actor_id, at, note, item_count, approved_count, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id, record.batchId, record.action, record.topicId, record.digest,
          record.actorId, record.at, record.note, record.itemCount, record.approvedCount,
          record.active ? 1 : 0,
        ],
      );
    }
    for (const line of audits) await this.appendAudit(line);
  }

  public async appendAudit(line: AuditLine): Promise<void> {
    await this.sql.execute(
      'INSERT INTO audit_log (id, actor, action, target, at) VALUES (?, ?, ?, ?, ?)',
      [line.id, line.actor, line.action, line.target, line.at],
    );
  }

  public async listAudit(limit = 50): Promise<AuditLine[]> {
    const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;
    const result = await this.sql.query(
      `SELECT ${AUDIT_COLUMNS} FROM audit_log ORDER BY at DESC, id DESC LIMIT ?`,
      [safeLimit],
    );
    return result.rows.map(mapAudit);
  }
}
