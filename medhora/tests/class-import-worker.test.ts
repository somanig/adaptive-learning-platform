import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient, type Client } from '@libsql/client';
import {
  claimRosterEntry,
  importClassList,
  MAX_IMPORT_ROWS,
  parseClassList,
  readRoster,
  splitCsvLine,
} from '../worker/classImport';

// TASK-101. The CSV is read and the roster is written against a real libsql
// database, so the parsing rules, the one-code-per-learner rule and the claim are
// the code the Worker runs.

const TEACHER = 'firebase-teacher-1';
const OTHER_TEACHER = 'firebase-teacher-2';
const STUDENT = 'firebase-student-1';
const SECOND_STUDENT = 'firebase-student-2';
const CLASS_ID = 'class-abcdefgh';

let dir = '';
let db: Client;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-import-'));
  db = createClient({ url: `file:${join(dir, 'import.db')}` });
  await db.batch([
    `CREATE TABLE classes (id TEXT PRIMARY KEY, name TEXT, join_code TEXT UNIQUE, created_by TEXT, created_at TEXT, closed_at TEXT)`,
    `CREATE TABLE class_members (class_id TEXT, uid TEXT, joined_at TEXT, left_at TEXT, PRIMARY KEY (class_id, uid))`,
    `CREATE TABLE class_roster_entries (id TEXT PRIMARY KEY, class_id TEXT NOT NULL, label TEXT NOT NULL,
       join_code TEXT NOT NULL UNIQUE, created_at TEXT, claimed_by TEXT, claimed_at TEXT)`,
  ], 'write');
  await db.execute({
    sql: `INSERT INTO classes VALUES (?, 'P5 Comets', 'ABCDEF', ?, '2027-01-01', NULL)`,
    args: [CLASS_ID, TEACHER],
  });
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('reading a class list', () => {
  it('reads one name per line and ignores blank lines', () => {
    expect(parseClassList('Comet\n\nMeteor\n   \nNova\n')).toEqual({ labels: ['Comet', 'Meteor', 'Nova'] });
  });

  it('skips a heading row', () => {
    expect(parseClassList('name\nComet\nMeteor')).toEqual({ labels: ['Comet', 'Meteor'] });
    expect(parseClassList('Learners\nComet')).toEqual({ labels: ['Comet'] });
  });

  it('reads a quoted cell that holds a comma', () => {
    expect(splitCsvLine('"Comet, Blue",P5')).toEqual(['Comet, Blue', 'P5']);
    expect(parseClassList('"Comet, Blue"')).toEqual({ labels: ['Comet, Blue'] });
  });

  it('takes the first column when a file holds more columns', () => {
    expect(parseClassList('Comet,Group A\nMeteor,Group B')).toEqual({ labels: ['Comet', 'Meteor'] });
  });

  it('refuses an empty file, and a file with only a heading', () => {
    expect(parseClassList('')).toHaveProperty('error');
    expect(parseClassList('   \n ')).toHaveProperty('error');
    expect(parseClassList('name')).toHaveProperty('error');
  });

  it('refuses an address or a link instead of a name', () => {
    expect(parseClassList('someone@example.com')).toHaveProperty('error');
    expect(parseClassList('http://example.com')).toHaveProperty('error');
    expect(parseClassList('Comet\n/notes')).toHaveProperty('error');
  });

  it('refuses a row with no letters, an over-long row, and a repeated name', () => {
    expect(parseClassList('12345')).toHaveProperty('error');
    expect(parseClassList('a'.repeat(61))).toHaveProperty('error');
    expect(parseClassList('Comet\ncomet')).toHaveProperty('error');
  });

  it('refuses a file that is too large to be one class', () => {
    const many = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, index) => `Learner ${index + 1}`).join('\n');
    expect(parseClassList(many)).toHaveProperty('error');
  });
});

