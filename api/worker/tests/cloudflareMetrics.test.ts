import assert from 'node:assert/strict';
import test from 'node:test';
import type { FetchLike } from '../email';
import { parseCloudflareWorkersMetrics, readCloudflareWorkersMetrics } from '../cloudflareMetrics';

const NOW = new Date('2027-03-01T00:00:00.000Z');

function graphBody(rows: readonly { requests: number; errors: number }[]): unknown {
  return {
    data: {
      viewer: {
        accounts: [{ workersInvocationsAdaptive: rows.map((row) => ({ sum: row })) }],
      },
    },
  };
}

test('Workers Analytics rows are summed into request and error totals', () => {
  const result = parseCloudflareWorkersMetrics(graphBody([
    { requests: 100, errors: 2 },
    { requests: 50, errors: 3 },
  ]));
  assert.deepEqual(result, { requests: 150, errors: 5 });
});

test('an empty Workers Analytics window returns zero counts', () => {
  assert.deepEqual(parseCloudflareWorkersMetrics(graphBody([])), { requests: 0, errors: 0 });
});

test('an invalid analytics count fails closed', () => {
  assert.throws(
    () => parseCloudflareWorkersMetrics(graphBody([{ requests: -1, errors: 0 }])),
    /invalid count/,
  );
  assert.throws(() => parseCloudflareWorkersMetrics({}), /no Workers rows/);
});

test('the reader posts the 24-hour window with the analytics token', async () => {
  let seenInit: RequestInit | undefined;
  const fetchImpl: FetchLike = async (_url, init) => {
    seenInit = init;
    return new Response(JSON.stringify(graphBody([{ requests: 10, errors: 1 }])), { status: 200 });
  };
  const result = await readCloudflareWorkersMetrics(NOW, {
    accountId: 'account-synthetic',
    apiToken: 'token-synthetic',
    scriptName: 'medhora',
    fetchImpl,
  });
  assert.deepEqual(result, { requests: 10, errors: 1 });
  assert.equal(new Headers(seenInit?.headers ?? {}).get('Authorization'), 'Bearer token-synthetic');
  const body = JSON.parse(String(seenInit?.body)) as {
    variables: { accountTag: string; scriptName: string; since: string; until: string };
  };
  assert.equal(body.variables.accountTag, 'account-synthetic');
  assert.equal(body.variables.scriptName, 'medhora');
  assert.equal(body.variables.since, '2027-02-28T00:00:00.000Z');
  assert.equal(body.variables.until, NOW.toISOString());
});

test('a provider or GraphQL error throws a safe error', async () => {
  const failing: FetchLike = async () => new Response('nope', { status: 403 });
  await assert.rejects(
    () => readCloudflareWorkersMetrics(NOW, {
      accountId: 'account-synthetic',
      apiToken: 'token-synthetic',
      scriptName: 'medhora',
      fetchImpl: failing,
    }),
    /Cloudflare metrics request failed/,
  );
  const graphError: FetchLike = async () => new Response(JSON.stringify({ errors: [{ message: 'bad' }] }), { status: 200 });
  await assert.rejects(
    () => readCloudflareWorkersMetrics(NOW, {
      accountId: 'account-synthetic',
      apiToken: 'token-synthetic',
      scriptName: 'medhora',
      fetchImpl: graphError,
    }),
    /Cloudflare metrics query failed/,
  );
});
