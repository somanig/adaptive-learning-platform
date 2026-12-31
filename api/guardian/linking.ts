import { GuardianError } from './errors';
import type {
  GuardianActor,
  GuardianClock,
  GuardianLink,
  GuardianStore,
} from './ports';
import { assertGuardianRole } from './roles';
import { isoNow, normalizeLinkCode } from './validation';

// Link flow ported from medhora/worker/guardian.ts: a student gets a pending
// link row with a short code, and a guardian claims it by posting the code.

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateLinkCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length]!;
  }
  return code;
}

export interface ConsentStatus {
  active: boolean;
  linked: boolean;
  linkCode: string | null;
  scopes: string[];
}

export interface LinkedChildSummary {
  learnerId: string;
  fullName: string | null;
  primaryLevel: number | null;
  mathsPathway: string | null;
  consentActive: boolean;
  scopes: string[];
  linkedAt: string;
}

export interface LinkChildResult {
  linked: true;
  learnerId: string;
}

async function ensurePendingLinkCode(
  store: GuardianStore,
  learnerId: string,
  clock: GuardianClock,
): Promise<string> {
  const existing = await store.findPendingLinkByLearner(learnerId);
  if (existing?.linkCode) return existing.linkCode;
  const now = isoNow(clock);
  const linkCode = generateLinkCode();
  const link: GuardianLink = {
    id: crypto.randomUUID(),
    guardianId: null,
    learnerId,
    linkCode,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  await store.createPendingLink(link);
  return linkCode;
}

export async function getConsentStatus(
  store: GuardianStore,
  learnerId: string,
  clock: GuardianClock = () => new Date(),
): Promise<ConsentStatus> {
  if (typeof learnerId !== 'string' || !learnerId.trim()) {
    throw new GuardianError('invalid_input', 400, 'learnerId is required.');
  }
  const activeLinks = await store.listActiveLinksByLearner(learnerId);
  const linked = activeLinks.length > 0;
  const consents = linked ? await store.listActiveConsentsByLearner(learnerId) : [];
  const scopes = [...new Set(consents.map((consent) => consent.scope))];
  const active = linked && scopes.some((scope) => scope === 'practice' || scope === 'all');
  const linkCode = linked ? null : await ensurePendingLinkCode(store, learnerId, clock);
  return { active, linked, linkCode, scopes };
}

export async function linkChildByCode(
  store: GuardianStore,
  actor: GuardianActor,
  rawCode: unknown,
  clock: GuardianClock = () => new Date(),
): Promise<LinkChildResult> {
  assertGuardianRole(actor);
  const code = normalizeLinkCode(rawCode);
  const pending = await store.findPendingLinkByCode(code);
  if (!pending) {
    throw new GuardianError('not_found', 404, 'Invalid or expired link code.');
  }
  if (pending.learnerId === actor.userId) {
    throw new GuardianError('invalid_input', 400, 'You cannot link your own account as a child.');
  }
  const now = isoNow(clock);
  const updated = await store.activateLink(pending.id, actor.userId, now);
  if (!updated) {
    throw new GuardianError('not_found', 404, 'Invalid or expired link code.');
  }
  return { linked: true, learnerId: pending.learnerId };
}

export async function listLinkedChildren(
  store: GuardianStore,
  actor: GuardianActor,
): Promise<LinkedChildSummary[]> {
  assertGuardianRole(actor);
  const links = await store.listActiveLinksByGuardian(actor.userId);
  const children: LinkedChildSummary[] = [];
  for (const link of links) {
    const profile = await store.getLearnerProfile(link.learnerId);
    const consents = await store.listActiveConsentsForGuardianChild(link.learnerId, actor.userId);
    const scopes = consents.map((consent) => consent.scope);
    children.push({
      learnerId: link.learnerId,
      fullName: profile?.fullName ?? null,
      primaryLevel: profile?.primaryLevel ?? null,
      mathsPathway: profile?.mathsPathway ?? null,
      consentActive: scopes.includes('practice') || scopes.includes('all'),
      scopes,
      linkedAt: link.createdAt,
    });
  }
  return children;
}
