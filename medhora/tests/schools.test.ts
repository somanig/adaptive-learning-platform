import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const ADMIN = 'synthetic-admin-1';
const TEACHER = 'synthetic-teacher-1';
const STUDENT = 'synthetic-student-1';

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://unused.example',
};

const worker = createWorker(async (token) => {
  if (token === 'admin-token') return ADMIN;
  if (token === 'teacher-token') return TEACHER;
  if (token === 'student-token') return STUDENT;
  throw new Error('Invalid token');
});

let db: Client;

function migration(...names: string[]) {
  return names.map((name) => readFileSync(join(__dirname, '..', 'migrations', name), 'utf8')).join('\n');
}

function call(path: string, init: { method?: string; body?: unknown; token?: string } = {}) {
  const token = init.token ?? 'admin-token';
  return worker.fetch(new Request(`https://medhora.test${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  }), env);
}

async function seedTeacherClass(name: string): Promise<string> {
  const response = await call('/api/classes', { method: 'POST', body: { name }, token: 'teacher-token' });
  const body = await response.json() as { class: { id: string } };
  return body.class.id;
}

beforeEach(async () => {
  db = createClient({ url: ':memory:' });
  await db.executeMultiple(migration(
    '0001_users_and_profiles.sql',
    '0005_medhora_profiles.sql',
    '0017_teacher_accounts.sql',
    '0019_classes.sql',
    '0027_schools.sql',
  ));
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [ADMIN, 'admin'] });
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [TEACHER, 'student'] });
  await db.execute({
    sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
          VALUES (?, 'teacher', 'Synthetic Teacher', 30, 4, NULL)`,
    args: [TEACHER],
  });
  await db.execute({ sql: 'INSERT INTO teacher_accounts (uid, approved_by) VALUES (?, ?)', args: [TEACHER, ADMIN] });
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [STUDENT, 'student'] });
  await db.execute({
    sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
          VALUES (?, 'student', 'Synthetic Learner', 10, 4, NULL)`,
    args: [STUDENT],
  });
  vi.mocked(getDb).mockReturnValue({
    execute: db.execute.bind(db),
    batch: db.batch.bind(db),
    close: () => {},
  } as unknown as ReturnType<typeof getDb>);
});

describe('admin groups classes by school and cluster', () => {
  it('groups two classes under one school', async () => {
    const first = await seedTeacherClass('Primary 4 Mathematics');
    const second = await seedTeacherClass('Primary 4 Science');

    const created = await call('/api/admin/schools', { method: 'POST', body: { name: 'Synthetic Primary School' } });
    expect(created.status).toBe(201);
    const { school } = await created.json() as { school: { id: string; name: string } };

    for (const classId of [first, second]) {
      const placed = await call('/api/admin/schools/classes', {
        method: 'POST', body: { classId, schoolId: school.id },
      });
      expect(placed.status).toBe(200);
    }

    const grouped = await call('/api/admin/schools');
    expect(grouped.status).toBe(200);
    const body = await grouped.json() as {
      schools: Array<{ id: string; name: string; classes: Array<{ id: string }>; classCount: number }>;
      unplacedClasses: Array<{ id: string }>;
    };
    expect(body.schools).toHaveLength(1);
    expect(body.schools[0]?.name).toBe('Synthetic Primary School');
    expect(body.schools[0]?.classCount).toBe(2);
    expect(body.schools[0]?.classes.map((entry) => entry.id).sort()).toEqual([first, second].sort());
    expect(body.unplacedClasses).toHaveLength(0);
  });

  it('puts a class inside a cluster of its own school', async () => {
    const classId = await seedTeacherClass('Primary 5 Mathematics');
    const { school } = await (await call('/api/admin/schools', {
      method: 'POST', body: { name: 'Synthetic Cluster School' },
    })).json() as { school: { id: string } };

    const clusterResponse = await call('/api/admin/schools/clusters', {
      method: 'POST', body: { schoolId: school.id, name: 'North Cluster' },
    });
    expect(clusterResponse.status).toBe(201);
    const { cluster } = await clusterResponse.json() as { cluster: { id: string } };

    await call('/api/admin/schools/classes', {
      method: 'POST', body: { classId, schoolId: school.id, clusterId: cluster.id },
    });

    const body = await (await call('/api/admin/schools')).json() as {
      schools: Array<{ clusters: Array<{ id: string; name: string; classes: Array<{ id: string }> }>; classes: unknown[] }>;
    };
    expect(body.schools[0]?.clusters).toHaveLength(1);
    expect(body.schools[0]?.clusters[0]?.name).toBe('North Cluster');
    expect(body.schools[0]?.clusters[0]?.classes.map((entry) => entry.id)).toEqual([classId]);
    expect(body.schools[0]?.classes).toHaveLength(0);
  });

  it('shows classes that no school holds yet, so nothing is lost', async () => {
    const classId = await seedTeacherClass('Unplaced Class');
    const body = await (await call('/api/admin/schools')).json() as {
      schools: unknown[];
      unplacedClasses: Array<{ id: string; name: string }>;
    };
    expect(body.schools).toHaveLength(0);
    expect(body.unplacedClasses).toEqual([{ id: classId, name: 'Unplaced Class', members: 0 }]);
  });

  it('moves a class from one school to another', async () => {
    const classId = await seedTeacherClass('Moving Class');
    const first = await (await call('/api/admin/schools', { method: 'POST', body: { name: 'First School' } }))
      .json() as { school: { id: string } };
    const second = await (await call('/api/admin/schools', { method: 'POST', body: { name: 'Second School' } }))
      .json() as { school: { id: string } };

    await call('/api/admin/schools/classes', { method: 'POST', body: { classId, schoolId: first.school.id } });
    await call('/api/admin/schools/classes', { method: 'POST', body: { classId, schoolId: second.school.id } });

    const body = await (await call('/api/admin/schools')).json() as {
      schools: Array<{ name: string; classCount: number }>;
    };
    const byName = Object.fromEntries(body.schools.map((school) => [school.name, school.classCount]));
    expect(byName).toEqual({ 'First School': 0, 'Second School': 1 });
  });

  it('refuses a cluster that belongs to another school', async () => {
    const classId = await seedTeacherClass('Cross Cluster Class');
    const one = await (await call('/api/admin/schools', { method: 'POST', body: { name: 'School One' } }))
      .json() as { school: { id: string } };
    const two = await (await call('/api/admin/schools', { method: 'POST', body: { name: 'School Two' } }))
      .json() as { school: { id: string } };
    const { cluster } = await (await call('/api/admin/schools/clusters', {
      method: 'POST', body: { schoolId: two.school.id, name: 'School Two Cluster' },
    })).json() as { cluster: { id: string } };

    const response = await call('/api/admin/schools/classes', {
      method: 'POST', body: { classId, schoolId: one.school.id, clusterId: cluster.id },
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: 'CLUSTER_SCHOOL_MISMATCH' });
  });

  it('reports an unknown class or school rather than inventing a placement', async () => {
    const { school } = await (await call('/api/admin/schools', { method: 'POST', body: { name: 'Real School' } }))
      .json() as { school: { id: string } };

    const unknownClass = await call('/api/admin/schools/classes', {
      method: 'POST', body: { classId: 'synthetic-class-that-does-not-exist', schoolId: school.id },
    });
    expect(unknownClass.status).toBe(404);

    const classId = await seedTeacherClass('Real Class');
    const unknownSchool = await call('/api/admin/schools/classes', {
      method: 'POST', body: { classId, schoolId: 'synthetic-school-that-does-not-exist' },
    });
    expect(unknownSchool.status).toBe(404);
  });

  it('refuses a nameless school and a nameless cluster', async () => {
    const blank = await call('/api/admin/schools', { method: 'POST', body: { name: '  ' } });
    expect(blank.status).toBe(400);

    const { school } = await (await call('/api/admin/schools', { method: 'POST', body: { name: 'Named School' } }))
      .json() as { school: { id: string } };
    const blankCluster = await call('/api/admin/schools/clusters', {
      method: 'POST', body: { schoolId: school.id, name: '' },
    });
    expect(blankCluster.status).toBe(400);
  });

  it('keeps grouping to admins: a teacher and a student are refused', async () => {
    const teacher = await call('/api/admin/schools', { token: 'teacher-token' });
    expect(teacher.status).toBe(403);
    const student = await call('/api/admin/schools', { token: 'student-token' });
    expect(student.status).toBe(403);
    const anonymous = await call('/api/admin/schools', { token: 'not-a-token' });
    expect(anonymous.status).toBe(401);
  });

  it('never exposes learner names or answers in the grouping', async () => {
    const classId = await seedTeacherClass('Privacy Class');
    const { school } = await (await call('/api/admin/schools', { method: 'POST', body: { name: 'Privacy School' } }))
      .json() as { school: { id: string } };
    await call('/api/admin/schools/classes', { method: 'POST', body: { classId, schoolId: school.id } });

    const raw = await (await call('/api/admin/schools')).text();
    expect(raw).not.toContain('Synthetic Learner');
    expect(raw).not.toContain('fullName');
    expect(raw).toContain('Privacy Class');
  });
});
