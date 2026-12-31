import type { AuditEntry, AuditSink } from '../guardian';
import { AuditLog, writeAudit, type AuditRecord, type SharedStore } from '../shared';

// One audit line per API request through api/shared. The line holds only the
// actor id, the route id and the time: no query, body, answer, name or email.
export async function recordRequestAudit(
  store: SharedStore,
  actor: string | null,
  routeId: string,
): Promise<AuditRecord> {
  return writeAudit(store, { actor, action: 'api.request', target: routeId });
}

// Adapter so guardian module audit events also go through api/shared.
export class SharedGuardianAuditSink implements AuditSink {
  public constructor(private readonly store: SharedStore) {}

  public async record(entry: AuditEntry): Promise<void> {
    await writeAudit(this.store, {
      actor: entry.actor,
      action: entry.action,
      target: entry.target,
      at: entry.at,
    });
  }

  public async list(): Promise<AuditEntry[]> {
    const records = await new AuditLog(this.store).recent(200);
    return records.map((record) => ({
      id: record.id,
      actor: record.actor ?? '',
      action: record.action,
      target: record.target,
      at: record.at,
    }));
  }
}