describe('importing into a class', () => {
  it('writes one entry with its own code per name', async () => {
    const outcome = await importClassList(db, TEACHER, CLASS_ID, 'Comet\nMeteor');
    expect(outcome).toHaveProperty('added', 2);
    const entries = (outcome as { entries: { label: string; joinCode: string }[] }).entries;
    expect(entries.map((entry) => entry.label)).toEqual(['Comet', 'Meteor']);
    expect(new Set(entries.map((entry) => entry.joinCode)).size).toBe(2);
    expect(entries[0]?.joinCode).toMatch(/^[A-Z0-9]{6}$/);
  });

  it('keeps learners from another class out of this one', async () => {
    await db.execute({ sql: `INSERT INTO classes VALUES ('class-other-1', 'P5 Others', 'GHIJKL', ?, '2027-01-01', NULL)`, args: [TEACHER] });
    await importClassList(db, TEACHER, 'class-other-1', 'Nova');
    await importClassList(db, TEACHER, CLASS_ID, 'Comet');
    const mine = await readRoster(db, TEACHER, CLASS_ID);
    expect((mine as { entries: unknown[] }).entries).toHaveLength(1);
  });

  it('refuses a class the teacher does not own', async () => {
    const outcome = await importClassList(db, OTHER_TEACHER, CLASS_ID, 'Comet');
    expect(outcome).toHaveProperty('error');
  });

  it('refuses a closed class', async () => {
    await db.execute({ sql: `UPDATE classes SET closed_at = '2027-01-02' WHERE id = ?`, args: [CLASS_ID] });
    expect(await importClassList(db, TEACHER, CLASS_ID, 'Comet')).toHaveProperty('error');
  });

  it('adds only the new names on a second import', async () => {
    await importClassList(db, TEACHER, CLASS_ID, 'Comet\nMeteor');
    const again = await importClassList(db, TEACHER, CLASS_ID, 'Comet\nNova');
    expect(again).toHaveProperty('added', 1);
    expect((again as { entries: { label: string }[] }).entries.map((entry) => entry.label)).toEqual(['Nova']);
  });

  it('refuses a file that is entirely already in the class', async () => {
    await importClassList(db, TEACHER, CLASS_ID, 'Comet');
    expect(await importClassList(db, TEACHER, CLASS_ID, 'comet')).toHaveProperty('error');
  });

  it('reports how many learners are waiting and how many joined', async () => {
    await importClassList(db, TEACHER, CLASS_ID, 'Comet\nMeteor');
    const before = await readRoster(db, TEACHER, CLASS_ID);
    expect(before).toMatchObject({ waiting: 2, joined: 0 });
  });
});

describe('a learner claiming their code', () => {
  async function firstCode() {
    const outcome = await importClassList(db, TEACHER, CLASS_ID, 'Comet');
    return (outcome as { entries: { joinCode: string }[] }).entries[0]!.joinCode;
  }

  it('puts the learner in the class and marks the entry used', async () => {
    const code = await firstCode();
    expect(await claimRosterEntry(db, STUDENT, code.toLowerCase())).toMatchObject({ classId: CLASS_ID, duplicate: false });
    const members = await db.execute({ sql: 'SELECT uid FROM class_members WHERE class_id = ?', args: [CLASS_ID] });
    expect(members.rows.map((row) => String(row.uid))).toEqual([STUDENT]);
    expect(await readRoster(db, TEACHER, CLASS_ID)).toMatchObject({ waiting: 0, joined: 1 });
  });

  it('is idempotent for the same learner and refuses a second learner', async () => {
    const code = await firstCode();
    await claimRosterEntry(db, STUDENT, code);
    expect(await claimRosterEntry(db, STUDENT, code)).toMatchObject({ duplicate: true });
    expect(await claimRosterEntry(db, SECOND_STUDENT, code)).toHaveProperty('error');
  });

  it('refuses an unknown code, an empty code and a closed class', async () => {
    expect(await claimRosterEntry(db, STUDENT, 'ZZZZZZ')).toHaveProperty('error');
    expect(await claimRosterEntry(db, STUDENT, '  ')).toHaveProperty('error');
    const code = await firstCode();
    await db.execute({ sql: `UPDATE classes SET closed_at = '2027-01-02' WHERE id = ?`, args: [CLASS_ID] });
    expect(await claimRosterEntry(db, STUDENT, code)).toHaveProperty('error');
  });
});
