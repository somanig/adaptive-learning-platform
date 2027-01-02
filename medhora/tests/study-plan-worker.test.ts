import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient, type Client } from '@libsql/client';
import {
  buildPlanSteps,
  buildStudyPlan,
  latestPlan,
  listFocuses,
  MAX_PLAN_STEPS,
  planOffer,
  savePlan,
} from '../worker/studyPlan';

// TASK-105. Plans run against a real libsql database, so the engine order, the
// focus filter and the stored plan are the code the Worker runs.

const UID = 'firebase-student-plan';
const NOW = new Date('2027-01-06T09:00:00.000Z');

let dir = '';
let db: Client;

async function schema() {
  await db.batch([
    `CREATE TABLE student_profiles (uid TEXT PRIMARY KEY, primary_level INTEGER, maths_pathway TEXT)`,
    `CREATE TABLE curriculum (id TEXT PRIMARY KEY, subject TEXT, level INTEGER, pathway TEXT, content_strand TEXT,
       topic TEXT, objective_code TEXT, objective_text TEXT, is_active INTEGER)`,
    `CREATE TABLE practice_attempts (id TEXT PRIMARY KEY, uid TEXT, curriculum_id TEXT, outcome TEXT, created_at TEXT)`,
    `CREATE TABLE mastery (learner_id TEXT, objective_id TEXT, state TEXT, next_review_at TEXT)`,
    `CREATE TABLE study_plans (id TEXT PRIMARY KEY, uid TEXT, focus_kind TEXT, focus_id TEXT, created_at TEXT, steps_json TEXT)`,
  ], 'write');
  await db.batch([
    `INSERT INTO student_profiles (uid, primary_level, maths_pathway) VALUES ('${UID}', 5, 'standard')`,
    `INSERT INTO curriculum VALUES ('c1', 'maths', 5, 'standard', 'number', 'fractions', 'F1', 'Add fractions', 1)`,
    `INSERT INTO curriculum VALUES ('c2', 'maths', 5, 'standard', 'number', 'fractions', 'F2', 'Subtract fractions', 1)`,
    `INSERT INTO curriculum VALUES ('c3', 'maths', 5, 'standard', 'number', 'decimals', 'D1', 'Add decimals', 1)`,
    `INSERT INTO curriculum VALUES ('c4', 'maths', 5, 'standard', 'number', 'decimals', 'D2', 'Multiply decimals', 1)`,
    `INSERT INTO curriculum VALUES ('c5', 'english', 5, 'standard', 'reading', 'inference', 'R1', 'Infer from text', 1)`,
    `INSERT INTO curriculum VALUES ('c6', 'maths', 4, 'standard', 'number', 'fractions', 'F0', 'Wrong level', 1)`,
  ], 'write');
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-plan-'));
  db = createClient({ url: `file:${join(dir, 'plan.db')}` });
  await schema();
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('the focus list', () => {
  it('offers subjects and topics at the learner level only', async () => {
    const focuses = await listFocuses(db, 5, 'standard');
    const topics = focuses.filter((entry) => entry.kind === 'topic').map((entry) => entry.id);
    expect(topics).toContain('maths:fractions');
    expect(topics).toContain('english:inference');
    expect(topics).not.toContain('maths:wrong'); // c6 has no topic, and is level 4 anyway
    const maths = focuses.find((entry) => entry.kind === 'subject' && entry.id === 'maths');
    expect(maths?.objectives).toBe(4);
  });
});

describe('the engine builds the order', () => {
  it('never repeats the same objective twice in one plan', () => {
    const evidence = [
      { curriculumId: 'c1', subject: 'maths', topic: 'fractions', code: 'F1', title: 'Add fractions', attempts: 4, correct: 1, lastAttemptAt: '2027-01-05T10:00:00.000Z', masteryState: null, nextReviewAt: null },
      { curriculumId: 'c2', subject: 'maths', topic: 'fractions', code: 'F2', title: 'Subtract fractions', attempts: 4, correct: 1, lastAttemptAt: '2027-01-05T10:00:00.000Z', masteryState: null, nextReviewAt: null },
      { curriculumId: 'c3', subject: 'maths', topic: 'decimals', code: 'D1', title: 'Add decimals', attempts: 0, correct: 0, lastAttemptAt: null, masteryState: null, nextReviewAt: null },
    ] as const;
    const steps = buildPlanSteps([...evidence], NOW.toISOString(), 3);
    expect(steps).toHaveLength(3);
    expect(new Set(steps.map((step) => step.curriculumId)).size).toBe(3);
    expect(steps.map((step) => step.order)).toEqual([1, 2, 3]);
  });

  it('caps the plan at the maximum even when asked for more', () => {
    const evidence = Array.from({ length: 9 }, (_, index) => ({
      curriculumId: `c${index}`,
      subject: 'maths',
      topic: 'fractions',
      code: `X${index}`,
      title: `Objective ${index}`,
      attempts: 0,
      correct: 0,
      lastAttemptAt: null,
      masteryState: null,
      nextReviewAt: null,
    }));
    expect(buildPlanSteps(evidence, NOW.toISOString(), 99)).toHaveLength(MAX_PLAN_STEPS);
  });

  it('returns nothing when there is no evidence to choose from', () => {
    expect(buildPlanSteps([], NOW.toISOString(), 3)).toEqual([]);
  });
});

describe('a student picks a focus and gets a plan', () => {
  it('builds inside the chosen topic only', async () => {
    const result = await buildStudyPlan(db, UID, { kind: 'topic', id: 'maths:decimals' }, NOW, 5);
    if ('error' in result) throw new Error(result.error);
    expect(result.steps.length).toBeGreaterThan(0);
    expect(result.steps.every((step) => step.topic === 'decimals')).toBe(true);
    expect(result.steps.every((step) => step.minutes > 0)).toBe(true);
    expect(result.steps.every((step) => step.reason.length > 0)).toBe(true);
  });

  it('builds inside the chosen subject only, across its topics', async () => {
    const result = await buildStudyPlan(db, UID, { kind: 'subject', id: 'english' }, NOW, 3);
    if ('error' in result) throw new Error(result.error);
    expect(result.steps).toHaveLength(1);
    expect(result.steps[0]?.subject).toBe('english');
  });

  it('refuses a focus with no objectives at this level', async () => {
    const result = await buildStudyPlan(db, UID, { kind: 'topic', id: 'maths:algebra' }, NOW, 3);
    expect('error' in result && result.error).toMatch(/no objectives/i);
  });

  it('refuses a learner with no student profile', async () => {
    const result = await buildStudyPlan(db, 'someone-else', { kind: 'subject', id: 'maths' }, NOW, 3);
    expect('error' in result && result.error).toMatch(/student profile/i);
  });

  it('saves the plan and gives it back later, unchanged', async () => {
    const built = await buildStudyPlan(db, UID, { kind: 'subject', id: 'maths' }, NOW, 3);
    if ('error' in built) throw new Error(built.error);
    await savePlan(db, UID, built);
    const stored = await latestPlan(db, UID);
    expect(stored?.steps).toEqual(built.steps);
    expect(stored?.focus).toEqual({ kind: 'subject', id: 'maths' });
  });

  it('offers the focus list with the latest plan attached', async () => {
    const built = await buildStudyPlan(db, UID, { kind: 'subject', id: 'maths' }, NOW, 3);
    if ('error' in built) throw new Error(built.error);
    await savePlan(db, UID, built);
    const offer = await planOffer(db, UID);
    if ('error' in offer) throw new Error(offer.error);
    expect(offer.focuses.length).toBeGreaterThan(0);
    expect(offer.plan?.steps).toHaveLength(built.steps.length);
  });

  it('has no plan before one is built', async () => {
    expect(await latestPlan(db, UID)).toBeNull();
  });

  it('survives a stored plan that is not valid JSON', async () => {
    await db.execute({ sql: `INSERT INTO study_plans VALUES ('bad', ?, 'subject', 'maths', '2027-01-06T09:00:00.000Z', 'not json')`, args: [UID] });
    expect(await latestPlan(db, UID)).toBeNull();
  });
});
