import type { PracticeSession, PracticeStore, SessionKind } from './ports';

export interface StartSessionInput {
  id?: string;
  learnerId: string;
  kind: SessionKind;
  objectiveId: string;
  startedAt?: string;
}
export type Clock = () => Date;
const SESSION_KINDS: readonly SessionKind[] = ['practice', 'check', 'diagnostic'];

function requireText(value: string, field: string): void {
  if (typeof value !== 'string' || !value.trim() || value.length > 128) {
    throw new Error(field + ' is required and must be at most 128 characters.');
  }
}
function requireTimestamp(value: string, field: string): void {
  if (typeof value !== 'string' || !value.trim() || !Number.isFinite(Date.parse(value))) {
    throw new Error(field + ' must be a valid timestamp.');
  }
}
function timestampFrom(clock: Clock, field: string): string {
  const value = clock();
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new Error(field + ' clock returned an invalid date.');
  }
  return value.toISOString();
}

export async function startSession(
  store: PracticeStore,
  input: StartSessionInput,
  clock: Clock = () => new Date(),
): Promise<PracticeSession> {
  requireText(input.learnerId, 'learnerId');
  requireText(input.objectiveId, 'objectiveId');
  if (!SESSION_KINDS.includes(input.kind)) throw new Error('Invalid session kind.');
  const id = input.id ?? crypto.randomUUID();
  requireText(id, 'sessionId');
  const startedAt = input.startedAt ?? timestampFrom(clock, 'startedAt');
  requireTimestamp(startedAt, 'startedAt');
  const session: PracticeSession = {
    id, learnerId: input.learnerId, kind: input.kind,
    objectiveId: input.objectiveId, startedAt, endedAt: null,
  };
  await store.createSession(session);
  return session;
}

/**
 * Finishes an open session. The optional clock is injectable for deterministic tests.
 * Historical or imported timestamps are accepted as long as they are valid timestamps;
 * wall-clock ordering is not a validation rule for this persistence operation.
 */
export async function finishSession(
  store: PracticeStore,
  sessionId: string,
  endedAt?: string,
  clock: Clock = () => new Date(),
): Promise<PracticeSession | null> {
  requireText(sessionId, 'sessionId');
  const resolvedEnd = endedAt ?? timestampFrom(clock, 'endedAt');
  requireTimestamp(resolvedEnd, 'endedAt');
  const session = await store.getSession(sessionId);
  if (!session) return null;
  return store.finishSession(sessionId, resolvedEnd);
}
