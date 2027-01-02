import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Client } from '@libsql/client';
import type { SqlClient } from '../../sqlClient';
import { LibsqlSqlClient, createLibsqlClient } from '../libsqlClient';

// Real database harness for adapter SQL tests. It uses the same @libsql/client
// connection as production. If TURSO_TEST_BRANCH_URL and TURSO_TEST_BRANCH_TOKEN
// are set, it connects to that Turso branch database. Otherwise it opens a real
// local libSQL database file in a temp folder. No fake SQL client is used here.
const MIGRATIONS = [
  'api/shared/migrations/0001_shared.sql',
  'api/content/migrations/0001_content.sql',
  'api/content/migrations/0002_content_review_release.sql',
  'api/content/migrations/0003_content_review_release_audit.sql',
  'api/content/migrations/0004_content_question_reports.sql',
  'api/practice/migrations/0001_practice.sql',
  'api/practice/migrations/0002_practice_method.sql',
  'api/learning/migrations/0001_learning.sql',
  'api/identity/migrations/0001_identity.sql',
  'api/guardian/migrations/0001_guardian.sql',
  'api/guardian/migrations/0002_weekly_parent_emails.sql',
  'api/guardian/migrations/0003_homework.sql',
  'api/backup/migrations/0001_backup.sql',
  'api/adapters/turso/migrations/0001_domain_tables.sql',
];

export interface TestDatabase {
  client: Client;
  sql: SqlClient;
  label: 'turso-branch' | 'local-libsql-file';
  close(): void;
}

function splitStatements(source: string): string[] {
  const withoutComments = source
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return withoutComments
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

export async function openTestDatabase(): Promise<TestDatabase> {
  const branchUrl = process.env.TURSO_TEST_BRANCH_URL;
  const branchToken = process.env.TURSO_TEST_BRANCH_TOKEN;
  let dir = '';
  let url = branchUrl ?? '';
  if (!branchUrl) {
    dir = mkdtempSync(join(tmpdir(), 'task022-turso-'));
    url = `file:${join(dir, 'test.db')}`;
  }
  const client = createLibsqlClient(branchToken ? { url, authToken: branchToken } : { url });
  for (const file of MIGRATIONS) {
    const statements = splitStatements(readFileSync(join(process.cwd(), file), 'utf8'));
    for (const statement of statements) {
      try {
        await client.execute(statement);
      } catch (error) {
        // A shared branch database may already have the later add-column migration.
        const message = error instanceof Error ? error.message : String(error);
        if (!/duplicate column name/i.test(message)) throw error;
      }
    }
  }
  return {
    client,
    sql: new LibsqlSqlClient(client),
    label: branchUrl ? 'turso-branch' : 'local-libsql-file',
    close(): void {
      client.close();
      if (dir) rmSync(dir, { recursive: true, force: true });
    },
  };
}
