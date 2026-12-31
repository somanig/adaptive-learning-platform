import type { AuditRecord, FeatureFlagRecord, SharedStore } from '../../shared/ports';
import type { SqlClient } from '../sqlClient';
import { readBooleanFlag, readNullableText, readText } from './rows';

// Turso implementation of SharedStore over api/shared/migrations/0001_shared.sql.
export class TursoSharedStore implements SharedStore {
  public constructor(private readonly sql: SqlClient) {}

  public async appendAudit(record: AuditRecord): Promise<void> {
    // Only the five audit columns are written. Answers and learner text never reach SQL.
    await this.sql.execute(
      'INSERT INTO audit_log (id, actor, action, target, at) VALUES (?, ?, ?, ?, ?)',
      [record.id, record.actor, record.action, record.target, record.at],
    );
  }

  public async listAudit(limit = 50): Promise<AuditRecord[]> {
    const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;
    const result = await this.sql.query(
      'SELECT id, actor, action, target, at FROM audit_log ORDER BY at DESC, id DESC LIMIT ?',
      [safeLimit],
    );
    return result.rows.map((row) => ({
      id: readText(row, 'id'),
      actor: readNullableText(row, 'actor'),
      action: readText(row, 'action'),
      target: readNullableText(row, 'target'),
      at: readText(row, 'at'),
    }));
  }

  public async getFlag(key: string): Promise<FeatureFlagRecord | null> {
    const result = await this.sql.query(
      'SELECT key, enabled, scope FROM feature_flags WHERE key = ?',
      [key],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      key: readText(row, 'key'),
      enabled: readBooleanFlag(row, 'enabled'),
      scope: readNullableText(row, 'scope'),
    };
  }

  public async putFlag(flag: FeatureFlagRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO feature_flags (key, enabled, scope) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET enabled = excluded.enabled, scope = excluded.scope`,
      [flag.key, flag.enabled ? 1 : 0, flag.scope],
    );
  }

  public async listFlags(): Promise<FeatureFlagRecord[]> {
    const result = await this.sql.query(
      'SELECT key, enabled, scope FROM feature_flags ORDER BY key ASC',
    );
    return result.rows.map((row) => ({
      key: readText(row, 'key'),
      enabled: readBooleanFlag(row, 'enabled'),
      scope: readNullableText(row, 'scope'),
    }));
  }
}
