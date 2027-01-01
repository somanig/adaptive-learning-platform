import type { Client } from '@libsql/client/web';
import { hasActiveConsent } from './guardian';
import { jsonResponse, readJsonBody, text, numberValue, nullableString, newId } from './http';
import {
  asPersona,
  canSwitchPersona,
  isAdminEmail,
  isPersonaSwitchAllowed,
  type Persona,
} from './roles';

// These are the ways a learner can practise today. Every entry is available in
// the practice screen or the video lessons screen, so nothing here is a promise
// of a mode that does not exist yet.
export const PRACTICE_METHODS = [
  { method: 'practice', label: 'Quick practice', blurb: 'Three mixed questions with the working after each.' },
  { method: 'check', label: 'Quiz', blurb: 'Ten questions and your score at the end.' },
  { method: 'worked', label: 'Step by step', blurb: 'See the working in steps after every answer.' },
  { method: 'video', label: 'Video lesson', blurb: 'Watch a short video, then practise the same topic.' },
] as const;

export type PracticeMethod = (typeof PRACTICE_METHODS)[number]['method'];

export function isPracticeMethod(value: unknown): value is PracticeMethod {
  return PRACTICE_METHODS.some((entry) => entry.method === value);
}

export type LearnerContext = {
  uid: string;
  email: string | null;
  isAdmin: boolean;
  persona: Persona | null;
  level: number | null;
  pathway: string | null;
  practiseAsStudent: boolean;
  consent: boolean;
};

export async function loadLearnerContext(
  db: Client,
  uid: string,
  email: string | null,
): Promise<LearnerContext> {
  const [profileResult, consent, roleResult] = await Promise.all([
    db.execute({
      sql: 'SELECT persona, primary_level, maths_pathway, practise_as_student FROM medhora_profiles WHERE uid = ?',
      args: [uid],
    }),
    hasActiveConsent(db, uid),
    db.execute({ sql: 'SELECT role, enabled FROM users WHERE uid = ?', args: [uid] }),
  ]);
  const row = profileResult.rows[0];
  const roleRow = roleResult.rows[0];
  const roleIsAdmin = roleRow
    ? String(roleRow.role) === 'admin' && numberValue(roleRow.enabled) === 1
    : false;
  return {
    uid,
    email,
    isAdmin: roleIsAdmin || isAdminEmail(email),
    persona: row ? asPersona(row.persona) : null,
    level: row ? numberValue(row.primary_level) : null,
    pathway: row ? nullableString(row.maths_pathway) : null,
    practiseAsStudent: row ? numberValue(row.practise_as_student) === 1 : false,
    consent,
  };
}

function practisesAsStudent(ctx: LearnerContext): boolean {
  return ctx.persona === 'student' || ctx.practiseAsStudent;
}

export async function coinBalance(db: Client, uid: string): Promise<number> {
  const result = await db.execute({
    sql: 'SELECT COALESCE(SUM(amount), 0) AS balance FROM coin_ledger WHERE uid = ?',
    args: [uid],
  });
  return Math.max(0, numberValue(result.rows[0]?.balance));
}

export async function awardCoins(
  db: Client,
  uid: string,
  amount: number,
  reason: 'calm' | 'practice' | 'pet',
): Promise<void> {
  if (amount === 0) return;
  await db.execute({
    sql: 'INSERT INTO coin_ledger (id, uid, amount, reason) VALUES (?, ?, ?, ?)',
    args: [newId('coin'), uid, amount, reason],
  });
}

async function calmMinutesThisWeek(db: Client, uid: string): Promise<number> {
  const result = await db.execute({
    sql: `SELECT COALESCE(SUM(seconds), 0) AS seconds FROM calm_sessions
          WHERE uid = ? AND created_at >= datetime('now', '-7 days')`,
    args: [uid],
  });
  return Math.round(numberValue(result.rows[0]?.seconds) / 60);
}

