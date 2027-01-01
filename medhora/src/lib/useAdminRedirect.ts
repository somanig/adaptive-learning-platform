import { useEffect } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import { getFirebaseAuth } from './firebase';
import { medhoraRequest } from './api';

// First name for a signed-in account, so the header shows a person and not an email address.
export function accountFirstName(user: User | null): string {
  if (!user) return '';
  const name = user.displayName?.trim().split(/\s+/)[0];
  if (name) return name;
  return user.email ?? '';
}

// A signed-in admin lands on the admin dashboard from the home page and the practice page.
// The parent view link adds ?view=parent, and that stays where it is so an admin who is also
// a parent can open the parent dashboard without editing the address.
export function shouldSendAdminHome(path: string, search: string): boolean {
  if (path !== '/' && path !== '/practice') return false;
  const view = new URLSearchParams(search).get('view');
  return view !== 'parent';
}

export function useAdminRedirect(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
        if (!user) return;
        medhoraRequest<{ role?: string }>(user, '/api/me')
          .then((me) => {
            if (!active || me?.role !== 'admin') return;
            if (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/')) return;
            window.history.replaceState(null, '', '/admin');
            window.dispatchEvent(new PopStateEvent('popstate'));
          })
          .catch(() => {});
      });
    }).catch(() => {});
    return () => { active = false; unsubscribe(); };
  }, [enabled]);
}
