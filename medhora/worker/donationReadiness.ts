import type { Client } from '@libsql/client/web';
import { readDonationConfig, type DonationEnv } from './donationRoutes';

// Answers one question for the owner: if donations were switched on right now,
// would the function actually work? It reuses `readDonationConfig`, so it can
// never disagree with what the Worker will do.

export type ReadinessState = 'ok' | 'warn' | 'fail';

export type ReadinessCheck = {
  id: 'live-switch' | 'payee-number' | 'payee-name' | 'schema' | 'causes' | 'open-transfers';
  state: ReadinessState;
  title: string;
  detail: string;
};

export type ReadinessReport = {
  ready: boolean;
  checks: ReadinessCheck[];
  nextSteps: string[];
};

type ReadinessDb = Pick<Client, 'execute'>;

export type ReadinessInput = {
  env: DonationEnv;
  db?: ReadinessDb | null;
};

// Enough to recognise the right number, not enough to use it.
export function maskPaynowNumber(number: string): string {
  const trimmed = number.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 8) return '••••';
  return `${trimmed.slice(0, 3)}••••${digits.slice(-2)}`;
}

async function countRows(db: ReadinessDb, sql: string): Promise<number> {
  const result = await db.execute(sql);
  const row = result.rows[0] as unknown as Record<string, unknown> | undefined;
  const value = row ? Object.values(row)[0] : 0;
  return typeof value === 'number' ? value : Number(value ?? 0);
}

async function checkSchema(db: ReadinessDb): Promise<ReadinessCheck> {
  const expected = ['donation_causes', 'donations', 'donation_events'];
  const result = await db.execute({
    sql: `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('donation_causes','donations','donation_events')`,
    args: [],
  });
  const found = new Set(
    result.rows.map((row) => String((row as unknown as Record<string, unknown>).name ?? '')),
  );
  const missing = expected.filter((name) => !found.has(name));
  return missing.length === 0
    ? {
      id: 'schema',
      state: 'ok',
      title: 'Donation tables',
      detail: 'donation_causes, donations and donation_events are all present.',
    }
    : {
      id: 'schema',
      state: 'fail',
      title: 'Donation tables',
      detail: `Missing ${missing.join(', ')}. Migration 0019_donations.sql has not been applied to this database.`,
    };
}

async function checkCauses(db: ReadinessDb): Promise<ReadinessCheck> {
  const active = await countRows(
    db,
    'SELECT COUNT(*) FROM donation_causes WHERE is_active = 1',
  );
  return active > 0
    ? {
      id: 'causes',
      state: 'ok',
      title: 'Funding causes',
      detail: `${active} cause${active === 1 ? '' : 's'} a donor can choose.`,
    }
    : {
      id: 'causes',
      state: 'fail',
      title: 'Funding causes',
      detail: 'No active cause. A donor would see an empty list, so there is nothing to support.',
    };
}

async function checkOpenTransfers(db: ReadinessDb): Promise<ReadinessCheck> {
  const open = await countRows(
    db,
    "SELECT COUNT(*) FROM donations WHERE status IN ('awaiting_transfer', 'submitted')",
  );
  return open === 0
    ? {
      id: 'open-transfers',
      state: 'ok',
      title: 'Transfers waiting for a person',
      detail: 'Nothing is waiting to be checked.',
    }
    : {
      id: 'open-transfers',
      state: 'warn',
      title: 'Transfers waiting for a person',
      detail: `${open} donation${open === 1 ? '' : 's'} still waiting. Check the Medhora account and mark ${
        open === 1 ? 'it' : 'them'
      } in /admin/donations.`,
    };
}

export async function readDonationReadiness(input: ReadinessInput): Promise<ReadinessReport> {
  const config = readDonationConfig(input.env);
  const checks: ReadinessCheck[] = [];

  checks.push(
    input.env.DONATIONS_LIVE === '1'
      ? {
        id: 'live-switch',
        state: 'ok',
        title: 'Live switch',
        detail: 'DONATIONS_LIVE is 1.',
      }
      : {
        id: 'live-switch',
        state: 'fail',
        title: 'Live switch',
        detail: 'DONATIONS_LIVE is not 1, so every donation attempt is refused and no page shows a payee.',
      },
  );

  checks.push(
    config.paynowNumber
      ? {
        id: 'payee-number',
        state: 'ok',
        title: 'PayNow number',
        detail: `Configured as ${maskPaynowNumber(config.paynowNumber)}.`,
      }
      : {
        id: 'payee-number',
        state: 'fail',
        title: 'PayNow number',
        detail: 'No usable DONATION_PAYNOW_NUMBER. Without it donations stay shut even when the switch is on.',
      },
  );

  checks.push(
    config.paynowName
      ? {
        id: 'payee-name',
        state: 'ok',
        title: 'PayNow name',
        detail: `Donors will see "${config.paynowName}" next to the number.`,
      }
      : {
        id: 'payee-name',
        state: 'warn',
        title: 'PayNow name',
        detail: 'DONATION_PAYNOW_NAME is empty, so donors see the number alone and may not recognise the payee.',
      },
  );

  if (input.db) {
    checks.push(await checkSchema(input.db));
    const schemaOk = checks[checks.length - 1]!.state === 'ok';
    if (schemaOk) {
      checks.push(await checkCauses(input.db));
      checks.push(await checkOpenTransfers(input.db));
    }
  } else {
    checks.push({
      id: 'schema',
      state: 'warn',
      title: 'Donation tables',
      detail: 'Not checked: set TURSO_DATABASE_URL (and TURSO_AUTH_TOKEN for Turso) to include the database.',
    });
  }

  const ready = checks.every((check) => check.state !== 'fail');
  const nextSteps: string[] = [];
  for (const check of checks) {
    if (check.state === 'fail' && check.id === 'live-switch') {
      nextSteps.push('cd medhora && npx wrangler secret put DONATIONS_LIVE   # value: 1');
    }
    if (check.state === 'fail' && check.id === 'payee-number') {
      nextSteps.push('cd medhora && npx wrangler secret put DONATION_PAYNOW_NUMBER   # the payee number, with country code');
    }
    if (check.state === 'warn' && check.id === 'payee-name') {
      nextSteps.push('cd medhora && npx wrangler secret put DONATION_PAYNOW_NAME   # the name shown beside the number');
    }
    if (check.state === 'fail' && check.id === 'schema') {
      nextSteps.push('cd medhora && npm run db:migrate   # applies 0019_donations.sql under the release backup guard');
    }
    if (check.state === 'fail' && check.id === 'causes') {
      nextSteps.push('Add or re-enable a cause in donation_causes; the three seeded causes cover hosting, questions and videos.');
    }
  }
  if (ready && nextSteps.length === 0) {
    nextSteps.push('Nothing to change. An administrator still checks each transfer in /admin/donations.');
  }

  return { ready, checks, nextSteps };
}
