import { API_BASE } from './api';
import type { HelpPage, Workspace } from '../../../api/shared/help';

export type { HelpPage, Workspace };

// The four workspaces, listed again here so the browser never bundles the whole
// catalogue. The worker owns the text, and its route test fails if a name drifts.
export const WORKSPACES: readonly Workspace[] = ['student', 'parent', 'reviewer', 'admin'];

/** The workspace a signed-in persona reads. Guardians read the parent help. */
export function workspaceForPersona(persona: string | null | undefined): Workspace {
  if (persona === 'parent' || persona === 'guardian') return 'parent';
  if (persona === 'reviewer' || persona === 'admin' || persona === 'teacher') return 'admin';
  return 'student';
}

/**
 * TASK-083. The help page needs no sign-in, so a child can read it before their
 * account is ready. It is static text, so a failed read is retried by the reader.
 */
export async function fetchHelp(workspace: Workspace, init: RequestInit = {}): Promise<HelpPage> {
  const response = await fetch(`${API_BASE}/api/help?workspace=${encodeURIComponent(workspace)}`, {
    ...init,
    headers: { accept: 'application/json', ...(init.headers ?? {}) },
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null) as (HelpPage & { error?: string }) | null;
  if (!response.ok || !data || !Array.isArray(data.faq)) {
    throw new Error(data?.error || 'The help page could not be loaded.');
  }
  return data;
}
