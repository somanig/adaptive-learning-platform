import type { Ctx } from './audit';
import { recordAudit } from './audit';
import { answersMatch, normaliseAnswer } from './answers';
import type { AuthUser, StudentRow } from './auth';
import { number, optionalText } from './db/database';
import { conflict, forbidden, invalidInput, notFound } from './errors';
import { newId } from './ids';

// ---- subjects ---------------------------------------------------------------

export interface SubjectRow {
  slug: string;
  name: string;
  blurb: string;
  accent: string;
  objectives: number;
}

export function listSubjects(ctx: Ctx): SubjectRow[] {
  return ctx.db
    .all(
      `SELECT s.slug, s.name, s.blurb, s.accent,
              (SELECT COUNT(*) FROM topics t WHERE t.subject = s.slug) AS objectives
         FROM subjects s WHERE s.enabled = 1 ORDER BY s.sort`,
    )
    .map((row) => ({
      slug: String(row.slug),
      name: String(row.name),
      blurb: String(row.blurb),
      accent: String(row.accent),
      objectives: number(row.objectives),
    }));
}

export function subjectName(ctx: Ctx, slug: string): string {
  const row = ctx.db.get('SELECT name FROM subjects WHERE slug = ?', [slug]);
  return row ? String(row.name) : slug;
}

export function isKnownSubject(ctx: Ctx, slug: string): boolean {
  return ctx.db.get('SELECT slug FROM subjects WHERE slug = ?', [slug]) !== null;
}

// ---- video lessons ----------------------------------------------------------

export interface LessonRow {
  id: string;
  subject: string;
  level: string;
  objectiveCode: string | null;
  title: string;
  provider: string;
  url: string;
  minutes: number;
  blurb: string;
}

