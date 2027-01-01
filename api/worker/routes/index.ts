import type { Route } from '../router';
import { adminRoutes } from './admin';
import { contentRoutes } from './content';
import { dailyRoutes } from './daily';
import { guardianRoutes } from './guardian';
import { healthRoutes } from './health';
import { identityRoutes } from './identity';
import { learningRoutes } from './learning';
import { practiceRoutes } from './practice';
import { publicRoutes } from './public';

export function buildRoutes(): Route[] {
  return [
    ...healthRoutes,
    ...publicRoutes,
    ...identityRoutes,
    ...practiceRoutes,
    ...dailyRoutes,
    ...guardianRoutes,
    ...contentRoutes,
    ...learningRoutes,
    ...adminRoutes,
  ];
}
