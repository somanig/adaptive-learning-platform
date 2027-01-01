import type {
  ConsentRecord,
  ConsentScope,
  DataRequest,
  GuardianLink,
  GuardianStore,
  LearnerAttempt,
  LearnerProfile,
} from '../../guardian/ports';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readInteger, readNullableText, readText } from './rows';

const LINK_COLUMNS = 'id, guardian_user_id, learner_id, link_code, status, created_at, updated_at';
const CONSENT_COLUMNS = 'id, learner_id, guardian_user_id, scope, version, granted_at, withdrawn_at';
const REQUEST_COLUMNS = 'id, type, requested_by, learner_id, status, created_at, completed_at';
const PROFILE_COLUMNS =
  'learner_id, persona, full_name, age, primary_level, maths_pathway, created_at, updated_at';
const ATTEMPT_COLUMNS = 'id, learner_id, curriculum_id, difficulty, answer_text, outcome, created_at';

function mapLink(row: SqlRow): GuardianLink {
  return {
    id: readText(row, 'id'),
    guardianId: readNullableText(row, 'guardian_user_id'),
    learnerId: readText(row, 'learner_id'),
    linkCode: readNullableText(row, 'link_code'),
    status: readText(row, 'status') as GuardianLink['status'],
    createdAt: readText(row, 'created_at'),
    updatedAt: readText(row, 'updated_at'),
  };
}

function mapConsent(row: SqlRow): ConsentRecord {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    guardianId: readText(row, 'guardian_user_id'),
    scope: readText(row, 'scope') as ConsentScope,
    version: readText(row, 'version'),
    grantedAt: readText(row, 'granted_at'),
    withdrawnAt: readNullableText(row, 'withdrawn_at'),
  };
}

function mapRequest(row: SqlRow): DataRequest {
  return {
    id: readText(row, 'id'),
    type: readText(row, 'type') as DataRequest['type'],
    requestedBy: readText(row, 'requested_by'),
    learnerId: readNullableText(row, 'learner_id'),
    status: readText(row, 'status') as DataRequest['status'],
    createdAt: readText(row, 'created_at'),
    completedAt: readNullableText(row, 'completed_at'),
  };
}

function mapProfile(row: SqlRow): LearnerProfile {
  const age = row['age'];
  const primaryLevel = row['primary_level'];
  return {
    learnerId: readText(row, 'learner_id'),
    persona: readNullableText(row, 'persona'),
    fullName: readNullableText(row, 'full_name'),
    age: age === null || age === undefined ? null : readInteger(row, 'age'),
    primaryLevel: primaryLevel === null || primaryLevel === undefined ? null : readInteger(row, 'primary_level'),
    mathsPathway: readNullableText(row, 'maths_pathway'),
    createdAt: readNullableText(row, 'created_at'),
    updatedAt: readNullableText(row, 'updated_at'),
  };
}

function mapAttempt(row: SqlRow): LearnerAttempt {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    curriculumId: readNullableText(row, 'curriculum_id'),
    difficulty: readNullableText(row, 'difficulty'),
    answerText: readNullableText(row, 'answer_text'),
    outcome: readNullableText(row, 'outcome'),
    createdAt: readNullableText(row, 'created_at'),
  };
}

// Turso implementation of GuardianStore over the adapter migration
// 0001_domain_tables.sql plus the canonical guardian_links table. Prefixed names
// avoid the consents and data_requests names already used by other modules and
// the pilot. Guardian links use the single canonical table so one child has one
// authoritative family link row.
export class TursoGuardianStore implements GuardianStore {
  public constructor(private readonly sql: SqlClient) {}

