import type { Client } from '@libsql/client/web';
import { jsonResponse } from './points';

// TASK-091. A parent holds one referral code. Another parent redeems it and the
// referral moves pending -> qualified -> rewarded, at most one step per
// promotion pass. A referral qualifies on evidence (the referred parent has a
// child actually linked) and is rewarded on the next pass with one pilot month,
// so a mistaken link cannot pay out before a person has looked at the state.

export type ReferralDb = Pick<Client, 'execute'>;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 7;
const MAX_REFERRALS_PER_PARENT = 20;
const PILOT_MONTHS_PER_REWARD = 1;

export type ReferralState = 'pending' | 'qualified' | 'rewarded';

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeCode(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

function newCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('');
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

async function isParent(db: ReferralDb, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  return result.rows.length > 0 && String(result.rows[0]?.persona) === 'parent';
}

async function ownCode(db: ReferralDb, uid: string): Promise<string | null> {
  const result = await db.execute({ sql: 'SELECT code FROM referral_codes WHERE uid = ?', args: [uid] });
  return result.rows.length ? String(result.rows[0]?.code) : null;
}

function referralSummary(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    state: String(row.state) as ReferralState,
    rewardMonths: int(row.reward_months),
    createdAt: String(row.created_at),
    qualifiedAt: row.qualified_at == null ? null : String(row.qualified_at),
    rewardedAt: row.rewarded_at == null ? null : String(row.rewarded_at),
  };
}

/** A parent's own code is created once and then returned unchanged. */
export async function issueReferralCode(db: ReferralDb, uid: string): Promise<Response> {
  if (!(await isParent(db, uid))) return jsonResponse({ error: 'A parent profile is required.' }, 403);

  const existing = await ownCode(db, uid);
  if (existing) return jsonResponse({ code: existing, created: false });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = newCode();
    const clash = await db.execute({ sql: 'SELECT 1 FROM referral_codes WHERE code = ?', args: [code] });
    if (clash.rows.length) continue;
    try {
      await db.execute({ sql: 'INSERT INTO referral_codes (uid, code) VALUES (?, ?)', args: [uid, code] });
      return jsonResponse({ code, created: true }, 201);
    } catch {
      // A code collision is retried; a repeat call returns the stored code above.
    }
  }
  return jsonResponse({ error: 'Could not issue a referral code. Please try again.' }, 503);
}

export async function redeemReferralCode(db: ReferralDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  if (!(await isParent(db, uid))) return jsonResponse({ error: 'A parent profile is required.' }, 403);

  const code = normalizeCode(text(body.code));
  if (!code) return jsonResponse({ error: 'Enter the referral code you were given.' }, 400);

  if ((await ownCode(db, uid)) === code) {
    return jsonResponse({ error: 'That is your own code. Pass it to another parent.', code: 'OWN_CODE' }, 400);
  }

  const referrer = await db.execute({ sql: 'SELECT uid FROM referral_codes WHERE code = ?', args: [code] });
  if (!referrer.rows.length) return jsonResponse({ error: 'That referral code is not recognised.', code: 'UNKNOWN_CODE' }, 404);
  const referrerUid = String(referrer.rows[0]?.uid);

  const already = await db.execute({ sql: 'SELECT id, state FROM referrals WHERE referred_uid = ?', args: [uid] });
  if (already.rows.length) {
    return jsonResponse({
      error: 'You have already been referred once.',
      code: 'ALREADY_REFERRED',
      referral: referralSummary(already.rows[0]!),
    }, 409);
  }

  const total = await db.execute({
    sql: 'SELECT COUNT(*) AS total FROM referrals WHERE referrer_uid = ?',
    args: [referrerUid],
  });
  if (int(total.rows[0]?.total) >= MAX_REFERRALS_PER_PARENT) {
    return jsonResponse({ error: 'That code has reached its referral limit.', code: 'REFERRER_LIMIT' }, 409);
  }

  const id = crypto.randomUUID();
  await db.execute({
    sql: `INSERT INTO referrals (id, code, referrer_uid, referred_uid, state)
          VALUES (?, ?, ?, ?, 'pending')`,
    args: [id, code, referrerUid, uid],
  });
  return jsonResponse({ referral: { id, state: 'pending', rewardMonths: 0 }, created: true }, 201);
}

