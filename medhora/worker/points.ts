import type { Client } from '@libsql/client/web';
import { practicePointsFor, type PointsSource } from '../shared/world';

export type WorldDb = Pick<Client, 'execute' | 'batch'>;

export type WalletSnapshot = {
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
};

export type LedgerEntry = {
  id: string;
  direction: 'earn' | 'spend';
  amount: number;
  source: PointsSource;
  description: string;
  createdAt: string;
};

export type AwardResult = { awarded: boolean; amount: number; balance: number };
export type SpendResult =
  | { ok: true; amount: number; balance: number }
  | { ok: false; reason: 'insufficient' | 'duplicate'; balance: number };

const SGT_OFFSET_MS = 8 * 60 * 60 * 1000;
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

/** The Singapore calendar day, used for every daily cap and once-a-day reward. */
export function singaporeDayKey(now: Date = new Date()): string {
  return new Date(now.getTime() + SGT_OFFSET_MS).toISOString().slice(0, 10);
}

export function minutesBetween(fromIso: string, now: Date): number {
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(fromIso)
    ? `${fromIso.replace(' ', 'T')}Z`
    : fromIso;
  const started = Date.parse(normalized);
  if (Number.isNaN(started)) return 0;
  return Math.max(0, Math.floor((now.getTime() - started) / 60000));
}

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

/**
 * Creates the wallet when it is missing and rebuilds it from the ledger, which
 * is the canonical record. Practice answers saved before the wallet existed are
 * copied into the ledger once, so old learners keep the points they earned.
 */
export async function ensureWallet(db: WorldDb, uid: string): Promise<WalletSnapshot> {
  await db.batch([
    {
      sql: 'INSERT OR IGNORE INTO points_wallet (uid, balance, lifetime_earned, lifetime_spent) VALUES (?, 0, 0, 0)',
      args: [uid],
    },
    {
      sql: `INSERT OR IGNORE INTO points_ledger (id, uid, direction, amount, source, source_ref, description, created_at)
            SELECT 'practice:' || p.id, p.uid, 'earn', CASE p.outcome WHEN 'correct' THEN ? ELSE ? END,
                   'practice', p.id, 'Practice answer', p.created_at
            FROM practice_attempts p
            WHERE p.uid = ? AND p.outcome IN ('correct', 'incorrect')`,
      args: [
        practicePointsFor('correct'),
        practicePointsFor('incorrect'),
        uid,
      ],
    },
    {
      sql: `UPDATE points_wallet SET
              balance = (SELECT COALESCE(SUM(CASE direction WHEN 'earn' THEN amount ELSE -amount END), 0)
                         FROM points_ledger WHERE uid = ?),
              lifetime_earned = (SELECT COALESCE(SUM(amount), 0) FROM points_ledger WHERE uid = ? AND direction = 'earn'),
              lifetime_spent = (SELECT COALESCE(SUM(amount), 0) FROM points_ledger WHERE uid = ? AND direction = 'spend'),
              updated_at = datetime('now')
            WHERE uid = ?`,
      args: [uid, uid, uid, uid],
    },
  ], 'write');
  return readWallet(db, uid);
}

export async function readWallet(db: WorldDb, uid: string): Promise<WalletSnapshot> {
  const result = await db.execute({
    sql: 'SELECT balance, lifetime_earned, lifetime_spent FROM points_wallet WHERE uid = ?',
    args: [uid],
  });
  const row = result.rows[0];
  if (!row) return { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 };
  return {
    balance: int(row.balance),
    lifetimeEarned: int(row.lifetime_earned),
    lifetimeSpent: int(row.lifetime_spent),
  };
}

export async function listLedger(db: WorldDb, uid: string, limit = 25): Promise<LedgerEntry[]> {
  const result = await db.execute({
    sql: `SELECT id, direction, amount, source, description, created_at FROM points_ledger
          WHERE uid = ? ORDER BY created_at DESC, id DESC LIMIT ?`,
    args: [uid, Math.min(Math.max(limit, 1), 100)],
  });
  return result.rows.map((row) => ({
    id: String(row.id),
    direction: String(row.direction) === 'spend' ? 'spend' : 'earn',
    amount: int(row.amount),
    source: String(row.source) as PointsSource,
    description: String(row.description),
    createdAt: String(row.created_at),
  }));
}

/**
 * Adds points once. The natural key (uid, source, sourceRef) makes a repeated
 * request, a refresh or a replayed form a no-op, and the ledger row and the
 * wallet update commit together.
 */
