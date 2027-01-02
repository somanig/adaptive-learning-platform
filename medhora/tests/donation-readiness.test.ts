import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { maskPaynowNumber, readDonationReadiness } from '../worker/donationReadiness';

let db: Client;
let folder: string;

async function applyMigrations(client: Client, files: string[]) {
  for (const file of files) {
    await client.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
  }
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'medhora-readiness-'));
  db = createClient({ url: `file:${join(folder, 'readiness.db')}` });
});

afterEach(() => {
  db.close();
  rmSync(folder, { recursive: true, force: true });
});

const ALL_MIGRATIONS = ['0001_users_and_profiles.sql', '0005_medhora_profiles.sql', '0019_donations.sql'];

const LIVE_ENV = {
  DONATIONS_LIVE: '1',
  DONATION_PAYNOW_NUMBER: '+6590000000',
  DONATION_PAYNOW_NAME: 'MEDHORA',
};

function checkFor(report: Awaited<ReturnType<typeof readDonationReadiness>>, id: string) {
  return report.checks.find((check) => check.id === id);
}

describe('donation readiness', () => {
  it('says ready when the switch, the payee and the migrated database are all in place', async () => {
    await applyMigrations(db, ALL_MIGRATIONS);

    const report = await readDonationReadiness({ env: LIVE_ENV, db });

    expect(report.ready).toBe(true);
    expect(report.checks.map((check) => check.state)).toEqual(['ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
    expect(checkFor(report, 'causes')?.detail).toContain('3 causes');
    expect(report.nextSteps).toEqual(['Nothing to change. An administrator still checks each transfer in /admin/donations.']);
  });

  it('never prints the payee number in full', async () => {
    await applyMigrations(db, ALL_MIGRATIONS);

    const report = await readDonationReadiness({ env: LIVE_ENV, db });
    const payee = checkFor(report, 'payee-number');

    expect(payee?.detail).toContain('+65••••00');
    expect(checkFor(report, 'payee-name')?.detail).toContain('MEDHORA');
    expect(JSON.stringify(report)).not.toContain('6590000000');
  });

  it('fails while the live switch is off, and names the secret to set', async () => {
    await applyMigrations(db, ALL_MIGRATIONS);

    const report = await readDonationReadiness({ env: { ...LIVE_ENV, DONATIONS_LIVE: undefined }, db });

    expect(report.ready).toBe(false);
    expect(checkFor(report, 'live-switch')?.state).toBe('fail');
    expect(report.nextSteps.join('\n')).toContain('DONATIONS_LIVE');
  });

  it('treats a live switch without a payee number as not ready', async () => {
    await applyMigrations(db, ALL_MIGRATIONS);

    const report = await readDonationReadiness({ env: { DONATIONS_LIVE: '1' }, db });

    expect(report.ready).toBe(false);
    expect(checkFor(report, 'payee-number')?.state).toBe('fail');
    expect(report.nextSteps.join('\n')).toContain('DONATION_PAYNOW_NUMBER');
  });

  it('refuses a number too short to be a payee', async () => {
    const report = await readDonationReadiness({ env: { ...LIVE_ENV, DONATION_PAYNOW_NUMBER: '1234' }, db: null });

    expect(checkFor(report, 'payee-number')?.state).toBe('fail');
  });

  it('warns about a missing payee name without blocking', async () => {
    await applyMigrations(db, ALL_MIGRATIONS);

    const report = await readDonationReadiness({ env: { DONATIONS_LIVE: '1', DONATION_PAYNOW_NUMBER: '+6590000000' }, db });

    expect(report.ready).toBe(true);
    expect(checkFor(report, 'payee-name')?.state).toBe('warn');
    expect(report.nextSteps.join('\n')).toContain('DONATION_PAYNOW_NAME');
  });

  it('fails when migration 0019 has not been applied, and says to run it', async () => {
    await applyMigrations(db, ['0001_users_and_profiles.sql', '0005_medhora_profiles.sql']);

    const report = await readDonationReadiness({ env: LIVE_ENV, db });

    expect(report.ready).toBe(false);
    expect(checkFor(report, 'schema')?.state).toBe('fail');
    expect(checkFor(report, 'schema')?.detail).toContain('0019_donations.sql');
    expect(report.nextSteps.join('\n')).toContain('npm run db:migrate');
  });

  it('warns about transfers nobody has checked yet', async () => {
    await applyMigrations(db, ALL_MIGRATIONS);
    await db.execute({
      sql: `INSERT INTO users(uid, role, enabled) VALUES('donor-1', 'guardian', 1)`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO donations(id, donor_uid, cause_id, amount_cents, currency, status, reference, idempotency_key)
            VALUES('donation-1', 'donor-1', 'keep-medhora-free', 1000, 'SGD', 'submitted', 'MDH-ABC123', 'key-12345678')`,
      args: [],
    });

    const report = await readDonationReadiness({ env: LIVE_ENV, db });

    expect(report.ready).toBe(true);
    expect(checkFor(report, 'open-transfers')?.state).toBe('warn');
    expect(checkFor(report, 'open-transfers')?.detail).toContain('1 donation still waiting');
  });

  it('says the database was not checked when there is no connection, and still reports the rest', async () => {
    const report = await readDonationReadiness({ env: LIVE_ENV, db: null });

    expect(report.ready).toBe(true);
    expect(checkFor(report, 'schema')?.state).toBe('warn');
    expect(checkFor(report, 'schema')?.detail).toContain('TURSO_DATABASE_URL');
    expect(checkFor(report, 'causes')).toBeUndefined();
  });

  it('masks a number down to its country code and last two digits', () => {
    expect(maskPaynowNumber('+6583770118')).toBe('+65••••18');
    expect(maskPaynowNumber('6583770118')).toBe('658••••18');
    expect(maskPaynowNumber('123')).toBe('••••');
  });
});
