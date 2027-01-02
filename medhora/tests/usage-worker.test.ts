import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient, type Client } from '@libsql/client';
import { percentOf, PROVIDER_QUOTAS, readLimits, weekWindow, weeklyUsageReport } from '../worker/usage';

// TASK-084. The weekly usage watch runs against a real libsql database, so the
// week window, the counting and the budget columns are the code the Worker runs.

let dir = '';
let db: Client;

const NOW = new Date('2027-01-06T09:00:00.000Z'); // a Wednesday
const THIS_WEEK = '2027-01-05 10:00:00';
const LAST_WEEK = '2026-12-29 10:00:00';

async function schema() {
  await db.batch([
    `CREATE TABLE practice_attempts (id TEXT PRIMARY KEY, uid TEXT, created_at TEXT NOT NULL)`,
    `CREATE TABLE practice_questions (attempt_id TEXT PRIMARY KEY, uid TEXT, created_at TEXT)`,
    `CREATE TABLE tutor_hint_calls (caller_key TEXT, called_at TEXT)`,
    `CREATE TABLE story_progress (uid TEXT, story_id TEXT, updated_at TEXT NOT NULL)`,
    `CREATE TABLE chill_completions (id TEXT PRIMARY KEY, uid TEXT, completed_at TEXT NOT NULL)`,
    `CREATE TABLE pet_care_log (id TEXT PRIMARY KEY, uid TEXT, created_at TEXT NOT NULL)`,
    `CREATE TABLE points_ledger (id TEXT PRIMARY KEY, uid TEXT, created_at TEXT NOT NULL)`,
    `CREATE TABLE student_doubts (id TEXT PRIMARY KEY, uid TEXT, created_at TEXT NOT NULL)`,
    `CREATE TABLE usage_limits (counter TEXT PRIMARY KEY, weekly_limit INTEGER, updated_at TEXT)`,
  ], 'write');
  await db.execute(`INSERT INTO usage_limits (counter, weekly_limit, updated_at) VALUES
    ('practice_answers', 10, '2026-12-01 00:00:00'),
    ('generated_questions', NULL, '2026-12-01 00:00:00'),
    ('tutor_hints', 100, '2026-12-01 00:00:00')`);
}

async function attempts(count: number, at: string) {
  for (let index = 0; index < count; index += 1) {
    await db.execute({ sql: `INSERT INTO practice_attempts (id, uid, created_at) VALUES (?, 'student-1', ?)`, args: [`a-${at}-${index}`, at] });
  }
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-usage-'));
  db = createClient({ url: `file:${join(dir, 'usage.db')}` });
  await schema();
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('the week window', () => {
  it('starts on Monday and runs seven days, in UTC', () => {
    const week = weekWindow(NOW);
    expect(week.start).toBe('2027-01-04T00:00:00.000Z');
    expect(week.end).toBe('2027-01-11T00:00:00.000Z');
  });

  it('keeps a Sunday inside the week that began six days earlier', () => {
    const week = weekWindow(new Date('2027-01-10T23:59:00.000Z'));
    expect(week.start).toBe('2027-01-04T00:00:00.000Z');
  });

  it('turns a count into a percentage, and refuses to divide by nothing', () => {
    expect(percentOf(5, 10)).toBe(50);
    expect(percentOf(12, 10)).toBe(120);
    expect(percentOf(5, null)).toBeNull();
    expect(percentOf(5, 0)).toBeNull();
  });
});

describe('the weekly report', () => {
  it('counts only what happened inside the week', async () => {
    await attempts(3, THIS_WEEK);
    await attempts(2, LAST_WEEK);
    const report = await weeklyUsageReport(db, NOW);
    const line = report.lines.find((entry) => entry.counter === 'practice_answers');
    expect(line?.used).toBe(3);
    expect(line?.limit).toBe(10);
    expect(line?.percent).toBe(30);
  });

  it('reads a budget the administrator set, and leaves an unset one as a trend', async () => {
    const limits = await readLimits(db);
    expect(limits.get('practice_answers')).toBe(10);
    expect(limits.get('generated_questions')).toBeNull();
    const report = await weeklyUsageReport(db, NOW);
    const trend = report.lines.find((entry) => entry.counter === 'generated_questions');
    expect(trend?.limit).toBeNull();
    expect(trend?.percent).toBeNull();
    expect(trend?.note).toMatch(/trend only/);
  });

  it('counts rows written by the application with ISO timestamps too', async () => {
    await db.execute({ sql: `INSERT INTO points_ledger (id, uid, created_at) VALUES ('p1', 'student-1', '2027-01-06T08:00:00.000Z')`, args: [] });
    await db.execute({ sql: `INSERT INTO points_ledger (id, uid, created_at) VALUES ('p2', 'student-1', '2026-12-28T08:00:00.000Z')`, args: [] });
    const report = await weeklyUsageReport(db, NOW);
    expect(report.lines.find((entry) => entry.counter === 'points_awards')?.used).toBe(1);
  });

  it('lists every counter for a week with no activity, at zero', async () => {
    const report = await weeklyUsageReport(db, NOW);
    expect(report.lines.length).toBeGreaterThanOrEqual(8);
    expect(report.lines.every((line) => line.used === 0)).toBe(true);
  });

  it('reports a counter it cannot read instead of failing the whole report', async () => {
    await db.execute('DROP TABLE student_doubts');
    const report = await weeklyUsageReport(db, NOW);
    const doubts = report.lines.find((entry) => entry.counter === 'doubts');
    expect(doubts?.used).toBeNull();
    expect(doubts?.note).toMatch(/not available/);
  });

  it('sorts the heaviest use first and keeps the provider quotas', async () => {
    await attempts(9, THIS_WEEK);
    await db.execute({ sql: `INSERT INTO tutor_hint_calls (caller_key, called_at) VALUES ('student-1', ?)`, args: [THIS_WEEK] });
    const report = await weeklyUsageReport(db, NOW);
    expect(report.lines[0]?.counter).toBe('practice_answers');
    expect(report.providerQuotas).toEqual(PROVIDER_QUOTAS);
    expect(report.weekStart).toBe('2027-01-04T00:00:00.000Z');
  });

  it('works before the limits table exists, with no percentages', async () => {
    await db.execute('DROP TABLE usage_limits');
    await attempts(4, THIS_WEEK);
    const report = await weeklyUsageReport(db, NOW);
    const line = report.lines.find((entry) => entry.counter === 'practice_answers');
    expect(line?.used).toBe(4);
    expect(line?.percent).toBeNull();
  });
});
