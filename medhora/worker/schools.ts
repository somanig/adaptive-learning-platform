import type { Client } from '@libsql/client/web';
import { jsonResponse } from './points';

// TASK-102. An admin groups classes by school and, inside a school, by cluster.
// Grouping is organisation only: it reads class names and member counts, never
// answers or progress, and it never moves a learner between classes.

export type SchoolDb = Pick<Client, 'execute'>;

const MAX_SCHOOLS = 50;
const MAX_CLUSTERS_PER_SCHOOL = 20;

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function nameError(name: string, label: string): string | null {
  if (name.length < 2 || name.length > 80) return `Give the ${label} a name of 2 to 80 characters.`;
  return null;
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

async function isAdmin(db: SchoolDb, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: "SELECT 1 FROM users WHERE uid = ? AND enabled = 1 AND role = 'admin' LIMIT 1",
    args: [uid],
  });
  return result.rows.length > 0;
}

interface ClassRow {
  id: string;
  name: string;
  school_id: string | null;
  cluster_id: string | null;
  members: number;
}

function classSummary(row: ClassRow) {
  return { id: row.id, name: row.name, members: row.members };
}

/**
 * Every open school with its clusters and the classes inside each one, plus the
 * open classes that no school holds yet, so an admin can see what is left to do.
 */
export async function groupClassesBySchool(db: SchoolDb): Promise<Response> {
  const [schools, clusters, classes] = await Promise.all([
    db.execute({ sql: 'SELECT id, name FROM schools WHERE closed_at IS NULL ORDER BY name COLLATE NOCASE', args: [] }),
    db.execute({ sql: 'SELECT id, school_id, name FROM clusters WHERE closed_at IS NULL ORDER BY name COLLATE NOCASE', args: [] }),
    db.execute({
      sql: `SELECT c.id, c.name, p.school_id, p.cluster_id,
              (SELECT COUNT(*) FROM class_members m WHERE m.class_id = c.id AND m.left_at IS NULL) AS members
            FROM classes c
            LEFT JOIN class_placements p ON p.class_id = c.id
            WHERE c.closed_at IS NULL
            ORDER BY c.name COLLATE NOCASE`,
      args: [],
    }),
  ]);

  const classRows: ClassRow[] = classes.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    school_id: row.school_id == null ? null : String(row.school_id),
    cluster_id: row.cluster_id == null ? null : String(row.cluster_id),
    members: int(row.members),
  }));

  const groups = schools.rows.map((school) => {
    const schoolId = String(school.id);
    const schoolClasses = classRows.filter((row) => row.school_id === schoolId);
    const schoolClusters = clusters.rows
      .filter((cluster) => String(cluster.school_id) === schoolId)
      .map((cluster) => {
        const clusterId = String(cluster.id);
        return {
          id: clusterId,
          name: String(cluster.name),
          classes: schoolClasses.filter((row) => row.cluster_id === clusterId).map(classSummary),
        };
      });
    return {
      id: schoolId,
      name: String(school.name),
      clusters: schoolClusters,
      classes: schoolClasses.filter((row) => row.cluster_id == null).map(classSummary),
      classCount: schoolClasses.length,
      memberCount: schoolClasses.reduce((total, row) => total + row.members, 0),
    };
  });

  return jsonResponse({
    schools: groups,
    unplacedClasses: classRows.filter((row) => row.school_id == null).map(classSummary),
  });
}

export async function createSchool(db: SchoolDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  const name = text(body.name);
  const problem = nameError(name, 'school');
  if (problem) return jsonResponse({ error: problem }, 400);

  const total = await db.execute({ sql: 'SELECT COUNT(*) AS total FROM schools WHERE closed_at IS NULL', args: [] });
  if (int(total.rows[0]?.total) >= MAX_SCHOOLS) {
    return jsonResponse({ error: `There are already ${MAX_SCHOOLS} open schools. Close one first.`, code: 'SCHOOL_LIMIT' }, 409);
  }

  const id = crypto.randomUUID();
  await db.execute({
    sql: 'INSERT INTO schools (id, name, created_by) VALUES (?, ?, ?)',
    args: [id, name, uid],
  });
  return jsonResponse({ school: { id, name }, created: true }, 201);
}

