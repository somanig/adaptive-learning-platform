import type { PracticeStore, SessionKind, SessionRecord } from './ports';

export type StartSessionInput = {
  id?: string;
  learnerId: string;
  kind: SessionKind;
  objectiveId: string;
  startedAt?: string;
};

export async function startSession(
  store: PracticeStore,
  input: StartSessionInput,
): Promise<SessionRecord> {
  if (!input.learnerId.trim()) {
    throw new Error('learnerId is required.');
  }
  if (!input.objectiveId.trim()) {
    throw new Error('objectiveId is required.');
  }
  const session: SessionRecord = {
    id: input.id ?? crypto.randomUUID(),
    learnerId: input.learnerId,
    kind: input.kind,
    objectiveId: input.objectiveId,
    startedAt: input.startedAt ?? new Date().toISOString(),
    endedAt: null,
  };
  await store.createSession(session);
  return session;
}

export async function endSession(
  store: PracticeStore,
  sessionId: string,
  endedAt: string = new Date().toISOString(),
): Promise<SessionRecord | null> {
  if (!sessionId.trim()) {
    throw new Error('sessionId is required.');
  }
  return store.endSession(sessionId, endedAt);
}
