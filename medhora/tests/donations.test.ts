import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker } from '../worker/index';
import type { Env } from '../worker/env';

let activeTestDb: Client;
vi.mock('../worker/db', () => ({
  getDb: () => ({
    execute: (...args: Parameters<Client['execute']>) => activeTestDb.execute(...args),
    batch: (...args: Parameters<Client['batch']>) => activeTestDb.batch(...args),
    close: () => {},
  }),
  dbHealthy: async () => true,
}));

const verifyMock = async (token: string): Promise<string> => {
  const map: Record<string, string> = {
    'guardian-token': 'guardian-1',
    'guardian-two-token': 'guardian-2',
    'student-token': 'student-1',
    'admin-token': 'admin-1',
    'teacher-token': 'teacher-1',
    'reviewer-token': 'reviewer-1',
    'disabled-token': 'disabled-1',
  };
  const uid = map[token];
  if (!uid) throw new Error('Invalid token');
  return uid;
};

const worker = createWorker(verifyMock);

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    ENVIRONMENT: 'test',
    TURSO_DATABASE_URL: 'file:test.db',
    FIREBASE_PROJECT_ID: 'test-project',
    DONATIONS_LIVE: '1',
    DONATION_PAYNOW_NUMBER: '+65 0000 0000',
    DONATION_PAYNOW_NAME: 'MEDHORA',
    ...overrides,
  };
}

async function applyMigrations(db: Client) {
  for (const file of ['0001_users_and_profiles.sql', '0005_medhora_profiles.sql', '0019_donations.sql']) {
    await db.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
  }
}

function request(path: string, token: string | null, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  return new Request(`https://medhora.test${path}`, { ...init, headers });
}

async function createDonation(token: string, body: Record<string, unknown>, env: Env = makeEnv()) {
  return worker.fetch(request('/api/donations', token, { method: 'POST', body: JSON.stringify(body) }), env);
}

async function readJson<T>(response: Response): Promise<T> {
  return await response.json() as T;
}

type DonationBody = {
  id: string;
  reference: string;
  status: string;
  amountCents: number;
  causeId: string;
  causeTitle: string;
  transferReference: string | null;
  verifiedAt: string | null;
};

type CreateBody = { donation: DonationBody; created: boolean; payment: { paynowNumber: string } | null };
type HistoryBody = {
  donations: DonationBody[];
  totals: { verifiedCents: number; verifiedCount: number; pendingCents: number; pendingCount: number };
  payment: { paynowNumber: string } | null;
  canDonate: boolean;
  paymentsEnabled: boolean;
};