export async function createCluster(db: SchoolDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  const schoolId = text(body.schoolId);
  const name = text(body.name);
  if (!schoolId) return jsonResponse({ error: 'Choose the school for this cluster.' }, 400);
  const problem = nameError(name, 'cluster');
  if (problem) return jsonResponse({ error: problem }, 400);

  const school = await db.execute({
    sql: 'SELECT 1 FROM schools WHERE id = ? AND closed_at IS NULL',
    args: [schoolId],
  });
  if (!school.rows.length) return jsonResponse({ error: 'That school does not exist.' }, 404);

  const total = await db.execute({
    sql: 'SELECT COUNT(*) AS total FROM clusters WHERE school_id = ? AND closed_at IS NULL',
    args: [schoolId],
  });
  if (int(total.rows[0]?.total) >= MAX_CLUSTERS_PER_SCHOOL) {
    return jsonResponse({ error: `That school already has ${MAX_CLUSTERS_PER_SCHOOL} clusters.`, code: 'CLUSTER_LIMIT' }, 409);
  }

  const id = crypto.randomUUID();
  await db.execute({
    sql: 'INSERT INTO clusters (id, school_id, name, created_by) VALUES (?, ?, ?, ?)',
    args: [id, schoolId, name, uid],
  });
  return jsonResponse({ cluster: { id, schoolId, name }, created: true }, 201);
}

export async function placeClass(db: SchoolDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  const classId = text(body.classId);
  const schoolId = text(body.schoolId);
  const clusterId = text(body.clusterId);
  if (!classId) return jsonResponse({ error: 'Choose the class to place.' }, 400);
  if (!schoolId) return jsonResponse({ error: 'Choose the school for this class.' }, 400);

  const classroom = await db.execute({
    sql: 'SELECT name FROM classes WHERE id = ? AND closed_at IS NULL',
    args: [classId],
  });
  if (!classroom.rows.length) return jsonResponse({ error: 'That class does not exist.' }, 404);

  const school = await db.execute({
    sql: 'SELECT 1 FROM schools WHERE id = ? AND closed_at IS NULL',
    args: [schoolId],
  });
  if (!school.rows.length) return jsonResponse({ error: 'That school does not exist.' }, 404);

  if (clusterId) {
    const cluster = await db.execute({
      sql: 'SELECT school_id FROM clusters WHERE id = ? AND closed_at IS NULL',
      args: [clusterId],
    });
    if (!cluster.rows.length) return jsonResponse({ error: 'That cluster does not exist.' }, 404);
    if (String(cluster.rows[0]?.school_id) !== schoolId) {
      return jsonResponse({ error: 'That cluster belongs to another school.', code: 'CLUSTER_SCHOOL_MISMATCH' }, 409);
    }
  }

  await db.execute({
    sql: `INSERT INTO class_placements (class_id, school_id, cluster_id, placed_by)
          VALUES (?, ?, ?, ?)
          ON CONFLICT (class_id) DO UPDATE SET
            school_id = excluded.school_id,
            cluster_id = excluded.cluster_id,
            placed_by = excluded.placed_by,
            placed_at = datetime('now')`,
    args: [classId, schoolId, clusterId || null, uid],
  });

  return jsonResponse({
    placement: { classId, className: String(classroom.rows[0]?.name), schoolId, clusterId: clusterId || null },
    placed: true,
  });
}

export async function handleSchoolRoute(
  db: SchoolDb,
  uid: string,
  url: URL,
  request: Request,
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/admin/schools')) return null;
  if (!(await isAdmin(db, uid))) return jsonResponse({ error: 'An admin account is required.' }, 403);

  const path = url.pathname.slice('/api/admin/schools'.length) || '/';
  const method = request.method;

  if (path === '/' && method === 'GET') return groupClassesBySchool(db);
  if (path === '/' && method === 'POST') {
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return createSchool(db, uid, body);
  }
  if (path === '/clusters' && method === 'POST') {
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return createCluster(db, uid, body);
  }
  if (path === '/classes' && method === 'POST') {
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return placeClass(db, uid, body);
  }
  return jsonResponse({ error: 'Not found.' }, 404);
}
