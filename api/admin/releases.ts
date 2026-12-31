import { createAuditLine } from './auditView';
import { isValidId, nowIso, newId, type AdminWriteOptions } from './clock';
import type {
  AdminActor,
  AdminReleaseRecord,
  AdminStore,
  AuditLine,
} from './ports';
import { evaluateTopicReleaseGate, type TopicReleaseGate } from './releaseGate';
import { requireAdminActor } from './roles';

export interface RefusedTopic {
  topicId: string;
  reasons: string[];
}

export interface BatchReleaseResult {
  ok: boolean;
  status: 200 | 400 | 403 | 409;
  batchId: string | null;
  released: string[];
  withdrawn: string[];
  refused: RefusedTopic[];
  error?: string;
}

export interface ReleaseResult {
  ok: boolean;
  status: 200 | 400 | 403 | 409;
  error?: string;
  release?: AdminReleaseRecord;
}

function validateTopicIds(topicIds: readonly unknown[]): string[] | null {
  if (!Array.isArray(topicIds)) return null;
  const unique = [...new Set(topicIds)];
  if (unique.length === 0 || unique.length > 50) return null;
  if (!unique.every(isValidId)) return null;
  return unique;
}

/** Create one release record per topic after every gate passes. */
export async function releaseTopics(
  store: AdminStore,
  topicIds: readonly unknown[],
  actor: AdminActor | null | undefined,
  options: AdminWriteOptions = {},
): Promise<BatchReleaseResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok || !actor) {
    return {
      ok: false, status: 403, batchId: null, released: [], withdrawn: [],
      refused: [], error: guard.error,
    };
  }
  const ids = validateTopicIds(topicIds);
  if (!ids) {
    return {
      ok: false, status: 400, batchId: null, released: [], withdrawn: [],
      refused: [], error: 'A valid list of 1 to 50 topics is required.',
    };
  }

  const gates: TopicReleaseGate[] = [];
  const refused: RefusedTopic[] = [];
  for (const topicId of ids) {
    const gate = await evaluateTopicReleaseGate(store, topicId);
    if (!gate.canRelease || !gate.digest) refused.push({ topicId, reasons: gate.reasons });
    else gates.push(gate);
  }
  if (refused.length) {
    return { ok: false, status: 409, batchId: null, released: [], withdrawn: [], refused };
  }

  const batchId = newId(options);
  const at = nowIso(options);
  const records: AdminReleaseRecord[] = [];
  const audits: AuditLine[] = [];
  for (const gate of gates) {
    records.push({
      id: newId(options),
      batchId,
      action: 'release',
      topicId: gate.topicId,
      digest: gate.digest,
      actorId: actor.id,
      at,
      note: null,
      itemCount: gate.questionCount,
      approvedCount: gate.approvedCount,
      active: true,
    });
    audits.push(createAuditLine(
      { actor: actor.id, action: 'release', target: gate.topicId, at },
      options,
    ));
  }
  await store.commitReleases(records, audits);
  return {
    ok: true,
    status: 200,
    batchId,
    released: gates.map((gate) => gate.topicId),
    withdrawn: [],
    refused: [],
  };
}

/** Single-topic release used by the staff console release button. */
export async function createRelease(
  store: AdminStore,
  topicId: unknown,
  actor: AdminActor | null | undefined,
  options: AdminWriteOptions = {},
): Promise<ReleaseResult> {
  if (!isValidId(topicId)) {
    return { ok: false, status: 400, error: 'A valid topic identifier is required.' };
  }
  const result = await releaseTopics(store, [topicId], actor, options);
  if (!result.ok) {
    return {
      ok: false,
      status: result.status,
      error: result.error ?? result.refused[0]?.reasons.join(' ') ?? 'Release failed.',
    };
  }
  const releases = await store.listReleases(topicId);
  const release = releases.find((entry) => entry.batchId === result.batchId && entry.action === 'release');
  return release
    ? { ok: true, status: 200, release }
    : { ok: false, status: 409, error: 'Release record was not persisted.' };
}

/** Withdraw released topics with a required reason, ported from the pilot withdraw path. */
export async function withdrawTopics(
  store: AdminStore,
  topicIds: readonly unknown[],
  actor: AdminActor | null | undefined,
  note: unknown,
  options: AdminWriteOptions = {},
): Promise<BatchReleaseResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok || !actor) {
    return {
      ok: false, status: 403, batchId: null, released: [], withdrawn: [],
      refused: [], error: guard.error,
    };
  }
  const ids = validateTopicIds(topicIds);
  if (!ids) {
    return {
      ok: false, status: 400, batchId: null, released: [], withdrawn: [],
      refused: [], error: 'A valid list of 1 to 50 topics is required.',
    };
  }
  if (typeof note !== 'string' || !note.trim() || note.length > 1000) {
    return {
      ok: false, status: 400, batchId: null, released: [], withdrawn: [],
      refused: [], error: 'A reason of 1 to 1000 characters is required.',
    };
  }

  const refused: RefusedTopic[] = [];
  const gates: TopicReleaseGate[] = [];
  for (const topicId of ids) {
    const gate = await evaluateTopicReleaseGate(store, topicId);
    if (!gate.topicExists) refused.push({ topicId, reasons: [`Topic "${topicId}" was not found.`] });
    else if (!gate.released) refused.push({ topicId, reasons: [`Topic "${topicId}" is not released.`] });
    else gates.push(gate);
  }
  if (refused.length) {
    return { ok: false, status: 409, batchId: null, released: [], withdrawn: [], refused };
  }

  const batchId = newId(options);
  const at = nowIso(options);
  const records: AdminReleaseRecord[] = [];
  const audits: AuditLine[] = [];
  for (const gate of gates) {
    records.push({
      id: newId(options),
      batchId,
      action: 'withdraw',
      topicId: gate.topicId,
      digest: gate.digest,
      actorId: actor.id,
      at,
      note: note.trim(),
      itemCount: gate.questionCount,
      approvedCount: gate.approvedCount,
      active: false,
    });
    audits.push(createAuditLine(
      { actor: actor.id, action: 'withdraw', target: gate.topicId, at },
      options,
    ));
  }
  await store.commitReleases(records, audits);
  return {
    ok: true,
    status: 200,
    batchId,
    released: [],
    withdrawn: gates.map((gate) => gate.topicId),
    refused: [],
  };
}

export interface ListReleasesResult {
  ok: boolean;
  status: 200 | 400 | 403;
  error?: string;
  releases?: AdminReleaseRecord[];
}

/** List release and withdrawal records. Each record names its actor and time. */
export async function listReleases(
  store: AdminStore,
  actor: AdminActor | null | undefined,
  topicId?: unknown,
): Promise<ListReleasesResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };
  if (topicId !== undefined && !isValidId(topicId)) {
    return { ok: false, status: 400, error: 'Invalid topic identifier.' };
  }
  const releases = await store.listReleases(topicId !== undefined ? topicId : undefined);
  return {
    ok: true,
    status: 200,
    releases: [...releases].sort((left, right) =>
      right.at.localeCompare(left.at) || right.id.localeCompare(left.id)),
  };
}
