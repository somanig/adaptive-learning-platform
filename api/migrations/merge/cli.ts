import { pathToFileURL } from 'node:url';
import { runBackfill } from './backfill';
import { DEFAULT_BATCH_SIZE, MAX_BATCH_SIZE } from './constants';
import { MergeError, isMergeError } from './errors';
import type { SqlClient, SqlValue } from './sqlClient';

export interface CliArgs {
  apply: boolean;
  batchSize: number;
  help: boolean;
}

/** --apply is required for any write. The default is a dry run. */
export function parseArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = { apply: false, batchSize: DEFAULT_BATCH_SIZE, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === '--apply') {
      args.apply = true;
    } else if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg === '--batch-size' || arg.startsWith('--batch-size=')) {
      const raw = arg === '--batch-size' ? argv[i + 1] : arg.slice('--batch-size='.length);
      if (arg === '--batch-size') i += 1;
      const parsed = Number(raw);
      if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_BATCH_SIZE) {
        throw new MergeError('invalid_input', `Batch size must be between 1 and ${MAX_BATCH_SIZE}.`);
      }
      args.batchSize = parsed;
    } else {
      throw new MergeError('invalid_input', `Unknown argument: ${arg}`);
    }
  }
  return args;
}

const USAGE = [
  'Usage: tsx api/migrations/merge/cli.ts [--apply] [--batch-size N]',
  'Default is a dry run. --apply copies rows and renames roles.',
  'Needs TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for the target database.',
  'Never point this at the live Turso database without a backup and approval.',
].join('\n');

async function createTursoClient(): Promise<SqlClient> {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) {
    throw new MergeError('invalid_input', 'TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required.');
  }
  const libsql = await import('@libsql/client');
  const client = libsql.createClient({ url, authToken });
  return {
    async query<T>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
      const result = await client.execute({ sql, args: [...params] });
      return result.rows as unknown as T[];
    },
    async run(sql: string, params: readonly SqlValue[] = []): Promise<number> {
      const result = await client.execute({ sql, args: [...params] });
      return Number(result.rowsAffected ?? 0);
    },
  };
}

async function main(argv: readonly string[]): Promise<void> {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return;
  }
  const client = await createTursoClient();
  const report = await runBackfill(client, { apply: args.apply, batchSize: args.batchSize });
  console.log(JSON.stringify(report, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    if (isMergeError(error)) {
      console.error(`Merge failed [${error.code}]: ${error.message}`);
    } else {
      console.error('Merge failed:', error instanceof Error ? error.message : String(error));
    }
    process.exit(1);
  });
}
