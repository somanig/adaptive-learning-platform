import { createLibsqlClient, LibsqlSqlClient } from '../adapters/turso/libsqlClient';
import type { DailyHealthCounts } from '../shared';
import { readSuccessfulAnswers } from './answerMetrics';
import { readCloudflareWorkersMetrics } from './cloudflareMetrics';
import { HttpEmailSender } from './email';
import type { WorkerEnv } from './env';
import { createHealthEmailJob, type HealthEmailJob, type HealthMetricsReader } from './healthEmail';

function text(value: string | undefined): string {
  return (value ?? '').trim();
}

/** Builds the daily health email job, or null when any secret is missing. */
export function createDailyHealthEmailJob(env: WorkerEnv): HealthEmailJob | null {
  const from = text(env.HEALTH_EMAIL_FROM);
  const to = text(env.HEALTH_EMAIL_TO);
  const endpoint = text(env.EMAIL_PROVIDER_URL);
  const apiKey = text(env.EMAIL_PROVIDER_API_KEY);
  const accountId = text(env.CLOUDFLARE_ACCOUNT_ID);
  const apiToken = text(env.CLOUDFLARE_API_TOKEN);
  const databaseUrl = text(env.TURSO_DATABASE_URL);
  if (!from || !to || !endpoint || !apiKey || !accountId || !apiToken || !databaseUrl) {
    return null;
  }
  const authToken = text(env.TURSO_AUTH_TOKEN);
  const scriptName = text(env.CLOUDFLARE_WORKER_NAME) || 'medhora';
  const sender = new HttpEmailSender({ endpoint, apiKey });
  const metrics: HealthMetricsReader = {
    async read(now: Date): Promise<DailyHealthCounts> {
      const [requests, successfulAnswers] = await Promise.all([
        readCloudflareWorkersMetrics(now, { accountId, apiToken, scriptName }),
        readAnswers(databaseUrl, authToken, now),
      ]);
      return {
        requests: requests.requests,
        errors: requests.errors,
        successfulAnswers,
      };
    },
  };
  return createHealthEmailJob({ from, to, metrics, sender });
}

async function readAnswers(databaseUrl: string, authToken: string, now: Date): Promise<number> {
  const client = createLibsqlClient(authToken ? { url: databaseUrl, authToken } : { url: databaseUrl });
  try {
    return await readSuccessfulAnswers(new LibsqlSqlClient(client), now);
  } finally {
    client.close();
  }
}
