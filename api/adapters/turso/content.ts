import type {
  ContentItem,
  ContentRelease,
  ContentReleaseAudit,
  ContentStore,
  GeneratedItem,
  ItemReview,
  QuestionReport,
  ReviewEvent,
} from '../../content/ports';
import type { SqlRow } from '../sqlClient';
import { readInteger, readNullableText, readText } from './rows';
import { TursoQuestionBankStore } from './contentQuestionBank';

const ITEM_COLUMNS = 'id, objective_id, source, difficulty, stem, format, status, version';
const REVIEW_COLUMNS = 'item_id, reviewer_id, decision, notes, at, review_pass, content_hash';
const EVENT_COLUMNS = 'id, objective_id, item_id, actor_id, action, at, details_json';
const RELEASE_COLUMNS =
  'r.id, r.objective_id, r.item_ids_json, r.released_by, r.at, r.rowid AS write_seq, '
  + 'COALESCE(s.batch_id, \'\') AS batch_id, COALESCE(s.item_content_hashes_json, \'{}\') AS item_content_hashes_json, '
  + 'COALESCE(s.active, 1) AS active';
const AUDIT_COLUMNS = 'id, batch_id, action, objective_id, actor_id, at, item_count, approved_count, note, rowid AS write_seq';
const GENERATED_COLUMNS = 'id, objective_id, generator_version, seed_params_json, flagged, served_count';
const QUESTION_REPORT_COLUMNS = 'id, item_id, objective_id, reason, status, at';

function parseJson<T>(value: string, label: string): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    throw new Error(`Invalid JSON in ${label}.`);
  }
}

function readDetails(row: SqlRow): ReviewEvent['details'] {
  const parsed = parseJson<Record<string, unknown>>(readText(row, 'details_json'), 'details_json');
  const details: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      details[key] = value;
    }
  }
  return details;
}

function mapItem(row: SqlRow): ContentItem {
  return {
    id: readText(row, 'id'),
    objectiveId: readText(row, 'objective_id'),
    source: readText(row, 'source') as ContentItem['source'],
    difficulty: readInteger(row, 'difficulty'),
    stem: readText(row, 'stem'),
    format: readText(row, 'format'),
    status: readText(row, 'status') as ContentItem['status'],
    version: readInteger(row, 'version'),
  };
}

function mapReview(row: SqlRow): ItemReview {
  return {
    itemId: readText(row, 'item_id'),
    reviewerId: readText(row, 'reviewer_id'),
    decision: readText(row, 'decision') as ItemReview['decision'],
    notes: readText(row, 'notes'),
    at: readText(row, 'at'),
    reviewPass: readInteger(row, 'review_pass'),
    contentHash: readText(row, 'content_hash'),
  };
}

function mapEvent(row: SqlRow): ReviewEvent {
  return {
    id: readText(row, 'id'),
    objectiveId: readText(row, 'objective_id'),
    itemId: readNullableText(row, 'item_id'),
    actorId: readText(row, 'actor_id'),
    action: readText(row, 'action') as ReviewEvent['action'],
    at: readText(row, 'at'),
    details: readDetails(row),
  };
}

function mapRelease(row: SqlRow): ContentRelease {
  return {
    id: readText(row, 'id'),
    writeSequence: readInteger(row, 'write_seq'),
    objectiveId: readNullableText(row, 'objective_id'),
    itemIds: parseJson<string[]>(readText(row, 'item_ids_json'), 'item_ids_json'),
    itemContentHashes: parseJson<Record<string, string>>(
      readText(row, 'item_content_hashes_json'),
      'item_content_hashes_json',
    ),
    releasedBy: readText(row, 'released_by'),
    at: readText(row, 'at'),
    batchId: readText(row, 'batch_id'),
    active: readInteger(row, 'active') === 1,
  };
}

function mapAudit(row: SqlRow): ContentReleaseAudit {
  return {
    id: readText(row, 'id'),
    writeSequence: readInteger(row, 'write_seq'),
    batchId: readText(row, 'batch_id'),
    action: readText(row, 'action') as ContentReleaseAudit['action'],
    objectiveId: readText(row, 'objective_id'),
    actorId: readText(row, 'actor_id'),
    at: readText(row, 'at'),
    itemCount: readInteger(row, 'item_count'),
    approvedCount: readInteger(row, 'approved_count'),
    note: readNullableText(row, 'note'),
  };
}

function mapGenerated(row: SqlRow): GeneratedItem {
  return {
    id: readText(row, 'id'),
    objectiveId: readText(row, 'objective_id'),
    generatorVersion: readText(row, 'generator_version'),
    seedParams: parseJson<Record<string, string | number | boolean | null>>(
      readText(row, 'seed_params_json'),
      'seed_params_json',
    ),
    flagged: readInteger(row, 'flagged') === 1,
    servedCount: readInteger(row, 'served_count'),
  };
}

function mapQuestionReport(row: SqlRow): QuestionReport {
  return {
    id: readText(row, 'id'),
    itemId: readText(row, 'item_id'),
    objectiveId: readNullableText(row, 'objective_id'),
    reason: readText(row, 'reason') as QuestionReport['reason'],
    status: readText(row, 'status') as QuestionReport['status'],
    at: readText(row, 'at'),
  };
}

