import type { Route } from '../router';
import { adminRoutes } from './admin';
import { contentRoutes } from './content';
import { guardianRoutes } from './guardian';
import { healthRoutes } from './health';
import { identityRoutes } from './identity';
import { learningRoutes } from './learning';
import { practiceRoutes } from './practice';

export function buildRoutes(): Route[] {
  return [
    ...healthRoutes,
    ...identityRoutes,
    ...practiceRoutes,
    ...guardianRoutes,
    ...contentRoutes,
    ...learningRoutes,
    ...adminRoutes,
  ];
}