async function handleMaterials(db: Client, ctx: LearnerContext): Promise<Response> {
  const level = ctx.level ?? 1;
  const [lessons, examples] = await Promise.all([
    db.execute({
      sql: `SELECT id, level, objective_code, title, provider, url, minutes, blurb
            FROM lesson_videos WHERE subject = 'mathematics' AND level = ?
            ORDER BY sort_order, title`,
      args: [level],
    }),
    db.execute({
      sql: `SELECT id, level, objective_code, title, prompt, steps_json
            FROM worked_examples WHERE subject = 'mathematics' AND level = ?
            ORDER BY sort_order, title`,
      args: [level],
    }),
  ]);
  return jsonResponse({
    level,
    pathway: ctx.pathway,
    methods: PRACTICE_METHODS,
    lessons: lessons.rows.map((row) => ({
      id: String(row.id),
      level: numberValue(row.level),
      objectiveCode: nullableString(row.objective_code),
      title: String(row.title),
      provider: String(row.provider),
      url: String(row.url),
      minutes: numberValue(row.minutes),
      blurb: String(row.blurb),
    })),
    examples: examples.rows.map((row) => ({
      id: String(row.id),
      level: numberValue(row.level),
      objectiveCode: nullableString(row.objective_code),
      title: String(row.title),
      prompt: String(row.prompt),
      steps: parseSteps(row.steps_json),
    })),
  });
}

function parseSteps(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((step) => String(step)) : [];
  } catch {
    return [];
  }
}

async function handleStories(db: Client, ctx: LearnerContext): Promise<Response> {
  const level = ctx.level ?? 1;
  const result = await db.execute({
    sql: `SELECT s.id, s.title, s.summary, s.minutes, s.level_min, s.level_max, r.read_at
          FROM stories s LEFT JOIN story_reads r ON r.story_id = s.id AND r.uid = ?
          WHERE ? BETWEEN s.level_min AND s.level_max
          ORDER BY s.sort_order, s.title`,
    args: [ctx.uid, level],
  });
  return jsonResponse({
    stories: result.rows.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      summary: String(row.summary),
      minutes: numberValue(row.minutes),
      readAt: nullableString(row.read_at),
    })),
  });
}

async function handleReadStory(db: Client, ctx: LearnerContext, storyId: string): Promise<Response> {
  const result = await db.execute({
    sql: 'SELECT id, title, summary, body, minutes FROM stories WHERE id = ?',
    args: [storyId],
  });
  const row = result.rows[0];
  if (!row) return jsonResponse({ error: 'Story not found.' }, 404);
  await db.execute({
    sql: `INSERT INTO story_reads (uid, story_id) VALUES (?, ?)
          ON CONFLICT(uid, story_id) DO NOTHING`,
    args: [ctx.uid, storyId],
  });
  return jsonResponse({
    story: {
      id: String(row.id),
      title: String(row.title),
      summary: String(row.summary),
      body: String(row.body),
      minutes: numberValue(row.minutes),
    },
  });
}

async function handleCalmComplete(
  db: Client,
  ctx: LearnerContext,
  request: Request,
): Promise<Response> {
  const body = await readJsonBody(request);
  const seconds = Math.round(Number(body?.seconds));
  if (!Number.isFinite(seconds) || seconds < 10 || seconds > 1800) {
    return jsonResponse({ error: 'A calm session must be between 10 and 1800 seconds.' }, 400);
  }
  await db.execute({
    sql: 'INSERT INTO calm_sessions (id, uid, seconds) VALUES (?, ?, ?)',
    args: [newId('calm'), ctx.uid, seconds],
  });
  const earned = Math.min(10, Math.floor(seconds / 60));
  await awardCoins(db, ctx.uid, earned, 'calm');
  return jsonResponse({
    seconds,
    coinsEarned: earned,
    coins: await coinBalance(db, ctx.uid),
    calmMinutesThisWeek: await calmMinutesThisWeek(db, ctx.uid),
  });
}

async function handleRewards(db: Client, ctx: LearnerContext): Promise<Response> {
  const [pets, owned] = await Promise.all([
    db.execute({ sql: 'SELECT id, name, emoji, price, blurb FROM pets ORDER BY sort_order, price', args: [] }),
    db.execute({ sql: 'SELECT pet_id FROM owned_pets WHERE uid = ?', args: [ctx.uid] }),
  ]);
  const ownedIds = new Set(owned.rows.map((row) => String(row.pet_id)));
  return jsonResponse({
    coins: await coinBalance(db, ctx.uid),
    calmMinutesThisWeek: await calmMinutesThisWeek(db, ctx.uid),
    pets: pets.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      emoji: String(row.emoji),
      price: numberValue(row.price),
      blurb: String(row.blurb),
      owned: ownedIds.has(String(row.id)),
    })),
  });
}

