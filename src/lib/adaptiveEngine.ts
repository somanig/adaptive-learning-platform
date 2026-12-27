import { CURRICULUM_OBJECTIVES, getObjectiveById } from '../data/curriculum';
import type {
  AdaptiveConfig,
  AdaptiveRecommendation,
  EvaluationResult,
  EvidenceConfidence,
  EvidenceCriteriaStatus,
  EvidenceInterpretation,
  EvidenceRecord,
  GradeLevel,
  HintLevel,
  InteractionType,
  LearningObjective,
  LearningState,
  ObjectiveProgressRecord,
  Pathway,
  PracticeItem,
  ResponseEvent,
  StudentResponse,
  TaskPurpose,
} from '../types/domain';

export const EMPTY_CRITERIA: EvidenceCriteriaStatus = {
  sufficientEvidence: false,
  independenceMet: false,
  varietyMet: false,
  coverageMet: false,
  consistencyMet: false,
  transferMet: false,
  noUnresolvedContradiction: true,
};

/**
 * Adult/Reviewer/Admin internal state label (WS02 §6).
 * NEVER display these raw internal state names to students (WS04 §17 / UX-AC-004).
 */
export function internalStateLabel(state: LearningState): string {
  switch (state) {
    case 'not_assessed':
      return 'Not assessed';
    case 'evidence_gathering':
      return 'Evidence gathering';
    case 'in_progress':
      return 'Introduced / in progress';
    case 'developing_with_support':
      return 'Developing with support';
    case 'approaching_independent':
      return 'Approaching independent';
    case 'demonstrated_independently':
      return 'Demonstrated independently';
    case 'retention_check_due':
      return 'Retention check due / uncertain';
    case 'refresh_needed':
      return 'Refresh / relearning needed';
  }
}

export const statusLabel = internalStateLabel;

/**
 * Calm, plain-language student-facing status copy (WS02 v0.8 / WS04 §17 & §28).
 * Never exposes internal state names, confidence ratings, or negative verdicts.
 */
export function studentFacingStateLabel(state: LearningState): string {
  switch (state) {
    case 'not_assessed':
      return 'Not explored yet';
    case 'evidence_gathering':
    case 'in_progress':
      return 'Getting started';
    case 'developing_with_support':
      return 'Practising';
    case 'approaching_independent':
      return 'Building confidence';
    case 'demonstrated_independently':
      return 'Demonstrated independently';
    case 'retention_check_due':
    case 'refresh_needed':
      return 'Ready to revisit';
  }
}

export function confidenceLabel(confidence: EvidenceConfidence): string {
  switch (confidence) {
    case 'low':
      return 'Limited observations';
    case 'moderate':
      return 'Developing picture';
    case 'strong':
      return 'Well-supported picture';
  }
}

export function createEmptyProgress(objectiveId: string, nowIso = new Date().toISOString()): ObjectiveProgressRecord {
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
    hasHistoricalDemonstration: false,
    lastObservedAt: nowIso,
    stateHistory: [],
    updatedAt: nowIso,
    evidenceScore: 0,
  };
}

/**
 * WS02 §7.2 Qualitative Multi-Criteria Mastery Gate.
 * Deliberately avoids any universal numerical percentage formula or single-answer verdict.
 */
export function evaluateEvidenceCriteria(record: ObjectiveProgressRecord): EvidenceCriteriaStatus {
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
      (record.independentTotal >= 3 && record.independentCorrect >= record.independentTotal - 1)) &&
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

export interface StateUpdateInput {
  existing: ObjectiveProgressRecord | undefined;
  objectiveId: string;
  mode: 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention';
  correct: boolean;
  isSkipped?: boolean;
  isInvalidFormat?: boolean;
  hintsUsed: number;
  maxHintLevel?: HintLevel;
  misconceptionCode?: string;
  evidenceGroupId: string;
  spacedReviewDays?: number;
  ruleVersion?: string;
  nowIso?: string;
}

/**
 * WS02 §6.1, §7.2–7.5, §9.4 State Transition Engine.
 * Enforces:
 * - Single correct response never sets demonstrated_independently
 * - Skip or invalid format never counts as failure
 * - Hint use records supported performance, never negative verdict
 * - Correlated retries sharing evidenceGroupId do not inflate distinctEvidenceGroups
 * - Failed retention check preserves hasHistoricalDemonstration: true and appends history
 */
