#!/usr/bin/env vite-node
// Answers, without deploying anything: if donations were switched on now, would
// they work? Run it from `medhora/` with the same environment the Worker uses.
//
//   npm run donations:readiness
//   TURSO_DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… DONATIONS_LIVE=1 \
//     DONATION_PAYNOW_NUMBER=… npm run donations:readiness -- --json
//
// Exit code 0 means every required check passed. 1 means something still has to
// be done before real money can arrive.
import { createClient } from '@libsql/client';
import { readDonationReadiness, type ReadinessReport } from '../worker/donationReadiness';

const MARKS: Record<ReadinessReport['checks'][number]['state'], string> = {
  ok: 'OK  ',
  warn: 'WARN',
  fail: 'FAIL',
};

function printReport(report: ReadinessReport): void {
  console.log('MEDHORA donation readiness\n');
  for (const check of report.checks) {
    console.log(`${MARKS[check.state]}  ${check.title}: ${check.detail}`);
  }
  console.log('');
  if (report.nextSteps.length > 0) {
    console.log('Next steps:');
    for (const step of report.nextSteps) console.log(`  - ${step}`);
    console.log('');
  }
  console.log(
    report.ready
      ? 'Ready: donations can be switched on. Each transfer still needs an administrator to check it.'
      : 'Not ready: donations would be refused or would fail after the switch is turned on.',
  );
}

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
const db = url ? createClient({ url, authToken }) : null;

try {
  const report = await readDonationReadiness({
    env: {
      DONATIONS_LIVE: process.env.DONATIONS_LIVE,
      DONATION_PAYNOW_NUMBER: process.env.DONATION_PAYNOW_NUMBER,
      DONATION_PAYNOW_NAME: process.env.DONATION_PAYNOW_NAME,
    },
    db,
  });

  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else printReport(report);

  process.exitCode = report.ready ? 0 : 1;
} finally {
  db?.close();
}
