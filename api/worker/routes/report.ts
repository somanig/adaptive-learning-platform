import {
  listQuestionReportsForReview,
  QuestionReportInputError,
  submitQuestionReport,
} from '../../content';
import { AppError } from '../../shared';
import { currentTime } from '../deps';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';

const REPORT_FIELDS = new Set(['itemId', 'reason', 'objectiveId']);

function readReportBody(body: Readonly<Record<string, unknown>>): {
  itemId: unknown;
  reason: unknown;
  objectiveId?: unknown;
} {
  for (const key of Object.keys(body)) {
    if (!REPORT_FIELDS.has(key)) {
      throw new AppError('bad_request', 'Only itemId, reason and objectiveId are accepted.');
    }
  }
  return { itemId: body.itemId, reason: body.reason, objectiveId: body.objectiveId };
}

export const reportRoutes: Route[] = [
  {
    id: 'report.create',
    method: 'POST',
    path: '/api/report',
    auth: { roles: ['student'] },
    rateLimit: { bucket: 'report' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const input = readReportBody(body);
      try {
        const result = await submitQuestionReport(deps.contentStore, {
          learnerId: identity.userId,
          itemId: input.itemId,
          reason: input.reason,
          objectiveId: input.objectiveId,
          at: currentTime(deps),
        });
        return { status: result.duplicate ? 200 : 201, body: result };
      } catch (error) {
        if (error instanceof QuestionReportInputError) {
          throw new AppError('bad_request', error.message);
        }
        throw error;
      }
    },
  },
  {
    id: 'report.list',
    method: 'GET',
    path: '/api/report',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps }) => {
      const reports = await listQuestionReportsForReview(deps.contentStore);
      return { body: { reports } };
    },
  },
];
