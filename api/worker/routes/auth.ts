import { pendingRoutes } from './pending';

// Sign-in route placeholder. It gets the tighter login bucket so a future
// sign-in handler cannot ship without it.
export const authRoutes = pendingRoutes('auth', [
  { id: 'auth.login', method: 'POST', path: '/api/auth/login', rateLimit: { bucket: 'login' } },
]);
