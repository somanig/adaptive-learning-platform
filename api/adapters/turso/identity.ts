import type { GuardianLink, IdentityProfile, IdentityStore } from '../../identity/ports';
import type { SqlClient } from '../sqlClient';
import { readOptionalBooleanFlag, readOptionalText, readText } from './rows';

// Turso implementation of IdentityStore over api/identity/migrations/0001_identity.sql.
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
    // The identity guardian_links table has no status column; a stored row is an active link.
    const result = guardianId
      ? await this.sql.query(
        'SELECT guardian_id, child_id, linked_at FROM guardian_links WHERE child_id = ? AND guardian_id = ? LIMIT 1',
        [childId, guardianId],
      )
      : await this.sql.query(
        'SELECT guardian_id, child_id, linked_at FROM guardian_links WHERE child_id = ? ORDER BY linked_at ASC, guardian_id ASC LIMIT 1',
        [childId],
      );
    const row = result.rows[0];
    if (!row) return null;
    return {
      guardianId: readText(row, 'guardian_id'),
      childId: readText(row, 'child_id'),
      linkedAt: readText(row, 'linked_at'),
      status: 'active',
      active: true,
    };
  }
}
