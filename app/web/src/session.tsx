import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

export type Role = 'admin' | 'reviewer' | 'guardian' | 'student';

export interface SessionUser {
  id: string;
  role: Role;
  displayName: string;
  username: string;
}

export interface SignUpInput {
  displayName: string;
  username: string;
  passcode: string;
  role: 'student' | 'parent' | 'teacher';
  level?: string;
  email?: string;
}

interface SessionValue {
  user: SessionUser | null;
  ready: boolean;
  signIn: (username: string, passcode: string) => Promise<void>;
  signInAdmin: (email: string, passcode: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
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

  const signInAdmin = useCallback(async (email: string, passcode: string): Promise<void> => {
    const result = await api<{ user: SessionUser }>('/api/auth/admin-sign-in', {
      method: 'POST',
      body: { email, passcode },
    });
    setUser(result.user);
  }, []);

  const signUp = useCallback(async (input: SignUpInput): Promise<void> => {
    const result = await api<{ user: SessionUser }>('/api/auth/sign-up', {
      method: 'POST',
      body: input,
    });
    setUser(result.user);
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    await api('/api/auth/sign-out', { method: 'POST' });
    setUser(null);
  }, []);

  const value = useMemo<SessionValue>(
    () => ({ user, ready, signIn, signInAdmin, signUp, signOut, refresh }),
    [user, ready, signIn, signInAdmin, signUp, signOut, refresh],
  );

  return <SessionContext.Provider value={value}>{props.children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('Session provider is missing.');
  return value;
}
