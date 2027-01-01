import type { GuardianLink, IdentityProfile, IdentityStore } from '../../identity/ports';
import type { SqlClient } from '../sqlClient';
import { readOptionalBooleanFlag, readOptionalText, readText } from './rows';

// Turso implementation of IdentityStore. Profiles come from
// api/identity/migrations/0001_identity.sql; guardian links come from the single
// canonical guardian_links table shared with the guardian module.
export class TursoIdentityStore implements IdentityStore {
  public constructor(private readonly sql: SqlClient) {}

  public async getProfileById(id: string): Promise<IdentityProfile | null> {
    // The identity migration has no enabled column yet. SELECT * maps an enabled flag
    // when a later column supplies it, and leaves the field unset when it is absent.
    const result = await this.sql.query('SELECT * FROM profiles WHERE id = ?', [id]);
    const row = result.rows[0];
    if (!row) return null;
    const profile: IdentityProfile = {
      id: readText(row, 'id'),
      role: readText(row, 'role'),
    };
    const enabled = readOptionalBooleanFlag(row, 'enabled');
    if (enabled !== undefined) profile.enabled = enabled;
    const createdAt = readOptionalText(row, 'created_at');
    if (createdAt !== undefined) profile.createdAt = createdAt;
    return profile;
  }

  public async getGuardianLinkByChildId(childId: string, guardianId?: string): Promise<GuardianLink | null> {
    // Reads the canonical guardian_links table (api/guardian/migrations/0001_guardian.sql,
    // the same shape as the live Turso table). Only an active link grants access, so a
    // pending or revoked row is never returned.
    const result = guardianId
      ? await this.sql.query(
        `SELECT guardian_user_id AS guardian_id, learner_id AS child_id,
                created_at AS linked_at, status
         FROM guardian_links
         WHERE learner_id = ? AND guardian_user_id = ? AND status = 'active' LIMIT 1`,
        [childId, guardianId],
      )
      : await this.sql.query(
        `SELECT guardian_user_id AS guardian_id, learner_id AS child_id,
                created_at AS linked_at, status
         FROM guardian_links
         WHERE learner_id = ? AND status = 'active'
         ORDER BY created_at ASC, guardian_user_id ASC LIMIT 1`,
        [childId],
      );
    const row = result.rows[0];
    if (!row) return null;
    const status = readText(row, 'status');
    if (status !== 'active') return null;
    return {
      guardianId: readText(row, 'guardian_id'),
      childId: readText(row, 'child_id'),
      linkedAt: readText(row, 'linked_at'),
      status: 'active',
      active: true,
    };
  }
}
