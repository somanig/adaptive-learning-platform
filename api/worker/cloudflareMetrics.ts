import { DAILY_HEALTH_WINDOW_MS } from '../shared';
import type { FetchLike } from './email';

export interface RequestMetrics {
  requests: number;
  errors: number;
}

export interface CloudflareMetricsOptions {
  accountId: string;
  apiToken: string;
  scriptName: string;
  fetchImpl?: FetchLike;
}

const ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';
const QUERY = `query DailyHealth($accountTag: String!, $scriptName: String!, $since: Time!, $until: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      workersInvocationsAdaptive(limit: 10000, filter: { scriptName: $scriptName, datetime_geq: $since, datetime_leq: $until }) {
        sum { requests errors }
      }
    }
  }
}`;

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function array(value: unknown): readonly unknown[] | null {
  return Array.isArray(value) ? value : null;
}

function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('Cloudflare metrics returned an invalid count.');
  }
  return value;
}

/** Reads the fixed Workers Analytics totals from a GraphQL response. */
export function parseCloudflareWorkersMetrics(body: unknown): RequestMetrics {
  const root = object(body);
  const data = object(root?.data);
  const viewer = object(data?.viewer);
  const accounts = array(viewer?.accounts);
  const account = object(accounts?.[0]);
  const rows = array(account?.workersInvocationsAdaptive);
  if (!rows) throw new Error('Cloudflare metrics response has no Workers rows.');

  let requests = 0;
  let errors = 0;
  for (const row of rows) {
    const sum = object(object(row)?.sum);
    requests += count(sum?.requests);
    errors += count(sum?.errors);
  }
  return { requests, errors };
}

/** Fetches 24-hour request and 5xx totals for one Worker. */
export async function readCloudflareWorkersMetrics(
  now: Date,
  options: CloudflareMetricsOptions,
): Promise<RequestMetrics> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${options.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        accountTag: options.accountId,
        scriptName: options.scriptName,
        since: new Date(now.getTime() - DAILY_HEALTH_WINDOW_MS).toISOString(),
        until: now.toISOString(),
      },
    }),
  });
  if (!response.ok) throw new Error('Cloudflare metrics request failed.');
  const body: unknown = await response.json().catch(() => null);
  const root = object(body);
  const errors = array(root?.errors);
  if (errors && errors.length > 0) throw new Error('Cloudflare metrics query failed.');
  return parseCloudflareWorkersMetrics(body);
}
