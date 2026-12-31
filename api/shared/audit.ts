import { randomUUID } from 'node:crypto';
import type { AuditEvent, AuditRecord, SharedStore } from './ports';
import { AppError } from './errors';
import { requireNonEmptyString } from './validation';

export interface AuditInput {
  actor?: unknown;
  action?: unknown;
  target?: unknown;
  at?: unknown;
}

// Only these four fields are kept. Anything else on the input is dropped, so
// an answer, a name, an email or an age can never reach the audit log.
export function toAuditEvent(input: AuditInput): AuditEvent {
  const action = requireNonEmptyString(input.action, 'action');
  if (!/^[a-z0-9_.-]{3,80}$/.test(action)) {
    throw new AppError('bad_request', 'action must be a code such as consent.granted.');
  }
  let actor: string | null = null;
  if (input.actor !== undefined && input.actor !== null) {
    actor = requireNonEmptyString(input.actor, 'actor');
    if (actor.length > 120) throw new AppError('bad_request', 'actor is too long.');
  }
  let target: string | null = null;
  if (input.target !== undefined && input.target !== null) {
    target = requireNonEmptyString(input.target, 'target');
    if (target.length > 160) throw new AppError('bad_request', 'target is too long.');
  }
  const at = typeof input.at === 'string' && input.at.trim() !== '' ? input.at : new Date().toISOString();
  return { actor, action, target, at };
}

export class AuditLog {
  public constructor(private readonly store: SharedStore) {}

  public async write(input: AuditInput): Promise<AuditRecord> {
    const record: AuditRecord = { id: randomUUID(), ...toAuditEvent(input) };
    await this.store.appendAudit(record);
    return record;
  }

  public async recent(limit = 50): Promise<AuditRecord[]> {
    return this.store.listAudit(limit);
  }
}

export async function writeAudit(store: SharedStore, input: AuditInput): Promise<AuditRecord> {
  return new AuditLog(store).write(input);
}