async function handleBuyPet(db: Client, ctx: LearnerContext, petId: string): Promise<Response> {
  const petResult = await db.execute({
    sql: 'SELECT id, name, price FROM pets WHERE id = ?',
    args: [petId],
  });
  const pet = petResult.rows[0];
  if (!pet) return jsonResponse({ error: 'That pet is not in the shop.' }, 404);
  const existing = await db.execute({
    sql: 'SELECT 1 AS owned FROM owned_pets WHERE uid = ? AND pet_id = ?',
    args: [ctx.uid, petId],
  });
  if (existing.rows.length > 0) return jsonResponse({ error: 'You already look after that pet.' }, 409);
  const price = numberValue(pet.price);
  const balance = await coinBalance(db, ctx.uid);
  if (balance < price) {
    return jsonResponse({ error: `You need ${price - balance} more coins for ${String(pet.name)}.` }, 400);
  }
  await db.execute({
    sql: 'INSERT INTO owned_pets (uid, pet_id) VALUES (?, ?)',
    args: [ctx.uid, petId],
  });
  await awardCoins(db, ctx.uid, -price, 'pet');
  return jsonResponse({ owned: true, petId, coins: await coinBalance(db, ctx.uid) });
}

const AUDIENCES = ['all', 'student', 'parent', 'teacher'] as const;
type Audience = (typeof AUDIENCES)[number];

async function handleUpdates(
  db: Client,
  ctx: LearnerContext,
  request: Request,
): Promise<Response> {
  const canPost = ctx.isAdmin || ctx.persona === 'teacher';
  if (request.method === 'POST') {
    if (!canPost) return jsonResponse({ error: 'Only a teacher or an administrator can post an update.' }, 403);
    const body = await readJsonBody(request);
    const title = text(body?.title, 120);
    const content = text(body?.body, 2000);
    const audience = AUDIENCES.includes(body?.audience as Audience) ? (body?.audience as Audience) : null;
    const kind = body?.kind === 'upcoming' ? 'upcoming' : 'update';
    if (!title) return jsonResponse({ error: 'Give the update a title.' }, 400);
    if (!content) return jsonResponse({ error: 'Write the update before posting it.' }, 400);
    if (!audience) return jsonResponse({ error: 'Choose who should see this update.' }, 400);
    const id = newId('ann');
    await db.execute({
      sql: `INSERT INTO announcements (id, title, body, audience, kind, starts_at, ends_at, created_by)
            VALUES (?, ?, ?, ?, ?, datetime('now'), ?, ?)`,
      args: [id, title, content, audience, kind, kind === 'upcoming' ? null : null, ctx.uid],
    });
    return jsonResponse({ posted: true, id });
  }
  const audience = ctx.isAdmin ? null : ctx.persona ?? 'student';
  const result = await db.execute({
    sql: `SELECT id, title, body, audience, kind, starts_at, ends_at FROM announcements
          WHERE (starts_at <= datetime('now'))
            AND (ends_at IS NULL OR ends_at >= datetime('now'))
            AND (? IS NULL OR audience = 'all' OR audience = ?)
          ORDER BY CASE kind WHEN 'upcoming' THEN 0 ELSE 1 END, starts_at DESC
          LIMIT 20`,
    args: [audience, audience],
  });
  return jsonResponse({
    canPost,
    updates: result.rows.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      body: String(row.body),
      audience: String(row.audience),
      kind: String(row.kind) === 'upcoming' ? 'upcoming' : 'update',
      startsAt: String(row.starts_at),
      endsAt: nullableString(row.ends_at),
    })),
  });
}