export function updateObjectiveLearningState(input: StateUpdateInput): ObjectiveProgressRecord {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const ruleVersion = input.ruleVersion ?? 'slp-ws02-v0.7-qualitative';
  const prev = input.existing
    ? {
        ...input.existing,
        criteria: input.existing.criteria ?? { ...EMPTY_CRITERIA },
        evidenceGroupIds: [...(input.existing.evidenceGroupIds ?? [])],
        stateHistory: [...(input.existing.stateHistory ?? [])],
        misconceptionTags: [...(input.existing.misconceptionTags ?? [])],
        distinctEvidenceGroups: input.existing.distinctEvidenceGroups ?? (input.existing.evidenceGroupIds?.length ?? 0),
        transferCorrect: input.existing.transferCorrect ?? 0,
        transferTotal: input.existing.transferTotal ?? 0,
        retentionCorrect: input.existing.retentionCorrect ?? 0,
        retentionTotal: input.existing.retentionTotal ?? 0,
        skippedCount: input.existing.skippedCount ?? 0,
        maxHintLevelUsed: input.existing.maxHintLevelUsed ?? 0,
        hasHistoricalDemonstration:
          input.existing.hasHistoricalDemonstration ?? input.existing.status === 'demonstrated_independently',
        lastObservedAt: input.existing.lastObservedAt ?? input.existing.updatedAt ?? nowIso,
      }
    : createEmptyProgress(input.objectiveId, nowIso);

  // Skip or invalid input: record event count neutrally without degrading learning state
  if (input.isSkipped || input.isInvalidFormat) {
    return {
      ...prev,
      skippedCount: prev.skippedCount + (input.isSkipped ? 1 : 0),
      lastObservedAt: nowIso,
      updatedAt: nowIso,
    };
  }

  const supportLevel: HintLevel = input.maxHintLevel ?? (input.hintsUsed > 0 ? Math.min(4, input.hintsUsed) as HintLevel : 0);
  const isIndependentAttempt =
    (input.mode === 'independent' || input.mode === 'transfer' || input.mode === 'retention') &&
    input.hintsUsed === 0 &&
    supportLevel <= 1;

  // Correlated retry grouping (WS03 §12.3): only add new evidenceGroupId if unseen
  const groupSet = new Set(prev.evidenceGroupIds);
  const isNewGroup = !groupSet.has(input.evidenceGroupId);
  if (isNewGroup) {
    groupSet.add(input.evidenceGroupId);
  }
  const evidenceGroupIds = Array.from(groupSet);

  const guidedTotal = prev.guidedTotal + (input.mode === 'guided' || (input.mode === 'diagnostic' && !isIndependentAttempt) ? 1 : 0);
  const guidedCorrect = prev.guidedCorrect + ((input.mode === 'guided' || (input.mode === 'diagnostic' && !isIndependentAttempt)) && input.correct ? 1 : 0);

  const independentTotal =
    prev.independentTotal +
    (input.mode === 'independent' || (input.mode === 'diagnostic' && isIndependentAttempt) ? 1 : 0);
  const independentCorrect =
    prev.independentCorrect +
    ((input.mode === 'independent' || (input.mode === 'diagnostic' && isIndependentAttempt)) && input.correct ? 1 : 0);

  const transferTotal = prev.transferTotal + (input.mode === 'transfer' ? 1 : 0);
  const transferCorrect = prev.transferCorrect + (input.mode === 'transfer' && input.correct ? 1 : 0);

  const retentionTotal = prev.retentionTotal + (input.mode === 'retention' ? 1 : 0);
  const retentionCorrect = prev.retentionCorrect + (input.mode === 'retention' && input.correct ? 1 : 0);

  const attempts = prev.attempts + 1;
  const hintsUsed = prev.hintsUsed + Math.max(0, input.hintsUsed);
  const maxHintLevelUsed = Math.max(prev.maxHintLevelUsed, supportLevel) as HintLevel;

  // Provisional misconception tracking (internal/adult only; never permanent)
  const tagSet = new Set(prev.misconceptionTags);
  if (!input.correct && input.misconceptionCode) {
    tagSet.add(input.misconceptionCode);
  } else if (input.correct && isIndependentAttempt && tagSet.size > 0) {
    // Independent success begins resolving prior provisional hypotheses
    const first = tagSet.values().next().value;
    if (first) tagSet.delete(first);
  }
  const misconceptionTags = Array.from(tagSet).slice(0, 8);

  const intermediate: ObjectiveProgressRecord = {
    ...prev,
    attempts,
    distinctEvidenceGroups: evidenceGroupIds.length,
    guidedCorrect,
    guidedTotal,
    independentCorrect,
    independentTotal,
    transferCorrect,
    transferTotal,
    retentionCorrect,
    retentionTotal,
    hintsUsed,
    maxHintLevelUsed,
    misconceptionTags,
    evidenceGroupIds,
    lastObservedAt: nowIso,
    updatedAt: nowIso,
  };

  const criteria = evaluateEvidenceCriteria(intermediate);

  let nextState: LearningState = prev.status;
  let transitionReason = '';
  let nextReviewDueAt = prev.nextReviewDueAt;
  let hasHistoricalDemonstration = prev.hasHistoricalDemonstration;

  // Handle retention check outcomes distinctly (WS02 §7.5 & §9.4)
  if (input.mode === 'retention' && prev.hasHistoricalDemonstration) {
    if (input.correct && isIndependentAttempt) {
      nextState = 'demonstrated_independently';
      const extendedDays = Math.min(30, Math.round((input.spacedReviewDays ?? 10) * 1.5));
      nextReviewDueAt = new Date(Date.now() + extendedDays * 24 * 60 * 60 * 1000).toISOString();
      transitionReason = `Delayed retrieval confirmed independently; revisit extended to ~${extendedDays} days.`;
    } else if (input.correct && !isIndependentAttempt) {
      nextState = 'retention_check_due';
      transitionReason = 'Supported retrieval succeeded; a later unassisted check remains scheduled.';
    } else {
      // First uncertain retention check moves to retention_check_due; repeated moves to refresh_needed
      const hadPriorRetentionMiss = prev.retentionTotal >= 1 && prev.retentionCorrect < prev.retentionTotal;
      nextState = hadPriorRetentionMiss ? 'refresh_needed' : 'retention_check_due';
      transitionReason = hadPriorRetentionMiss
        ? 'Follow-up retention evidence suggests a brief refresher (prior demonstration preserved in history).'
        : 'Single uncertain revisit check noted; prior demonstration preserved pending follow-up.';
    }
  } else if (attempts === 1 && input.mode === 'diagnostic') {
    nextState = 'evidence_gathering';
    transitionReason = 'Initial diagnostic observation logged; single response is provisional only.';
  } else if (
    criteria.sufficientEvidence &&
    criteria.independenceMet &&
    criteria.varietyMet &&
    criteria.coverageMet &&
    criteria.noUnresolvedContradiction &&
    (criteria.transferMet || evidenceGroupIds.length >= 3) &&
    input.correct &&
    isIndependentAttempt
  ) {
    nextState = 'demonstrated_independently';
    hasHistoricalDemonstration = true;
    nextReviewDueAt = new Date(Date.now() + (input.spacedReviewDays ?? 10) * 24 * 60 * 60 * 1000).toISOString();
    transitionReason = 'Qualitative criteria met across varied independent evidence groups without unresolved contradictions.';
  } else if (independentTotal >= 1 && independentCorrect >= 1 && (guidedCorrect >= 1 || evidenceGroupIds.length >= 2)) {
    nextState = 'approaching_independent';
    transitionReason = 'Promising independent evidence observed; additional variety or transfer check recommended.';
  } else if (guidedTotal >= 1 && guidedCorrect >= 1 && (hintsUsed > 0 || input.mode === 'guided')) {
    nextState = 'developing_with_support';
    transitionReason = 'Demonstrates steps with guided scaffolding; gradually fade hints toward an independent check.';
  } else if (attempts >= 2 && !input.correct) {
    nextState = prev.hasHistoricalDemonstration ? 'refresh_needed' : 'in_progress';
    transitionReason = 'Additional instruction or a visual model refresher is helpful before another independent check.';
  } else if (evidenceGroupIds.length >= 1) {
    nextState = prev.status === 'not_assessed' ? 'evidence_gathering' : 'in_progress';
    transitionReason = 'Evidence gathering in progress; additional varied responses needed.';
  }

  let confidence: EvidenceConfidence = 'low';
  if (evidenceGroupIds.length >= 3 && independentTotal >= 2) {
    confidence = 'strong';
  } else if (evidenceGroupIds.length >= 2 || independentTotal >= 1) {
    confidence = 'moderate';
  }

  // Legacy numeric placeholder purely for backward compatibility with deployed v1 Firestore rules
  const legacyScore =
    attempts === 0
      ? 0
      : Number(
          Math.min(
            1,
            Math.max(0.1, (guidedCorrect + independentCorrect * 1.5 + transferCorrect * 1.8) / (guidedTotal + independentTotal * 1.5 + transferTotal * 1.8 + 0.5)),
          ).toFixed(2),
        );

  const stateHistory = [...prev.stateHistory];
  if (nextState !== prev.status || stateHistory.length === 0) {
    stateHistory.push({
      state: nextState,
      changedAt: nowIso,
      reason: transitionReason || `Updated from ${input.mode} evidence.`,
      ruleVersion,
      evidenceGroupIds: evidenceGroupIds.slice(-4),
    });
  }

  return {
    ...intermediate,
    status: nextState,
    confidence,
    criteria,
    hasHistoricalDemonstration,
    nextReviewDueAt,
    stateHistory: stateHistory.slice(-20),
    evidenceScore: legacyScore,
  };
}