  public async createPendingLink(link: GuardianLink): Promise<void> {
    await this.sql.execute(
      `INSERT INTO guardian_links (id, guardian_user_id, learner_id, link_code, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [link.id, link.guardianId, link.learnerId, link.linkCode, link.status, link.createdAt, link.updatedAt],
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
       WHERE status = 'pending' AND link_code = ? ORDER BY created_at ASC, id ASC LIMIT 1`,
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

  public async activateLink(linkId: string, guardianId: string, updatedAt: string): Promise<GuardianLink | null> {
    await this.sql.execute(
      `UPDATE guardian_links
       SET guardian_user_id = ?, status = 'active', link_code = NULL, updated_at = ?
       WHERE id = ?`,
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
       WHERE guardian_user_id = ? AND status = 'active' ORDER BY created_at DESC, id DESC`,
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

  public async createConsent(consent: ConsentRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO guardian_consent_records
         (id, learner_id, guardian_user_id, scope, version, granted_at, withdrawn_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        consent.id, consent.learnerId, consent.guardianId, consent.scope,
        consent.version, consent.grantedAt, consent.withdrawnAt,
      ],
    );
  }

  public async findActiveConsent(
    learnerId: string,
    guardianId: string,
    scope: ConsentScope,
  ): Promise<ConsentRecord | null> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM guardian_consent_records
       WHERE learner_id = ? AND guardian_user_id = ? AND scope = ? AND withdrawn_at IS NULL
       ORDER BY granted_at ASC, id ASC LIMIT 1`,
      [learnerId, guardianId, scope],
    );
    const row = result.rows[0];
    return row ? mapConsent(row) : null;
  }

  private async getConsent(id: string): Promise<ConsentRecord | null> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM guardian_consent_records WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapConsent(row) : null;
  }

  public async withdrawConsent(id: string, withdrawnAt: string): Promise<ConsentRecord | null> {
    const current = await this.getConsent(id);
    if (!current) return null;
    if (current.withdrawnAt !== null) return current;
    await this.sql.execute(
      'UPDATE guardian_consent_records SET withdrawn_at = ? WHERE id = ? AND withdrawn_at IS NULL',
      [withdrawnAt, id],
    );
    return this.getConsent(id);
  }

  public async withdrawConsents(
    learnerId: string,
    guardianId: string,
    scopes: readonly ConsentScope[],
    withdrawnAt: string,
  ): Promise<number> {
    if (scopes.length === 0) return 0;
    const placeholders = scopes.map(() => '?').join(', ');
    const result = await this.sql.execute(
      `UPDATE guardian_consent_records SET withdrawn_at = ?
       WHERE learner_id = ? AND guardian_user_id = ? AND withdrawn_at IS NULL AND scope IN (${placeholders})`,
      [withdrawnAt, learnerId, guardianId, ...scopes],
    );
    return result.rowsAffected;
  }

  public async listActiveConsentsForGuardianChild(
    learnerId: string,
    guardianId: string,
  ): Promise<ConsentRecord[]> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM guardian_consent_records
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
      `SELECT ${CONSENT_COLUMNS} FROM guardian_consent_records
       WHERE learner_id = ? AND guardian_user_id = ? ORDER BY granted_at ASC, id ASC`,
      [learnerId, guardianId],
    );
    return result.rows.map(mapConsent);
  }

  public async listActiveConsentsByLearner(learnerId: string): Promise<ConsentRecord[]> {
    // Only consents from an active guardian link count for the learner.
    const result = await this.sql.query(
      `SELECT c.id, c.learner_id, c.guardian_user_id, c.scope, c.version, c.granted_at, c.withdrawn_at
       FROM guardian_consent_records c
       JOIN guardian_links l
         ON l.guardian_user_id = c.guardian_user_id
        AND l.learner_id = c.learner_id
        AND l.status = 'active'
       WHERE c.learner_id = ? AND c.withdrawn_at IS NULL
       ORDER BY c.granted_at ASC, c.id ASC`,
      [learnerId],
    );
    return result.rows.map(mapConsent);
  }

  public async listConsentsByLearner(learnerId: string): Promise<ConsentRecord[]> {
    const result = await this.sql.query(
      `SELECT ${CONSENT_COLUMNS} FROM guardian_consent_records
       WHERE learner_id = ? ORDER BY granted_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapConsent);
  }

  public async deleteConsentsByLearner(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM guardian_consent_records WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  public async createDataRequest(request: DataRequest): Promise<void> {
    await this.sql.execute(
      `INSERT INTO guardian_data_requests
         (id, type, requested_by, learner_id, status, created_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        request.id, request.type, request.requestedBy, request.learnerId,
        request.status, request.createdAt, request.completedAt,
      ],
    );
  }

  public async getDataRequest(id: string): Promise<DataRequest | null> {
    const result = await this.sql.query(
      `SELECT ${REQUEST_COLUMNS} FROM guardian_data_requests WHERE id = ?`,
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
      `UPDATE guardian_data_requests
       SET status = 'done', completed_at = ?,
           learner_id = CASE WHEN ? = 1 THEN NULL ELSE learner_id END
       WHERE id = ?`,
      [completedAt, clearLearner ? 1 : 0, id],
    );
    return this.getDataRequest(id);
  }

  public async listDataRequests(): Promise<DataRequest[]> {
    const result = await this.sql.query(
      `SELECT ${REQUEST_COLUMNS} FROM guardian_data_requests ORDER BY created_at ASC, rowid ASC`,
    );
    return result.rows.map(mapRequest);
  }

  public async getLearnerProfile(learnerId: string): Promise<LearnerProfile | null> {
    const result = await this.sql.query(
      `SELECT ${PROFILE_COLUMNS} FROM guardian_learner_profiles WHERE learner_id = ?`,
      [learnerId],
    );
    const row = result.rows[0];
    return row ? mapProfile(row) : null;
  }

  public async putLearnerProfile(profile: LearnerProfile): Promise<void> {
    await this.sql.execute(
      `INSERT INTO guardian_learner_profiles
         (learner_id, persona, full_name, age, primary_level, maths_pathway, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(learner_id) DO UPDATE SET
         persona = excluded.persona,
         full_name = excluded.full_name,
         age = excluded.age,
         primary_level = excluded.primary_level,
         maths_pathway = excluded.maths_pathway,
         updated_at = excluded.updated_at`,
      [
        profile.learnerId,
        profile.persona,
        profile.fullName,
        profile.age,
        profile.primaryLevel,
        profile.mathsPathway,
        profile.createdAt,
        profile.updatedAt,
      ],
    );
  }

  public async listLearnerAttempts(learnerId: string): Promise<LearnerAttempt[]> {
    const result = await this.sql.query(
      `SELECT ${ATTEMPT_COLUMNS} FROM guardian_learner_attempts
       WHERE learner_id = ? ORDER BY created_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapAttempt);
  }

  public async deleteLearnerProfile(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM guardian_learner_profiles WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  public async deleteLearnerAttempts(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM guardian_learner_attempts WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  public async deleteLearnerAccount(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM guardian_learner_accounts WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }
}
