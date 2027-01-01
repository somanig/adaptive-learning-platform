import type {
  EvidenceCriteriaStatus,
  ObjectiveProgressRecord,
} from '../content/types/domain';
export const EMPTY_CRITERIA: EvidenceCriteriaStatus = {
  sufficientEvidence: false,
  independenceMet: false,
  varietyMet: false,
  coverageMet: false,
  consistencyMet: false,
  transferMet: false,
  noUnresolvedContradiction: true,
};
export function createEmptyProgress(
  objectiveId: string,
  nowIso = new Date().toISOString(),
): ObjectiveProgressRecord {
  return {
    objectiveId,
    status: 'not_assessed',
    attempts: 0,
    distinctEvidenceGroups: 0,
    guidedCorrect: 0,
    guidedTotal: 0,
    independentCorrect: 0,
    independentTotal: 0,
    transferCorrect: 0,
    transferTotal: 0,
    retentionCorrect: 0,
    retentionTotal: 0,
    skippedCount: 0,
    hintsUsed: 0,
    maxHintLevelUsed: 0,
    confidence: 'low',
    misconceptionTags: [],
    criteria: { ...EMPTY_CRITERIA },
    evidenceGroupIds: [],
    practiceMethodsUsed: [],
    hasHistoricalDemonstration: false,
    lastObservedAt: nowIso,
    stateHistory: [],
    updatedAt: nowIso,
    evidenceScore: 0,
  };
}
export function evaluateEvidenceCriteria(
  record: ObjectiveProgressRecord,
): EvidenceCriteriaStatus {
  const distinctGroups = record.evidenceGroupIds.length;
  const sufficientEvidence = distinctGroups >= 2 && record.attempts >= 2;
  const independenceMet = record.independentCorrect >= 1 && record.independentTotal >= 1;
  const varietyMet =
    (record.guidedTotal >= 1 && record.independentTotal >= 1) ||
    record.transferTotal >= 1 ||
    distinctGroups >= 3;
  const coverageMet = record.guidedCorrect >= 1 || record.independentCorrect >= 1;
  const consistencyMet =
    record.independentTotal >= 1 &&
    (record.independentCorrect === record.independentTotal ||
      (record.independentTotal >= 3 &&
        record.independentCorrect >= record.independentTotal - 1)) &&
    record.guidedCorrect >= Math.min(1, record.guidedTotal);
  const transferMet = record.transferCorrect >= 1;
  const noUnresolvedContradiction = record.misconceptionTags.length === 0;
  return {
    sufficientEvidence,
    independenceMet,
    varietyMet,
    coverageMet,
    consistencyMet,
    transferMet,
    noUnresolvedContradiction,
  };
}
