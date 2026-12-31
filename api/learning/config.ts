import type { AdaptiveConfig } from '../content/types/domain';
export const DEFAULT_ADAPTIVE_CONFIG: AdaptiveConfig = {
  configVersion: 'cfg-ws06-v0.2-proposal',
  slpAlgorithmVersion: 'slp-ws02-v0.7-qualitative',
  spacedReviewDays: 10,
  enforceNoSelfRating: true,
  showSimulatedAiLabel: true,
  showNoMoeDisclaimer: true,
  proposalWeights: {
    wMisconception: 100,
    wReviewDue: 70,
    wActive: 50,
    wNew: 30,
    wExtension: 20,
    varietyWindow: 2,
    maxSuggestedMinutes: 25,
  },
  independentWeight: 0.72,
  hintPenalty: 0.1,
  consolidatingThreshold: 0.65,
  demonstratedThreshold: 0.85,
  updatedBy: 'system_demo',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
