import {
  grantOrWithdrawConsent,
  listLinkedChildren,
  type ConsentScope,
} from '../../guardian';
import { AppError, requireBoolean, requireEnum, requireNonEmptyString } from '../../shared';
import { SharedGuardianAuditSink } from '../audit';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';

const CONSENT_SCOPES: readonly ConsentScope[] = ['practice', 'analytics', 'all'];

export const guardianRoutes: Route[] = [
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
      );
      return { body: result };
    },
  },
];
