// TASK-089: a parent assigns a released topic to their own child, with a due
// date seven days out unless they choose one. The child sees the list with the
// nearest due date first, so the work that is due soonest is at the top.

export const DEFAULT_DUE_DAYS = 7;

export type HomeworkStatus = 'open' | 'done';

export interface HomeworkAssignment {
  id: string;
  learnerId: string;
  guardianId: string;
  topicId: string;
  topicTitle: string;
  assignedAt: string;
  dueAt: string;
  status: HomeworkStatus;
  completedAt: string | null;
}

export interface HomeworkStore {
  create(assignment: HomeworkAssignment): Promise<void>;
  get(id: string): Promise<HomeworkAssignment | null>;
  listByLearner(learnerId: string): Promise<HomeworkAssignment[]>;
  complete(id: string, completedAt: string): Promise<HomeworkAssignment | null>;
}

/** Only an active guardian link may assign work for a child. */
export interface HomeworkLinks {
  getActiveLink(guardianId: string, learnerId: string): Promise<unknown | null>;
}

/** Only a released topic may be assigned. */
export interface HomeworkTopics {
  findReleasedTopic(topicId: string): Promise<{ id: string; title: string } | null>;
}

export interface HomeworkPorts {
  store: HomeworkStore;
  links: HomeworkLinks;
  topics: HomeworkTopics;
  now(): Date;
  newId(): string;
}

export type HomeworkErrorCode =
  | 'not_linked'
  | 'topic_not_released'
  | 'invalid_due_date'
  | 'due_before_assignment'
  | 'not_found';

export class HomeworkError extends Error {
  public constructor(public readonly code: HomeworkErrorCode, message: string) {
    super(message);
    this.name = 'HomeworkError';
  }
}

export interface AssignHomeworkInput {
  guardianId: string;
  learnerId: string;
  topicId: string;
  dueAt?: string | null;
}

export interface HomeworkEntry extends HomeworkAssignment {
  position: number;
  isOverdue: boolean;
  daysLeft: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function parseInstant(value: string, code: HomeworkErrorCode, message: string): number {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new HomeworkError(code, message);
  return parsed;
}

export async function assignHomework(
  ports: HomeworkPorts,
  input: AssignHomeworkInput,
): Promise<HomeworkAssignment> {
  const link = await ports.links.getActiveLink(input.guardianId, input.learnerId);
  if (!link) {
    throw new HomeworkError('not_linked', 'Only a linked guardian can assign work for this child.');
  }

  const topic = await ports.topics.findReleasedTopic(input.topicId);
  if (!topic) {
    throw new HomeworkError('topic_not_released', 'That topic is not released, so it cannot be assigned.');
  }

  const now = ports.now();
  const assignedAt = now.toISOString();
  const dueAt = input.dueAt == null || input.dueAt === ''
    ? new Date(now.getTime() + DEFAULT_DUE_DAYS * DAY_MS).toISOString()
    : new Date(parseInstant(input.dueAt, 'invalid_due_date', 'A due date must be a real date and time.')).toISOString();

  if (Date.parse(dueAt) <= now.getTime()) {
    throw new HomeworkError('due_before_assignment', 'A due date must be after the moment the work is assigned.');
  }

  const assignment: HomeworkAssignment = {
    id: ports.newId(),
    learnerId: input.learnerId,
    guardianId: input.guardianId,
    topicId: topic.id,
    topicTitle: topic.title,
    assignedAt,
    dueAt,
    status: 'open',
    completedAt: null,
  };
  await ports.store.create(assignment);
  return assignment;
}

/**
 * The child's list: open work first, nearest due date at the top, finished work
 * after it. A child should never have to hunt for what is due next.
 */
export async function learnerHomework(
  ports: HomeworkPorts,
  learnerId: string,
): Promise<HomeworkEntry[]> {
  const assignments = await ports.store.listByLearner(learnerId);
  const nowMs = ports.now().getTime();
  const ordered = [...assignments].sort((left, right) => {
    if (left.status !== right.status) return left.status === 'open' ? -1 : 1;
    if (left.status === 'open') return Date.parse(left.dueAt) - Date.parse(right.dueAt);
    return Date.parse(right.completedAt ?? right.dueAt) - Date.parse(left.completedAt ?? left.dueAt);
  });

  return ordered.map((assignment, index) => ({
    ...assignment,
    position: index + 1,
    isOverdue: assignment.status === 'open' && Date.parse(assignment.dueAt) < nowMs,
    daysLeft: Math.ceil((Date.parse(assignment.dueAt) - nowMs) / DAY_MS),
  }));
}

export async function completeHomework(
  ports: HomeworkPorts,
  input: { learnerId: string; assignmentId: string },
): Promise<HomeworkAssignment> {
  const assignment = await ports.store.get(input.assignmentId);
  if (!assignment || assignment.learnerId !== input.learnerId) {
    throw new HomeworkError('not_found', 'That homework is not on this child’s list.');
  }
  if (assignment.status === 'done') return assignment;
  const updated = await ports.store.complete(assignment.id, ports.now().toISOString());
  if (!updated) throw new HomeworkError('not_found', 'That homework is not on this child’s list.');
  return updated;
}