async function handleDonations(
  db: Client,
  ctx: LearnerContext,
  url: URL,
  request: Request,
): Promise<Response> {
  const verifyMatch = url.pathname.match(/^\/api\/donations\/([^/]+)\/verify$/);
  if (verifyMatch && request.method === 'POST') {
    if (!ctx.isAdmin) return jsonResponse({ error: 'Only an administrator can verify a donation.' }, 403);
    const id = decodeURIComponent(verifyMatch[1]!);
    const result = await db.execute({ sql: 'SELECT status FROM donations WHERE id = ?', args: [id] });
    if (!result.rows.length) return jsonResponse({ error: 'Donation not found.' }, 404);
    if (String(result.rows[0]!.status) === 'verified') {
      return jsonResponse({ verified: true, alreadyVerified: true });
    }
    await db.execute({
      sql: `UPDATE donations SET status = 'verified', verified_at = datetime('now') WHERE id = ?`,
      args: [id],
    });
    return jsonResponse({ verified: true, alreadyVerified: false });
  }

  if (request.method === 'POST') {
    const body = await readJsonBody(request);
    const amountCents = Math.round(Number(body?.amountCents));
    const note = text(body?.note, 200);
    if (!Number.isFinite(amountCents) || amountCents < 100 || amountCents > 1_000_000) {
      return jsonResponse({ error: 'Choose an amount between $1 and $10,000.' }, 400);
    }
    const id = newId('don');
    const reference = `MED-${newId('r').slice(-8).toUpperCase()}`;
    await db.execute({
      sql: `INSERT INTO donations (id, uid, amount_cents, currency, note, status, reference)
            VALUES (?, ?, ?, 'SGD', ?, 'pledged', ?)`,
      args: [id, ctx.uid, amountCents, note || null, reference],
    });
    return jsonResponse({
      donation: { id, amountCents, currency: 'SGD', note: note || null, status: 'pledged', reference },
    });
  }

  const result = await db.execute({
    sql: `SELECT id, amount_cents, currency, note, status, reference, created_at, verified_at
          FROM donations WHERE (? = 1 OR uid = ?) ORDER BY created_at DESC LIMIT 50`,
    args: [ctx.isAdmin ? 1 : 0, ctx.uid],
  });
  return jsonResponse({
    canVerify: ctx.isAdmin,
    donations: result.rows.map((row) => ({
      id: String(row.id),
      amountCents: numberValue(row.amount_cents),
      currency: String(row.currency),
      note: nullableString(row.note),
      status: String(row.status),
      reference: String(row.reference),
      createdAt: String(row.created_at),
      verifiedAt: nullableString(row.verified_at),
    })),
  });
}