describe('MEDHORA donation worker routes', () => {
  let dir: string;
  let db: Client;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'medhora-donations-'));
    db = createClient({ url: `file:${join(dir, 'test.db')}` });
    activeTestDb = db;
    await applyMigrations(db);
    await db.batch([
      { sql: "INSERT INTO users (uid, role, enabled) VALUES ('guardian-1', 'guardian', 1)", args: [] },
      { sql: "INSERT INTO users (uid, role, enabled) VALUES ('guardian-2', 'guardian', 1)", args: [] },
      { sql: "INSERT INTO users (uid, role, enabled) VALUES ('student-1', 'student', 1)", args: [] },
      { sql: "INSERT INTO users (uid, role, enabled) VALUES ('admin-1', 'admin', 1)", args: [] },
      { sql: "INSERT INTO users (uid, role, enabled) VALUES ('reviewer-1', 'reviewer', 1)", args: [] },
      { sql: "INSERT INTO users (uid, role, enabled) VALUES ('disabled-1', 'guardian', 0)", args: [] },
      {
        sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
              VALUES ('student-1', 'student', 'Sample Learner', 10, 4, NULL)`,
        args: [],
      },
      {
        sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
              VALUES ('teacher-1', 'teacher', 'Sample Teacher', 40, 6, 'standard')`,
        args: [],
      },
    ], 'write');
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('refuses the donation list without a signed-in account', async () => {
    const response = await worker.fetch(request('/api/donations/causes', null), makeEnv());
    expect(response.status).toBe(401);
  });

  it('lists the support options for a grown-up account', async () => {
    const response = await worker.fetch(request('/api/donations/causes', 'guardian-token'), makeEnv());
    expect(response.status).toBe(200);
    const body = await readJson<{ causes: { id: string; title: string; minAmountCents: number; suggestedAmounts: number[] }[]; paymentsEnabled: boolean; canDonate: boolean }>(response);
    expect(body.paymentsEnabled).toBe(true);
    expect(body.canDonate).toBe(true);
    expect(body.causes.length).toBeGreaterThanOrEqual(3);
    expect(body.causes.map((cause) => cause.id)).toContain('keep-medhora-free');
    expect(body.causes[0]!.suggestedAmounts.length).toBeGreaterThan(0);
  });

  it('lets a child read what support pays for but never donate', async () => {
    const causes = await worker.fetch(request('/api/donations/causes', 'student-token'), makeEnv());
    const body = await readJson<{ canDonate: boolean; causes: unknown[] }>(causes);
    expect(body.canDonate).toBe(false);
    expect(body.causes.length).toBeGreaterThan(0);

    const attempt = await createDonation('student-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'child-attempt-key',
    });
    expect(attempt.status).toBe(403);
    expect((await readJson<{ code: string }>(attempt)).code).toBe('ADULT_REQUIRED');
    const rows = await db.execute('SELECT COUNT(*) AS total FROM donations');
    expect(Number(rows.rows[0]!.total)).toBe(0);
  });

  it('refuses a teacher, a reviewer and a disabled account', async () => {
    const teacher = await createDonation('teacher-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'teacher-attempt',
    });
    expect(teacher.status).toBe(403);

    const reviewer = await createDonation('reviewer-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'reviewer-attempt',
    });
    expect(reviewer.status).toBe(403);

    const disabled = await createDonation('disabled-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'disabled-attempt',
    });
    expect(disabled.status).toBe(403);
  });

  it('creates a waiting donation with a reference and payment details', async () => {
    const response = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 1000, idempotencyKey: 'key-create-0001',
    });
    expect(response.status).toBe(201);
    const body = await readJson<CreateBody>(response);
    expect(body.created).toBe(true);
    expect(body.donation.status).toBe('awaiting_transfer');
    expect(body.donation.amountCents).toBe(1000);
    expect(body.donation.reference).toMatch(/^MDH-[A-Z2-9]{6}$/);
    expect(body.donation.causeTitle).toBe('Keep Medhora free');
    expect(body.payment?.paynowNumber).toBe('+65 0000 0000');

    const history = await worker.fetch(request('/api/donations/me', 'guardian-token'), makeEnv());
    const historyBody = await readJson<HistoryBody>(history);
    expect(historyBody.donations).toHaveLength(1);
    expect(historyBody.totals.pendingCents).toBe(1000);
    expect(historyBody.totals.verifiedCents).toBe(0);
  });

  it('returns the same donation for a repeated submission instead of a second one', async () => {
    const first = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-repeat-0001',
    });
    const second = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-repeat-0001',
    });
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    const firstBody = await readJson<CreateBody>(first);
    const secondBody = await readJson<CreateBody>(second);
    expect(secondBody.created).toBe(false);
    expect(secondBody.donation.id).toBe(firstBody.donation.id);
    const rows = await db.execute('SELECT COUNT(*) AS total FROM donations');
    expect(Number(rows.rows[0]!.total)).toBe(1);
    const events = await db.execute("SELECT COUNT(*) AS total FROM donation_events WHERE action = 'created'");
    expect(Number(events.rows[0]!.total)).toBe(1);
  });

  it('rejects an amount outside the allowed range and an unknown cause', async () => {
    const tooSmall = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 50, idempotencyKey: 'key-small-0001',
    });
    expect(tooSmall.status).toBe(400);

    const tooLarge = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 1000000, idempotencyKey: 'key-large-0001',
    });
    expect(tooLarge.status).toBe(400);

    const unknown = await createDonation('guardian-token', {
      causeId: 'no-such-cause', amountCents: 500, idempotencyKey: 'key-unknown-01',
    });
    expect(unknown.status).toBe(404);

    const fractional = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500.5, idempotencyKey: 'key-fraction-01',
    });
    expect(fractional.status).toBe(400);
  });

  it('refuses a weak idempotency key', async () => {
    const response = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'short',
    });
    expect(response.status).toBe(400);
  });

  it('keeps one donor out of another donor record', async () => {
    const created = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-private-001',
    });
    const { donation } = await readJson<CreateBody>(created);

    const otherHistory = await worker.fetch(request('/api/donations/me', 'guardian-two-token'), makeEnv());
    const otherBody = await readJson<HistoryBody>(otherHistory);
    expect(otherBody.donations).toHaveLength(0);

    const cancel = await worker.fetch(
      request(`/api/donations/${donation.id}/cancel`, 'guardian-two-token', { method: 'POST' }),
      makeEnv(),
    );
    expect(cancel.status).toBe(404);

    const submit = await worker.fetch(
      request(`/api/donations/${donation.id}/submitted`, 'guardian-two-token', { method: 'POST', body: '{}' }),
      makeEnv(),
    );
    expect(submit.status).toBe(404);
  });

  it('cancels a waiting donation once and then refuses a second change', async () => {
    const created = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-cancel-0001',
    });
    const { donation } = await readJson<CreateBody>(created);
    const cancel = await worker.fetch(
      request(`/api/donations/${donation.id}/cancel`, 'guardian-token', { method: 'POST' }),
      makeEnv(),
    );
    expect(cancel.status).toBe(200);
    expect((await readJson<{ donation: DonationBody }>(cancel)).donation.status).toBe('cancelled');

    const again = await worker.fetch(
      request(`/api/donations/${donation.id}/cancel`, 'guardian-token', { method: 'POST' }),
      makeEnv(),
    );
    expect(again.status).toBe(409);
  });

  it('records a transfer as sent and stops the donor cancelling it afterwards', async () => {
    const created = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 2500, idempotencyKey: 'key-submit-0001',
    });
    const { donation } = await readJson<CreateBody>(created);
    const sent = await worker.fetch(
      request(`/api/donations/${donation.id}/submitted`, 'guardian-token', {
        method: 'POST', body: JSON.stringify({ transferReference: 'bank ref 8891' }),
      }),
      makeEnv(),
    );
    expect(sent.status).toBe(200);
    const sentBody = await readJson<{ donation: DonationBody }>(sent);
    expect(sentBody.donation.status).toBe('submitted');
    expect(sentBody.donation.transferReference).toBe('bank ref 8891');

    const cancel = await worker.fetch(
      request(`/api/donations/${donation.id}/cancel`, 'guardian-token', { method: 'POST' }),
      makeEnv(),
    );
    expect(cancel.status).toBe(409);
  });

  it('cuts an over-long transfer reference down to 60 characters', async () => {
    const created = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-longref-001',
    });
    const { donation } = await readJson<CreateBody>(created);
    const sent = await worker.fetch(
      request(`/api/donations/${donation.id}/submitted`, 'guardian-token', {
        method: 'POST', body: JSON.stringify({ transferReference: 'x'.repeat(400) }),
      }),
      makeEnv(),
    );
    expect(sent.status).toBe(200);
    const body = await readJson<{ donation: DonationBody }>(sent);
    expect(body.donation.transferReference?.length).toBe(60);
  });

  it('keeps donations switched off until payments are configured', async () => {
    const env = makeEnv({ DONATIONS_LIVE: undefined });
    const causes = await worker.fetch(request('/api/donations/causes', 'guardian-token'), env);
    const causesBody = await readJson<{ paymentsEnabled: boolean }>(causes);
    expect(causesBody.paymentsEnabled).toBe(false);

    const attempt = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-offline-0001',
    }, env);
    expect(attempt.status).toBe(409);
    expect((await readJson<{ code: string }>(attempt)).code).toBe('PAYMENTS_DISABLED');
  });

  it('stops a donor opening more than five donations at once', async () => {
    for (let index = 1; index <= 5; index += 1) {
      const response = await createDonation('guardian-token', {
        causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: `key-cap-000${index}`,
      });
      expect(response.status).toBe(201);
    }
    const sixth = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-cap-0006',
    });
    expect(sixth.status).toBe(429);
  });

  it('keeps the administrator list away from other roles', async () => {
    const response = await worker.fetch(request('/api/admin/donations', 'guardian-token'), makeEnv());
    expect(response.status).toBe(403);
  });

  it('tells an administrator whether donations are live and the number is set', async () => {
    const live = await worker.fetch(request('/api/admin/donations', 'admin-token'), makeEnv());
    const liveBody = await readJson<{ payment: Record<string, unknown> }>(live);
    expect(liveBody.payment).toEqual({
      paymentsEnabled: true,
      paynowConfigured: true,
      paynowNumber: '+65 0000 0000',
      paynowName: 'MEDHORA',
    });

    const off = await worker.fetch(
      request('/api/admin/donations', 'admin-token'),
      makeEnv({ DONATIONS_LIVE: undefined, DONATION_PAYNOW_NUMBER: undefined, DONATION_PAYNOW_NAME: undefined }),
    );
    const offBody = await readJson<{ payment: Record<string, unknown> }>(off);
    expect(offBody.payment).toEqual({
      paymentsEnabled: false,
      paynowConfigured: false,
      paynowNumber: null,
      paynowName: null,
    });
  });

  it('never shows the payment status to a child account', async () => {
    const response = await worker.fetch(request('/api/admin/donations', 'student-token'), makeEnv());
    expect(response.status).toBe(403);
    const causes = await worker.fetch(request('/api/donations/causes', 'student-token'), makeEnv());
    const body = await readJson<{ canDonate: boolean; paymentsEnabled: boolean }>(causes);
    expect(body.canDonate).toBe(false);
    expect(JSON.stringify(body)).not.toContain('+65 0000 0000');
  });

  it('lets an administrator confirm a transfer and keeps the totals right', async () => {
    const created = await createDonation('guardian-token', {
      causeId: 'more-practice-questions', amountCents: 1000, idempotencyKey: 'key-admin-0001',
    });
    const { donation } = await readJson<CreateBody>(created);

    const list = await worker.fetch(request('/api/admin/donations', 'admin-token'), makeEnv());
    expect(list.status).toBe(200);
    const listBody = await readJson<{ donations: (DonationBody & { donorUid: string })[]; totals: { verifiedCents: number } }>(list);
    expect(listBody.donations).toHaveLength(1);
    expect(listBody.donations[0]!.donorUid).toBe('guardian-1');
    expect(listBody.totals.verifiedCents).toBe(0);

    const verify = await worker.fetch(
      request(`/api/admin/donations/${donation.id}/verify`, 'admin-token', {
        method: 'POST', body: JSON.stringify({ note: 'Seen in the bank statement' }),
      }),
      makeEnv(),
    );
    expect(verify.status).toBe(200);
    const verified = await readJson<{ donation: DonationBody }>(verify);
    expect(verified.donation.status).toBe('verified');
    expect(verified.donation.verifiedAt).toBeTruthy();

    const history = await worker.fetch(request('/api/donations/me', 'guardian-token'), makeEnv());
    const historyBody = await readJson<HistoryBody>(history);
    expect(historyBody.totals.verifiedCents).toBe(1000);
    expect(historyBody.totals.verifiedCount).toBe(1);
    expect(historyBody.totals.pendingCents).toBe(0);

    const again = await worker.fetch(
      request(`/api/admin/donations/${donation.id}/verify`, 'admin-token', { method: 'POST', body: '{}' }),
      makeEnv(),
    );
    expect(again.status).toBe(409);

    const detail = await worker.fetch(request(`/api/admin/donations/${donation.id}`, 'admin-token'), makeEnv());
    const detailBody = await readJson<{ events: { action: string; actorRole: string }[] }>(detail);
    expect(detailBody.events.map((event) => event.action)).toEqual(['created', 'verified']);
    expect(detailBody.events[1]!.actorRole).toBe('admin');
  });

  it('needs a reason before an administrator marks a donation as not matched', async () => {
    const created = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-reject-0001',
    });
    const { donation } = await readJson<CreateBody>(created);

    const withoutNote = await worker.fetch(
      request(`/api/admin/donations/${donation.id}/reject`, 'admin-token', { method: 'POST', body: '{}' }),
      makeEnv(),
    );
    expect(withoutNote.status).toBe(400);

    const withNote = await worker.fetch(
      request(`/api/admin/donations/${donation.id}/reject`, 'admin-token', {
        method: 'POST', body: JSON.stringify({ note: 'No transfer found' }),
      }),
      makeEnv(),
    );
    expect(withNote.status).toBe(200);
    expect((await readJson<{ donation: DonationBody }>(withNote)).donation.status).toBe('failed');

    const history = await worker.fetch(request('/api/donations/me', 'guardian-token'), makeEnv());
    const historyBody = await readJson<HistoryBody>(history);
    expect(historyBody.totals.verifiedCents).toBe(0);
    expect(historyBody.totals.pendingCents).toBe(0);
  });

  it('only refunds a donation that was received', async () => {
    const created = await createDonation('guardian-token', {
      causeId: 'keep-medhora-free', amountCents: 500, idempotencyKey: 'key-refund-0001',
    });
    const { donation } = await readJson<CreateBody>(created);

    const early = await worker.fetch(
      request(`/api/admin/donations/${donation.id}/refund`, 'admin-token', { method: 'POST', body: '{}' }),
      makeEnv(),
    );
    expect(early.status).toBe(409);

    await worker.fetch(
      request(`/api/admin/donations/${donation.id}/verify`, 'admin-token', { method: 'POST', body: '{}' }),
      makeEnv(),
    );
    const refund = await worker.fetch(
      request(`/api/admin/donations/${donation.id}/refund`, 'admin-token', {
        method: 'POST', body: JSON.stringify({ note: 'Returned by bank transfer' }),
      }),
      makeEnv(),
    );
    expect(refund.status).toBe(200);
    expect((await readJson<{ donation: DonationBody }>(refund)).donation.status).toBe('refunded');

    const totals = await worker.fetch(request('/api/admin/donations', 'admin-token'), makeEnv());
    const totalsBody = await readJson<{ totals: { verifiedCents: number; refundedCents: number } }>(totals);
    expect(totalsBody.totals.verifiedCents).toBe(0);
    expect(totalsBody.totals.refundedCents).toBe(500);
  });
});
