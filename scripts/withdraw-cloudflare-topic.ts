// Safe, dry-run-first withdrawal of one topic release through the audited admin API.
// Withdrawal clears release fields only. It never deletes learner attempts or progress.
export interface WithdrawRequest {
  url: string;
  method: 'POST';
  body: { topicIds: string[]; note: string };
}

export interface WithdrawOptions {
  baseUrl?: string;
  topicId?: string;
  note?: string;
  execute?: boolean;
}

const defaultBaseUrl = 'https://adaptive-p6-pilot.gksomani.workers.dev';

export function buildWithdrawRequest(baseUrl: string, topicId: string, note: string): WithdrawRequest {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) {
    throw new Error('Base URL must use https.');
  }
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(topicId)) throw new Error('Invalid topic id.');
  const cleanNote = note.trim();
  if (!cleanNote || cleanNote.length > 1000) throw new Error('A reason of 1 to 1000 characters is required.');
  return { url: new URL('/api/withdraw-batch', parsed).toString(), method: 'POST', body: { topicIds: [topicId], note: cleanNote } };
}

export function parseArgs(argv: string[]): WithdrawOptions {
  const options: WithdrawOptions = { baseUrl: defaultBaseUrl, execute: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--execute') options.execute = true;
    else if (value === '--base-url' || value === '--topic-id' || value === '--note') {
      const next = argv[index + 1];
      if (!next) throw new Error(`Missing value for ${value}.`);
      if (value === '--base-url') options.baseUrl = next;
      else if (value === '--topic-id') options.topicId = next;
      else options.note = next;
      index += 1;
    } else if (value !== '--help' && value !== '-h') throw new Error(`Unknown argument: ${value}`);
  }
  return options;
}

export async function executeWithdraw(
  request: WithdrawRequest,
  token: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  if (!token?.trim()) throw new Error('PILOT_ADMIN_TOKEN is required for --execute.');
  const response = await fetchImpl(request.url, {
    method: request.method,
    headers: { Authorization: 'Bearer ' + token.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify(request.body),
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(String(data.error ?? `Topic withdrawal failed with HTTP ${response.status}.`));
  return data;
}

export async function runWithdraw(argv: string[], token: string | undefined) {
  const options = parseArgs(argv);
  if (!options.topicId || !options.note) throw new Error('--topic-id and --note are required.');
  const request = buildWithdrawRequest(options.baseUrl ?? defaultBaseUrl, options.topicId, options.note);
  if (!options.execute) return { dry_run: true, request };
  return { dry_run: false, request, response: await executeWithdraw(request, token) };
}

if (process.argv[1] && process.argv[1].endsWith('withdraw-cloudflare-topic.ts')) {
  runWithdraw(process.argv.slice(2), process.env.PILOT_ADMIN_TOKEN)
    .then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch((error) => {
      console.error(error instanceof Error ? error.message : 'Withdrawal failed.');
      process.exitCode = 1;
    });
}
