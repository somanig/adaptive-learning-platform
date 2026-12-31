import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

export type Role = 'admin' | 'reviewer' | 'guardian' | 'student';

export interface SessionUser {
  id: string;
  role: Role;
  displayName: string;
  username: string;
}

interface SessionValue {
  user: SessionUser | null;
  ready: boolean;
  signIn: (username: string, passcode: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider(props: { children: React.ReactNode }): JSX.Element {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async (): Promise<void> => {
    const result = await api<{ user: SessionUser | null }>('/api/auth/me');
    setUser(result.user);
    setReady(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signIn = useCallback(
    async (username: string, passcode: string): Promise<void> => {
      const result = await api<{ user: SessionUser }>('/api/auth/sign-in', {
        method: 'POST',
        body: { username, passcode },
      });
      setUser(result.user);
    },
    [],
  );

  const signOut = useCallback(async (): Promise<void> => {
    await api('/api/auth/sign-out', { method: 'POST' });
    setUser(null);
  }, []);

  const value = useMemo<SessionValue>(
    () => ({ user, ready, signIn, signOut, refresh }),
    [user, ready, signIn, signOut, refresh],
  );

  return <SessionContext.Provider value={value}>{props.children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('Session provider is missing.');
  return value;
}
