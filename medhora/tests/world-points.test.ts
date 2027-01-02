import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const STUDENT = 'synthetic-student-1';
const TEACHER = 'synthetic-teacher-1';

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://unused.example',
};

const worker = createWorker(async (token) => {
  if (token === 'student-token') return STUDENT;
  if (token === 'teacher-token') return TEACHER;
  throw new Error('Invalid token');
});

let db: Client;

function migration(...names: string[]) {
  return names.map((name) => readFileSync(join(__dirname, '..', 'migrations', name), 'utf8')).join('\n');
}

async function seedStudent(options: { consent?: boolean; persona?: string } = {}) {
  const { consent = true, persona = 'student' } = options;
  await db.execute({
    sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)',
    args: [STUDENT, 'student'],
  });
  await db.execute({
    sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
          VALUES (?, ?, 'Synthetic Learner', 10, 4, NULL)`,
    args: [STUDENT, persona],
  });
  if (consent) {
    await db.execute({
      sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status) VALUES ('link-1', 'guardian-1', ?, 'active')`,
      args: [STUDENT],
    });
    await db.execute({
      sql: `INSERT INTO consents (id, learner_id, guardian_user_id, scope) VALUES ('consent-1', ?, 'guardian-1', 'practice')`,
      args: [STUDENT],
    });
  }
}

async function seedPracticePoints(attempts: { id: string; outcome: 'correct' | 'incorrect' }[]) {
  for (const attempt of attempts) {
    await db.execute({
      sql: `INSERT INTO practice_attempts (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome, created_at)
            VALUES (?, ?, 'curriculum-1', '{}', 'easy', '1', ?, datetime('now'))`,
      args: [attempt.id, STUDENT, attempt.outcome],
    });
  }
}

