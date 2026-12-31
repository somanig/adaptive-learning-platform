import type {
  AuditEntry,
  AuditSink,
  ConsentRecord,
  ConsentScope,
  DataRequest,
  DataRequestStatus,
  DataRequestType,
  GuardianLink,
  GuardianStore,
  LearnerAttempt,
  LearnerProfile,
  LinkStatus,
} from '../../guardian/ports';
import type { SqlClient, SqlRow, SqlValue } from '../sqlClient';
import { readNullableText, readText } from './rows';

const LINK_COLUMNS =
  'id, guardian_user_id, learner_id, link_code, status, created_at, updated_at';
const CONSENT_COLUMNS =
  'id, learner_id, guardian_user_id, scope, version, granted_at, withdrawn_at';
const REQUEST_COLUMNS =
  'id, type, requested_by, learner_id, status, created_at, completed_at';

function readLinkStatus(row: SqlRow): LinkStatus {
  const value = readText(row, 'status');
  if (value === 'pending' || value === 'active' || value === 'revoked') return value;
  throw new Error('Unexpected guardian link status.');
}

function readConsentScope(row: SqlRow): ConsentScope {
  const value = readText(row, 'scope');
  if (value === 'practice' || value === 'analytics' || value === 'all') return value;
  throw new Error('Unexpected consent scope.');
}

function readRequestType(row: SqlRow): DataRequestType {
  const value = readText(row, 'type');
  if (value === 'export' || value === 'delete') return value;
  throw new Error('Unexpected data request type.');
}

function readRequestStatus(row: SqlRow): DataRequestStatus {
  const value = readText(row, 'status');
  if (value === 'pending' || value === 'done' || value === 'failed') return value;
  throw new Error('Unexpected data request status.');
}

function readNullableInteger(row: SqlRow, field: string): number | null {
  const value = row[field];
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return Number(value);
  throw new Error(`Expected an integer or null in ${field}.`);
}

function mapLink(row: SqlRow): GuardianLink {
  return {
    id: readText(row, 'id'),
    guardianId: readNullableText(row, 'guardian_user_id'),
    learnerId: readText(row, 'learner_id'),
    linkCode: readNullableText(row, 'link_code'),
    status: readLinkStatus(row),
    createdAt: readText(row, 'created_at'),
    updatedAt: readText(row, 'updated_at'),
  };
}

function mapConsent(row: SqlRow): ConsentRecord {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    guardianId: readText(row, 'guardian_user_id'),
    scope: readConsentScope(row),
    version: readText(row, 'version'),
    grantedAt: readText(row, 'granted_at'),
    withdrawnAt: readNullableText(row, 'withdrawn_at'),
  };
}

function mapRequest(row: SqlRow): DataRequest {
  return {
    id: readText(row, 'id'),
    type: readRequestType(row),
    requestedBy: readText(row, 'requested_by'),
    learnerId: readNullableText(row, 'learner_id'),
    status: readRequestStatus(row),
    createdAt: readText(row, 'created_at'),
    completedAt: readNullableText(row, 'completed_at'),
  };
}

function mapAttempt(row: SqlRow): LearnerAttempt {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'uid'),
    curriculumId: readNullableText(row, 'curriculum_id'),
    difficulty: readNullableText(row, 'difficulty'),
    answerText: readNullableText(row, 'answer_text'),
    outcome: readNullableText(row, 'outcome'),
    createdAt: readNullableText(row, 'created_at'),
  };
}

// Turso implementation of GuardianStore over api/guardian/migrations/0001_guardian.sql.
// One chosen guardian_links table (api/guardian) owns links, codes and status.
// The learner data boundary reads the MEDHORA profile and attempt tables until
// the unified learners table exists; see REPORT.md.
export class TursoGuardianStore implements GuardianStore {
  public constructor(private readonly sql: SqlClient) {}

  // Links.
  public async createPendingLink(link: GuardianLink): Promise<void> {
    await this.sql.execute(
      `INSERT INTO guardian_links (id, guardian_user_id, learner_id, link_code, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET guardian_user_id = excluded.guardian_user_id,
         learner_id = excluded.learner_id, link_code = excluded.link_code,
         status = excluded.status, created_at = excluded.created_at, updated_at = excluded.updated_at`,
      [
        link.id,
        link.guardianId,
        link.learnerId,
        link.linkCode,
        link.status,
        link.createdAt,
        link.updatedAt,
      ],
    );
  }

