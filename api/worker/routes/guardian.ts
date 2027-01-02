import { ContentRepository } from '../../content';
import {
  buildChildExport,
  buildMonthlySummary,
  deleteChildData,
  grantOrWithdrawConsent,
  linkChildByCode,
  listLinkedChildren,
  type ConsentScope,
} from '../../guardian';
import { AppError, requireBoolean, requireEnum, requireNonEmptyString } from '../../shared';
import { SharedGuardianAuditSink } from '../audit';
import type { WorkerDeps } from '../deps';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';

const CONSENT_SCOPES: readonly ConsentScope[] = ['practice', 'analytics', 'all'];

function guardianClock(deps: WorkerDeps): () => Date {
  return deps.now ?? (() => new Date());
}

export const guardianRoutes: Route[] = [
  {
    id: 'guardian.link.create',
    method: 'POST',
    path: '/api/guardian/link',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const result = await linkChildByCode(
        deps.guardianStore,
        { userId: identity.userId, role: identity.role },
        body.code,
        guardianClock(deps),
      );
      return { body: result };
    },
  },
  {
    id: 'guardian.children.list',
    method: 'GET',
    path: '/api/guardian/children',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const children = await listLinkedChildren(deps.guardianStore, {
        userId: identity.userId,
        role: identity.role,
      });
      return { body: { children } };
    },
  },
  {
    id: 'guardian.monthlySummary.read',
    method: 'GET',
    path: '/api/guardian/monthly-summary',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ url, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const content = new ContentRepository(deps.contentStore);
      const summary = await buildMonthlySummary(
        deps.guardianStore,
        {
          listPracticeAttempts: (learnerId) => deps.learnerRecords.listPracticeAttempts(learnerId),
          listMastery: (learnerId) => deps.learnerRecords.listMastery(learnerId),
          listSessions: (learnerId) => deps.learnerRecords.listSessions(learnerId),
          objectiveTitle: async (objectiveId) => content.getObjective(objectiveId)?.title ?? null,
        },
        { userId: identity.userId, role: identity.role },
        {
          learnerId: url.searchParams.get('learnerId'),
          month: url.searchParams.get('month') ?? undefined,
        },
        guardianClock(deps),
      );
      return { body: summary };
    },
  },
  {
    id: 'guardian.consent.change',
    method: 'POST',
    path: '/api/guardian/consent',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const input = {
        learnerId: requireNonEmptyString(body.learnerId, 'learnerId'),
        scope: requireEnum(body.scope, CONSENT_SCOPES, 'scope'),
        granted: requireBoolean(body.granted, 'granted'),
      };
      const audit = new SharedGuardianAuditSink(deps.sharedStore);
      const result = await grantOrWithdrawConsent(
        deps.guardianStore,
        audit,
        { userId: identity.userId, role: identity.role },
        input,
        guardianClock(deps),
      );
      return { body: result };
    },
  },
  {
    id: 'guardian.export.create',
    method: 'POST',
    path: '/api/guardian/export',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const exported = await buildChildExport(
        deps.guardianStore,
        deps.learnerRecords,
        { userId: identity.userId, role: identity.role },
        body.learnerId,
        guardianClock(deps),
      );
      // Same reply keys as the MEDHORA guardian export.
      return {
        body: {
          requestId: exported.requestId,
          status: exported.status,
          exportedAt: exported.exportedAt,
          profile: exported.profile,
          attempts: exported.attempts,
          links: exported.links,
          consents: exported.consents,
          loginHistory: [],
        },
      };
    },
  },
  {
    id: 'guardian.delete.create',
    method: 'POST',
    path: '/api/guardian/delete',
    auth: { roles: ['guardian'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const audit = new SharedGuardianAuditSink(deps.sharedStore);
      const result = await deleteChildData(
        deps.guardianStore,
        deps.learnerRecords,
        audit,
        { userId: identity.userId, role: identity.role },
        body.learnerId,
        guardianClock(deps),
      );
      // Same reply keys as the MEDHORA guardian delete. Counts stay out of the
      // reply and audit line, so no child data is exposed.
      return { body: { requestId: result.requestId, status: result.status, deleted: true } };
    },
  },
];