/**
 * Backward-compatible helper wrapping updateObjectiveLearningState.
 */
export function evaluateUpdatedProgress(
  existing: ObjectiveProgressRecord | undefined,
  objectiveId: string,
  mode: 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention',
  correct: boolean,
  hintsUsed: number,
  misconceptionCode: string,
  config: AdaptiveConfig,
  evidenceGroupId = `grp_${objectiveId}_${mode}_${Date.now()}`,
): ObjectiveProgressRecord {
  return updateObjectiveLearningState({
    existing,
    objectiveId,
    mode,
    correct,
    hintsUsed,
    misconceptionCode,
    evidenceGroupId,
    spacedReviewDays: config.spacedReviewDays,
    ruleVersion: config.slpAlgorithmVersion,
  });
}

// ---------- WS02 §3: Two-Stage Low-Pressure Initial Diagnostic Selection ----------
export interface DiagnosticTaskSelection {
  objective: LearningObjective;
  item: PracticeItem;
  stage: 'broad' | 'targeted';
}

export function selectDiagnosticItems(
  level: GradeLevel,
  pathway: Pathway,
  progressMap: Record<string, ObjectiveProgressRecord>,
  maxBroad = 3,
): DiagnosticTaskSelection[] {
  const pool = CURRICULUM_OBJECTIVES.filter((o) => o.level === level && o.pathway === pathway);
  const selected: DiagnosticTaskSelection[] = [];
  const usedObjIds = new Set<string>();

  // Stage A: Broad sampling across distinct strands
  const seenStrands = new Set<string>();
  for (const obj of pool) {
    if (selected.length >= maxBroad) break;
    if (progressMap[obj.id]?.status === 'demonstrated_independently') continue;
    if (!seenStrands.has(obj.strand) && obj.guidedItems[0]) {
      selected.push({ objective: obj, item: obj.guidedItems[0], stage: 'broad' });
      usedObjIds.add(obj.id);
      seenStrands.add(obj.strand);
    }
  }

  // Fill remaining broad slots from same grade/pathway
  for (const obj of pool) {
    if (selected.length >= maxBroad) break;
    if (usedObjIds.has(obj.id) || !obj.guidedItems[0]) continue;
    selected.push({ objective: obj, item: obj.guidedItems[0], stage: 'broad' });
    usedObjIds.add(obj.id);
  }

  // Stage B: Targeted follow-up on 1 key prerequisite if needed
  for (const obj of pool) {
    if (selected.length >= maxBroad + 1) break;
    for (const preId of obj.prerequisites) {
      const preObj = getObjectiveById(preId);
      if (preObj && !usedObjIds.has(preObj.id) && !progressMap[preObj.id] && preObj.guidedItems[0]) {
        selected.push({ objective: preObj, item: preObj.guidedItems[0], stage: 'targeted' });
        usedObjIds.add(preObj.id);
        break;
      }
    }
  }

  return selected;
}

