import type { Client } from '@libsql/client/web';

// TASK-101. A class list arrives as CSV before the children have accounts. Each row
// becomes a roster entry with its own short code; the child claims the entry and
// joins the class. The file is parsed and validated before a single row is written,
// so a bad file changes nothing and the teacher can fix it and try again.

type Db = Pick<Client, 'execute'>;

export const MAX_IMPORT_ROWS = 200;
const LABEL_MAX = 60;
const CODE_ALPHABET = 'ACDEFGHJKLMNPQRTUVWXY34679';
const CODE_LENGTH = 6;

export type ParsedList = { labels: string[] } | { error: string };
export type ImportedEntry = { id: string; label: string; joinCode: string; claimed: boolean };
export type RosterView = { classId: string; entries: ImportedEntry[]; waiting: number; joined: number };

// A minimal RFC 4180 reader: quotes may contain commas, and "" inside quotes is a
// literal quote. Anything else is a plain cell.
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quoted) {
      if (character === '"' && line[index + 1] === '"') { cell += '"'; index += 1; continue; }
      if (character === '"') { quoted = false; continue; }
      cell += character;
      continue;
    }
    if (character === '"') { quoted = true; continue; }
    if (character === ',') { cells.push(cell); cell = ''; continue; }
    cell += character;
  }
  cells.push(cell);
  return cells.map((value) => value.trim());
}

const HEADER = /^(?:name|names|label|labels|student|students|learner|learners)$/i;

export function parseClassList(text: string): ParsedList {
  if (typeof text !== 'string' || text.trim() === '') return { error: 'The file is empty. Paste one student per line.' };
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length === 0) return { error: 'The file is empty. Paste one student per line.' };

  const rows = lines.map(splitCsvLine);
  const first = rows[0]?.[0] ?? '';
  // A first row that is a heading word is always a heading, even alone, so a file
  // with no students is reported instead of importing a learner called 'name'.
  const body = HEADER.test(first) && rows[0]?.length === 1 ? rows.slice(1) : rows;
  if (body.length === 0) return { error: 'The file has a heading row and no students.' };
  if (body.length > MAX_IMPORT_ROWS) return { error: `A file can hold up to ${MAX_IMPORT_ROWS} students. Split it into two files.` };

  const labels: string[] = [];
  const seen = new Set<string>();
  for (const [index, row] of body.entries()) {
    const label = (row[0] ?? '').replace(/\s+/g, ' ').trim();
    const line = index + 1;
    if (!label) return { error: `Line ${line} has no name.` };
    if (label.length > LABEL_MAX) return { error: `Line ${line} is longer than ${LABEL_MAX} characters.` };
    if (/[@/\\<>]|https?:/i.test(label)) return { error: `Line ${line} looks like an address or a link. Use a class list, not contact details.` };
    if (!/\p{L}/u.test(label)) return { error: `Line ${line} needs a name with letters in it.` };
    const key = label.toLowerCase();
    if (seen.has(key)) return { error: `Line ${line} repeats "${label}".` };
    seen.add(key);
    labels.push(label);
  }
  return { labels };
}

export function makeJoinCode(): string {
  let code = '';
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

async function uniqueCode(db: Db): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = makeJoinCode();
    const clash = await db.execute({ sql: 'SELECT id FROM class_roster_entries WHERE join_code = ?', args: [code] });
    if (clash.rows.length === 0) return code;
  }
  throw new Error('Could not make a free join code.');
}

async function ownedOpenClass(db: Db, teacherUid: string, classId: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT id FROM classes WHERE id = ? AND created_by = ? AND closed_at IS NULL',
    args: [classId, teacherUid],
  });
  return result.rows.length > 0;
}

