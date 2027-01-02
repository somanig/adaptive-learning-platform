import type { InStatement, InValue } from '@libsql/client/web';
import {
  DONATION_CURRENCY,
  readDonation,
  statusWord,
  type Donation,
  type DonationDb,
  type DonationResult,
  type DonationStatus,
} from './donations';

export type AdminDonation = Donation & { donorUid: string };

export type AdminDonationTotals = {
  verifiedCents: number;
  verifiedCount: number;
  openCents: number;
  openCount: number;
  failedCount: number;
  refundedCents: number;
  refundedCount: number;
  currency: typeof DONATION_CURRENCY;
};

const STATUSES: DonationStatus[] = ['awaiting_transfer', 'submitted', 'verified', 'failed', 'cancelled', 'refunded'];

export function isDonationStatus(value: string): value is DonationStatus {
  return (STATUSES as string[]).includes(value);
}

function numberValue(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function nullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

const ADMIN_SELECT = `SELECT d.id, d.reference, d.cause_id, d.donor_uid, d.amount_cents, d.status,
  d.transfer_reference, d.submitted_at, d.verified_at, d.created_at, d.updated_at,
  c.title AS cause_title
  FROM donations d JOIN donation_causes c ON c.id = d.cause_id`;

function adminDonationFromRow(row: Record<string, unknown>): AdminDonation {
  return {
    id: String(row.id),
    reference: String(row.reference),
    causeId: String(row.cause_id),
    causeTitle: String(row.cause_title ?? ''),
    donorUid: String(row.donor_uid),
    amountCents: numberValue(row.amount_cents),
    currency: DONATION_CURRENCY,
    status: String(row.status) as DonationStatus,
    transferReference: nullableString(row.transfer_reference),
    submittedAt: nullableString(row.submitted_at),
    verifiedAt: nullableString(row.verified_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function readAdminDonation(db: DonationDb, donationId: string): Promise<AdminDonation | null> {
  const result = await db.execute({
    sql: `${ADMIN_SELECT} WHERE d.id = ?`,
    args: [donationId],
  });
  return result.rows[0] ? adminDonationFromRow(result.rows[0] as Record<string, unknown>) : null;
}

export async function listAdminDonations(
  db: DonationDb,
  options: { status?: DonationStatus; limit?: number } = {},
): Promise<AdminDonation[]> {
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 50) || 50, 1), 100);
  const result = await db.execute({
    sql: `${ADMIN_SELECT}${options.status ? ' WHERE d.status = ?' : ''}
          ORDER BY d.created_at DESC, d.reference DESC LIMIT ?`,
    args: options.status ? [options.status, limit] : [limit],
  });
  return result.rows.map((row) => adminDonationFromRow(row as Record<string, unknown>));
}

export async function readAdminDonationTotals(db: DonationDb): Promise<AdminDonationTotals> {
  const result = await db.execute({
    sql: `SELECT
      SUM(CASE WHEN status = 'verified' THEN amount_cents ELSE 0 END) AS verified_cents,
      SUM(CASE WHEN status = 'verified' THEN 1 ELSE 0 END) AS verified_count,
      SUM(CASE WHEN status IN ('awaiting_transfer', 'submitted') THEN amount_cents ELSE 0 END) AS open_cents,
      SUM(CASE WHEN status IN ('awaiting_transfer', 'submitted') THEN 1 ELSE 0 END) AS open_count,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
      SUM(CASE WHEN status = 'refunded' THEN amount_cents ELSE 0 END) AS refunded_cents,
      SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END) AS refunded_count
      FROM donations`,
    args: [],
  });
  const row = (result.rows[0] ?? {}) as Record<string, unknown>;
  return {
    verifiedCents: numberValue(row.verified_cents),
    verifiedCount: numberValue(row.verified_count),
    openCents: numberValue(row.open_cents),
    openCount: numberValue(row.open_count),
    failedCount: numberValue(row.failed_count),
    refundedCents: numberValue(row.refunded_cents),
    refundedCount: numberValue(row.refunded_count),
    currency: DONATION_CURRENCY,
  };
}

type AdminDecision = 'verify' | 'reject' | 'refund';

const DECISIONS: Record<AdminDecision, {
  allowedFrom: DonationStatus[];
  toStatus: DonationStatus;
  action: 'verified' | 'rejected' | 'refunded';
  set: string;
  args: (adminUid: string) => InValue[];
}> = {
  // A transfer can arrive before the donor presses "I have sent it", so an
  // administrator may confirm either open state.
  verify: {
    allowedFrom: ['submitted', 'awaiting_transfer'],
    toStatus: 'verified',
    action: 'verified',
    set: ", verified_at = datetime('now'), verified_by = ?, closed_at = datetime('now')",
    args: (adminUid) => [adminUid],
  },
  reject: {
    allowedFrom: ['submitted', 'awaiting_transfer'],
    toStatus: 'failed',
    action: 'rejected',
    set: ", closed_at = datetime('now')",
    args: () => [],
  },
  refund: {
    allowedFrom: ['verified'],
    toStatus: 'refunded',
    action: 'refunded',
    set: ", closed_at = datetime('now')",
    args: () => [],
  },
};

export async function applyAdminDecision(
  db: DonationDb,
  input: { donationId: string; decision: AdminDecision; adminUid: string; note: string | null },
): Promise<DonationResult> {
  const rule = DECISIONS[input.decision];
  if (!rule) return { ok: false, status: 400, error: 'Choose verify, reject or refund.' };
  const placeholders = rule.allowedFrom.map(() => '?').join(', ');
  const event: InStatement = {
    sql: `INSERT INTO donation_events
          (id, donation_id, action, from_status, to_status, actor_uid, actor_role, detail)
          SELECT ?, ?, ?, ?, ?, ?, 'admin', ? WHERE changes() > 0`,
    args: [
      crypto.randomUUID(), input.donationId, rule.action, null, rule.toStatus,
      input.adminUid, input.note,
    ],
  };
  const results = await db.batch([
    {
      sql: `UPDATE donations SET status = ?, updated_at = datetime('now')${rule.set}
            WHERE id = ? AND status IN (${placeholders})`,
      args: [rule.toStatus, ...rule.args(input.adminUid), input.donationId, ...rule.allowedFrom],
    },
    event,
  ], 'write');

  const changed = numberValue(results[0]?.rowsAffected);
  const donation = await readDonation(db, input.donationId);
  if (changed === 0) {
    if (!donation) return { ok: false, status: 404, error: 'Donation not found.' };
    return {
      ok: false,
      status: 409,
      error: `This donation cannot be changed because it is ${statusWord(donation.status)}.`,
    };
  }
  if (!donation) return { ok: false, status: 500, error: 'The donation could not be read.' };
  return { ok: true, donation };
}

export async function listDonationEvents(
  db: DonationDb,
  donationId: string,
): Promise<{ action: string; toStatus: string; actorRole: string; detail: string | null; createdAt: string }[]> {
  const result = await db.execute({
    sql: `SELECT action, to_status, actor_role, detail, created_at FROM donation_events
          WHERE donation_id = ? ORDER BY created_at, rowid`,
    args: [donationId],
  });
  return result.rows.map((row) => ({
    action: String(row.action),
    toStatus: String(row.to_status),
    actorRole: String(row.actor_role),
    detail: nullableString(row.detail),
    createdAt: String(row.created_at),
  }));
}
