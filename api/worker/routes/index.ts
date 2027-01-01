import type { Route } from '../router';
import { adminRoutes } from './admin';
import { authRoutes } from './auth';
import { contentRoutes } from './content';
import { guardianRoutes } from './guardian';
import { healthRoutes } from './health';
import { identityRoutes } from './identity';
import { learningRoutes } from './learning';
import { practiceRoutes } from './practice';
import { reportRoutes } from './report';
import { publicRoutes } from './public';

export function buildRoutes(): Route[] {
  return [
    ...healthRoutes,
    ...authRoutes,
    ...reportRoutes,
    ...publicRoutes,
    ...identityRoutes,
    ...practiceRoutes,
    ...guardianRoutes,
    ...contentRoutes,
    ...learningRoutes,
    ...adminRoutes,
  ];
}
