export interface LearnerWithProfileId { profileId: string }
export interface SessionWithLearnerId { learnerId: string }

/** Keep demo fixtures and only the signed-in user's cloud learner profile. */
export function retainAuthScopedLearners<T extends LearnerWithProfileId>(learners: T[], uid: string | null): T[] {
  const allowedCloudProfileId = uid ? `cloud_${uid}` : null;
  return learners.filter((learner) =>
    !learner.profileId.startsWith('cloud_') || learner.profileId === allowedCloudProfileId,
  );
}

/** Keep demo sessions and only the signed-in user's cloud sessions. */
export function retainAuthScopedSessions<T extends SessionWithLearnerId>(sessions: T[], uid: string | null): T[] {
  const allowedCloudProfileId = uid ? `cloud_${uid}` : null;
  return sessions.filter((session) =>
    !session.learnerId.startsWith('cloud_') || session.learnerId === allowedCloudProfileId,
  );
}