async function handleTutor(
  db: Client,
  ctx: LearnerContext,
  request: Request,
): Promise<Response> {
  if (!practisesAsStudent(ctx)) {
    return jsonResponse({ error: 'Choose student practice in your profile to use the tutor.' }, 403);
  }
  if (!ctx.consent) {
    return jsonResponse({ error: 'Guardian consent is required before using the tutor.', code: 'CONSENT_REQUIRED' }, 403);
  }
  const body = await readJsonBody(request);
  const question = text(body?.question, 300);
  if (question.length < 3) return jsonResponse({ error: 'Ask a short question about your maths.' }, 400);

  const level = ctx.level ?? 1;
  const words = question.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const [examples, topics] = await Promise.all([
    db.execute({
      sql: `SELECT title, prompt, steps_json FROM worked_examples
            WHERE subject = 'mathematics' AND level <= ? ORDER BY level DESC, sort_order`,
      args: [level],
    }),
    db.execute({
      sql: `SELECT DISTINCT topic FROM curriculum WHERE subject = 'mathematics' AND level = ?
            ORDER BY topic LIMIT 6`,
      args: [level],
    }),
  ]);

  let best: { title: string; prompt: string; steps: string[] } | null = null;
  let bestScore = 0;
  for (const row of examples.rows) {
    const haystack = `${String(row.title)} ${String(row.prompt)} ${parseSteps(row.steps_json).join(' ')}`.toLowerCase();
    const score = words.reduce((total, word) => total + (haystack.includes(word) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = {
        title: String(row.title),
        prompt: String(row.prompt),
        steps: parseSteps(row.steps_json),
      };
    }
  }

  const topicNames = topics.rows.map((row) => String(row.topic));
  const answer = best
    ? `Let's take "${best.title}". The question is: ${best.prompt}\n\n${best.steps
        .map((step, index) => `${index + 1}. ${step}`)
        .join('\n')}\n\nNow try a similar question in Practice and check your answer.`
    : `I could not match that to a worked example yet. For Primary ${level} you can ask me about ${topicNames.join(', ') || 'any topic in Levels & topics'}.\n\nA good next step: open Levels & topics, pick the topic you are working on, and read the worked example before practising it.`;

  await db.execute({
    sql: 'INSERT INTO tutor_exchanges (id, uid, question, answer) VALUES (?, ?, ?, ?)',
    args: [newId('tut'), ctx.uid, question, answer],
  });
  return jsonResponse({ answer, matched: Boolean(best), topic: best?.title ?? null, topics: topicNames });
}

async function handleTeacherOverview(db: Client, ctx: LearnerContext): Promise<Response> {
  if (!ctx.isAdmin && ctx.persona !== 'teacher') {
    return jsonResponse({ error: 'A teacher view is only available to teachers.' }, 403);
  }
  const learners = await db.execute({
    sql: `SELECT g.learner_id AS uid, p.full_name AS name, p.primary_level AS level,
                 COUNT(a.id) AS attempts,
                 SUM(CASE WHEN a.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
                 MAX(a.created_at) AS lastActive
          FROM guardian_links g
          LEFT JOIN medhora_profiles p ON p.uid = g.learner_id
          LEFT JOIN practice_attempts a ON a.uid = g.learner_id
          WHERE g.guardian_user_id = ? AND g.status = 'active'
          GROUP BY g.learner_id, p.full_name, p.primary_level
          ORDER BY p.full_name COLLATE NOCASE`,
    args: [ctx.uid],
  });
  return jsonResponse({
    learners: learners.rows.map((row) => {
      const attempts = numberValue(row.attempts);
      const correct = numberValue(row.correct);
      return {
        uid: String(row.uid),
        name: row.name === null ? 'Learner' : String(row.name),
        level: row.level === null ? null : numberValue(row.level),
        attempts,
        correct,
        accuracy: attempts > 0 ? Math.round((correct / attempts) * 100) : null,
        lastActive: nullableString(row.lastActive),
      };
    }),
  });
}

async function handlePersonaSwitch(
  db: Client,
  ctx: LearnerContext,
  request: Request,
): Promise<Response> {
  const body = await readJsonBody(request);
  const next = asPersona(body?.persona);
  if (!next) return jsonResponse({ error: 'Choose student, parent or teacher.' }, 400);
  if (!isPersonaSwitchAllowed(ctx.persona, next, ctx.isAdmin)) {
    return jsonResponse(
      {
        error:
          ctx.persona === 'student'
            ? 'A learner account cannot change its role. Ask a parent or teacher for a separate account.'
            : 'That role change is not allowed.',
      },
      403,
    );
  }
  await db.execute({
    sql: `UPDATE medhora_profiles SET persona = ?, practise_as_student = ?, updated_at = datetime('now')
          WHERE uid = ?`,
    args: [next, next === 'student' ? 1 : 0, ctx.uid],
  });
  return jsonResponse({ persona: next });
}

async function handleAccess(db: Client, ctx: LearnerContext): Promise<Response> {
  return jsonResponse({
    isAdmin: ctx.isAdmin,
    persona: ctx.persona,
    canSwitchPersona: canSwitchPersona(ctx.persona, ctx.isAdmin),
    canPractise: practisesAsStudent(ctx),
    consent: ctx.consent,
    email: ctx.email,
    coins: await coinBalance(db, ctx.uid),
  });
}

export async function handleLearningRoute(
  db: Client,
  ctx: LearnerContext,
  url: URL,
  request: Request,
): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method;

  if (path === '/api/learning/materials' && method === 'GET') return handleMaterials(db, ctx);
  if (path === '/api/me/access' && method === 'GET') return handleAccess(db, ctx);
  if (path === '/api/me/persona' && method === 'POST') return handlePersonaSwitch(db, ctx, request);
  if (path === '/api/stories' && method === 'GET') return handleStories(db, ctx);
  const storyRead = path.match(/^\/api\/stories\/([^/]+)\/read$/);
  if (storyRead && method === 'POST') {
    return handleReadStory(db, ctx, decodeURIComponent(storyRead[1]!));
  }
  if (path === '/api/calm/complete' && method === 'POST') return handleCalmComplete(db, ctx, request);
  if (path === '/api/rewards' && method === 'GET') return handleRewards(db, ctx);
  const buyPet = path.match(/^\/api\/rewards\/pets\/([^/]+)\/buy$/);
  if (buyPet && method === 'POST') {
    return handleBuyPet(db, ctx, decodeURIComponent(buyPet[1]!));
  }
  if (path === '/api/updates') return handleUpdates(db, ctx, request);
  if (path === '/api/donations' || path.startsWith('/api/donations/')) {
    return handleDonations(db, ctx, url, request);
  }
  if (path === '/api/tutor/ask' && method === 'POST') return handleTutor(db, ctx, request);
  if (path === '/api/teacher/overview' && method === 'GET') return handleTeacherOverview(db, ctx);
  return null;
}
