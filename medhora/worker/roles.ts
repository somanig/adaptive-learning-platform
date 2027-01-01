export const ADMIN_EMAILS = ['somanipoojasg@gmail.com', 'gksomani@gmail.com'] as const;

export type Persona = 'student' | 'parent' | 'teacher';

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalised = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((entry) => entry === normalised);
}

/** A learner's role is locked. A parent and a teacher may swap between those two. */
export function canSwitchPersona(persona: Persona | null, isAdmin: boolean): boolean {
  if (isAdmin) return true;
  return persona === 'parent' || persona === 'teacher';
}

export function isPersonaSwitchAllowed(
  current: Persona | null,
  next: Persona,
  isAdmin: boolean,
): boolean {
  if (current === next) return false;
  if (isAdmin) return true;
  return (current === 'parent' || current === 'teacher') && (next === 'parent' || next === 'teacher');
}

export function asPersona(value: unknown): Persona | null {
  return value === 'student' || value === 'parent' || value === 'teacher' ? value : null;
}
