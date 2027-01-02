import type { Route } from '../router';
import { adminRoutes } from './admin';
import { adminWriteRoutes } from './adminWrites';
import { authRoutes } from './auth';
import { contentRoutes } from './content';
import { dailyRoutes } from './daily';
import { guardianRoutes } from './guardian';
import { healthRoutes } from './health';
import { helpRoutes } from './help';
import { homeworkRoutes } from './homework';
import { identityRoutes } from './identity';
import { learningRoutes } from './learning';
import { practiceRoutes } from './practice';
import { reportRoutes } from './report';
import { reviewRoutes } from './review';
import { publicRoutes } from './public';

export function buildRoutes(): Route[] {
  return [
    ...healthRoutes,
    ...authRoutes,
    ...reportRoutes,
    ...publicRoutes,
    ...helpRoutes,
    ...identityRoutes,
    ...practiceRoutes,
    ...dailyRoutes,
    ...guardianRoutes,
    ...homeworkRoutes,
    ...contentRoutes,
    ...learningRoutes,
    ...reviewRoutes,
    ...adminWriteRoutes,
    ...adminRoutes,
  ];
}