export async function readMyReferrals(db: ReferralDb, uid: string): Promise<Response> {
  if (!(await isParent(db, uid))) return jsonResponse({ error: 'A parent profile is required.' }, 403);

  const outbound = await db.execute({
    sql: `SELECT id, state, reward_months, created_at, qualified_at, rewarded_at
          FROM referrals WHERE referrer_uid = ? ORDER BY created_at`,
    args: [uid],
  });
  const inbound = await db.execute({
    sql: `SELECT id, state, reward_months, created_at, qualified_at, rewarded_at
          FROM referrals WHERE referred_uid = ?`,
    args: [uid],
  });

  const referrals = outbound.rows.map((row) => referralSummary(row));
  return jsonResponse({
    code: await ownCode(db, uid),
    referrals,
    inbound: inbound.rows.length ? referralSummary(inbound.rows[0]!) : null,
    counts: {
      pending: referrals.filter((entry) => entry.state === 'pending').length,
      qualified: referrals.filter((entry) => entry.state === 'qualified').length,
      rewarded: referrals.filter((entry) => entry.state === 'rewarded').length,
      monthsGranted: referrals.reduce((total, entry) => total + entry.rewardMonths, 0),
    },
  });
}

/**
 * One promotion pass. Each referral advances at most one state: pending becomes
 * qualified when the referred parent has an active child link, and a referral
 * that was already qualified before this pass becomes rewarded. The two steps
 * are read in that order so a link added today cannot pay out in the same pass.
 */
export async function promoteReferrals(db: ReferralDb): Promise<Response> {
  const qualifiedBefore = await db.execute({
    sql: "SELECT id FROM referrals WHERE state = 'qualified'",
    args: [],
  });

  const pending = await db.execute({
    sql: `SELECT r.id, r.referred_uid FROM referrals r WHERE r.state = 'pending'`,
    args: [],
  });

  let qualified = 0;
  for (const row of pending.rows) {
    const link = await db.execute({
      sql: `SELECT 1 FROM guardian_links WHERE guardian_user_id = ? AND status = 'active' LIMIT 1`,
      args: [String(row.referred_uid)],
    });
    if (!link.rows.length) continue;
    await db.execute({
      sql: `UPDATE referrals SET state = 'qualified', qualified_at = datetime('now')
            WHERE id = ? AND state = 'pending'`,
      args: [String(row.id)],
    });
    qualified += 1;
  }

  let rewarded = 0;
  for (const row of qualifiedBefore.rows) {
    const result = await db.execute({
      sql: `UPDATE referrals SET state = 'rewarded', reward_months = reward_months + ?, rewarded_at = datetime('now')
            WHERE id = ? AND state = 'qualified'`,
      args: [PILOT_MONTHS_PER_REWARD, String(row.id)],
    });
    rewarded += Number(result.rowsAffected ?? 0);
  }

  return jsonResponse({ qualified, rewarded, monthsGranted: rewarded * PILOT_MONTHS_PER_REWARD });
}

export async function handleReferralRoute(
  db: ReferralDb,
  uid: string,
  url: URL,
  request: Request,
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/referrals')) return null;

  const path = url.pathname.slice('/api/referrals'.length) || '/';
  const method = request.method;

  if (path === '/' && method === 'GET') return readMyReferrals(db, uid);
  if (path === '/code' && method === 'POST') return issueReferralCode(db, uid);
  if (path === '/redeem' && method === 'POST') {
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return redeemReferralCode(db, uid, body);
  }
  return jsonResponse({ error: 'Not found.' }, 404);
}