export async function importClassList(
  db: Db,
  teacherUid: string,
  classId: string,
  csv: unknown,
): Promise<{ added: number; entries: ImportedEntry[] } | { error: string }> {
  if (!classId) return { error: 'Choose a class first.' };
  if (!(await ownedOpenClass(db, teacherUid, classId))) return { error: 'Class not found.' };
  const parsed = parseClassList(typeof csv === 'string' ? csv : '');
  if ('error' in parsed) return parsed;

  const existing = await db.execute({
    sql: 'SELECT label FROM class_roster_entries WHERE class_id = ?',
    args: [classId],
  });
  const taken = new Set(existing.rows.map((row) => String(row.label).toLowerCase()));
  const labels = parsed.labels.filter((label) => !taken.has(label.toLowerCase()));
  if (labels.length === 0) return { error: 'Every student in that file is already in this class list.' };

  const entries: ImportedEntry[] = [];
  for (const label of labels) {
    const code = await uniqueCode(db);
    const id = `roster-${code.toLowerCase()}`;
    await db.execute({
      sql: `INSERT INTO class_roster_entries (id, class_id, label, join_code) VALUES (?, ?, ?, ?)`,
      args: [id, classId, label, code],
    });
    entries.push({ id, label, joinCode: code, claimed: false });
  }
  return { added: entries.length, entries };
}

export async function readRoster(db: Db, teacherUid: string, classId: string): Promise<RosterView | { error: string }> {
  if (!(await ownedOpenClass(db, teacherUid, classId))) return { error: 'Class not found.' };
  const result = await db.execute({
    sql: `SELECT id, label, join_code, claimed_by FROM class_roster_entries
          WHERE class_id = ? ORDER BY claimed_by IS NULL, label`,
    args: [classId],
  });
  const entries = result.rows.map((row) => ({
    id: String(row.id),
    label: String(row.label),
    joinCode: String(row.join_code),
    claimed: row.claimed_by !== null && row.claimed_by !== undefined,
  }));
  return {
    classId,
    entries,
    waiting: entries.filter((entry) => !entry.claimed).length,
    joined: entries.filter((entry) => entry.claimed).length,
  };
}

export async function claimRosterEntry(
  db: Db,
  studentUid: string,
  rawCode: unknown,
): Promise<{ classId: string; label: string; duplicate: boolean } | { error: string }> {
  const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
  if (!code) return { error: 'Type the code your teacher gave you.' };
  const result = await db.execute({
    sql: 'SELECT id, class_id, label, claimed_by FROM class_roster_entries WHERE join_code = ?',
    args: [code],
  });
  const entry = result.rows[0];
  if (!entry) return { error: 'That code is not in a class list.' };
  if (entry.claimed_by !== null && entry.claimed_by !== undefined) {
    return String(entry.claimed_by) === studentUid
      ? { classId: String(entry.class_id), label: String(entry.label), duplicate: true }
      : { error: 'That code has already been used.' };
  }
  const classroom = await db.execute({
    sql: 'SELECT id FROM classes WHERE id = ? AND closed_at IS NULL',
    args: [String(entry.class_id)],
  });
  if (classroom.rows.length === 0) return { error: 'That class is closed.' };

  const already = await db.execute({
    sql: 'SELECT uid FROM class_members WHERE class_id = ? AND uid = ? AND left_at IS NULL',
    args: [String(entry.class_id), studentUid],
  });
  if (already.rows.length === 0) {
    await db.execute({
      sql: `INSERT INTO class_members (class_id, uid, joined_at) VALUES (?, ?, datetime('now'))
            ON CONFLICT(class_id, uid) DO UPDATE SET left_at = NULL, joined_at = datetime('now')`,
      args: [String(entry.class_id), studentUid],
    });
  }
  await db.execute({
    sql: `UPDATE class_roster_entries SET claimed_by = ?, claimed_at = datetime('now')
          WHERE id = ? AND claimed_by IS NULL`,
    args: [studentUid, String(entry.id)],
  });
  return { classId: String(entry.class_id), label: String(entry.label), duplicate: false };
}
