import {
  canDonate,
  cancelDonation,
  createDonation,
  listCauses,
  listDonationsForDonor,
  readDonorRole,
  readDonorTotals,
  submitDonation,
  type DonationDb,
  type DonationStatus,
} from './donations';
import {
  applyAdminDecision,
  isDonationStatus,
  listAdminDonations,
  listDonationEvents,
  readAdminDonation,
  readAdminDonationTotals,
} from './donationAdmin';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

export type DonationEnv = {
  DONATIONS_LIVE?: string;
  DONATION_PAYNOW_NUMBER?: string;
  DONATION_PAYNOW_NAME?: string;
};

export type DonationConfig = {
  paymentsEnabled: boolean;
  paynowNumber: string | null;
  paynowName: string | null;
};

// Real money stays switched off until the owner approves it and the PayNow
// number is configured as a Worker secret. Both must be present.
export function readDonationConfig(env: DonationEnv): DonationConfig {
  const raw = (env.DONATION_PAYNOW_NUMBER ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  const paynowNumber = digits.length >= 8 && digits.length <= 16 ? raw : null;
  const paynowName = (env.DONATION_PAYNOW_NAME ?? '').trim().slice(0, 80) || null;
  return {
    paymentsEnabled: env.DONATIONS_LIVE === '1' && paynowNumber !== null,
    paynowNumber,
    paynowName,
  };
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

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  let stripped = '';
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    stripped += code < 32 || code === 127 ? ' ' : character;
  }
  const trimmed = stripped.replace(/\s+/g, ' ').trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const CAUSE_PATTERN = /^[a-z0-9-]{3,60}$/;
const DONATION_PATH = /^\/api\/donations\/([A-Za-z0-9-]+)\/(cancel|submitted)$/;

export function isDonationPath(pathname: string): boolean {
  return pathname === '/api/donations' ||
    pathname === '/api/donations/me' ||
    pathname === '/api/donations/causes' ||
    DONATION_PATH.test(pathname);
}

function paymentDetails(config: DonationConfig): { paynowNumber: string; paynowName: string | null } | null {
  if (!config.paymentsEnabled || !config.paynowNumber) return null;
  return { paynowNumber: config.paynowNumber, paynowName: config.paynowName };
}

export async function handleDonationRoute(
  db: DonationDb,
  uid: string,
  url: URL,
  request: Request,
  config: DonationConfig,
): Promise<Response> {
  const account = await readDonorRole(db, uid);
  const allowed = account.enabled && canDonate(account.role);

  if (url.pathname === '/api/donations/causes' && request.method === 'GET') {
    return jsonResponse({
      causes: await listCauses(db),
      paymentsEnabled: config.paymentsEnabled,
      canDonate: allowed,
      role: account.role,
    });
  }

  if (url.pathname === '/api/donations/me' && request.method === 'GET') {
    const [donations, totals] = await Promise.all([
      listDonationsForDonor(db, uid),
      readDonorTotals(db, uid),
    ]);
    return jsonResponse({
      donations,
      totals,
      paymentsEnabled: config.paymentsEnabled,
      canDonate: allowed,
      payment: allowed ? paymentDetails(config) : null,
    });
  }

  if (!allowed) {
    return jsonResponse({
      error: account.enabled
        ? 'Only a grown-up account can support Medhora. Ask a parent or guardian to sign in.'
        : 'This account is not active, so it cannot support Medhora.',
      code: 'ADULT_REQUIRED',
    }, 403);
  }

  if (url.pathname === '/api/donations' && request.method === 'POST') {
    if (!config.paymentsEnabled) {
      return jsonResponse({
        error: 'Supporting Medhora is not open for payments yet. Nothing has been charged.',
        code: 'PAYMENTS_DISABLED',
      }, 409);
    }
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    const causeId = typeof body.causeId === 'string' ? body.causeId : '';
    if (!CAUSE_PATTERN.test(causeId)) return jsonResponse({ error: 'Choose a support option.' }, 400);
    const amountCents = body.amountCents;
    if (typeof amountCents !== 'number' || !Number.isInteger(amountCents)) {
      return jsonResponse({ error: 'Choose an amount in whole cents.' }, 400);
    }
    const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey : '';
    if (!IDEMPOTENCY_PATTERN.test(idempotencyKey)) {
      return jsonResponse({ error: 'This donation request is not valid. Reload the page and try again.' }, 400);
    }
    const result = await createDonation(db, {
      donorUid: uid, donorRole: account.role, causeId, amountCents, idempotencyKey,
    });
    if (!result.ok) return jsonResponse({ error: result.error }, result.status);
    return jsonResponse({
      donation: result.donation,
      created: result.created === true,
      payment: paymentDetails(config),
    }, result.created === true ? 201 : 200);
  }

  const action = url.pathname.match(DONATION_PATH);
  if (action && request.method === 'POST') {
    const donationId = action[1]!;
    const kind = action[2];
    if (kind === 'cancel') {
      const result = await cancelDonation(db, uid, donationId);
      return result.ok ? jsonResponse({ donation: result.donation }) : jsonResponse({ error: result.error }, result.status);
    }
    const body = await readJsonObject(request) ?? {};
    const transferReference = body.transferReference === undefined || body.transferReference === null
      ? null
      : cleanText(body.transferReference, 60);
    if (body.transferReference !== undefined && body.transferReference !== null && transferReference === null) {
      return jsonResponse({ error: 'Enter a short bank reference of up to 60 characters, or leave it empty.' }, 400);
    }
    const result = await submitDonation(db, uid, donationId, transferReference);
    return result.ok ? jsonResponse({ donation: result.donation }) : jsonResponse({ error: result.error }, result.status);
  }

  return jsonResponse({ error: 'Not found.' }, 404);
}

const ADMIN_ACTION = /^\/api\/admin\/donations\/([A-Za-z0-9-]+)\/(verify|reject|refund)$/;
const ADMIN_ONE = /^\/api\/admin\/donations\/([A-Za-z0-9-]+)$/;

export function isDonationAdminPath(pathname: string): boolean {
  return pathname === '/api/admin/donations' || ADMIN_ONE.test(pathname) || ADMIN_ACTION.test(pathname);
}

// What an administrator needs to see to know whether the donation function is
// switched on: the live flag, and whether a PayNow number is configured. The
// number itself is the organisation's payee number, so it is shown to an
// administrator and to a grown-up donor only, and never to a child account.
function paymentStatus(config: DonationConfig): {
  paymentsEnabled: boolean;
  paynowConfigured: boolean;
  paynowNumber: string | null;
  paynowName: string | null;
} {
  return {
    paymentsEnabled: config.paymentsEnabled,
    paynowConfigured: config.paynowNumber !== null,
    paynowNumber: config.paynowNumber,
    paynowName: config.paynowName,
  };
}

export async function handleDonationAdminRoute(
  db: DonationDb,
  adminUid: string,
  url: URL,
  request: Request,
  config: DonationConfig,
): Promise<Response | null> {
  if (!isDonationAdminPath(url.pathname)) return null;

  if (url.pathname === '/api/admin/donations' && request.method === 'GET') {
    const statusParam = url.searchParams.get('status') ?? '';
    let status: DonationStatus | undefined;
    if (statusParam) {
      if (!isDonationStatus(statusParam)) return jsonResponse({ error: 'Unknown donation status.' }, 400);
      status = statusParam;
    }
    const limitParam = url.searchParams.get('limit');
    let limit = 50;
    if (limitParam !== null && limitParam !== '') {
      if (!/^\d+$/.test(limitParam)) return jsonResponse({ error: 'limit must be a whole number.' }, 400);
      limit = Number(limitParam);
      if (limit < 1 || limit > 100) return jsonResponse({ error: 'limit must be between 1 and 100.' }, 400);
    }
    const [donations, totals] = await Promise.all([
      listAdminDonations(db, status ? { status, limit } : { limit }),
      readAdminDonationTotals(db),
    ]);
    return jsonResponse({ donations, totals, currency: totals.currency, payment: paymentStatus(config) });
  }

  const one = url.pathname.match(ADMIN_ONE);
  if (one && request.method === 'GET') {
    const donation = await readAdminDonation(db, one[1]!);
    if (!donation) return jsonResponse({ error: 'Donation not found.' }, 404);
    return jsonResponse({ donation, events: await listDonationEvents(db, donation.id) });
  }

  const action = url.pathname.match(ADMIN_ACTION);
  if (action && request.method === 'POST') {
    const donationId = action[1]!;
    const decision = action[2] as 'verify' | 'reject' | 'refund';
    const body = await readJsonObject(request) ?? {};
    const note = body.note === undefined || body.note === null ? null : cleanText(body.note, 300);
    if (body.note !== undefined && body.note !== null && note === null) {
      return jsonResponse({ error: 'Enter a short note of up to 300 characters, or leave it empty.' }, 400);
    }
    if (decision === 'reject' && note === null) {
      return jsonResponse({ error: 'Say why the transfer was not matched.' }, 400);
    }
    const result = await applyAdminDecision(db, { donationId, decision, adminUid, note });
    return result.ok ? jsonResponse({ donation: result.donation }) : jsonResponse({ error: result.error }, result.status);
  }

  return jsonResponse({ error: 'Not found.' }, 404);
}
