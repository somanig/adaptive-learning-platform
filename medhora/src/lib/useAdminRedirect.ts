import { useEffect } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import { getFirebaseAuth } from './firebase';
import { medhoraRequest } from './api';

// When a signed-in admin lands on the home page, send them to their own dashboard.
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
            window.history.replaceState(null, '', '/admin');
            window.dispatchEvent(new PopStateEvent('popstate'));
          })
          .catch(() => {});
      });
    }).catch(() => {});
    return () => { active = false; unsubscribe(); };
  }, [enabled]);
}
