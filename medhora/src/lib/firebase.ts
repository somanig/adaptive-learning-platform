import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';
let authPromise: Promise<Auth> | undefined;

export function getFirebaseAuth(): Promise<Auth> {
  authPromise ??= (async () => {
    const response = await fetch(`${API_BASE}/api/config`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load sign-in configuration.');
    const data = await response.json() as {
      configured?: boolean;
      firebase?: { apiKey?: string; authDomain?: string; projectId?: string; appId?: string };
    };
    const config = data.firebase;
    if (!data.configured || !config?.apiKey || !config.authDomain || !config.projectId || !config.appId) {
      throw new Error('Google sign-in is not configured yet. Please try again later.');
    }
    const app = getApps().length ? getApp() : initializeApp(config);
    return getAuth(app);
  })().catch((error: unknown) => {
    authPromise = undefined;
    throw error;
  });
  return authPromise;
}

export async function signInWithGoogle(auth: Auth): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(auth, provider);
}

export async function signOutMedhora(auth: Auth): Promise<void> {
  await signOut(auth);
}
