import { CURRICULUM_OBJECTIVES, getObjectiveById } from '../content/data/curriculum';
import type {
  AdaptiveConfig,
  AdaptiveRecommendation,
  GradeLevel,
  LearningObjective,
  ObjectiveProgressRecord,
  Pathway,
  TaskPurpose,
} from '../content/types/domain';
import type { DifficultyBand, QuestionFormat } from '../content/types/questionBank';
import type { QuestionChooser } from './ports';
import {
  inferTargetDifficultyBand,
  selectQuestion,
  toEvidencePracticeItemShell,
  type ContextSelectionResult,
} from './questionSelection';
export interface SessionContext {
  grade: GradeLevel;
  pathway: Pathway;
  elapsedMinutes?: number;
  recentVariantFamilies?: string[];
  exposedQuestionIds?: string[];
  recentFormats?: QuestionFormat[];
  preferredDifficultyBand?: DifficultyBand;
  priorityStrand?: string;
  chooser?: QuestionChooser;
}
function toAvailablePurposes(byPurpose: Record<TaskPurpose, number>): TaskPurpose[] {
  return (Object.entries(byPurpose) as [TaskPurpose, number][])
    .filter(([, count]) => count > 0)
    .map(([purpose]) => purpose);
}
function buildRecommendation(params: {
  recId: string;
  objective: LearningObjective;
  config: AdaptiveConfig;
  candidatesEvaluated: number;
  selection: ContextSelectionResult;
  targetDifficultyBand: DifficultyBand;
  reasonType: AdaptiveRecommendation['reasonType'];
  studentPurposeLabel: AdaptiveRecommendation['studentPurposeLabel'];
  ruleId: string;
  headline: string;
  studentHeadline: string;
  rationale: string;
  studentRationale: string;
  estimatedMinutes: number;
  prerequisiteBridgeId?: string;
  activeMisconception?: string;
}): AdaptiveRecommendation {
  const { selection } = params;
  return {
    recommendationId: params.recId,
    objective: params.objective,
    selectedQuestion: selection.question ?? undefined,
    selectedTask: selection.question
      ? toEvidencePracticeItemShell(selection.question)
      : undefined,
    targetDifficultyBand: params.targetDifficultyBand,
    poolAvailability: {
      hasPublishedTasks: selection.poolCoverage.hasAnyPublished,
      availablePurposes: toAvailablePurposes(selection.poolCoverage.byPurpose),
      insufficientPoolMessage: selection.insufficientPoolReason,
    },
    reasonType: params.reasonType,
    studentPurposeLabel: params.studentPurposeLabel,
    ruleId: params.ruleId,
    configVersion: params.config.configVersion,
    slpAlgorithmVersion: params.config.slpAlgorithmVersion,
    candidatesEvaluated: params.candidatesEvaluated,
    headline: params.headline,
    studentHeadline: params.studentHeadline,
    rationale: params.rationale,
    studentRationale: params.studentRationale,
    estimatedMinutes: params.estimatedMinutes,
    prerequisiteBridgeId: params.prerequisiteBridgeId,
    activeMisconception: params.activeMisconception,
  };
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
  const gradePool = CURRICULUM_OBJECTIVES.filter(
    (o) => o.level === sessionCtx.grade && o.pathway === sessionCtx.pathway,
  );
  const effectivePool = gradePool.length > 0 ? gradePool : CURRICULUM_OBJECTIVES;
  if ((sessionCtx.elapsedMinutes ?? 0) >= weights.maxSuggestedMinutes) {
    const fallbackObj = effectivePool[0];
    if (!fallbackObj) throw new Error('No curriculum objective is available.');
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
      studentRationale:
        'You have done focused work today. Feel free to pause and come back whenever you are ready.',
      estimatedMinutes: 0,
    };
  }
  const missingPrerequisiteFor = (obj: LearningObjective): LearningObjective | undefined => {
    for (const preId of obj.prerequisites) {
      const preProg = progressMap[preId];
      const preObj = getObjectiveById(preId);
      if (!preObj) continue;
      if (
        preProg &&
        (preProg.status === 'refresh_needed' ||
          preProg.status === 'in_progress' ||
          preProg.status === 'evidence_gathering' ||
          preProg.status === 'developing_with_support' ||
          preProg.status === 'approaching_independent')
      ) {
        return preObj;
      }
    }
    return undefined;
  };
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
    } else if (
      p.status === 'evidence_gathering' ||
      p.status === 'in_progress' ||
      p.status === 'developing_with_support'
    ) {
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
  scored.sort((a, b) =>
    b.score !== a.score ? b.score - a.score : a.obj.code.localeCompare(b.obj.code),
  );
  const winner = scored[0];
  if (!winner) throw new Error('No curriculum objective is available.');
  const { obj: targetObj, prog: p, ruleId } = winner;
  const recentFamilies = (sessionCtx.recentVariantFamilies ?? []).slice(-weights.varietyWindow);
  const exposedIds = sessionCtx.exposedQuestionIds ?? [];
  const recentFormats = sessionCtx.recentFormats ?? [];
  const targetDifficultyBand =
    sessionCtx.preferredDifficultyBand ?? inferTargetDifficultyBand(p);
  const chooser = sessionCtx.chooser ?? { listEligibleQuestions: () => [] };
  const pick = (objective: LearningObjective, purpose: TaskPurpose, band?: DifficultyBand) =>
    selectQuestion(chooser, {
      level: objective.level,
      pathway: objective.pathway,
      objectiveId: objective.id,
      desiredPurpose: purpose,
      allowPurposeFallback: true,
      progress: progressMap[objective.id],
      preferredDifficultyBand: band ?? inferTargetDifficultyBand(progressMap[objective.id]),
      exposedQuestionIds: exposedIds,
      recentVariantFamilies: recentFamilies,
      recentFormats,
    });
  const base = { recId, config, candidatesEvaluated: scored.length };
  const bridgeObj = missingPrerequisiteFor(targetObj);
  if (bridgeObj) {
    const selection = pick(bridgeObj, 'guided_practice');
    if (selection.poolCoverage.hasAnyPublished && selection.question) {
      return buildRecommendation({
        ...base,
        objective: bridgeObj,
        selection,
        targetDifficultyBand: inferTargetDifficultyBand(progressMap[bridgeObj.id]),
        reasonType: 'prerequisite_bridge',
        studentPurposeLabel: 'Revisit',
        ruleId: 'RULE_PREREQ_BRIDGE',
        headline: `Bridge prerequisite: ${bridgeObj.title}`,
        studentHeadline: `Quick warm-up: ${bridgeObj.title}`,
        rationale: `WS02 §8.4 bridge-return-verify: targeted check on ${bridgeObj.code} before returning to ${targetObj.code}.`,
        studentRationale:
          'A quick look at this connected idea will make the next activity feel much clearer.',
        estimatedMinutes: Math.max(6, Math.round(bridgeObj.estimatedMinutes * 0.6)),
        prerequisiteBridgeId: targetObj.id,
      });
    }
  }
  if (ruleId === 'RULE_MISCONCEPTION_INTERVENTION') {
    const miscCode = p?.misconceptionTags[0];
    const miscObj = targetObj.commonMisconceptions.find((m) => m.code === miscCode);
    const selection = pick(targetObj, 'guided_practice', 'foundational');
    return buildRecommendation({
      ...base,
      objective: targetObj,
      selection,
      targetDifficultyBand: 'foundational',
      reasonType: 'remediation',
      studentPurposeLabel: 'Practise',
      ruleId,
      headline: `Reinforce ${targetObj.title}`,
      studentHeadline: `Practise ${targetObj.title}`,
      rationale: miscObj
        ? `Simulated WS06 proposal rule (${ruleId}): provisional hypothesis "${miscObj.title}" observed in adult view. Offer guided visual recap.`
        : `Simulated WS06 proposal rule (${ruleId}): additional guided practice recommended before independent verification.`,
      studentRationale: selection.poolCoverage.hasAnyPublished
        ? 'Let us explore the visual model together and try another example step by step.'
        : 'Explore the interactive visual model and worked example for this topic while practice questions are being prepared.',
      estimatedMinutes: targetObj.estimatedMinutes,
      activeMisconception: miscObj?.title,
    });
  }
  if (ruleId === 'RULE_RETENTION_DUE' || ruleId === 'RULE_REFRESH_NEEDED' || ruleId === 'RULE_SPACED_REVISIT') {
    const selection = pick(targetObj, 'retention_check');
    return buildRecommendation({
      ...base,
      objective: targetObj,
      selection,
      targetDifficultyBand,
      reasonType: 'retention_check',
      studentPurposeLabel: 'Revisit',
      ruleId,
      headline: `Spaced revisit: ${targetObj.title}`,
      studentHeadline: `Revisit ${targetObj.title}`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): scheduled retrieval keeps earlier demonstrated learning durable.`,
      studentRationale: selection.poolCoverage.hasAnyPublished
        ? 'Let us do a short revisit to keep this idea fresh in memory.'
        : 'Revisit the visual model and worked example to keep this idea fresh.',
      estimatedMinutes: Math.max(5, Math.round(targetObj.estimatedMinutes * 0.6)),
    });
  }
  if (ruleId === 'RULE_INDEPENDENT_CHECK') {
    const selection = pick(targetObj, 'independent_check');
    return buildRecommendation({
      ...base,
      objective: targetObj,
      selection,
      targetDifficultyBand,
      reasonType: 'independent_check',
      studentPurposeLabel: 'Try independently',
      ruleId,
      headline: `Independent check: ${targetObj.title}`,
      studentHeadline: `Try ${targetObj.title} on your own`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): guided observations are steady; offer a fresh unassisted task.`,
      studentRationale: selection.poolCoverage.hasAnyPublished
        ? 'You have practised with hints — try a fresh question on your own when ready.'
        : 'Review the visual model and worked example while independent questions are being prepared.',
      estimatedMinutes: Math.max(5, Math.round(targetObj.estimatedMinutes * 0.5)),
    });
  }
  if (ruleId === 'RULE_TRANSFER_CHECK') {
    const selection = pick(targetObj, 'transfer');
    return buildRecommendation({
      ...base,
      objective: targetObj,
      selection,
      targetDifficultyBand,
      reasonType: 'transfer_check',
      studentPurposeLabel: 'New challenge',
      ruleId,
      headline: `Transfer check: ${targetObj.title}`,
      studentHeadline: `Try a new story with ${targetObj.title}`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): check application in an unfamiliar context before confirming independent demonstration.`,
      studentRationale: selection.poolCoverage.hasAnyPublished
        ? 'See how this same idea works in a fresh, everyday setting.'
        : 'Explore the visual concept and worked example while new challenges are being prepared.',
      estimatedMinutes: Math.max(6, Math.round(targetObj.estimatedMinutes * 0.6)),
    });
  }
  if (ruleId === 'RULE_ACTIVE_SCAFFOLD') {
    const selection = pick(targetObj, 'guided_practice');
    return buildRecommendation({
      ...base,
      objective: targetObj,
      selection,
      targetDifficultyBand,
      reasonType: 'guided_practice',
      studentPurposeLabel: 'Practise',
      ruleId,
      headline: `Continue guided practice: ${targetObj.title}`,
      studentHeadline: `Continue ${targetObj.title}`,
      rationale: `Simulated WS06 proposal rule (${ruleId}): continue supported learning until ready for an independent check.`,
      studentRationale: selection.poolCoverage.hasAnyPublished
        ? 'Pick up right where you left off with visual steps and optional clues.'
        : 'Explore the visual model and step-by-step worked example while practice questions are being prepared.',
      estimatedMinutes: targetObj.estimatedMinutes,
    });
  }
  const selection = pick(targetObj, 'guided_practice');
  return buildRecommendation({
    ...base,
    objective: targetObj,
    selection,
    targetDifficultyBand,
    reasonType: 'next_ready',
    studentPurposeLabel: 'Learn',
    ruleId,
    headline: `Next ready lesson: ${targetObj.title}`,
    studentHeadline: `Explore ${targetObj.title}`,
    rationale: selection.poolCoverage.hasAnyPublished
      ? `Simulated WS06 proposal rule (${ruleId}): next unassessed objective for ${sessionCtx.grade} ${sessionCtx.pathway}.`
      : `Simulated WS06 proposal rule (${ruleId}): visual concept & worked example ready for ${sessionCtx.grade} ${sessionCtx.pathway} (interactive practice questions pending review).`,
    studentRationale: selection.poolCoverage.hasAnyPublished
      ? 'A clear next topic with a visual model, worked example, and gentle practice.'
      : 'A clear next topic with an interactive visual model and step-by-step worked example — practice questions are still being prepared.',
    estimatedMinutes: targetObj.estimatedMinutes,
  });
}