export async function awardPoints(
  db: WorldDb,
  uid: string,
  source: PointsSource,
  sourceRef: string,
  amount: number,
  description: string,
): Promise<AwardResult> {
  if (!Number.isInteger(amount) || amount <= 0) return { awarded: false, amount: 0, balance: (await readWallet(db, uid)).balance };
  const id = crypto.randomUUID();
  const results = await db.batch([
    {
      sql: 'INSERT OR IGNORE INTO points_wallet (uid, balance, lifetime_earned, lifetime_spent) VALUES (?, 0, 0, 0)',
      args: [uid],
    },
    {
      sql: `INSERT INTO points_ledger (id, uid, direction, amount, source, source_ref, description)
            SELECT ?, ?, 'earn', ?, ?, ?, ?
            WHERE NOT EXISTS (SELECT 1 FROM points_ledger WHERE uid = ? AND source = ? AND source_ref = ?)`,
      args: [id, uid, amount, source, sourceRef, description, uid, source, sourceRef],
    },
    {
      sql: `UPDATE points_wallet SET balance = balance + ?, lifetime_earned = lifetime_earned + ?, updated_at = datetime('now')
            WHERE uid = ? AND EXISTS (SELECT 1 FROM points_ledger WHERE id = ?)`,
      args: [amount, amount, uid, id],
    },
  ], 'write');
  const inserted = int(results[1]?.rowsAffected) === 1;
  const applied = int(results[2]?.rowsAffected) === 1;
  if (inserted !== applied) await ensureWallet(db, uid);
  const wallet = await readWallet(db, uid);
  return { awarded: inserted && applied, amount: inserted && applied ? amount : 0, balance: wallet.balance };
}

/**
 * Takes points once and never below zero. The balance check, the ledger row and
 * the deduction run in one transaction, so two taps or two devices cannot
 * spend the same points twice.
 */
export async function spendPoints(
  db: WorldDb,
  uid: string,
  source: PointsSource,
  sourceRef: string,
  amount: number,
  description: string,
): Promise<SpendResult> {
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: 'insufficient', balance: (await readWallet(db, uid)).balance };
  const known = await db.execute({ sql: 'SELECT 1 FROM points_wallet WHERE uid = ?', args: [uid] });
  if (!known.rows.length) await ensureWallet(db, uid);
  const id = crypto.randomUUID();
  const results = await db.batch([
    {
      sql: 'INSERT OR IGNORE INTO points_wallet (uid, balance, lifetime_earned, lifetime_spent) VALUES (?, 0, 0, 0)',
      args: [uid],
    },
    {
      sql: `INSERT INTO points_ledger (id, uid, direction, amount, source, source_ref, description)
            SELECT ?, ?, 'spend', ?, ?, ?, ?
            WHERE EXISTS (SELECT 1 FROM points_wallet WHERE uid = ? AND balance >= ?)
              AND NOT EXISTS (SELECT 1 FROM points_ledger WHERE uid = ? AND source = ? AND source_ref = ?)`,
      args: [id, uid, amount, source, sourceRef, description, uid, amount, uid, source, sourceRef],
    },
    {
      sql: `UPDATE points_wallet SET balance = balance - ?, lifetime_spent = lifetime_spent + ?, updated_at = datetime('now')
            WHERE uid = ? AND EXISTS (SELECT 1 FROM points_ledger WHERE id = ?)`,
      args: [amount, amount, uid, id],
    },
  ], 'write');
  const inserted = int(results[1]?.rowsAffected) === 1;
  const applied = int(results[2]?.rowsAffected) === 1;
  if (inserted && applied) return { ok: true, amount, balance: (await readWallet(db, uid)).balance };
  if (inserted !== applied) await ensureWallet(db, uid);
  const existing = await db.execute({
    sql: 'SELECT 1 FROM points_ledger WHERE uid = ? AND source = ? AND source_ref = ?',
    args: [uid, source, sourceRef],
  });
  return {
    ok: false,
    reason: existing.rows.length ? 'duplicate' : 'insufficient',
    balance: (await readWallet(db, uid)).balance,
  };
}

/** How much this learner has earned from one source on a Singapore day. */
export async function earnedToday(db: WorldDb, uid: string, source: PointsSource, day: string): Promise<number> {
  const result = await db.execute({
    sql: `SELECT COALESCE(SUM(amount), 0) AS total FROM points_ledger
          WHERE uid = ? AND source = ? AND direction = 'earn' AND date(created_at, '+8 hours') = ?`,
    args: [uid, source, day],
  });
  return int(result.rows[0]?.total);
}

export async function rewardedCountToday(
  db: WorldDb,
  uid: string,
  source: PointsSource,
  day: string,
  sourceRefPrefix: string,
): Promise<number> {
  const result = await db.execute({
    sql: `SELECT COUNT(*) AS total FROM points_ledger
          WHERE uid = ? AND source = ? AND direction = 'earn'
            AND source_ref LIKE ? AND date(created_at, '+8 hours') = ?`,
    args: [uid, source, `${sourceRefPrefix}%`, day],
  });
  return int(result.rows[0]?.total);
}
