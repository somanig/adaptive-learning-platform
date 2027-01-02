import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker } from '../worker/index';
import type { Env } from '../worker/env';

let db: Client;
const dir = mkdtempSync(join(tmpdir(), 'donation-e2e-'));
vi.mock('../worker/db', () => ({
  getDb: () => ({
    execute: (...args: Parameters<Client['execute']>) => db.execute(...args),
    batch: (...args: Parameters<Client['batch']>) => db.batch(...args),
    close: () => {},
  }),
  dbHealthy: async () => true,
}));

// One test that walks the whole grown-up donation path in order, so the pieces
// that the other donation tests cover separately are also seen working together.
const worker = createWorker(async (token: string) => token);

function env(overrides: Partial<Env> = {}): Env {
  return {
    ENVIRONMENT: 'test',
    TURSO_DATABASE_URL: 'file:e2e.db',
    FIREBASE_PROJECT_ID: 'test-project',
    DONATIONS_LIVE: '1',
    DONATION_PAYNOW_NUMBER: '+65 6000 0118',
    DONATION_PAYNOW_NAME: 'MEDHORA',
    ...overrides,
  } as Env;
}

function req(path: string, token: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  return new Request(`https://medhora.test${path}`, { ...init, headers });
}

beforeEach(async () => {
  db = createClient({ url: `file:${join(dir, `e2e-${Math.random().toString(36).slice(2)}.db`)}` });
  for (const file of ['0001_users_and_profiles.sql', '0005_medhora_profiles.sql', '0019_donations.sql']) {
    await db.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
  }
  await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES ('parent-1','parent',1)`, args: [] });
  await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES ('admin-1','admin',1)`, args: [] });
  await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES ('parent-2','parent',1)`, args: [] });
  await db.execute({ sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level) VALUES ('student-1','student','Synthetic Student',10,4)`, args: [] });
});

describe('donation workflow, end to end', () => {
  it('walks a grown-up donor through every step and keeps the records right', async () => {
    // Browse the causes.
    const causesRes = await worker.fetch(req('/api/donations/causes', 'parent-1'), env());
    const causes = await causesRes.json() as { causes: { id: string; minAmountCents: number; suggestedAmounts: number[] }[]; paymentsEnabled: boolean; canDonate: boolean };
    expect(causesRes.status).toBe(200);
    expect(causes.paymentsEnabled).toBe(true);
    expect(causes.canDonate).toBe(true);
    expect(causes.causes.length).toBeGreaterThan(0);
    const cause = causes.causes[0]!;

    // Confirm: one record, one reference, no money marked paid.
    const createRes = await worker.fetch(req('/api/donations', 'parent-1', {
      method: 'POST',
      body: JSON.stringify({ causeId: cause.id, amountCents: cause.suggestedAmounts[0] ?? cause.minAmountCents, idempotencyKey: 'e2e-key-0001' }),
    }), env());
    expect(createRes.status).toBe(201);
    const created = await createRes.json() as { donation: { id: string; reference: string; status: string; amountCents: number }; payment: { paynowNumber: string } };
    expect(created.donation.status).toBe('awaiting_transfer');
    expect(created.donation.reference).toMatch(/^MDH-/);
    expect(created.payment.paynowNumber).toBe('+65 6000 0118');

    // A duplicate submit is one record.
    const dupRes = await worker.fetch(req('/api/donations', 'parent-1', {
      method: 'POST',
      body: JSON.stringify({ causeId: cause.id, amountCents: created.donation.amountCents, idempotencyKey: 'e2e-key-0001' }),
    }), env());
    const dup = await dupRes.json() as { created: boolean; donation: { id: string } };
    expect(dupRes.status).toBe(200);
    expect(dup.created).toBe(false);
    expect(dup.donation.id).toBe(created.donation.id);

    // The donor says the transfer was sent.
    const sentRes = await worker.fetch(req(`/api/donations/${created.donation.id}/submitted`, 'parent-1', {
      method: 'POST', body: JSON.stringify({ transferReference: 'last 4: 0118' }),
    }), env());
    expect(sentRes.status).toBe(200);
    expect((await sentRes.json() as { donation: { status: string } }).donation.status).toBe('submitted');

    // History shows pending, not received.
    const mineRes = await worker.fetch(req('/api/donations/me', 'parent-1'), env());
    const mine = await mineRes.json() as { totals: { verifiedCents: number; pendingCents: number } };
    expect(mine.totals.verifiedCents).toBe(0);
    expect(mine.totals.pendingCents).toBe(created.donation.amountCents);

    // A child cannot donate, and never sees the number.
    const childRes = await worker.fetch(req('/api/donations', 'student-1', {
      method: 'POST', body: JSON.stringify({ causeId: cause.id, amountCents: cause.minAmountCents, idempotencyKey: 'e2e-key-child1' }),
    }), env());
    expect(childRes.status).toBe(403);
    const childHistory = await worker.fetch(req('/api/donations/me', 'student-1'), env());
    expect((await childHistory.json() as { payment: unknown }).payment).toBeNull();

    // Another grown-up cannot touch it.
    const otherRes = await worker.fetch(req(`/api/donations/${created.donation.id}/cancel`, 'parent-2', { method: 'POST' }), env());
    expect(otherRes.status).toBe(404);

    // An administrator checks the transfer.
    const adminList = await worker.fetch(req('/api/admin/donations', 'admin-1'), env());
    const adminBody = await adminList.json() as { donations: unknown[]; payment: { paymentsEnabled: boolean } };
    expect(adminBody.donations).toHaveLength(1);
    expect(adminBody.payment.paymentsEnabled).toBe(true);
    const verifyRes = await worker.fetch(req(`/api/admin/donations/${created.donation.id}/verify`, 'admin-1', {
      method: 'POST', body: JSON.stringify({ note: 'Seen in the bank account' }),
    }), env());
    expect(verifyRes.status).toBe(200);

    // Now, and only now, the donor total is money received.
    const afterRes = await worker.fetch(req('/api/donations/me', 'parent-1'), env());
    const after = await afterRes.json() as { totals: { verifiedCents: number; verifiedCount: number; pendingCents: number }; donations: { status: string }[] };
    expect(after.totals.verifiedCents).toBe(created.donation.amountCents);
    expect(after.totals.verifiedCount).toBe(1);
    expect(after.totals.pendingCents).toBe(0);
    expect(after.donations[0]!.status).toBe('verified');

    // The donor cannot mark their own donation paid.
    const donorVerify = await worker.fetch(req(`/api/admin/donations/${created.donation.id}/verify`, 'parent-1', { method: 'POST' }), env());
    expect(donorVerify.status).toBe(403);
  });
});