// Turso implementation of ContentStore over the api/content migrations:
// items, content_review_signoffs, content_review_events, releases with
// content_release_snapshots, content_release_audit, generated_items and
// question_reports.
export class TursoContentStore extends TursoQuestionBankStore implements ContentStore {
  public async getItem(id: string): Promise<ContentItem | null> {
    const result = await this.sql.query(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`, [id]);
    const row = result.rows[0];
    return row ? mapItem(row) : null;
  }

  public async listItems(objectiveId?: string): Promise<ContentItem[]> {
    const result = objectiveId
      ? await this.sql.query(`SELECT ${ITEM_COLUMNS} FROM items WHERE objective_id = ? ORDER BY id ASC`, [objectiveId])
      : await this.sql.query(`SELECT ${ITEM_COLUMNS} FROM items ORDER BY id ASC`);
    return result.rows.map(mapItem);
  }

  public async putItem(item: ContentItem): Promise<void> {
    await this.sql.execute(
      `INSERT INTO items (id, objective_id, source, difficulty, stem, format, status, version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         objective_id = excluded.objective_id, source = excluded.source, difficulty = excluded.difficulty,
         stem = excluded.stem, format = excluded.format, status = excluded.status, version = excluded.version`,
      [item.id, item.objectiveId, item.source, item.difficulty, item.stem, item.format, item.status, item.version],
    );
  }

  public async listReviews(itemId: string): Promise<ItemReview[]> {
    const result = await this.sql.query(
      `SELECT ${REVIEW_COLUMNS} FROM content_review_signoffs WHERE item_id = ? ORDER BY review_pass ASC`,
      [itemId],
    );
    return result.rows.map(mapReview);
  }

  public async putReview(review: ItemReview): Promise<void> {
    await this.upsertReviewForPass(review);
  }

  public async putReviewIfAbsent(review: ItemReview): Promise<boolean> {
    // One sign-off per item and review pass; the unique key makes a second save a no-op.
    const result = await this.sql.execute(
      `INSERT INTO content_review_signoffs
         (id, item_id, review_pass, content_hash, reviewer_id, decision, notes, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(item_id, review_pass) DO NOTHING`,
      [
        `${review.itemId}:${review.reviewPass}`, review.itemId, review.reviewPass, review.contentHash,
        review.reviewerId, review.decision, review.notes, review.at,
      ],
    );
    return result.rowsAffected > 0;
  }

  public async upsertReviewForPass(review: ItemReview): Promise<ItemReview> {
    await this.sql.execute(
      `INSERT INTO content_review_signoffs
         (id, item_id, review_pass, content_hash, reviewer_id, decision, notes, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(item_id, review_pass) DO UPDATE SET
         content_hash = excluded.content_hash, reviewer_id = excluded.reviewer_id,
         decision = excluded.decision, notes = excluded.notes, at = excluded.at`,
      [
        `${review.itemId}:${review.reviewPass}`, review.itemId, review.reviewPass, review.contentHash,
        review.reviewerId, review.decision, review.notes, review.at,
      ],
    );
    return review;
  }

  public async commitReviewBatch(
    reviews: readonly ItemReview[],
    events: readonly ReviewEvent[],
    updatedItems: readonly ContentItem[],
  ): Promise<void> {
    for (const review of reviews) await this.upsertReviewForPass(review);
    for (const event of events) await this.appendReviewEvent(event);
    for (const item of updatedItems) await this.putItem(item);
  }

  public async listReviewEvents(objectiveId?: string): Promise<ReviewEvent[]> {
    const result = objectiveId
      ? await this.sql.query(
        `SELECT ${EVENT_COLUMNS} FROM content_review_events WHERE objective_id = ? ORDER BY at ASC, id ASC`,
        [objectiveId],
      )
      : await this.sql.query(`SELECT ${EVENT_COLUMNS} FROM content_review_events ORDER BY at ASC, id ASC`);
    return result.rows.map(mapEvent);
  }

  public async appendReviewEvent(event: ReviewEvent): Promise<void> {
    await this.sql.execute(
      `INSERT INTO content_review_events (id, objective_id, item_id, actor_id, action, at, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [event.id, event.objectiveId, event.itemId, event.actorId, event.action, event.at, JSON.stringify(event.details)],
    );
  }

  public async listReleases(objectiveId?: string): Promise<ContentRelease[]> {
    const base = `SELECT ${RELEASE_COLUMNS} FROM releases r
      LEFT JOIN content_release_snapshots s ON s.release_id = r.id`;
    const result = objectiveId
      ? await this.sql.query(`${base} WHERE r.objective_id = ? ORDER BY r.rowid ASC, r.at ASC, r.id ASC`, [objectiveId])
      : await this.sql.query(`${base} ORDER BY r.rowid ASC, r.at ASC, r.id ASC`);
    return result.rows.map(mapRelease);
  }

  public async putRelease(release: ContentRelease): Promise<void> {
    await this.sql.execute(
      `INSERT INTO releases (id, objective_id, item_ids_json, released_by, at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         objective_id = excluded.objective_id, item_ids_json = excluded.item_ids_json,
         released_by = excluded.released_by, at = excluded.at`,
      [release.id, release.objectiveId, JSON.stringify(release.itemIds), release.releasedBy, release.at],
    );
    await this.sql.execute(
      `INSERT INTO content_release_snapshots (release_id, batch_id, item_content_hashes_json, active)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(release_id) DO UPDATE SET
         batch_id = excluded.batch_id, item_content_hashes_json = excluded.item_content_hashes_json,
         active = excluded.active`,
      [release.id, release.batchId, JSON.stringify(release.itemContentHashes), release.active ? 1 : 0],
    );
  }

  public async listReleaseAudits(objectiveId?: string): Promise<ContentReleaseAudit[]> {
    const result = objectiveId
      ? await this.sql.query(
        `SELECT ${AUDIT_COLUMNS} FROM content_release_audit WHERE objective_id = ? ORDER BY rowid ASC, at ASC, id ASC`,
        [objectiveId],
      )
      : await this.sql.query(`SELECT ${AUDIT_COLUMNS} FROM content_release_audit ORDER BY rowid ASC, at ASC, id ASC`);
    return result.rows.map(mapAudit);
  }

  public async appendReleaseAudit(audit: ContentReleaseAudit): Promise<void> {
    await this.insertReleaseAudit(audit);
  }

  private async insertReleaseAudit(audit: ContentReleaseAudit): Promise<void> {
    await this.sql.execute(
      `INSERT INTO content_release_audit
         (id, batch_id, action, objective_id, actor_id, at, item_count, approved_count, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        audit.id, audit.batchId, audit.action, audit.objectiveId, audit.actorId,
        audit.at, audit.itemCount, audit.approvedCount, audit.note,
      ],
    );
  }

  public async commitReleaseBatch(
    releases: readonly ContentRelease[],
    audits: readonly ContentReleaseAudit[],
    updatedItems: readonly ContentItem[],
  ): Promise<void> {
    for (const item of updatedItems) await this.putItem(item);
    for (const release of releases) await this.putRelease(release);
    for (const audit of audits) await this.insertReleaseAudit(audit);
  }

  public async commitWithdrawalBatch(
    releaseIds: readonly string[],
    audits: readonly ContentReleaseAudit[],
    updatedItems: readonly ContentItem[],
    events: readonly ReviewEvent[],
  ): Promise<void> {
    for (const releaseId of releaseIds) {
      await this.sql.execute(
        'UPDATE content_release_snapshots SET active = 0 WHERE release_id = ?',
        [releaseId],
      );
    }
    for (const item of updatedItems) await this.putItem(item);
    for (const audit of audits) await this.insertReleaseAudit(audit);
    for (const event of events) await this.appendReviewEvent(event);
  }

  public async getGeneratedItem(id: string): Promise<GeneratedItem | null> {
    const result = await this.sql.query(
      `SELECT ${GENERATED_COLUMNS} FROM generated_items WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapGenerated(row) : null;
  }

  public async listGeneratedItems(objectiveId?: string): Promise<GeneratedItem[]> {
    const result = objectiveId
      ? await this.sql.query(
        `SELECT ${GENERATED_COLUMNS} FROM generated_items WHERE objective_id = ? ORDER BY id ASC`,
        [objectiveId],
      )
      : await this.sql.query(`SELECT ${GENERATED_COLUMNS} FROM generated_items ORDER BY id ASC`);
    return result.rows.map(mapGenerated);
  }

  public async putGeneratedItem(item: GeneratedItem): Promise<void> {
    await this.sql.execute(
      `INSERT INTO generated_items (id, objective_id, generator_version, seed_params_json, flagged, served_count)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         objective_id = excluded.objective_id, generator_version = excluded.generator_version,
         seed_params_json = excluded.seed_params_json, flagged = excluded.flagged,
         served_count = excluded.served_count`,
      [
        item.id, item.objectiveId, item.generatorVersion, JSON.stringify(item.seedParams),
        item.flagged ? 1 : 0, item.servedCount,
      ],
    );
  }

  public async putQuestionReportIfAbsent(report: QuestionReport): Promise<boolean> {
    // The hashed id is the unique key, so a second report for the same child,
    // item and day is a no-op.
    const result = await this.sql.execute(
      `INSERT INTO question_reports (id, item_id, objective_id, reason, status, at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [report.id, report.itemId, report.objectiveId, report.reason, report.status, report.at],
    );
    return result.rowsAffected > 0;
  }

  public async getQuestionReport(id: string): Promise<QuestionReport | null> {
    const result = await this.sql.query(
      `SELECT ${QUESTION_REPORT_COLUMNS} FROM question_reports WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapQuestionReport(row) : null;
  }

  public async listQuestionReports(): Promise<QuestionReport[]> {
    const result = await this.sql.query(
      `SELECT ${QUESTION_REPORT_COLUMNS} FROM question_reports ORDER BY at DESC, id ASC LIMIT 200`,
    );
    return result.rows.map(mapQuestionReport);
  }
}
