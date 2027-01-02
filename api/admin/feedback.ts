import { isValidId, newId, nowIso, type AdminWriteOptions } from './clock';
import {
  FEEDBACK_KINDS,
  type AdminActor,
  type FeedbackEntry,
  type FeedbackFilter,
  type FeedbackKind,
  type FeedbackStatus,
  type FeedbackStore,
} from './ports';
import { requireEnabledAdmin, requireMemberActor } from './roles';

// TASK-079: a signed-in member sends feedback, reads their own, and an enabled
// admin answers it. The sender is always taken from the signed-in actor, never
// from the request body.

export interface FeedbackResult {
  ok: boolean;
  status: 200 | 400 | 401 | 403 | 404 | 409;
  error?: string;
  entry?: FeedbackEntry;
  entries?: FeedbackEntry[];
}

export interface SubmitFeedbackInput {
  kind: unknown;
  message: unknown;
}

export interface ReplyFeedbackInput {
  feedbackId: unknown;
  body: unknown;
}

const STATUSES: readonly FeedbackStatus[] = ['new', 'replied'];
const MIN_BODY = 5;
const MAX_BODY = 2000;

function cleanBody(value: unknown, label: string): string | { error: string } {
  if (typeof value !== 'string') return { error: `${label} is required.` };
  const body = value.replace(/\r\n/g, '\n').trim();
  if (body.length < MIN_BODY) return { error: `${label} needs at least ${MIN_BODY} characters.` };
  if (body.length > MAX_BODY) return { error: `${label} must be ${MAX_BODY} characters or fewer.` };
  return body;
}

function newestFirst(left: FeedbackEntry, right: FeedbackEntry): number {
  return (
    Date.parse(right.createdAt) - Date.parse(left.createdAt) ||
    left.feedbackId.localeCompare(right.feedbackId)
  );
}

function isFeedbackKind(value: unknown): value is FeedbackKind {
  return typeof value === 'string' && (FEEDBACK_KINDS as readonly string[]).includes(value);
}

function isFeedbackStatus(value: unknown): value is FeedbackStatus {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
}

export async function submitFeedback(
  store: FeedbackStore,
  actor: AdminActor | null | undefined,
  input: SubmitFeedbackInput,
  options: AdminWriteOptions = {},
): Promise<FeedbackResult> {
  const guard = requireMemberActor(actor);
  if (!guard.ok || !actor) return { ok: false, status: 401, error: guard.error };
  if (!isFeedbackKind(input.kind)) {
    return { ok: false, status: 400, error: 'Feedback kind must be bug, idea or other.' };
  }
  const message = cleanBody(input.message, 'Feedback');
  if (typeof message !== 'string') return { ok: false, status: 400, error: message.error };

  const entry: FeedbackEntry = {
    feedbackId: newId(options),
    senderUserId: actor.id,
    senderRole: actor.role,
    kind: input.kind,
    message,
    status: 'new',
    createdAt: nowIso(options),
    reply: null,
  };
  await store.saveFeedback(entry, null);
  return { ok: true, status: 200, entry };
}

export async function listMyFeedback(
  store: FeedbackStore,
  actor: AdminActor | null | undefined,
): Promise<FeedbackResult> {
  const guard = requireMemberActor(actor);
  if (!guard.ok || !actor) return { ok: false, status: 401, error: guard.error };
  const entries = await store.listFeedbackBySender(actor.id);
  return { ok: true, status: 200, entries: [...entries].sort(newestFirst) };
}

export async function listFeedbackInbox(
  store: FeedbackStore,
  actor: AdminActor | null | undefined,
  filter: FeedbackFilter = {},
): Promise<FeedbackResult> {
  const guard = await requireEnabledAdmin(store, actor);
  if (!guard.ok || !actor) return { ok: false, status: 403, error: guard.error };
  if (filter.status !== undefined && !isFeedbackStatus(filter.status)) {
    return { ok: false, status: 400, error: 'Status must be new or replied.' };
  }
  const entries = await store.listFeedback(filter);
  return { ok: true, status: 200, entries: [...entries].sort(newestFirst) };
}

export async function replyToFeedback(
  store: FeedbackStore,
  actor: AdminActor | null | undefined,
  input: ReplyFeedbackInput,
  options: AdminWriteOptions = {},
): Promise<FeedbackResult> {
  const guard = await requireEnabledAdmin(store, actor);
  if (!guard.ok || !actor) return { ok: false, status: 403, error: guard.error };
  if (!isValidId(input.feedbackId)) {
    return { ok: false, status: 400, error: 'Invalid feedback identifier.' };
  }
  const body = cleanBody(input.body, 'Reply');
  if (typeof body !== 'string') return { ok: false, status: 400, error: body.error };

  const entry = await store.getFeedback(input.feedbackId);
  if (!entry) return { ok: false, status: 404, error: 'Feedback not found.' };
  if (entry.reply) {
    return { ok: false, status: 409, error: 'This feedback already has a reply.' };
  }

  const at = nowIso(options);
  const replied: FeedbackEntry = {
    ...entry,
    status: 'replied',
    reply: { body, byUserId: actor.id, at },
  };
  await store.saveFeedback(replied, {
    id: `${replied.feedbackId}:reply`,
    actor: actor.id,
    action: 'feedback.replied',
    target: replied.feedbackId,
    at,
  });
  return { ok: true, status: 200, entry: replied };
}
