import type {
  ContentItem,
  ContentItemStatus,
  ContentRelease,
  ContentReleaseAudit,
  ContentSource,
  ContentStore,
  GeneratedItem,
  ItemReview,
  ReviewDecision,
  ReviewEvent,
  ReviewEventAction,
} from '../../content/ports';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readBooleanFlag, readInteger, readNullableText, readText } from './rows';
import { TursoQuestionBankStore } from './contentQuestionBank';

const ITEM_COLUMNS = 'id, objective_id, source, difficulty, stem, format, status, version';
const REVIEW_COLUMNS = 'item_id, reviewer_id, decision, notes, at, review_pass, content_hash';
const EVENT_COLUMNS = 'id, objective_id, item_id, actor_id, action, at, details_json';
const RELEASE_SELECT = `SELECT r.id, r.objective_id, r.item_ids_json, r.released_by, r.at,
  s.batch_id, s.item_content_hashes_json, s.active
  FROM releases r JOIN content_release_snapshots s ON s.release_id = r.id`;
const AUDIT_COLUMNS =
  'id, batch_id, action, objective_id, actor_id, at, item_count, approved_count, note';
const GENERATED_COLUMNS = 'id, objective_id, generator_version, seed_params_json, flagged, served_count';

function parseJson<T>(raw: string, label: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`Stored JSON in ${label} is invalid.`);
  }
}

function readSource(row: SqlRow): ContentSource {
  const value = readText(row, 'source');
  if (value === 'bank' || value === 'generated') return value;
  throw new Error('Unexpected content source.');
}

function readItemStatus(row: SqlRow): ContentItemStatus {
  const value = readText(row, 'status');
  if (
    value === 'draft' ||
    value === 'in_review' ||
    value === 'approved' ||
    value === 'released' ||
    value === 'retired'
  ) {
    return value;
  }
  throw new Error('Unexpected content item status.');
}

function readDecision(row: SqlRow): ReviewDecision {
  const value = readText(row, 'decision');
  if (value === 'approve' || value === 'reject' || value === 'needs_changes') return value;
  throw new Error('Unexpected review decision.');
}

function readEventAction(row: SqlRow): ReviewEventAction {
  const value = readText(row, 'action');
  if (value === 'submit' || value === 'signoff' || value === 'batch_signoff' || value === 'withdraw') {
    return value;
  }
  throw new Error('Unexpected review event action.');
}

function readAuditAction(row: SqlRow): ContentReleaseAudit['action'] {
  const value = readText(row, 'action');
  if (value === 'release' || value === 'withdraw') return value;
  throw new Error('Unexpected release audit action.');
}

function mapItem(row: SqlRow): ContentItem {
  return {
    id: readText(row, 'id'),
    objectiveId: readText(row, 'objective_id'),
    source: readSource(row),
    difficulty: readInteger(row, 'difficulty'),
    stem: readText(row, 'stem'),
    format: readText(row, 'format'),
    status: readItemStatus(row),
    version: readInteger(row, 'version'),
  };
}

function mapReview(row: SqlRow): ItemReview {
  return {
    itemId: readText(row, 'item_id'),
    reviewerId: readText(row, 'reviewer_id'),
    decision: readDecision(row),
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
    action: readEventAction(row),
    at: readText(row, 'at'),
    details: parseJson<Record<string, string | number | boolean | null>>(
      readText(row, 'details_json'),
      'details_json',
    ),
  };
}

function mapRelease(row: SqlRow): ContentRelease {
  return {
    id: readText(row, 'id'),
    objectiveId: readNullableText(row, 'objective_id'),
    itemIds: parseJson<string[]>(readText(row, 'item_ids_json'), 'item_ids_json'),
    itemContentHashes: parseJson<Record<string, string>>(
      readText(row, 'item_content_hashes_json'),
      'item_content_hashes_json',
    ),
    releasedBy: readText(row, 'released_by'),
    at: readText(row, 'at'),
    batchId: readText(row, 'batch_id'),
    active: readBooleanFlag(row, 'active'),
  };
}

function mapAudit(row: SqlRow): ContentReleaseAudit {
  return {
    id: readText(row, 'id'),
    batchId: readText(row, 'batch_id'),
    action: readAuditAction(row),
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
    flagged: readBooleanFlag(row, 'flagged'),
    servedCount: readInteger(row, 'served_count'),
  };
}

// Turso implementation of ContentStore over api/content/migrations/0001 and
// 0003. Question-bank records live in TursoQuestionBankStore.
export class TursoContentStore extends TursoQuestionBankStore implements ContentStore {
  public constructor(sql: SqlClient) {
    super(sql);
  }

