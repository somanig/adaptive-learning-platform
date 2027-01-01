import type { GuardianStore } from '../../guardian';

// The MEDHORA profile reply shape as returned by GET /api/me/profile today.
export interface MedhoraProfile {
  persona: 'student' | 'parent' | 'teacher';
  fullName: string;
  age: number;
  primaryLevel: number;
  mathsPathway: 'standard' | 'foundation' | null;
  practiseAsStudent: boolean;
}

function personaOf(value: string | null): MedhoraProfile['persona'] {
  return value === 'parent' || value === 'teacher' ? value : 'student';
}

function pathwayOf(value: string | null): MedhoraProfile['mathsPathway'] {
  return value === 'standard' || value === 'foundation' ? value : null;
}

// Reads the learner profile through the guardian module's learner data port
// and maps it to the MEDHORA reply. The guardian learner profile has no
// practise_as_student column, so a student persona always practises and other
// personas do not. This is noted as an open item in api/worker/REPORT.md.
export async function readMedhoraProfile(
  store: GuardianStore,
  learnerId: string,
): Promise<MedhoraProfile | null> {
  const profile = await store.getLearnerProfile(learnerId);
  if (!profile) return null;
  const persona = personaOf(profile.persona);
  return {
    persona,
    fullName: profile.fullName ?? '',
    age: profile.age ?? 0,
    primaryLevel: profile.primaryLevel ?? 0,
    mathsPathway: pathwayOf(profile.mathsPathway),
    practiseAsStudent: persona === 'student',
  };
}
