import type { Client, InStatement, InValue } from '@libsql/client/web';

export type DonationDb = Pick<Client, 'execute' | 'batch'>;

export const DONATION_CURRENCY = 'SGD' as const;

export type DonationStatus =
  | 'awaiting_transfer'
  | 'submitted'
  | 'verified'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export type DonationAction = 'created' | 'submitted' | 'verified' | 'rejected' | 'cancelled' | 'refunded';

export type DonorRole = 'guardian' | 'parent' | 'admin' | 'teacher' | 'student' | 'reviewer' | 'unknown';

export type DonationCause = {
  id: string;
  title: string;
  summary: string;
  purpose: string;
  minAmountCents: number;
  maxAmountCents: number;
  suggestedAmounts: number[];
  currency: typeof DONATION_CURRENCY;
};

export type Donation = {
  id: string;
  reference: string;
  causeId: string;
  causeTitle: string;
  amountCents: number;
  currency: typeof DONATION_CURRENCY;
  status: DonationStatus;
  transferReference: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DonorTotals = {
  verifiedCents: number;
  verifiedCount: number;
  pendingCents: number;
  pendingCount: number;
};

export type DonationFailure = { ok: false; status: number; error: string };
export type DonationSuccess = { ok: true; donation: Donation; created?: boolean };
export type DonationResult = DonationSuccess | DonationFailure;

export const MAX_OPEN_DONATIONS = 5;

const MAX_AMOUNT_CENTS = 100000;
const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// A donation is real money from an adult. A child account can read what support
// pays for but can never create or pay a donation.
export function canDonate(role: DonorRole): boolean {
  return role === 'guardian' || role === 'parent' || role === 'admin';
}

function numberValue(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function textValue(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

export function parseSuggestedAmounts(value: unknown): number[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => numberValue(item))
      .filter((item) => Number.isInteger(item) && item > 0)
      .slice(0, 4);
  } catch {
    return [];
  }
}

function causeFromRow(row: Record<string, unknown>): DonationCause {
  return {
    id: String(row.id),
    title: String(row.title),
    summary: String(row.summary),
    purpose: String(row.purpose),
    minAmountCents: numberValue(row.min_amount_cents),
    maxAmountCents: numberValue(row.max_amount_cents),
    suggestedAmounts: parseSuggestedAmounts(row.suggested_amount_cents),
    currency: DONATION_CURRENCY,
  };
}

function donationFromRow(row: Record<string, unknown>): Donation {
  return {
    id: String(row.id),
    reference: String(row.reference),
    causeId: String(row.cause_id),
    causeTitle: row.cause_title === undefined || row.cause_title === null ? '' : String(row.cause_title),
    amountCents: numberValue(row.amount_cents),
    currency: DONATION_CURRENCY,
    status: String(row.status) as DonationStatus,
    transferReference: textValue(row.transfer_reference),
    submittedAt: textValue(row.submitted_at),
    verifiedAt: textValue(row.verified_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

const DONATION_SELECT = `SELECT d.id, d.reference, d.cause_id, d.amount_cents, d.currency, d.status,
  d.transfer_reference, d.submitted_at, d.verified_at, d.created_at, d.updated_at,
  c.title AS cause_title
  FROM donations d JOIN donation_causes c ON c.id = d.cause_id`;

export async function readDonorRole(db: DonationDb, uid: string): Promise<{ role: DonorRole; enabled: boolean }> {
  const account = await db.execute({ sql: 'SELECT role, enabled FROM users WHERE uid = ?', args: [uid] });
  const row = account.rows[0];
  if (row) {
    return { role: String(row.role) as DonorRole, enabled: numberValue(row.enabled) === 1 };
  }
  const profile = await db.execute({ sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?', args: [uid] });
  const persona = profile.rows[0] ? String(profile.rows[0].persona) : '';
  if (persona === 'parent') return { role: 'parent', enabled: true };
  if (persona === 'student') return { role: 'student', enabled: true };
  if (persona === 'teacher') return { role: 'teacher', enabled: true };
  return { role: 'unknown', enabled: false };
}

export async function listCauses(db: DonationDb): Promise<DonationCause[]> {
  const result = await db.execute({
    sql: `SELECT id, title, summary, purpose, min_amount_cents, max_amount_cents, suggested_amount_cents
          FROM donation_causes WHERE is_active = 1 ORDER BY sort_order, title`,
    args: [],
  });
  return result.rows.map((row) => causeFromRow(row as Record<string, unknown>));
}

export async function readCause(db: DonationDb, causeId: string): Promise<DonationCause | null> {
  const result = await db.execute({
    sql: `SELECT id, title, summary, purpose, min_amount_cents, max_amount_cents, suggested_amount_cents
          FROM donation_causes WHERE id = ? AND is_active = 1`,
    args: [causeId],
  });
  return result.rows[0] ? causeFromRow(result.rows[0] as Record<string, unknown>) : null;
}

function makeReference(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let reference = 'MDH-';
  for (let index = 0; index < 6; index += 1) {
    reference += REFERENCE_ALPHABET[bytes[index]! % REFERENCE_ALPHABET.length]!;
  }
  return reference;
}

function eventStatement(input: {
  donationId: string;
  action: DonationAction;
  fromStatus: DonationStatus | null;
  toStatus: DonationStatus;
  actorUid: string;
  actorRole: string;
  detail?: string | null;
}): InStatement {
  // The event is written only when the guarded UPDATE in the same batch changed
  // a row, so a refused or duplicate transition leaves no false history.
  return {
    sql: `INSERT INTO donation_events
          (id, donation_id, action, from_status, to_status, actor_uid, actor_role, detail)
          SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0`,
    args: [
      crypto.randomUUID(), input.donationId, input.action, input.fromStatus, input.toStatus,
      input.actorUid, input.actorRole, input.detail ?? null,
    ],
  };
}

export async function readDonation(
  db: DonationDb,
  donationId: string,
  donorUid?: string,
): Promise<Donation | null> {
  const result = await db.execute({
    sql: `${DONATION_SELECT} WHERE d.id = ?${donorUid === undefined ? '' : ' AND d.donor_uid = ?'}`,
    args: donorUid === undefined ? [donationId] : [donationId, donorUid],
  });
  return result.rows[0] ? donationFromRow(result.rows[0] as Record<string, unknown>) : null;
}

export async function readDonationByIdempotencyKey(
  db: DonationDb,
  donorUid: string,
  idempotencyKey: string,
): Promise<Donation | null> {
  const result = await db.execute({
    sql: `${DONATION_SELECT} WHERE d.donor_uid = ? AND d.idempotency_key = ?`,
    args: [donorUid, idempotencyKey],
  });
  return result.rows[0] ? donationFromRow(result.rows[0] as Record<string, unknown>) : null;
}

export async function countOpenDonations(db: DonationDb, donorUid: string): Promise<number> {
  const result = await db.execute({
    sql: `SELECT COUNT(*) AS total FROM donations
          WHERE donor_uid = ? AND status IN ('awaiting_transfer', 'submitted')`,
    args: [donorUid],
  });
  return numberValue(result.rows[0]?.total);
}

export type CreateDonationInput = {
  donorUid: string;
  donorRole: DonorRole;
  causeId: string;
  amountCents: number;
  idempotencyKey: string;
};

export async function createDonation(db: DonationDb, input: CreateDonationInput): Promise<DonationResult> {
  const existing = await readDonationByIdempotencyKey(db, input.donorUid, input.idempotencyKey);
  if (existing) return { ok: true, donation: existing, created: false };

  const cause = await readCause(db, input.causeId);
  if (!cause) return { ok: false, status: 404, error: 'That support option is not available.' };
  if (!Number.isInteger(input.amountCents) || input.amountCents < cause.minAmountCents) {
    return { ok: false, status: 400, error: `Choose at least S$${(cause.minAmountCents / 100).toFixed(0)}.` };
  }
  if (input.amountCents > cause.maxAmountCents || input.amountCents > MAX_AMOUNT_CENTS) {
    return { ok: false, status: 400, error: `Choose no more than S$${(Math.min(cause.maxAmountCents, MAX_AMOUNT_CENTS) / 100).toFixed(0)}.` };
  }
  if ((await countOpenDonations(db, input.donorUid)) >= MAX_OPEN_DONATIONS) {
    return {
      ok: false,
      status: 429,
      error: 'You already have five donations waiting. Finish or cancel one before starting another.',
    };
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const donationId = crypto.randomUUID();
    const reference = makeReference();
    try {
      await db.batch([
        {
          sql: `INSERT INTO donations
                (id, reference, cause_id, donor_uid, amount_cents, currency, status, idempotency_key)
                VALUES (?, ?, ?, ?, ?, ?, 'awaiting_transfer', ?)`,
          args: [donationId, reference, cause.id, input.donorUid, input.amountCents, DONATION_CURRENCY, input.idempotencyKey],
        },
        eventStatement({
          donationId,
          action: 'created',
          fromStatus: null,
          toStatus: 'awaiting_transfer',
          actorUid: input.donorUid,
          actorRole: input.donorRole,
        }),
      ], 'write');
      const donation = await readDonation(db, donationId, input.donorUid);
      if (donation) return { ok: true, donation, created: true };
      return { ok: false, status: 500, error: 'The donation could not be saved.' };
    } catch (cause_) {
      // A unique clash is either the same browser submission arriving twice or a
      // reference collision. Only the first is a real duplicate.
      const duplicate = await readDonationByIdempotencyKey(db, input.donorUid, input.idempotencyKey);
      if (duplicate) return { ok: true, donation: duplicate, created: false };
      if (attempt === 2) {
        throw cause_ instanceof Error ? cause_ : new Error('The donation could not be saved.');
      }
    }
  }
  return { ok: false, status: 500, error: 'The donation could not be saved.' };
}

async function transition(
  db: DonationDb,
  input: {
    donationId: string;
    donorUid?: string;
    allowedFrom: readonly DonationStatus[];
    toStatus: DonationStatus;
    action: DonationAction;
    actorUid: string;
    actorRole: string;
    detail?: string | null;
    extraSet?: string;
    extraArgs?: InValue[];
  },
): Promise<DonationResult> {
  const placeholders = input.allowedFrom.map(() => '?').join(', ');
  const donorFilter = input.donorUid === undefined ? '' : ' AND donor_uid = ?';
  const updateArgs: InValue[] = [
    input.toStatus,
    ...(input.extraArgs ?? []),
    input.donationId,
    ...(input.donorUid === undefined ? [] : [input.donorUid]),
    ...input.allowedFrom,
  ];
  const results = await db.batch([
    {
      sql: `UPDATE donations SET status = ?, updated_at = datetime('now')${input.extraSet ?? ''}
            WHERE id = ?${donorFilter} AND status IN (${placeholders})`,
      args: updateArgs,
    },
    eventStatement({
      donationId: input.donationId,
      action: input.action,
      fromStatus: input.allowedFrom.length === 1 ? input.allowedFrom[0]! : null,
      toStatus: input.toStatus,
      actorUid: input.actorUid,
      actorRole: input.actorRole,
      detail: input.detail ?? null,
    }),
  ], 'write');

  const changed = numberValue(results[0]?.rowsAffected);
  const donation = await readDonation(db, input.donationId, input.donorUid);
  if (changed === 0) {
    if (!donation) return { ok: false, status: 404, error: 'Donation not found.' };
    return { ok: false, status: 409, error: `This donation is already ${statusWord(donation.status)}.` };
  }
  if (!donation) return { ok: false, status: 500, error: 'The donation could not be read.' };
  return { ok: true, donation };
}

export function statusWord(status: DonationStatus): string {
  switch (status) {
    case 'awaiting_transfer': return 'waiting for the transfer';
    case 'submitted': return 'waiting for MEDHORA to check the transfer';
    case 'verified': return 'received';
    case 'failed': return 'not matched to a transfer';
    case 'cancelled': return 'cancelled';
    case 'refunded': return 'refunded';
    default: return 'closed';
  }
}

export async function submitDonation(
  db: DonationDb,
  donorUid: string,
  donationId: string,
  transferReference: string | null,
): Promise<DonationResult> {
  return transition(db, {
    donationId,
    donorUid,
    allowedFrom: ['awaiting_transfer'],
    toStatus: 'submitted',
    action: 'submitted',
    actorUid: donorUid,
    actorRole: 'donor',
    detail: transferReference,
    extraSet: ', submitted_at = datetime(\'now\'), transfer_reference = ?',
    extraArgs: [transferReference],
  });
}

export async function cancelDonation(db: DonationDb, donorUid: string, donationId: string): Promise<DonationResult> {
  return transition(db, {
    donationId,
    donorUid,
    allowedFrom: ['awaiting_transfer'],
    toStatus: 'cancelled',
    action: 'cancelled',
    actorUid: donorUid,
    actorRole: 'donor',
    extraSet: ', closed_at = datetime(\'now\')',
  });
}

export async function listDonationsForDonor(db: DonationDb, donorUid: string, limit = 25): Promise<Donation[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 25, 1), 50);
  const result = await db.execute({
    sql: `${DONATION_SELECT} WHERE d.donor_uid = ? ORDER BY d.created_at DESC, d.reference DESC LIMIT ?`,
    args: [donorUid, safeLimit],
  });
  return result.rows.map((row) => donationFromRow(row as Record<string, unknown>));
}

export async function readDonorTotals(db: DonationDb, donorUid: string): Promise<DonorTotals> {
  const result = await db.execute({
    sql: `SELECT
      SUM(CASE WHEN status = 'verified' THEN amount_cents ELSE 0 END) AS verified_cents,
      SUM(CASE WHEN status = 'verified' THEN 1 ELSE 0 END) AS verified_count,
      SUM(CASE WHEN status IN ('awaiting_transfer', 'submitted') THEN amount_cents ELSE 0 END) AS pending_cents,
      SUM(CASE WHEN status IN ('awaiting_transfer', 'submitted') THEN 1 ELSE 0 END) AS pending_count
      FROM donations WHERE donor_uid = ?`,
    args: [donorUid],
  });
  const row = (result.rows[0] ?? {}) as Record<string, unknown>;
  return {
    verifiedCents: numberValue(row.verified_cents),
    verifiedCount: numberValue(row.verified_count),
    pendingCents: numberValue(row.pending_cents),
    pendingCount: numberValue(row.pending_count),
  };
}
