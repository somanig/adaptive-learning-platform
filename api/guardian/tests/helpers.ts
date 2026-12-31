import type { GuardianActor, GuardianProfile } from './types';

// Synthetic ids only. Never put real names, emails, ages or learner data in tests.
export const CHILD_ID = 'sample-child-1';
export const CHILD_ID_TWO = 'sample-child-2';
export const GUARDIAN_ID = 'sample-guardian-1';
export const GUARDIAN_ID_TWO = 'sample-guardian-2';

export const guardianActor: GuardianActor = { userId: GUARDIAN_ID, role: 'guardian' };
export const otherGuardianActor: GuardianActor = { userId: GUARDIAN_ID_TWO, role: 'guardian' };
export const studentActor: GuardianActor = { userId: CHILD_ID, role: 'student' };
export const unknownRoleActor: GuardianActor = { userId: 'sample-user-x', role: 'parent' };

export const fixedClock = (): Date => new Date('2026-12-31T04:00:00.000Z');

export function mutableClock(start = '2026-12-31T04:00:00.000Z'): () => Date {
  let tick = Date.parse(start);
  return () => {
    const value = new Date(tick);
    tick += 1000;
    return value;
  };
}

export function sampleProfile(learnerId: string): GuardianProfile {
  return {
    learnerId,
    persona: null,
    fullName: 'Sample Learner',
    age: null,
    primaryLevel: 4,
    mathsPathway: null,
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z',
  };
}
