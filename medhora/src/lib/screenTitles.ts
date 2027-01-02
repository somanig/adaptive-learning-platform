/**
 * One name per screen, used for the document title and the route announcement.
 * WCAG 2.4.2 asks every screen to have a title that names its topic or purpose,
 * and a single-page app has to set it itself: the server only ever sends the
 * landing title.
 */
const SCREENS: { path: string; name: string }[] = [
  { path: '/practice', name: 'Practice' },
  { path: '/progress', name: 'My progress' },
  { path: '/donate', name: 'Support Medhora' },
  { path: '/admin/accounts', name: 'Accounts and roles' },
  { path: '/admin/audit', name: 'Audit trail' },
  { path: '/admin/donations', name: 'Donations' },
  { path: '/admin', name: 'Administrator dashboard' },
  { path: '/reviewer', name: 'Review and release workspace' },
  { path: '/teacher', name: 'Teacher workspace' },
  { path: '/next-steps', name: 'What to do next' },
  { path: '/starting-check', name: 'Starting check' },
  { path: '/privacy', name: 'Privacy notice' },
  { path: '/terms', name: 'Terms of use' },
];

export const HOME_TITLE = 'MEDHORA — Singapore Primary Mathematics Practice';

export function screenName(path: string): string {
  // Order matters: the more specific path must come first, so `/admin/accounts`
  // is named before `/admin` matches it as a prefix.
  const match = SCREENS.find((screen) => path === screen.path || path.startsWith(`${screen.path}/`));
  return match?.name ?? 'MEDHORA';
}

export function screenTitle(path: string): string {
  const name = screenName(path);
  return name === 'MEDHORA' ? HOME_TITLE : `${name} — MEDHORA`;
}
