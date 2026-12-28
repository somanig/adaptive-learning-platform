/**
 * Cloud-backed demo learner identity must never be derived from a sign-in
 * provider's real display name. The learner profile remains synthetic and
 * non-identifying even when an adult tester signs in with a personal account.
 */
export const SYNTHETIC_CLOUD_LEARNER_ALIAS = 'Demo Learner (Synthetic)' as const;