function call(path: string, init: { method?: string; body?: unknown; token?: string } = {}) {
  const token = init.token ?? 'student-token';
  return worker.fetch(new Request(`https://medhora.test${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  }), env);
}

async function balance(): Promise<number> {
  const response = await call('/api/world/wallet');
  return (await response.json() as { balance: number }).balance;
}

beforeEach(async () => {
  db = createClient({ url: ':memory:' });
  await db.executeMultiple(migration(
    '0001_users_and_profiles.sql', '0003_curriculum.sql', '0004_practice.sql', '0005_medhora_profiles.sql',
    '0006_guardian.sql', '0017_teacher_accounts.sql', '0018_points_and_student_world.sql',
  ));
  await seedStudent();
  // The worker closes the client it is given; the in-memory database is shared
  // across requests inside one test, so close is a no-op here.
  vi.mocked(getDb).mockReturnValue({
    execute: db.execute.bind(db),
    batch: db.batch.bind(db),
    close: () => {},
  } as unknown as ReturnType<typeof getDb>);
});

describe('one central points wallet', () => {
  it('rebuilds the balance from saved practice answers and does not double count on refresh', async () => {
    await seedPracticePoints([{ id: 'a1', outcome: 'correct' }, { id: 'a2', outcome: 'incorrect' }]);
    expect(await balance()).toBe(14);
    expect(await balance()).toBe(14);
    const ledger = await db.execute({ sql: 'SELECT COUNT(*) AS total FROM points_ledger WHERE uid = ?', args: [STUDENT] });
    expect(Number(ledger.rows[0]!.total)).toBe(2);
  });

  it('keeps the summary points equal to the wallet balance after a spend', async () => {
    await seedPracticePoints([{ id: 'a1', outcome: 'correct' }, { id: 'a2', outcome: 'correct' }, { id: 'a3', outcome: 'correct' }]);
    const before = await call('/api/me/summary');
    expect((await before.json() as { points: number }).points).toBe(30);

    const started = await call('/api/world/chill/sessions', {
      method: 'POST', body: { activityId: 'tile-match', requestId: 'request-tile-match-1' },
    });
    expect(started.status).toBe(200);
    expect((await started.json() as { balance: number }).balance).toBe(0);

    const summary = await call('/api/me/summary');
    expect((await summary.json() as { points: number }).points).toBe(0);
    const history = await call('/api/world/wallet');
    const payload = await history.json() as { balance: number; history: { direction: string; source: string }[] };
    expect(payload.balance).toBe(0);
    expect(payload.history.some((entry) => entry.direction === 'spend' && entry.source === 'chill')).toBe(true);
  });

  it('refuses a spend above the balance and writes nothing', async () => {
    await seedPracticePoints([{ id: 'a1', outcome: 'correct' }]);
    const response = await call('/api/world/chill/sessions', {
      method: 'POST', body: { activityId: 'tile-match', requestId: 'request-too-poor-1' },
    });
    expect(response.status).toBe(402);
    const payload = await response.json() as { code: string; balance: number };
    expect(payload.code).toBe('INSUFFICIENT_POINTS');
    expect(payload.balance).toBe(10);
    expect(await balance()).toBe(10);
  });

  it('requires guardian consent for earning and spending but still shows the wallet', async () => {
    await db.execute({ sql: 'DELETE FROM consents', args: [] });
    const wallet = await call('/api/world/wallet');
    expect(wallet.status).toBe(200);
    const blocked = await call('/api/world/chill/calm/slow-breaths/complete', { method: 'POST', body: {} });
    expect(blocked.status).toBe(403);
    expect((await blocked.json() as { code: string }).code).toBe('CONSENT_REQUIRED');
  });

  it('rejects a parent profile from the student areas', async () => {
    await db.execute({ sql: "UPDATE medhora_profiles SET persona = 'parent' WHERE uid = ?", args: [STUDENT] });
    const response = await call('/api/world/chill');
    expect(response.status).toBe(403);
  });

  it('refuses an unauthenticated request', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/world/wallet'), env);
    expect(response.status).toBe(401);
  });
});

describe('chill corner', () => {
  it('charges once for a game session and pays the reward once on completion', async () => {
    await seedPracticePoints([{ id: 'a1', outcome: 'correct' }, { id: 'a2', outcome: 'correct' }, { id: 'a3', outcome: 'correct' }]);
    const start = await call('/api/world/chill/sessions', {
      method: 'POST', body: { activityId: 'tile-match', requestId: 'session-tile-1' },
    });
    expect(start.status).toBe(200);
    const started = await start.json() as { session: { id: string }; balance: number };
    expect(started.balance).toBe(0);

    const repeat = await call('/api/world/chill/sessions', {
      method: 'POST', body: { activityId: 'tile-match', requestId: 'session-tile-1' },
    });
    const repeatBody = await repeat.json() as { balance: number; duplicate: boolean };
    expect(repeatBody.balance).toBe(0);
    expect(repeatBody.duplicate).toBe(true);

    const early = await call(`/api/world/chill/sessions/${started.session.id}/complete`, {
      method: 'POST', body: { moves: 2, score: 0 },
    });
    expect(early.status).toBe(409);

    const done = await call(`/api/world/chill/sessions/${started.session.id}/complete`, {
      method: 'POST', body: { moves: 12, score: 6 },
    });
    const doneBody = await done.json() as { awarded: number; balance: number };
    expect(doneBody.awarded).toBe(10);
    expect(doneBody.balance).toBe(10);

    const replay = await call(`/api/world/chill/sessions/${started.session.id}/complete`, {
      method: 'POST', body: { moves: 12, score: 6 },
    });
    expect((await replay.json() as { awarded: number }).awarded).toBe(0);
    expect(await balance()).toBe(10);
  });

  it('stops paying game rewards after three sessions in a day', async () => {
    await seedPracticePoints(Array.from({ length: 12 }, (_, index) => ({ id: `cap-${index}`, outcome: 'correct' as const })));
    const awarded: number[] = [];
    for (let round = 1; round <= 4; round += 1) {
      const start = await call('/api/world/chill/sessions', {
        method: 'POST', body: { activityId: 'tile-match', requestId: `cap-session-${round}` },
      });
      const { session } = await start.json() as { session: { id: string } };
      const done = await call(`/api/world/chill/sessions/${session.id}/complete`, {
        method: 'POST', body: { moves: 12, score: 6 },
      });
      const body = await done.json() as { awarded: number; capped: boolean };
      awarded.push(body.awarded);
      if (round === 4) expect(body.capped).toBe(true);
    }
    expect(awarded).toEqual([10, 10, 10, 0]);
    expect(await balance()).toBe(30);
  });

  it('pays a calm activity once per day', async () => {
    const first = await call('/api/world/chill/calm/slow-breaths/complete', { method: 'POST', body: {} });
    expect((await first.json() as { awarded: number }).awarded).toBe(5);
    const second = await call('/api/world/chill/calm/slow-breaths/complete', { method: 'POST', body: {} });
    expect((await second.json() as { awarded: number; alreadyToday: boolean }).alreadyToday).toBe(true);
    expect(await balance()).toBe(5);
    const view = await call('/api/world/chill');
    expect((await view.json() as { calmCompletedToday: string[] }).calmCompletedToday).toEqual(['slow-breaths']);
  });
});

describe('stories', () => {
  it('unlocks a chapter with points, tracks reading, and rewards completion once', async () => {
    await seedPracticePoints([{ id: 'a1', outcome: 'correct' }, { id: 'a2', outcome: 'correct' }, { id: 'a3', outcome: 'correct' }]);
    const unlock = await call('/api/world/stories/chapter-2/unlock', { method: 'POST', body: {} });
    expect((await unlock.json() as { balance: number }).balance).toBe(5);

    const early = await call('/api/world/stories/chapter-2/complete', { method: 'POST', body: {} });
    expect(early.status).toBe(409);

    const progress = await call('/api/world/stories/chapter-2/progress', { method: 'POST', body: { position: 3 } });
    expect((await progress.json() as { furthestParagraph: number }).furthestParagraph).toBe(3);

    const done = await call('/api/world/stories/chapter-2/complete', { method: 'POST', body: {} });
    const doneBody = await done.json() as { awarded: number; treatItemId: string; balance: number };
    expect(doneBody.awarded).toBe(15);
    expect(doneBody.treatItemId).toBe('story-treat');
    expect(doneBody.balance).toBe(20);

    const replay = await call('/api/world/stories/chapter-2/complete', { method: 'POST', body: {} });
    expect((await replay.json() as { awarded: number }).awarded).toBe(0);
    expect(await balance()).toBe(20);

    const inventory = await db.execute({ sql: 'SELECT quantity FROM pet_inventory WHERE uid = ? AND item_id = ?', args: [STUDENT, 'story-treat'] });
    expect(Number(inventory.rows[0]!.quantity)).toBe(1);
  });

  it('pays the story keeper bonus once when every chapter is finished', async () => {
    await seedPracticePoints(Array.from({ length: 15 }, (_, index) => ({ id: `keeper-${index}`, outcome: 'correct' as const })));
    for (const chapterId of ['chapter-2', 'chapter-3', 'chapter-4', 'chapter-5']) {
      const unlock = await call(`/api/world/stories/${chapterId}/unlock`, { method: 'POST', body: {} });
      expect(unlock.status).toBe(200);
      await call(`/api/world/stories/${chapterId}/progress`, { method: 'POST', body: { position: 3 } });
      const done = await call(`/api/world/stories/${chapterId}/complete`, { method: 'POST', body: {} });
      expect((await done.json() as { keeperBonus: number }).keeperBonus).toBe(0);
    }
    await call('/api/world/stories/chapter-1/progress', { method: 'POST', body: { position: 3 } });
    const last = await call('/api/world/stories/chapter-1/complete', { method: 'POST', body: {} });
    const lastBody = await last.json() as { awarded: number; keeperBonus: number; balance: number };
    expect(lastBody.awarded).toBe(15);
    expect(lastBody.keeperBonus).toBe(20);
    expect(lastBody.balance).toBe(145);

    const replay = await call('/api/world/stories/chapter-1/complete', { method: 'POST', body: {} });
    const replayBody = await replay.json() as { awarded: number; keeperBonus: number; duplicate: boolean };
    expect(replayBody.duplicate).toBe(true);
    expect(replayBody.awarded).toBe(0);
    expect(replayBody.keeperBonus).toBe(0);
    expect(await balance()).toBe(145);
  });

  it('refuses to unlock a chapter without enough points', async () => {
    const response = await call('/api/world/stories/chapter-3/unlock', { method: 'POST', body: {} });
    expect(response.status).toBe(402);
  });
});

describe('pet shop', () => {
  it('adopts a pet, buys an item once, and records the deduction', async () => {
    await seedPracticePoints([
      { id: 'a1', outcome: 'correct' }, { id: 'a2', outcome: 'correct' }, { id: 'a3', outcome: 'correct' },
      { id: 'a4', outcome: 'correct' }, { id: 'a5', outcome: 'correct' }, { id: 'a6', outcome: 'correct' },
    ]);
    const adopted = await call('/api/world/pets/adopt', { method: 'POST', body: { petId: 'lumie' } });
    expect((await adopted.json() as { adopted: boolean }).adopted).toBe(true);

    const purchase = await call('/api/world/pets/shop/purchase', {
      method: 'POST', body: { itemId: 'berry-snack', requestId: 'purchase-snack-1' },
    });
    expect((await purchase.json() as { balance: number }).balance).toBe(20);

    const duplicate = await call('/api/world/pets/shop/purchase', {
      method: 'POST', body: { itemId: 'berry-snack', requestId: 'purchase-snack-1' },
    });
    expect((await duplicate.json() as { duplicate: boolean }).duplicate).toBe(true);
    expect(await balance()).toBe(20);

    const bag = await db.execute({ sql: 'SELECT quantity FROM pet_inventory WHERE uid = ? AND item_id = ?', args: [STUDENT, 'berry-snack'] });
    expect(Number(bag.rows[0]!.quantity)).toBe(1);
  });

  it('refuses a cosmetic the learner already owns', async () => {
    await seedPracticePoints([
      { id: 'a1', outcome: 'correct' }, { id: 'a2', outcome: 'correct' }, { id: 'a3', outcome: 'correct' },
      { id: 'a4', outcome: 'correct' }, { id: 'a5', outcome: 'correct' }, { id: 'a6', outcome: 'correct' },
      { id: 'a7', outcome: 'correct' }, { id: 'a8', outcome: 'correct' }, { id: 'a9', outcome: 'correct' },
      { id: 'a10', outcome: 'correct' }, { id: 'a11', outcome: 'correct' }, { id: 'a12', outcome: 'correct' },
    ]);
    await call('/api/world/pets/adopt', { method: 'POST', body: { petId: 'lumie' } });
    const first = await call('/api/world/pets/shop/purchase', {
      method: 'POST', body: { itemId: 'violet-scarf', requestId: 'purchase-scarf-1' },
    });
    expect(first.status).toBe(200);
    const second = await call('/api/world/pets/shop/purchase', {
      method: 'POST', body: { itemId: 'violet-scarf', requestId: 'purchase-scarf-2' },
    });
    expect(second.status).toBe(409);
    expect((await second.json() as { code: string }).code).toBe('ALREADY_OWNED');
  });

  it('feeds a pet from the bag and pays the care reward once a day', async () => {
    await seedPracticePoints([
      { id: 'a1', outcome: 'correct' }, { id: 'a2', outcome: 'correct' }, { id: 'a3', outcome: 'correct' },
      { id: 'a4', outcome: 'correct' }, { id: 'a5', outcome: 'correct' }, { id: 'a6', outcome: 'correct' },
    ]);
    await call('/api/world/pets/adopt', { method: 'POST', body: { petId: 'lumie' } });
    await call('/api/world/pets/shop/purchase', {
      method: 'POST', body: { itemId: 'berry-snack', requestId: 'purchase-snack-2' },
    });

    const fed = await call('/api/world/pets/care', { method: 'POST', body: { petId: 'lumie', action: 'feed' } });
    const fedBody = await fed.json() as { awarded: number; usedItem: string; happiness: number };
    expect(fedBody.awarded).toBe(5);
    expect(fedBody.usedItem).toBe('berry-snack');
    expect(fedBody.happiness).toBe(90);

    const played = await call('/api/world/pets/care', { method: 'POST', body: { petId: 'lumie', action: 'play' } });
    expect((await played.json() as { awarded: number }).awarded).toBe(0);

    const emptyBag = await call('/api/world/pets/care', { method: 'POST', body: { petId: 'lumie', action: 'feed' } });
    expect(emptyBag.status).toBe(409);
    expect((await emptyBag.json() as { code: string }).code).toBe('NO_SNACK');
  });

  it('stops after eight care actions in one day', async () => {
    await call('/api/world/pets/adopt', { method: 'POST', body: { petId: 'lumie' } });
    const statuses: number[] = [];
    for (let round = 1; round <= 9; round += 1) {
      const response = await call('/api/world/pets/care', { method: 'POST', body: { petId: 'lumie', action: 'play' } });
      statuses.push(response.status);
      if (round === 9) expect((await response.json() as { code: string }).code).toBe('CARE_LIMIT');
    }
    expect(statuses.slice(0, 8).every((status) => status === 200)).toBe(true);
    expect(statuses[8]).toBe(429);
    expect(await balance()).toBe(5);
  });

  it('will not care for a pet the learner does not own', async () => {
    const response = await call('/api/world/pets/care', { method: 'POST', body: { petId: 'pip', action: 'play' } });
    expect(response.status).toBe(404);
  });
});

describe('study circle', () => {
  async function createCircleAsTeacher() {
    await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [TEACHER, 'student'] });
    await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: ['synthetic-admin-1', 'admin'] });
    await db.execute({
      sql: 'INSERT INTO teacher_accounts (uid, approved_by) VALUES (?, ?)',
      args: [TEACHER, 'synthetic-admin-1'],
    });
    const created = await call('/api/world/study-circle/create', {
      method: 'POST', token: 'teacher-token', body: { name: 'Synthetic P4 Focus' },
    });
    expect(created.status).toBe(200);
    return (await created.json() as { circle: { joinCode: string } }).circle.joinCode;
  }

  it('lets only a teacher or administrator create a circle', async () => {
    const response = await call('/api/world/study-circle/create', { method: 'POST', body: { name: 'Nope' } });
    expect(response.status).toBe(403);
  });

  it('joins with a code, saves focus time and rewards the first finished session of the day', async () => {
    const code = await createCircleAsTeacher();
    const joined = await call('/api/world/study-circle/join', { method: 'POST', body: { code } });
    expect((await joined.json() as { joined: boolean }).joined).toBe(true);

    const started = await call('/api/world/study-circle/sessions', {
      method: 'POST', body: { topicId: 'fractions', goalMinutes: 10 },
    });
    const session = (await started.json() as { session: { id: string } }).session;

    const early = await call(`/api/world/study-circle/sessions/${session.id}/complete`, { method: 'POST', body: {} });
    expect(early.status).toBe(409);

    await db.execute({ sql: "UPDATE study_sessions SET started_at = datetime('now', '-12 minutes') WHERE id = ?", args: [session.id] });
    const done = await call(`/api/world/study-circle/sessions/${session.id}/complete`, { method: 'POST', body: {} });
    const doneBody = await done.json() as { awarded: number; balance: number };
    expect(doneBody.awarded).toBe(10);
    expect(doneBody.balance).toBe(10);

    const replay = await call(`/api/world/study-circle/sessions/${session.id}/complete`, { method: 'POST', body: {} });
    expect((await replay.json() as { awarded: number }).awarded).toBe(0);

    const view = await call('/api/world/study-circle');
    const payload = await view.json() as { own: { minutes: number; sessions: number }; group: { memberCount: number; minutes: number } };
    expect(payload.own.minutes).toBe(10);
    expect(payload.own.sessions).toBe(1);
    expect(payload.group.memberCount).toBe(1);
    expect(payload.group.minutes).toBe(10);
  });

  it('accepts one preset cheer per day and no free text', async () => {
    const code = await createCircleAsTeacher();
    await call('/api/world/study-circle/join', { method: 'POST', body: { code } });

    const freeText = await call('/api/world/study-circle/cheer', { method: 'POST', body: { messageId: 'hello there' } });
    expect(freeText.status).toBe(400);

    const first = await call('/api/world/study-circle/cheer', { method: 'POST', body: { messageId: 'keep-going' } });
    expect((await first.json() as { sent: boolean }).sent).toBe(true);
    const second = await call('/api/world/study-circle/cheer', { method: 'POST', body: { messageId: 'nice-work' } });
    expect((await second.json() as { sent: boolean }).sent).toBe(false);
  });

  it('stops a learner after six focus blocks in one day', async () => {
    await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [TEACHER, 'student'] });
    for (let index = 0; index < 6; index += 1) {
      const started = await call('/api/world/study-circle/sessions', {
        method: 'POST', body: { topicId: 'fractions', goalMinutes: 5 },
      });
      expect(started.status).toBe(200);
    }
    const seventh = await call('/api/world/study-circle/sessions', {
      method: 'POST', body: { topicId: 'fractions', goalMinutes: 5 },
    });
    expect(seventh.status).toBe(429);
    expect((await seventh.json() as { code: string }).code).toBe('SESSION_LIMIT');
  });

  it('lists the circles a teacher owns with their join codes', async () => {
    const code = await createCircleAsTeacher();
    const owned = await call('/api/world/study-circle/owned', { token: 'teacher-token' });
    expect(owned.status).toBe(200);
    const payload = await owned.json() as { circles: { name: string; joinCode: string; members: number }[] };
    expect(payload.circles).toHaveLength(1);
    expect(payload.circles[0]!.joinCode).toBe(code);
    expect(payload.circles[0]!.members).toBe(0);
  });

  it('refuses a student the teacher circle list', async () => {
    const response = await call('/api/world/study-circle/owned');
    expect(response.status).toBe(403);
  });

  it('refuses a cheer before joining a circle', async () => {
    const response = await call('/api/world/study-circle/cheer', { method: 'POST', body: { messageId: 'keep-going' } });
    expect(response.status).toBe(403);
  });
});