  public async getLink(id: string): Promise<GuardianLink | null> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapLink(row) : null;
  }

  public async findPendingLinkByCode(code: string): Promise<GuardianLink | null> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links
       WHERE status = 'pending' AND link_code = ? LIMIT 1`,
      [code],
    );
    const row = result.rows[0];
    return row ? mapLink(row) : null;
  }

  public async findPendingLinkByLearner(learnerId: string): Promise<GuardianLink | null> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links
       WHERE learner_id = ? AND status = 'pending' AND link_code IS NOT NULL
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [learnerId],
    );
    const row = result.rows[0];
    return row ? mapLink(row) : null;
  }

  public async activateLink(
    linkId: string,
    guardianId: string,
    updatedAt: string,
  ): Promise<GuardianLink | null> {
    await this.sql.execute(
      `UPDATE guardian_links SET guardian_user_id = ?, status = 'active',
         link_code = NULL, updated_at = ? WHERE id = ?`,
      [guardianId, updatedAt, linkId],
    );
    return this.getLink(linkId);
  }

  public async getActiveLink(guardianId: string, learnerId: string): Promise<GuardianLink | null> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links
       WHERE guardian_user_id = ? AND learner_id = ? AND status = 'active' LIMIT 1`,
      [guardianId, learnerId],
    );
    const row = result.rows[0];
    return row ? mapLink(row) : null;
  }

  public async listActiveLinksByGuardian(guardianId: string): Promise<GuardianLink[]> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links
       WHERE guardian_user_id = ? AND status = 'active' ORDER BY created_at DESC, id ASC`,
      [guardianId],
    );
    return result.rows.map(mapLink);
  }

  public async listActiveLinksByLearner(learnerId: string): Promise<GuardianLink[]> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links
       WHERE learner_id = ? AND status = 'active' ORDER BY created_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapLink);
  }

  public async listLinksByLearner(learnerId: string): Promise<GuardianLink[]> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links WHERE learner_id = ? ORDER BY created_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapLink);
  }

  public async deleteLinksByLearner(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM guardian_links WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  // Consents.
  public async createConsent(consent: ConsentRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO consents (id, learner_id, guardian_user_id, scope, version, granted_at, withdrawn_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET learner_id = excluded.learner_id,
         guardian_user_id = excluded.guardian_user_id, scope = excluded.scope,
         version = excluded.version, granted_at = excluded.granted_at,
         withdrawn_at = excluded.withdrawn_at`,
      [
        consent.id,
        consent.learnerId,
        consent.guardianId,
        consent.scope,
        consent.version,
        consent.grantedAt,
        consent.withdrawnAt,
      ],
    );
  }

  public async findActiveConsent(
    learnerId: string,
    guardianId: string,
    scope: ConsentScope,
  ): Promise<ConsentRecord | null> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM consents
       WHERE learner_id = ? AND guardian_user_id = ? AND scope = ? AND withdrawn_at IS NULL LIMIT 1`,
      [learnerId, guardianId, scope],
    );
    const row = result.rows[0];
    return row ? mapConsent(row) : null;
  }

  public async withdrawConsent(id: string, withdrawnAt: string): Promise<ConsentRecord | null> {
    // The WHERE guard keeps the first withdrawal time when called twice.
    await this.sql.execute(
      'UPDATE consents SET withdrawn_at = ? WHERE id = ? AND withdrawn_at IS NULL',
      [withdrawnAt, id],
    );
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM consents WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapConsent(row) : null;
  }

  public async withdrawConsents(
    learnerId: string,
    guardianId: string,
    scopes: readonly ConsentScope[],
    withdrawnAt: string,
  ): Promise<number> {
    if (scopes.length === 0) return 0;
    const placeholders = scopes.map(() => '?').join(', ');
    const params: SqlValue[] = [withdrawnAt, learnerId, guardianId, ...scopes];
    const result = await this.sql.execute(
      `UPDATE consents SET withdrawn_at = ?
       WHERE learner_id = ? AND guardian_user_id = ? AND withdrawn_at IS NULL AND scope IN (${placeholders})`,
      params,
    );
    return result.rowsAffected;
  }

  public async listActiveConsentsForGuardianChild(
    learnerId: string,
    guardianId: string,
  ): Promise<ConsentRecord[]> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM consents
       WHERE learner_id = ? AND guardian_user_id = ? AND withdrawn_at IS NULL
       ORDER BY granted_at ASC, id ASC`,
      [learnerId, guardianId],
    );
    return result.rows.map(mapConsent);
  }

  public async listConsentsForGuardianChild(
    learnerId: string,
    guardianId: string,
  ): Promise<ConsentRecord[]> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM consents
       WHERE learner_id = ? AND guardian_user_id = ? ORDER BY granted_at ASC, id ASC`,
      [learnerId, guardianId],
    );
    return result.rows.map(mapConsent);
  }

  public async listActiveConsentsByLearner(learnerId: string): Promise<ConsentRecord[]> {
    // Consent join: only consents from an active guardian link count.
    const result = await this.sql.query(
      `SELECT c.id, c.learner_id, c.guardian_user_id, c.scope, c.version, c.granted_at, c.withdrawn_at
       FROM consents c
       JOIN guardian_links l
         ON l.guardian_user_id = c.guardian_user_id AND l.learner_id = c.learner_id
       WHERE c.learner_id = ? AND c.withdrawn_at IS NULL AND l.status = 'active'
       ORDER BY c.granted_at ASC, c.id ASC`,
      [learnerId],
    );
    return result.rows.map(mapConsent);
  }

  public async listConsentsByLearner(learnerId: string): Promise<ConsentRecord[]> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM consents WHERE learner_id = ? ORDER BY granted_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapConsent);
  }

  public async deleteConsentsByLearner(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM consents WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  // Data requests.
  public async createDataRequest(request: DataRequest): Promise<void> {
    await this.sql.execute(
      `INSERT INTO data_requests (id, type, requested_by, learner_id, status, created_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET type = excluded.type, requested_by = excluded.requested_by,
         learner_id = excluded.learner_id, status = excluded.status,
         created_at = excluded.created_at, completed_at = excluded.completed_at`,
      [
        request.id,
        request.type,
        request.requestedBy,
        request.learnerId,
        request.status,
        request.createdAt,
        request.completedAt,
      ],
    );
  }

  public async getDataRequest(id: string): Promise<DataRequest | null> {
    const result = await this.sql.query(
      `SELECT ${REQUEST_COLUMNS} FROM data_requests WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapRequest(row) : null;
  }

  public async completeDataRequest(
    id: string,
    completedAt: string,
    clearLearner: boolean,
  ): Promise<DataRequest | null> {
    await this.sql.execute(
      `UPDATE data_requests SET status = 'done', completed_at = ?,
         learner_id = CASE WHEN ? = 1 THEN NULL ELSE learner_id END
       WHERE id = ?`,
      [completedAt, clearLearner ? 1 : 0, id],
    );
    return this.getDataRequest(id);
  }

  public async listDataRequests(): Promise<DataRequest[]> {
    const result = await this.sql.query(
      `SELECT ${REQUEST_COLUMNS} FROM data_requests ORDER BY created_at ASC, id ASC`,
    );
    return result.rows.map(mapRequest);
  }

  // Learner data boundary used by export and deletion.
  public async getLearnerProfile(learnerId: string): Promise<LearnerProfile | null> {
    const result = await this.sql.query(
      `SELECT uid, persona, full_name, age, primary_level, maths_pathway, created_at, updated_at
       FROM medhora_profiles WHERE uid = ?`,
      [learnerId],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      learnerId: readText(row, 'uid'),
      persona: readNullableText(row, 'persona'),
      fullName: readNullableText(row, 'full_name'),
      age: readNullableInteger(row, 'age'),
      primaryLevel: readNullableInteger(row, 'primary_level'),
      mathsPathway: readNullableText(row, 'maths_pathway'),
      createdAt: readNullableText(row, 'created_at'),
      updatedAt: readNullableText(row, 'updated_at'),
    };
  }

  public async listLearnerAttempts(learnerId: string): Promise<LearnerAttempt[]> {
    const result = await this.sql.query(
      `SELECT id, uid, curriculum_id, difficulty, answer_text, outcome, created_at
       FROM practice_attempts WHERE uid = ? ORDER BY created_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapAttempt);
  }

  public async deleteLearnerProfile(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM medhora_profiles WHERE uid = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  public async deleteLearnerAttempts(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM practice_attempts WHERE uid = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  public async deleteLearnerAccount(learnerId: string): Promise<number> {
    const result = await this.sql.execute('DELETE FROM users WHERE uid = ?', [learnerId]);
    return result.rowsAffected;
  }
}

// Turso AuditSink over the shared audit_log. Only the five safe columns are
// written; counts and any extra fields on the entry are dropped.
export class TursoAuditSink implements AuditSink {
  public constructor(private readonly sql: SqlClient) {}

  public async record(entry: AuditEntry): Promise<void> {
    await this.sql.execute(
      'INSERT INTO audit_log (id, actor, action, target, at) VALUES (?, ?, ?, ?, ?)',
      [entry.id, entry.actor, entry.action, entry.target, entry.at],
    );
  }

  public async list(): Promise<AuditEntry[]> {
    const result = await this.sql.query(
      'SELECT id, actor, action, target, at FROM audit_log ORDER BY at ASC, id ASC',
    );
    return result.rows.map((row) => ({
      id: readText(row, 'id'),
      actor: readText(row, 'actor'),
      action: readText(row, 'action'),
      target: readNullableText(row, 'target'),
      at: readText(row, 'at'),
    }));
  }
}
