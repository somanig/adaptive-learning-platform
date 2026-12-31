import { createClient, type Client } from '@libsql/client/web';
import type { Env } from './env';

export function getDb(env: Env): Client | null {
  const url = env.TURSO_DATABASE_URL;
  if (!url) return null;
  return createClient({
    url,
    authToken: env.TURSO_AUTH_TOKEN,
  });
}

export async function dbHealthy(env: Env): Promise<boolean> {
  const db = getDb(env);
  if (!db) return false;
  try {
    await db.execute('SELECT 1');
    return true;
  } catch {
    return false;
  } finally {
    db.close();
  }
}