// ---------- WS06 §8: 9-Step Deterministic Recommendation Pipeline ----------
export interface SessionContext {
  grade: GradeLevel;
  pathway: Pathway;
  elapsedMinutes?: number;
  recentVariantFamilies?: string[];
  priorityStrand?: string;
}

export function runRecommendationPipeline(
  sessionCtx: SessionContext,
  progressMap: Record<string, ObjectiveProgressRecord>,
  config: AdaptiveConfig,
): AdaptiveRecommendation {
  const recId = `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const weights = config.proposalWeights ?? {
    wMisconception: 100,
    wReviewDue: 70,
    wActive: 50,
    wNew: 30,
    wExtension: 20,
    varietyWindow: 2,
    maxSuggestedMinutes: 25,
  };

  // Step 2: Candidate objective retrieval from pinned grade/pathway
  const gradePool = CURRICULUM_OBJECTIVES.filter(
    (o) => o.level === sessionCtx.grade && o.pathway === sessionCtx.pathway,
  );
  const effectivePool = gradePool.length > 0 ? gradePool : CURRICULUM_OBJECTIVES;

  // Step 1: Age/session suitability & gentle break gate
  if ((sessionCtx.elapsedMinutes ?? 0) >= weights.maxSuggestedMinutes) {
    const fallbackObj = effectivePool[0];
    return {
      recommendationId: recId,
      objective: fallbackObj,
      reasonType: 'session_pause_prompt',
      studentPurposeLabel: 'Take a break',
      ruleId: 'AGE_DURATION_POLICY',
      configVersion: config.configVersion,
      slpAlgorithmVersion: config.slpAlgorithmVersion,
      candidatesEvaluated: effectivePool.length,
      headline: 'Suggested gentle pause',
      studentHeadline: 'Good stopping point for today',
      rationale: `WS06 Step 1 (AGE_DURATION_POLICY): session reached ${weights.maxSuggestedMinutes} minutes. Offer rest without pressure.`,
      studentRationale: 'You have done focused work today. Feel free to pause and come back whenever you are ready.',
      estimatedMinutes: 0,
    };
  }

  // Step 3: Prerequisite eligibility helper (allows bridging one direct prerequisite if uncertain)
  const missingPrerequisiteFor = (obj: LearningObjective): LearningObjective | undefined => {
    for (const preId of obj.prerequisites) {
      const preProg = progressMap[preId];
      const preObj = getObjectiveById(preId);
      if (!preObj) continue;
      if (preProg && (preProg.status === 'refresh_needed' || preProg.status === 'in_progress')) {
        return preObj;
      }
    }
    return undefined;
  };

  // Step 4: Score candidates using configurable engineering proposal weights
  const scored = effectivePool.map((obj) => {
    const p = progressMap[obj.id];
    let score = 0;
    let ruleId = 'RULE_NEXT_NEW';

    if (!p || p.status === 'not_assessed') {
      score = weights.wNew + (sessionCtx.priorityStrand === obj.strand ? 12 : 0);
      ruleId = 'RULE_NEW_OBJECTIVE';
    } else if (p.misconceptionTags.length > 0 && p.status !== 'demonstrated_independently') {
      score = weights.wMisconception;
      ruleId = 'RULE_MISCONCEPTION_INTERVENTION';
    } else if (p.status === 'retention_check_due' || p.status === 'refresh_needed') {
      score = weights.wReviewDue;
      ruleId = p.status === 'refresh_needed' ? 'RULE_REFRESH_NEEDED' : 'RULE_RETENTION_DUE';
    } else if (p.status === 'evidence_gathering' || p.status === 'in_progress' || p.status === 'developing_with_support') {
      score = weights.wActive;
      ruleId = 'RULE_ACTIVE_SCAFFOLD';
    } else if (p.status === 'approaching_independent') {
      score = weights.wActive + 8;
      ruleId = p.independentTotal === 0 ? 'RULE_INDEPENDENT_CHECK' : 'RULE_TRANSFER_CHECK';
    } else {
      score = weights.wExtension;
      ruleId = 'RULE_SPACED_REVISIT';
    }

    return { obj, prog: p, score, ruleId };
  });

  // Step 8 deterministic tie-breaking by score desc, then objective code asc
  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.obj.code.localeCompare(b.obj.code)));

  // Step 5: Select target objective & pedagogical purpose
  const winner = scored[0];
  const { obj: targetObj, prog: p, ruleId } = winner;
  const bridgeObj = p && p.misconceptionTags.length > 0 ? missingPrerequisiteFor(targetObj) : undefined;

  if (bridgeObj) {
    return {
      recommendationId: recId,
      objective: bridgeObj,
      selectedTask: bridgeObj.guidedItems[0],
      reasonType: 'prerequisite_bridge',
      studentPurposeLabel: 'Revisit',
      ruleId: 'RULE_PREREQ_BRIDGE',
      configVersion: config.configVersion,
      slpAlgorithmVersion: config.slpAlgorithmVersion,
      candidatesEvaluated: scored.length,
      headline: `Bridge prerequisite: ${bridgeObj.title}`,
      studentHeadline: `Quick warm-up: ${bridgeObj.title}`,
      rationale: `WS02 §8.4 bridge-return-verify: targeted check on ${bridgeObj.code} before returning to ${targetObj.code}.`,
      studentRationale: 'A quick look at this connected idea will make the next activity feel much clearer.',
      estimatedMinutes: Math.max(6, Math.round(bridgeObj.estimatedMinutes * 0.6)),
      prerequisiteBridgeId: targetObj.id,
    };
  }

  // Step 6: Task selection avoiding recent variant families where alternatives exist
  const recentSet = new Set((sessionCtx.recentVariantFamilies ?? []).slice(-weights.varietyWindow));
  const pickFresh = (candidates: (PracticeItem | undefined)[]): PracticeItem | undefined => {
    const valid = candidates.filter((c): c is PracticeItem => Boolean(c));
    return valid.find((c) => !recentSet.has(c.variantFamilyId)) ?? valid[0];
  };

  if (ruleId === 'RULE_MISCONCEPTION_INTERVENTION') {
    const miscCode = p?.misconceptionTags[0];
    const miscObj = targetObj.commonMisconceptions.find((m) => m.code === miscCode);
    const task = pickFresh([targetObj.guidedItems[0], targetObj.independentItems[0]]);
    return {
      recommendationId: recId,
      objective: targetObj,
      selectedTask: task,
      reasonType: 'remediation',
      studentPurposeLabel: 'Practise',
      ruleId,
      configVersion: config.configVersion,
      slpAlgorithmVersion: config.slpAlgorithmVersion,
      candidatesEvaluated: scored.length,
      headline: `Reinforce ${targetObj.title}`,
      studentHeadline: `Practise ${targetObj.title}`,
      rationale: miscObj
        ? `Simulated WS06 proposal rule (${ruleId}): provisional hypothesis "${miscObj.title}" observed in adult view. Offer guided visual recap.`
        : `Simulated WS06 proposal rule (${ruleId}): additional guided practice recommended before independent verification.`,
      studentRationale: 'Let us explore the visual model together and try another example step by step.',
      estimatedMinutes: targetObj.estimatedMinutes,
      activeMisconception: miscObj?.title,
    };
  }

  if (ruleId === 'RULE_RETENTION_DUE' || ruleId === 'RULE_REFRESH_NEEDED' || ruleId === 'RULE_SPACED_REVISIT') {
    const task = pickFresh([targetObj.retentionItem, targetObj.transferItem, targetObj.independentItems[0]]);
    return {
      recommendationId: recId,
      objective: targetObj,
      selectedTask: task,
      reasonType: 'retention_check',
      studentPurposeLabel: 'Revisit',
      ruleId,
      configVersion: config.configVersion,
      slpAlgorithmVersion: config.slpAlgorithmVersion,
      candidatesEvaluated: scored.length,
      headline: `Spaced revisit: ${targetObj.title}`,
      studentHeadline: `Revisit ${targetObj.title}`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): scheduled retrieval keeps earlier demonstrated learning durable.`,
      studentRationale: 'Let us do a short revisit to keep this idea fresh in memory.',
      estimatedMinutes: Math.max(5, Math.round(targetObj.estimatedMinutes * 0.6)),
    };
  }

  if (ruleId === 'RULE_INDEPENDENT_CHECK') {
    const task = pickFresh([targetObj.independentItems[0]]);
    return {
      recommendationId: recId,
      objective: targetObj,
      selectedTask: task,
      reasonType: 'independent_check',
      studentPurposeLabel: 'Try independently',
      ruleId,
      configVersion: config.configVersion,
      slpAlgorithmVersion: config.slpAlgorithmVersion,
      candidatesEvaluated: scored.length,
      headline: `Independent check: ${targetObj.title}`,
      studentHeadline: `Try ${targetObj.title} on your own`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): guided observations are steady; offer a fresh unassisted task.`,
      studentRationale: 'You have practised with hints — try a fresh question on your own when ready.',
      estimatedMinutes: Math.max(5, Math.round(targetObj.estimatedMinutes * 0.5)),
    };
  }

  if (ruleId === 'RULE_TRANSFER_CHECK') {
    const task = pickFresh([targetObj.transferItem, targetObj.independentItems[0]]);
    return {
      recommendationId: recId,
      objective: targetObj,
      selectedTask: task,
      reasonType: 'transfer_check',
      studentPurposeLabel: 'New challenge',
      ruleId,
      configVersion: config.configVersion,
      slpAlgorithmVersion: config.slpAlgorithmVersion,
      candidatesEvaluated: scored.length,
      headline: `Transfer check: ${targetObj.title}`,
      studentHeadline: `Try a new story with ${targetObj.title}`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): check application in an unfamiliar context before confirming independent demonstration.`,
      studentRationale: 'See how this same idea works in a fresh, everyday setting.',
      estimatedMinutes: Math.max(6, Math.round(targetObj.estimatedMinutes * 0.6)),
    };
  }

  if (ruleId === 'RULE_ACTIVE_SCAFFOLD') {
    const task = pickFresh([targetObj.guidedItems[0]]);
    return {
      recommendationId: recId,
      objective: targetObj,
      selectedTask: task,
      reasonType: 'guided_practice',
      studentPurposeLabel: 'Practise',
      ruleId,
      configVersion: config.configVersion,
      slpAlgorithmVersion: config.slpAlgorithmVersion,
      candidatesEvaluated: scored.length,
      headline: `Continue guided practice: ${targetObj.title}`,
      studentHeadline: `Continue ${targetObj.title}`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): continue supported learning until ready for an independent check.`,
      studentRationale: 'Pick up right where you left off with visual steps and optional clues.',
      estimatedMinutes: targetObj.estimatedMinutes,
    };
  }

  const task = pickFresh([targetObj.guidedItems[0]]);
  return {
    recommendationId: recId,
    objective: targetObj,
    selectedTask: task,
    reasonType: 'next_ready',
    studentPurposeLabel: 'Learn',
    ruleId,
    configVersion: config.configVersion,
    slpAlgorithmVersion: config.slpAlgorithmVersion,
    candidatesEvaluated: scored.length,
    headline: `Next ready lesson: ${targetObj.title}`,
    studentHeadline: `Explore ${targetObj.title}`,
    rationale: `Simulated WS06 proposal rule (${ruleId}): next unassessed objective for ${sessionCtx.grade} ${sessionCtx.pathway}.`,
    studentRationale: 'A clear next topic with a visual model, worked example, and gentle practice.',
    estimatedMinutes: targetObj.estimatedMinutes,
  };
}

export function selectNextObjective(
  level: GradeLevel,
  pathway: Pathway,
  progressMap: Record<string, ObjectiveProgressRecord>,
  config: AdaptiveConfig,
  priorityStrand?: string,
): AdaptiveRecommendation {
  return runRecommendationPipeline({ grade: level, pathway, priorityStrand }, progressMap, config);
}

// ---------- WS05 §8: 6-Layer Immutable Evidence Builder ----------
export function build6LayerEvidenceBundle(params: {
  sessionId: string;
  idempotencyKey: string;
  objectiveId: string;
  item: PracticeItem;
  mode: 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention';
  rawInput: string;
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
  score: number;
  normalizedValue: string;
  feedback: string;
  isSkipped: boolean;
  isInvalidFormat: boolean;
  hintLevelUsed: HintLevel;
  misconceptionCode: string;
  ruleVersion: string;
  nowIso?: string;
}): {
  response: StudentResponse;
  events: ResponseEvent[];
  evaluation: EvaluationResult;
  evidence: EvidenceRecord;
  interpretation: EvidenceInterpretation;
} {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const responseId = `resp_${suffix}`;
  const evaluationId = `eval_${suffix}`;
  const evidenceId = `ev_${suffix}`;
  const purpose: TaskPurpose = params.item.purpose;

  const response: StudentResponse = {
    responseId,
    idempotencyKey: params.idempotencyKey,
    sessionId: params.sessionId,
    objectiveId: params.objectiveId,
    taskId: params.item.id,
    taskVersionId: params.item.taskVersionId,
    evaluatorVersion: params.item.evaluator.evaluatorVersion,
    mode: params.mode,
    interactionType: params.item.interactionType as InteractionType,
    rawInput: params.rawInput,
    isSkipped: params.isSkipped,
    isInvalidFormat: params.isInvalidFormat,
    createdAt: nowIso,
  };

  const events: ResponseEvent[] = [];
  if (params.isSkipped) {
    events.push({
      eventId: `evt_skip_${suffix}`,
      responseId,
      sessionId: params.sessionId,
      eventType: 'skipped',
      createdAt: nowIso,
    });
  } else if (params.isInvalidFormat) {
    events.push({
      eventId: `evt_inv_${suffix}`,
      responseId,
      sessionId: params.sessionId,
      eventType: 'invalid_input',
      createdAt: nowIso,
    });
  }

  const evaluation: EvaluationResult = {
    evaluationId,
    responseId,
    evaluatorId: params.item.evaluator.evaluatorId,
    evaluatorVersion: params.item.evaluator.evaluatorVersion,
    outcome: params.outcome,
    score: params.score,
    normalizedValue: params.normalizedValue,
    feedback: params.feedback,
    misconceptionCode: params.misconceptionCode,
    createdAt: nowIso,
  };

  const evidence: EvidenceRecord = {
    evidenceId,
    responseId,
    evaluationId,
    objectiveId: params.objectiveId,
    variantFamilyId: params.item.variantFamilyId,
    evidenceGroupId: `${params.sessionId}:${params.item.variantFamilyId}`,
    purpose,
    independenceFlag:
      (params.mode === 'independent' || params.mode === 'transfer' || params.mode === 'retention') &&
      params.hintLevelUsed === 0 &&
      !params.isSkipped,
    supportLevel: params.hintLevelUsed,
    correct: params.outcome === 'correct',
    isSkipped: params.isSkipped,
    slpDimensions: params.item.slpDimensions,
    createdAt: nowIso,
  };

  const interpretation: EvidenceInterpretation = {
    interpretationId: `interp_${suffix}`,
    evidenceId,
    objectiveId: params.objectiveId,
    slpDimension: params.item.slpDimensions[0] ?? 'conceptual_understanding',
    provisionalHypothesis: params.isSkipped
      ? 'Item skipped neutrally — no negative inference recorded.'
      : params.outcome === 'correct'
      ? evidence.independenceFlag
        ? 'Independent correct response supports objective readiness.'
        : 'Supported correct response — continue fading hints gently.'
      : params.misconceptionCode
      ? `Provisional reasoning pattern hypothesis (${params.misconceptionCode}). Confirm with varied tasks.`
      : 'Incorrect attempt logged as provisional evidence; avoid single-answer judgements.',
    misconceptionCode: params.misconceptionCode || undefined,
    internalConfidence: evidence.independenceFlag ? 'moderate' : 'low',
    ruleVersion: params.ruleVersion,
    createdAt: nowIso,
  };

  return { response, events, evaluation, evidence, interpretation };
}

export function summarizeStrandEvidence(
  objectives: LearningObjective[],
  progressMap: Record<string, ObjectiveProgressRecord>,
): { strand: string; observed: number; demonstrated: number; total: number }[] {
  const byStrand = new Map<string, { observed: number; demonstrated: number; total: number }>();
  for (const obj of objectives) {
    const entry = byStrand.get(obj.strand) ?? { observed: 0, demonstrated: 0, total: 0 };
    entry.total += 1;
    const p = progressMap[obj.id];
    if (p && p.attempts > 0) {
      entry.observed += 1;
      if (p.status === 'demonstrated_independently') {
        entry.demonstrated += 1;
      }
    }
    byStrand.set(obj.strand, entry);
  }
  return Array.from(byStrand.entries()).map(([strand, data]) => ({
    strand,
    observed: data.observed,
    demonstrated: data.demonstrated,
    total: data.total,
  }));
}
