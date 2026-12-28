export interface LearnerWithProfileId { profileId: string }
export interface SessionWithLearnerId { learnerId: string }

export function retainAuthScopedLearners<T extends LearnerWithProfileId>(learners: T[], uid: string | null): T[] {
  const allowedCloudProfileId = uid ? `cloud_${uid}` : null;
  return learners.filter((learner) => !learner.profileId.startsWith('cloud_') || learner.profileId === allowedCloudProfileId);
}

export function retainAuthScopedSessions<T extends SessionWithLearnerId>(sessions: T[], uid: string | null): T[] {
  const allowedCloudProfileId = uid ? `cloud_${uid}` : null;
  return sessions.filter((session) => !session.learnerId.startsWith('cloud_') || session.learnerId === allowedCloudProfileId);
}