export function listLessons(ctx: Ctx, subject: string | null, level: string | null): LessonRow[] {
  const clauses: string[] = [];
  const params: string[] = [];
  if (subject) {
    clauses.push('subject = ?');
    params.push(subject);
  }
  if (level) {
    clauses.push('level = ?');
    params.push(level);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return ctx.db
    .all(`SELECT * FROM lessons ${where} ORDER BY subject, level, title`, params)
    .map((row) => ({
      id: String(row.id),
      subject: String(row.subject),
      level: String(row.level),
      objectiveCode: optionalText(row.objective_code),
      title: String(row.title),
      provider: String(row.provider),
      url: String(row.url),
      minutes: number(row.minutes),
      blurb: String(row.blurb),
    }));
}

// ---- worked examples --------------------------------------------------------

export interface WorkedExample {
  id: string;
  objectiveCode: string;
  subject: string;
  level: string;
  title: string;
  prompt: string;
  steps: string[];
}

export function listWorkedExamples(ctx: Ctx, subject: string, level: string): WorkedExample[] {
  return ctx.db
    .all('SELECT * FROM worked_examples WHERE subject = ? AND level = ? ORDER BY title', [subject, level])
    .map((row) => ({
      id: String(row.id),
      objectiveCode: String(row.objective_code),
      subject: String(row.subject),
      level: String(row.level),
      title: String(row.title),
      prompt: String(row.prompt),
      steps: JSON.parse(String(row.steps_json)) as string[],
    }));
}

// ---- chill corner -----------------------------------------------------------

export const CALM_KINDS: readonly string[] = ['breathe', 'stretch', 'quiet'];

export function logCalmSession(
  ctx: Ctx,
  student: StudentRow,
  kind: string,
  seconds: number,
): { minutesThisWeek: number; coins: number } {
  if (!CALM_KINDS.includes(kind)) throw invalidInput('Choose one of the calm activities.');
  const safeSeconds = Math.min(600, Math.max(10, Math.floor(seconds)));
  ctx.db.run('INSERT INTO calm_sessions (id, student_id, kind, seconds, at) VALUES (?, ?, ?, ?, ?)', [
    newId('clm'),
    student.id,
    kind,
    safeSeconds,
    ctx.clock().toISOString(),
  ]);
  awardCoins(ctx, student.id, 1, 'calm session');
  return { minutesThisWeek: calmMinutesThisWeek(ctx, student.id), coins: coinsFor(ctx, student.id) };
}

export function calmMinutesThisWeek(ctx: Ctx, studentId: string): number {
  const since = new Date(ctx.clock().getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const row = ctx.db.get(
    'SELECT COALESCE(SUM(seconds), 0) AS total FROM calm_sessions WHERE student_id = ? AND at >= ?',
    [studentId, since],
  );
  return Math.round(number(row?.total) / 60);
}

export function calmSessionsFor(ctx: Ctx, studentId: string): { kind: string; seconds: number; at: string }[] {
  return ctx.db
    .all('SELECT kind, seconds, at FROM calm_sessions WHERE student_id = ? ORDER BY at DESC LIMIT 10', [studentId])
    .map((row) => ({ kind: String(row.kind), seconds: number(row.seconds), at: String(row.at) }));
}

// ---- stories ----------------------------------------------------------------

export interface StoryRow {
  id: string;
  title: string;
  subject: string;
  level: string;
  body: string;
  question: string;
  minutes: number;
  read: boolean;
}

export function listStories(ctx: Ctx, studentId: string, level: string): StoryRow[] {
  return ctx.db
    .all(
      `SELECT s.id, s.title, s.subject, s.level, s.body, s.question, s.minutes,
              (SELECT COUNT(*) FROM story_reads r WHERE r.story_id = s.id AND r.student_id = ?) AS reads
         FROM stories s WHERE s.level = ? ORDER BY s.title`,
      [studentId, level],
    )
    .map((row) => ({
      id: String(row.id),
      title: String(row.title),
      subject: String(row.subject),
      level: String(row.level),
      body: String(row.body),
      question: String(row.question),
      minutes: number(row.minutes),
      read: number(row.reads) > 0,
    }));
}

export function readStory(
  ctx: Ctx,
  student: StudentRow,
  storyId: string,
  answer: string,
): { correct: boolean; answerShown: string | null; coins: number } {
  const row = ctx.db.get('SELECT id, answer, level FROM stories WHERE id = ?', [storyId]);
  if (!row) throw notFound();
  if (String(row.level) !== student.level) throw forbidden();
  const expected = String(row.answer);
  const given = answer.trim().slice(0, 120);
  const correct = given.length > 0 && answersMatch(normaliseAnswer(given), expected);
  ctx.db.run('INSERT INTO story_reads (id, student_id, story_id, answer_given, correct, at) VALUES (?, ?, ?, ?, ?, ?)', [
    newId('str'),
    student.id,
    storyId,
    given || null,
    correct ? 1 : 0,
    ctx.clock().toISOString(),
  ]);
  if (correct) awardCoins(ctx, student.id, 3, 'story answer');
  return { correct, answerShown: correct ? null : expected, coins: coinsFor(ctx, student.id) };
}

// ---- coins and the pet shop -------------------------------------------------

export function coinsFor(ctx: Ctx, studentId: string): number {
  const row = ctx.db.get('SELECT COALESCE(SUM(delta), 0) AS total FROM coin_ledger WHERE student_id = ?', [
    studentId,
  ]);
  return number(row?.total);
}

export function awardCoins(ctx: Ctx, studentId: string, delta: number, reason: string): void {
  if (delta === 0) return;
  ctx.db.run('INSERT INTO coin_ledger (id, student_id, delta, reason, at) VALUES (?, ?, ?, ?, ?)', [
    newId('coin'),
    studentId,
    Math.trunc(delta),
    reason.slice(0, 40),
    ctx.clock().toISOString(),
  ]);
}

export interface PetShopView {
  coins: number;
  pets: { id: string; name: string; kind: string; emoji: string; price: number; blurb: string; owned: number }[];
  owned: { id: string; petId: string; name: string; emoji: string; nickname: string | null; boughtAt: string }[];
}

export function petShopFor(ctx: Ctx, studentId: string): PetShopView {
  const pets = ctx.db.all('SELECT * FROM pets ORDER BY price').map((row) => ({
    id: String(row.id),
    name: String(row.name),
    kind: String(row.kind),
    emoji: String(row.emoji),
    price: number(row.price),
    blurb: String(row.blurb),
    owned: number(
      ctx.db.get('SELECT COUNT(*) AS total FROM owned_pets WHERE student_id = ? AND pet_id = ?', [
        studentId,
        String(row.id),
      ])?.total,
    ),
  }));
  const owned = ctx.db
    .all(
      `SELECT o.id, o.pet_id, o.nickname, o.bought_at, p.name, p.emoji FROM owned_pets o
        JOIN pets p ON p.id = o.pet_id WHERE o.student_id = ? ORDER BY o.bought_at DESC`,
      [studentId],
    )
    .map((row) => ({
      id: String(row.id),
      petId: String(row.pet_id),
      name: String(row.name),
      emoji: String(row.emoji),
      nickname: optionalText(row.nickname),
      boughtAt: String(row.bought_at),
    }));
  return { coins: coinsFor(ctx, studentId), pets, owned };
}

export function buyPet(ctx: Ctx, student: StudentRow, petId: string, nickname: string): PetShopView {
  const pet = ctx.db.get('SELECT id, name, price FROM pets WHERE id = ?', [petId]);
  if (!pet) throw notFound();
  const price = number(pet.price);
  if (coinsFor(ctx, student.id) < price) throw conflict('You need a few more coins for this one.');
  ctx.db.run('INSERT INTO owned_pets (id, student_id, pet_id, nickname, bought_at) VALUES (?, ?, ?, ?, ?)', [
    newId('pet'),
    student.id,
    petId,
    nickname.trim().slice(0, 24) || null,
    ctx.clock().toISOString(),
  ]);
  awardCoins(ctx, student.id, -price, `adopted ${String(pet.name)}`);
  recordAudit(ctx, student.userId, 'pet.adopted', 'student');
  return petShopFor(ctx, student.id);
}

// ---- updates and announcements ----------------------------------------------

export type Audience = 'all' | 'students' | 'parents' | 'teachers';

export function audiencesFor(role: string, isTeacher: boolean): Audience[] {
  if (role === 'student') return ['all', 'students'];
  if (role === 'guardian') return isTeacher ? ['all', 'parents', 'teachers'] : ['all', 'parents'];
  return ['all', 'students', 'parents', 'teachers'];
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  audience: string;
  kind: 'update' | 'upcoming';
  startsAt: string;
  endsAt: string | null;
}

export function listAnnouncements(ctx: Ctx, audiences: readonly Audience[], limit = 20): AnnouncementRow[] {
  const marks = audiences.map(() => '?').join(', ');
  return ctx.db
    .all(
      // An "upcoming" notice is shown as soon as it is posted; its date is the
      // date of the event. An ordinary update waits for its start time.
      `SELECT id, title, body, audience, kind, starts_at, ends_at FROM announcements
        WHERE audience IN (${marks}) AND (kind = 'upcoming' OR starts_at <= ?)
        ORDER BY CASE kind WHEN 'upcoming' THEN 0 ELSE 1 END, starts_at DESC LIMIT ?`,
      [...audiences, ctx.clock().toISOString(), Math.min(50, Math.max(1, limit))],
    )
    .map((row) => ({
      id: String(row.id),
      title: String(row.title),
      body: String(row.body),
      audience: String(row.audience),
      kind: String(row.kind) === 'upcoming' ? 'upcoming' : 'update',
      startsAt: String(row.starts_at),
      endsAt: optionalText(row.ends_at),
    }));
}

export function createAnnouncement(
  ctx: Ctx,
  author: AuthUser,
  input: { title: string; body: string; audience: string; kind: string; startsAt?: string; endsAt?: string },
): AnnouncementRow {
  const title = input.title.trim().slice(0, 90);
  const body = input.body.trim().slice(0, 800);
  if (title.length < 3) throw invalidInput('Give the update a title.');
  if (body.length < 3) throw invalidInput('Write a line or two about it.');
  const audiences: Audience[] = ['all', 'students', 'parents', 'teachers'];
  if (!audiences.includes(input.audience as Audience)) throw invalidInput('Choose who should see this.');
  const kind = input.kind === 'upcoming' ? 'upcoming' : 'update';
  const id = newId('ann');
  const at = ctx.clock().toISOString();
  const startsAt = input.startsAt && !Number.isNaN(Date.parse(input.startsAt)) ? new Date(input.startsAt).toISOString() : at;
  const endsAt = input.endsAt && !Number.isNaN(Date.parse(input.endsAt)) ? new Date(input.endsAt).toISOString() : null;
  ctx.db.run(
    `INSERT INTO announcements (id, title, body, audience, kind, starts_at, ends_at, author_user_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, title, body, input.audience, kind, startsAt, endsAt, author.id, at],
  );
  recordAudit(ctx, author.id, 'announcement.created', kind);
  return { id, title, body, audience: input.audience, kind, startsAt, endsAt };
}

// ---- donations ---------------------------------------------------------------

export interface DonationSummary {
  totalCents: number;
  supporters: number;
  recent: { name: string; amountCents: number; message: string | null; at: string }[];
  currency: string;
}

export function donationSummary(ctx: Ctx): DonationSummary {
  const totals = ctx.db.get(
    "SELECT COALESCE(SUM(amount_cents), 0) AS total, COUNT(*) AS people FROM donations WHERE status = 'recorded'",
  );
  const recent = ctx.db
    .all(
      "SELECT supporter_name, amount_cents, message, at FROM donations WHERE status = 'recorded' ORDER BY at DESC LIMIT 5",
    )
    .map((row) => ({
      name: String(row.supporter_name),
      amountCents: number(row.amount_cents),
      message: optionalText(row.message),
      at: String(row.at),
    }));
  return {
    totalCents: number(totals?.total),
    supporters: number(totals?.people),
    recent,
    currency: 'SGD',
  };
}

export interface DonationInput {
  name: string;
  email?: string;
  amountCents: number;
  message?: string;
}

export function recordDonation(
  ctx: Ctx,
  input: DonationInput,
): { reference: string; summary: DonationSummary } {
  const name = input.name.trim().slice(0, 60);
  if (name.length < 2) throw invalidInput('Please give a name for the thank-you note.');
  const amount = Math.floor(input.amountCents);
  if (!Number.isFinite(amount) || amount < 100 || amount > 100000) {
    throw invalidInput('Choose an amount between $1 and $1000.');
  }
  const email = (input.email ?? '').trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalidInput('That email does not look right.');
  const reference = `MED-${newId('don').slice(4, 12).toUpperCase()}`;
  ctx.db.run(
    `INSERT INTO donations (id, reference, supporter_name, supporter_email, amount_cents, currency, message, status, at)
     VALUES (?, ?, ?, ?, ?, 'SGD', ?, 'recorded', ?)`,
    [newId('don'), reference, name, email || null, amount, (input.message ?? '').trim().slice(0, 200) || null, ctx.clock().toISOString()],
  );
  recordAudit(ctx, 'donation', 'donation.recorded', reference);
  return { reference, summary: donationSummary(ctx) };
}

export function donationsForAdmin(ctx: Ctx, limit = 20): DonationSummary & { all: { reference: string; name: string; amountCents: number; at: string }[] } {
  const all = ctx.db
    .all('SELECT reference, supporter_name, amount_cents, at FROM donations ORDER BY at DESC LIMIT ?', [
      Math.min(100, Math.max(1, limit)),
    ])
    .map((row) => ({
      reference: String(row.reference),
      name: String(row.supporter_name),
      amountCents: number(row.amount_cents),
      at: String(row.at),
    }));
  return { ...donationSummary(ctx), all };
}