  public async getItem(id: string): Promise<ContentItem | null> {
    const result = await this.sql.query(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`, [id]);
    const row = result.rows[0];
    return row ? mapItem(row) : null;
  }

  public async listItems(objectiveId?: string): Promise<ContentItem[]> {
    const result = objectiveId
      ? await this.sql.query(
        `SELECT ${ITEM_COLUMNS} FROM items WHERE objective_id = ? ORDER BY id ASC`,
        [objectiveId],
      )
      : await this.sql.query(`SELECT ${ITEM_COLUMNS} FROM items ORDER BY id ASC`);
    return result.rows.map(mapItem);
  }

  public async putItem(item: ContentItem): Promise<void> {
    await this.sql.execute(
      `INSERT INTO items (id, objective_id, source, difficulty, stem, format, status, version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET objective_id = excluded.objective_id, source = excluded.source,
         difficulty = excluded.difficulty, stem = excluded.stem, format = excluded.format,
         status = excluded.status, version = excluded.version`,
      [
        item.id,
        item.objectiveId,
        item.source,
        item.difficulty,
        item.stem,
        item.format,
        item.status,
        item.version,
      ],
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
    // The sign-off table has a composite unique key on item and review pass.
    const result = await this.sql.execute(
      `INSERT INTO content_review_signoffs
         (id, item_id, review_pass, content_hash, reviewer_id, decision, notes, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(item_id, review_pass) DO NOTHING`,
      [
        `${review.itemId}:${review.reviewPass}`,
        review.itemId,
        review.reviewPass,
        review.contentHash,
        review.reviewerId,
        review.decision,
        review.notes,
        review.at,
      ],
    );
    return result.rowsAffected > 0;
  }

  public async upsertReviewForPass(review: ItemReview): Promise<ItemReview> {
    await this.sql.execute(
      `INSERT INTO content_review_signoffs
         (id, item_id, review_pass, content_hash, reviewer_id, decision, notes, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(item_id, review_pass) DO UPDATE SET content_hash = excluded.content_hash,
         reviewer_id = excluded.reviewer_id, decision = excluded.decision,
         notes = excluded.notes, at = excluded.at`,
      [
        `${review.itemId}:${review.reviewPass}`,
        review.itemId,
        review.reviewPass,
        review.contentHash,
        review.reviewerId,
        review.decision,
        review.notes,
        review.at,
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
      : await this.sql.query(
        `SELECT ${EVENT_COLUMNS} FROM content_review_events ORDER BY at ASC, id ASC`,
      );
    return result.rows.map(mapEvent);
  }

  public async appendReviewEvent(event: ReviewEvent): Promise<void> {
    await this.sql.execute(
      `INSERT INTO content_review_events (id, objective_id, item_id, actor_id, action, at, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [
        event.id,
        event.objectiveId,
        event.itemId,
        event.actorId,
        event.action,
        event.at,
        JSON.stringify(event.details),
      ],
    );
  }

  public async listReleases(objectiveId?: string): Promise<ContentRelease[]> {
    // rowid keeps insertion order, matching the memory store's write sequence.
    const result = objectiveId
      ? await this.sql.query(
        `${RELEASE_SELECT} WHERE r.objective_id = ? ORDER BY r.rowid ASC, r.at ASC, r.id ASC`,
        [objectiveId],
      )
      : await this.sql.query(
        `${RELEASE_SELECT} ORDER BY r.rowid ASC, r.at ASC, r.id ASC`,
      );
    return result.rows.map(mapRelease);
  }

  public async putRelease(release: ContentRelease): Promise<void> {
    await this.sql.execute(
      `INSERT INTO releases (id, objective_id, item_ids_json, released_by, at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET objective_id = excluded.objective_id,
         item_ids_json = excluded.item_ids_json, released_by = excluded.released_by, at = excluded.at`,
      [
        release.id,
        release.objectiveId,
        JSON.stringify(release.itemIds),
        release.releasedBy,
        release.at,
      ],
    );
    await this.sql.execute(
      `INSERT INTO content_release_snapshots (release_id, batch_id, item_content_hashes_json, active)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(release_id) DO UPDATE SET batch_id = excluded.batch_id,
         item_content_hashes_json = excluded.item_content_hashes_json, active = excluded.active`,
      [
        release.id,
        release.batchId,
        JSON.stringify(release.itemContentHashes),
        release.active ? 1 : 0,
      ],
    );
  }

  public async listReleaseAudits(objectiveId?: string): Promise<ContentReleaseAudit[]> {
    const result = objectiveId
      ? await this.sql.query(
        `SELECT ${AUDIT_COLUMNS} FROM content_release_audit WHERE objective_id = ? ORDER BY rowid ASC, at ASC, id ASC`,
        [objectiveId],
      )
      : await this.sql.query(
        `SELECT ${AUDIT_COLUMNS} FROM content_release_audit ORDER BY rowid ASC, at ASC, id ASC`,
      );
    return result.rows.map(mapAudit);
  }

  public async appendReleaseAudit(audit: ContentReleaseAudit): Promise<void> {
    await this.sql.execute(
      `INSERT INTO content_release_audit
         (id, batch_id, action, objective_id, actor_id, at, item_count, approved_count, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [
        audit.id,
        audit.batchId,
        audit.action,
        audit.objectiveId,
        audit.actorId,
        audit.at,
        audit.itemCount,
        audit.approvedCount,
        audit.note,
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
    for (const audit of audits) await this.appendReleaseAudit(audit);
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
    for (const audit of audits) await this.appendReleaseAudit(audit);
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
      `INSERT INTO generated_items
         (id, objective_id, generator_version, seed_params_json, flagged, served_count)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET objective_id = excluded.objective_id,
         generator_version = excluded.generator_version, seed_params_json = excluded.seed_params_json,
         flagged = excluded.flagged, served_count = excluded.served_count`,
      [
        item.id,
        item.objectiveId,
        item.generatorVersion,
        JSON.stringify(item.seedParams),
        item.flagged ? 1 : 0,
        item.servedCount,
      ],
    );
  }
}
