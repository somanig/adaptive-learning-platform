import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Pause,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { studentFacingStateLabel } from '../lib/adaptiveEngine';
import {
  defaultQuestionRepository,
  toEvidencePracticeItemShell,
  type ContextSelectionResult,
  type QuestionRepository,
} from '../lib/questionRepository';
import type {
  AIProvenanceRecord,
  AttemptRecord,
  HintLevel,
  LearningObjective,
  LearningSession,
  ObjectiveProgressRecord,
  PracticeItem,
} from '../types/domain';
import type {
  QuestionFormat,
  QuestionPurpose,
  StudentDeliveredQuestion,
} from '../types/questionBank';
import { MathVisualStudio } from './MathVisualStudio';
import {
  MetaLine,
  StrandTag,
  SurfaceCard,
  WorkspaceButton,
  getStrandTheme,
} from './ui/DesignSystem';

export interface LessonAttemptPayload {
  objectiveId: string;
  item: PracticeItem;
  deliveredQuestion: StudentDeliveredQuestion;
  evaluatorVersion: string;
  deliveredAt: string;
  retries: number;
  mode: 'guided' | 'independent' | 'transfer' | 'retention';
  rawInput: string;
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
  score: number;
  normalizedValue: string;
  feedback: string;
  correct: boolean;
  isSkipped: boolean;
  hintsUsed: number;
  hintLevelUsed: HintLevel;
  misconceptionCode: string;
  resolvesMisconceptionCodes?: string[];
  sessionId: string;
}

interface Props {
  learnerId: string;
  objective: LearningObjective;
  progress?: ObjectiveProgressRecord;
  priorAttempts?: AttemptRecord[];
  repository?: QuestionRepository;
  initialQuestion?: StudentDeliveredQuestion;
  showSimulatedAiLabel: boolean;
  pausedSession?: LearningSession;
  recommendationId?: string;
  recommendationRuleId?: string;
  onExit: () => void;
  onPauseSession: (session: LearningSession) => void;
  onCompleteSession: (sessionId: string) => void;
  onRecordAttempt: (payload: LessonAttemptPayload) => void;
  onLogProvenance: (record: AIProvenanceRecord) => void;
}

type LessonStage = 'learn' | 'worked' | 'guided' | 'independent' | 'transfer' | 'retention' | 'summary';

const HINT_LEVEL_NAMES: Record<0 | 1 | 2 | 3, string> = {
  0: 'Gentle focus',
  1: 'Idea clue',
  2: 'First step',
  3: 'Guided setup',
};

const IDEA_CARD_TONES = ['sky', 'turquoise', 'sunny'] as const;

function parseInitialDraft(draft?: string): { choice: string; num: string; fracN: string; fracD: string } {
  if (!draft) return { choice: '', num: '', fracN: '', fracD: '' };
  if (draft.startsWith('frac:')) {
    const parts = draft.slice(5).split('/');
    return { choice: '', num: '', fracN: parts[0] ?? '', fracD: parts[1] ?? '' };
  }
  if (draft.startsWith('num:')) {
    return { choice: '', num: draft.slice(4), fracN: '', fracD: '' };
  }
  return { choice: draft, num: draft, fracN: '', fracD: '' };
}

function stageToPurpose(stage: LessonStage): QuestionPurpose | undefined {
  if (stage === 'guided') return 'guided_practice';
  if (stage === 'independent') return 'independent_check';
  if (stage === 'transfer') return 'transfer';
  if (stage === 'retention') return 'retention_check';
  return undefined;
}

export const LessonPlayer: React.FC<Props> = ({
  learnerId,
  objective,
  progress,
  priorAttempts = [],
  repository = defaultQuestionRepository,
  initialQuestion,
  showSimulatedAiLabel,
  pausedSession,
  recommendationId,
  recommendationRuleId,
  onExit,
  onPauseSession,
  onCompleteSession,
  onRecordAttempt,
  onLogProvenance,
}) => {
  const initialStage = (
    pausedSession &&
    ['learn', 'worked', 'guided', 'independent', 'transfer', 'retention', 'summary'].includes(pausedSession.stage)
      ? pausedSession.stage
      : 'learn'
  ) as LessonStage;

  const initDraft = parseInitialDraft(pausedSession?.draftInput);

  const [sessionId] = useState(pausedSession?.sessionId ?? `sess_${objective.id}_${Date.now().toString(36)}`);
  const [startedAt] = useState(pausedSession?.startedAt ?? new Date().toISOString());
  const [stage, setStage] = useState<LessonStage>(initialStage);
  const [workedStepIndex, setWorkedStepIndex] = useState(
    initialStage === 'worked' ? pausedSession?.currentIndex ?? 0 : 0,
  );

  const [sessionExposedQuestionIds, setSessionExposedQuestionIds] = useState<string[]>(
    pausedSession?.sessionExposedQuestionIds ?? [],
  );
  const [sessionVariantFamilies, setSessionVariantFamilies] = useState<string[]>(
    pausedSession?.sessionVariantFamilyIds ?? [],
  );
  const [sessionFormats, setSessionFormats] = useState<QuestionFormat[]>(
    (pausedSession?.sessionFormats ?? []) as QuestionFormat[],
  );
  const [retries, setRetries] = useState(pausedSession?.retries ?? 0);
  const [submitting, setSubmitting] = useState(false);

  const [choiceVal, setChoiceVal] = useState(initDraft.choice);
  const [numVal, setNumVal] = useState(initDraft.num);
  const [fracNum, setFracNum] = useState(initDraft.fracN);
  const [fracDen, setFracDen] = useState(initDraft.fracD);
  const [inlineFormatMsg, setInlineFormatMsg] = useState<string | null>(null);

  const [revealedHints, setRevealedHints] = useState<
    { level: HintLevel; text: string; wasFallback: boolean }[]
  >(pausedSession?.revealedHints ?? []);
  const [hintLoading, setHintLoading] = useState(false);
  const [restoredQuestion, setRestoredQuestion] = useState<StudentDeliveredQuestion | null>(null);
  const pausedQuestionStage = Boolean(
    pausedSession &&
    ['guided', 'independent', 'transfer', 'retention'].includes(pausedSession.stage),
  );
  const [useRestoredQuestion, setUseRestoredQuestion] = useState(pausedQuestionStage);
  const [isRestoringQuestion, setIsRestoringQuestion] = useState(
    Boolean(pausedQuestionStage && pausedSession?.activeQuestionId),
  );
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const [submittedResult, setSubmittedResult] = useState<{
    outcome: 'correct' | 'incorrect' | 'skipped' | 'partial';
    feedback: string;
    detailNote: string;
    summaryLine: string;
    correctOptionId: string | null;
  } | null>(pausedSession?.sessionResult ?? null);

  const [practisedCount, setPractisedCount] = useState(pausedSession?.practisedCount ?? 0);
  const [independentTriesCount, setIndependentTriesCount] = useState(
    pausedSession?.independentTriesCount ?? 0,
  );
  const [skippedCount, setSkippedCount] = useState(pausedSession?.skippedCount ?? 0);

  const strandTheme = getStrandTheme(objective.strand);

  const [poolCoverage, setPoolCoverage] = useState(() =>
    repository.getObjectivePoolCoverageSync(objective.id, objective.level, objective.pathway),
  );

  useEffect(() => {
    setPoolCoverage(
      repository.getObjectivePoolCoverageSync(objective.id, objective.level, objective.pathway),
    );
    let active = true;
    void repository
      .getObjectivePoolCoverage(objective.id, objective.level, objective.pathway)
      .then((cov) => {
        if (active && cov.totalPublished > 0) {
          setPoolCoverage(cov);
        }
      });
    return () => {
      active = false;
    };
  }, [objective.id, objective.level, objective.pathway, repository]);

  useEffect(() => {
    if (!pausedSession) return;
    const purpose = stageToPurpose(initialStage);
    if (!purpose) return;
    if (!pausedSession.activeQuestionId || !pausedSession.activeTaskVersionId) {
      setRestoreError('This saved activity does not contain the exact question version needed to resume. You can safely start a fresh activity.');
      setIsRestoringQuestion(false);
      setUseRestoredQuestion(false);
      return;
    }

    setIsRestoringQuestion(true);
    try {
      // Use the same eligible snapshot as initial delivery. A transient empty remote
      // response must not make a valid static-fallback question appear unavailable.
      const exactQuestion = repository.listEligibleSync({
        objectiveId: objective.id,
        level: objective.level,
        pathway: objective.pathway,
        purpose,
      }).find(
        (question) =>
          question.questionId === pausedSession.activeQuestionId &&
          question.taskVersionId === pausedSession.activeTaskVersionId,
      );
      if (!exactQuestion) {
        setRestoreError('The exact saved question version is no longer available. You can safely start a fresh activity.');
        setUseRestoredQuestion(false);
      } else {
        setRestoredQuestion(exactQuestion);
        setRestoreError(null);
        setUseRestoredQuestion(true);
      }
    } catch {
      setRestoreError('We could not restore the exact saved question. You can safely start a fresh activity.');
      setUseRestoredQuestion(false);
    } finally {
      setIsRestoringQuestion(false);
    }
  }, [pausedSession?.sessionId, pausedSession?.activeQuestionId, pausedSession?.activeTaskVersionId, initialStage, objective.id, objective.level, objective.pathway, repository]);

  const stages: { id: LessonStage; label: string; short: string }[] = useMemo(() => {
    const base: { id: LessonStage; label: string; short: string }[] = [
      { id: 'learn', label: 'Visual Idea', short: '1' },
      { id: 'worked', label: 'Worked Example', short: '2' },
      { id: 'guided', label: 'Guided Practice', short: '3' },
      { id: 'independent', label: 'Try on Your Own', short: '4' },
    ];
    let stepNum = 5;
    const hasTransferFlag =
      poolCoverage.hasTransfer ||
      Boolean(objective.completenessFlags?.hasTransferItem) ||
      Boolean(objective.transferItem);
    const hasRetentionFlag =
      poolCoverage.hasRetention ||
      Boolean(objective.completenessFlags?.hasRetentionItem) ||
      Boolean(objective.retentionItem);
    if (hasTransferFlag) {
      base.push({ id: 'transfer', label: 'New Challenge', short: String(stepNum) });
      stepNum += 1;
    }
    if (hasRetentionFlag) {
      base.push({ id: 'retention', label: 'Revisit', short: String(stepNum) });
    }
    return base;
  }, [
    poolCoverage.hasTransfer,
    poolCoverage.hasRetention,
    objective.completenessFlags,
    objective.transferItem,
    objective.retentionItem,
  ]);

  const activeStagePos = stages.findIndex((s) => s.id === stage);

  const exposedQuestionIds = useMemo(() => {
    const priorIds = priorAttempts
      .map((a) => a.questionId ?? a.itemId)
      .filter((id): id is string => Boolean(id));
    return Array.from(new Set([...priorIds, ...sessionExposedQuestionIds]));
  }, [priorAttempts, sessionExposedQuestionIds]);

  const recentVariantFamilies = useMemo(() => {
    const priorFams = priorAttempts
      .slice(0, 8)
      .map((a) => a.variantFamilyId)
      .filter((id): id is string => Boolean(id));
    return Array.from(new Set([...priorFams, ...sessionVariantFamilies]));
  }, [priorAttempts, sessionVariantFamilies]);

  const desiredPurpose = stageToPurpose(stage);
  const remoteSelectionKey = [
    objective.id,
    desiredPurpose ?? '',
    progress?.updatedAt ?? '',
    exposedQuestionIds.join(','),
    recentVariantFamilies.join(','),
    sessionFormats.join(','),
  ].join('|');
  const [remoteQuestionSelection, setRemoteQuestionSelection] = useState<{
    key: string;
    selection: ContextSelectionResult;
  } | null>(null);

  // Remote P6/P5 banks are intentionally server-only. When the small client fallback
  // has no matching task, select it asynchronously from the authenticated public API
  // rather than relying on the synchronous in-browser snapshot.
  useEffect(() => {
    if (!desiredPurpose) {
      setRemoteQuestionSelection(null);
      return;
    }
    if (
      (objective.level !== 'P6' || import.meta.env?.VITE_APP_ENV !== 'production') &&
      initialQuestion &&
      initialQuestion.objectiveId === objective.id &&
      initialQuestion.purpose === desiredPurpose &&
      !sessionExposedQuestionIds.includes(initialQuestion.questionId)
    ) {
      setRemoteQuestionSelection(null);
      return;
    }

    let active = true;
    setRemoteQuestionSelection(null);
    void repository.selectQuestionForContext({
      level: objective.level,
      pathway: objective.pathway,
      objectiveId: objective.id,
      desiredPurpose,
      allowPurposeFallback: false,
      progress,
      exposedQuestionIds,
      recentVariantFamilies,
      recentFormats: sessionFormats,
    }).then((selection) => {
      if (!active) return;
      setRemoteQuestionSelection({ key: remoteSelectionKey, selection });
      if (selection.poolCoverage.totalPublished > 0) {
        setPoolCoverage(selection.poolCoverage);
      }
    }).catch(() => {
      // The existing static client snapshot remains the safe fallback.
    });

    return () => {
      active = false;
    };
  }, [
    remoteSelectionKey,
    desiredPurpose,
    initialQuestion?.questionId,
    objective.id,
    objective.level,
    objective.pathway,
    sessionExposedQuestionIds,
    repository,
    progress,
    exposedQuestionIds,
    recentVariantFamilies,
    sessionFormats,
  ]);

  const activeQuestionSelection = useMemo(() => {
    if (!desiredPurpose) return null;
    if (useRestoredQuestion) {
      if (isRestoringQuestion || restoreError || !restoredQuestion) return null;
      return {
        question: restoredQuestion,
        poolCoverage,
        usedFallbackPurpose: false,
      };
    }
    if (
      (objective.level !== 'P6' || import.meta.env?.VITE_APP_ENV !== 'production') &&
      initialQuestion &&
      initialQuestion.objectiveId === objective.id &&
      initialQuestion.purpose === desiredPurpose &&
      !sessionExposedQuestionIds.includes(initialQuestion.questionId)
    ) {
      return {
        question: initialQuestion,
        poolCoverage,
        usedFallbackPurpose: false,
      };
    }
    const localSelection = repository.selectQuestionForContextSync({
      level: objective.level,
      pathway: objective.pathway,
      objectiveId: objective.id,
      desiredPurpose,
      allowPurposeFallback: false,
      progress,
      exposedQuestionIds,
      recentVariantFamilies,
      recentFormats: sessionFormats,
    });
    if (localSelection.question && objective.level !== 'P6') return localSelection;
    if (remoteQuestionSelection?.key === remoteSelectionKey) {
      return remoteQuestionSelection.selection;
    }
    return objective.level === 'P6' ? { ...localSelection, question: null } : localSelection;
  }, [
    desiredPurpose,
    useRestoredQuestion,
    isRestoringQuestion,
    restoreError,
    restoredQuestion,
    initialQuestion,
    objective.id,
    objective.level,
    objective.pathway,
    sessionExposedQuestionIds,
    poolCoverage,
    repository,
    progress,
    exposedQuestionIds,
    recentVariantFamilies,
    sessionFormats,
    remoteQuestionSelection,
    remoteSelectionKey,
  ]);

  const activeQuestion = activeQuestionSelection?.question ?? null;
  const activeEvidenceItem: PracticeItem | undefined = useMemo(
    () => (activeQuestion ? toEvidencePracticeItemShell(activeQuestion) : undefined),
    [activeQuestion],
  );

  const isQuestionStage =
    stage === 'guided' || stage === 'independent' || stage === 'transfer' || stage === 'retention';
  const hintsAllowed = stage === 'guided';

  const resetItemState = () => {
    setChoiceVal('');
    setNumVal('');
    setFracNum('');
    setFracDen('');
    setInlineFormatMsg(null);
    setSubmittedResult(null);
    setRevealedHints([]);
    setRetries(0);
  };

  const goToStage = (next: LessonStage) => {
    setUseRestoredQuestion(false);
    resetItemState();
    setStage(next);
  };

  const encodeCurrentDraft = (q?: StudentDeliveredQuestion | null): string => {
    if (!q) return '';
    if (q.format === 'fraction_input') return `frac:${fracNum}/${fracDen}`;
    if (q.format === 'numeric_input') return `num:${numVal}`;
    return choiceVal;
  };

  const handlePause = () => {
    onPauseSession({
      sessionId,
      learnerId,
      sessionType: 'lesson',
      objectiveId: objective.id,
      stage,
      status: 'paused',
      currentIndex: stage === 'worked' ? workedStepIndex : 0,
      draftInput: encodeCurrentDraft(activeQuestion),
      hintsRevealed: revealedHints.length,
      activeQuestionId: activeQuestion?.questionId,
      activeTaskVersionId: activeQuestion?.taskVersionId,
      sessionExposedQuestionIds,
      sessionVariantFamilyIds: sessionVariantFamilies,
      sessionFormats,
      retries,
      revealedHints,
      practisedCount,
      independentTriesCount,
      skippedCount,
      sessionResult: submittedResult ?? undefined,
      startedAt,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRequestNextHint = async () => {
    if (!activeQuestion || !hintsAllowed || submittedResult || hintLoading) return;
    if (revealedHints.length >= 4) return;
    const nextLevel = Math.min(3, revealedHints.length) as 0 | 1 | 2 | 3;
    if (revealedHints.some((h) => h.level === nextLevel)) return;

    setHintLoading(true);
    try {
      const result = await repository.requestSafeHintForQuestion({
        question: activeQuestion,
        hintLevel: nextLevel,
        recommendationId,
        recommendationRuleId,
      });
      setRevealedHints((prev) => [
        ...prev,
        {
          level: result.hintLevel,
          text: result.hintText,
          wasFallback: result.wasFallback,
        },
      ]);
      onLogProvenance(result.provenance);
    } finally {
      setHintLoading(false);
    }
  };

  const handleSkipItem = async () => {
    if (!activeQuestion || !activeEvidenceItem || !isQuestionStage || submittedResult || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const evalRes = await repository.evaluateSubmittedAnswer({
        question: activeQuestion,
        rawInput: '',
        isSkipped: true,
      });
      if (evalRes.outcome === 'unavailable') {
        setInlineFormatMsg(evalRes.feedback);
        return;
      }
      setSkippedCount((n) => n + 1);
      setSubmittedResult({
        outcome: 'skipped',
        feedback: 'No problem — skipping is always okay. You can explore the steps or move ahead anytime.',
        detailNote: evalRes.tutorNote || 'Take a calm look at the idea whenever you feel ready.',
        summaryLine: evalRes.workingSummary || objective.summary,
        correctOptionId: null,
      });
      onRecordAttempt({
        objectiveId: objective.id,
        item: activeEvidenceItem,
        deliveredQuestion: activeQuestion,
        evaluatorVersion: evalRes.evaluatorVersion,
        deliveredAt: activeQuestion.deliveredAt,
        retries,
        mode: stage,
        rawInput: '',
        outcome: 'skipped',
        score: 0,
        normalizedValue: '',
        feedback: evalRes.feedback,
        correct: false,
        isSkipped: true,
        hintsUsed: hintsAllowed ? revealedHints.length : 0,
        hintLevelUsed:
          hintsAllowed && revealedHints.length > 0 ? revealedHints[revealedHints.length - 1].level : 0,
        misconceptionCode: '',
        sessionId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const submitCurrentItem = async () => {
    if (!activeQuestion || !activeEvidenceItem || !isQuestionStage || submittedResult || submitting) {
      return;
    }

    let raw = '';
    if (activeQuestion.format === 'single_choice') {
      if (!choiceVal) {
        setRetries((r) => r + 1);
        setInlineFormatMsg('Choose an answer option first, or skip for now.');
        return;
      }
      raw = choiceVal;
    } else if (activeQuestion.format === 'fraction_input') {
      if (!fracNum.trim() || !fracDen.trim()) {
        setRetries((r) => r + 1);
        setInlineFormatMsg('Enter both a top number and a bottom number, or skip for now.');
        return;
      }
      raw = `${fracNum.trim()}/${fracDen.trim()}`;
    } else {
      if (!numVal.trim()) {
        setRetries((r) => r + 1);
        setInlineFormatMsg('Type a number first, or skip for now.');
        return;
      }
      raw = numVal.trim();
    }

    setSubmitting(true);
    try {
      const misconceptionCodesToRecheck = progress?.misconceptionTags ?? [];
      const evalRes = await repository.evaluateSubmittedAnswer({
        question: activeQuestion,
        rawInput: raw,
        isSkipped: false,
        misconceptionCodesToRecheck,
      });
      if (evalRes.outcome === 'unavailable' || !evalRes.verified) {
        setInlineFormatMsg(evalRes.feedback);
        return;
      }
      if (evalRes.outcome === 'invalid_format') {
        setRetries((r) => r + 1);
        setInlineFormatMsg(evalRes.feedback);
        return;
      }

      setInlineFormatMsg(null);
      const isCorrect = evalRes.outcome === 'correct';
      const normalizedOutcome: LessonAttemptPayload['outcome'] = evalRes.outcome;
      const maxHintLevel: HintLevel =
        hintsAllowed && revealedHints.length > 0 ? revealedHints[revealedHints.length - 1].level : 0;

      if (stage === 'guided') setPractisedCount((n) => n + 1);
      else setIndependentTriesCount((n) => n + 1);

      const calmFeedback = isCorrect
        ? 'Nice work! Your answer matches the mathematics step.'
        : evalRes.score === 0.5
          ? evalRes.feedback
          : 'Not quite yet — let us look at the idea together.';

      setSubmittedResult({
        outcome: evalRes.outcome === 'skipped' ? 'incorrect' : evalRes.outcome,
        feedback: calmFeedback,
        detailNote: evalRes.tutorNote || objective.summary,
        summaryLine:
          stage === 'guided'
            ? evalRes.workingSummary || evalRes.keyTakeaway
            : evalRes.keyTakeaway || evalRes.workingSummary,
        correctOptionId: evalRes.correctOptionId,
      });

      onRecordAttempt({
        objectiveId: objective.id,
        item: activeEvidenceItem,
        deliveredQuestion: activeQuestion,
        evaluatorVersion: evalRes.evaluatorVersion,
        deliveredAt: activeQuestion.deliveredAt,
        retries,
        mode: stage,
        rawInput: raw,
        outcome: normalizedOutcome,
        score: evalRes.score,
        normalizedValue: evalRes.normalizedValue,
        feedback: evalRes.feedback,
        correct: isCorrect,
        isSkipped: false,
        hintsUsed: hintsAllowed ? revealedHints.length : 0,
        hintLevelUsed: maxHintLevel,
        misconceptionCode: evalRes.misconceptionCode,
        resolvesMisconceptionCodes: (evalRes.resolvedMisconceptionIndexes ?? [])
          .filter((index) => Number.isInteger(index) && index >= 0 && index < misconceptionCodesToRecheck.length)
          .map((index) => misconceptionCodesToRecheck[index]),
        sessionId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitItem = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCurrentItem();
  };

  const getNextAvailableStageAfter = (current: LessonStage): LessonStage => {
    const order: LessonStage[] = ['guided', 'independent', 'transfer', 'retention'];
    const currentIdx = order.indexOf(current);
    for (let i = currentIdx + 1; i < order.length; i += 1) {
      const candidate = order[i];
      if (candidate === 'independent' && poolCoverage.hasIndependent) return 'independent';
      if (candidate === 'transfer' && poolCoverage.hasTransfer) return 'transfer';
      if (candidate === 'retention' && poolCoverage.hasRetention) return 'retention';
    }
    return 'summary';
  };

  const remainingSamePurposeInSession = useMemo(() => {
    if (!desiredPurpose || !activeQuestion) return 0;
    const exposedSet = new Set([...sessionExposedQuestionIds, activeQuestion.questionId]);
    return poolCoverage.questions.filter(
      (q) => q.purpose === desiredPurpose && !exposedSet.has(q.questionId),
    ).length;
  }, [desiredPurpose, activeQuestion, sessionExposedQuestionIds, poolCoverage.questions]);

  const handleAdvanceAfterSubmit = () => {
    setUseRestoredQuestion(false);
    if (activeQuestion) {
      setSessionExposedQuestionIds((prev) =>
        prev.includes(activeQuestion.questionId) ? prev : [...prev, activeQuestion.questionId],
      );
      setSessionVariantFamilies((prev) =>
        prev.includes(activeQuestion.variantFamilyId) ? prev : [...prev, activeQuestion.variantFamilyId],
      );
      setSessionFormats((prev) => [...prev, activeQuestion.format]);
    }
    resetItemState();

    if (remainingSamePurposeInSession > 0) {
      return;
    }

    setStage(getNextAvailableStageAfter(stage));
  };

  const nextStageId = getNextAvailableStageAfter(stage);
  const nextActionLabel =
    remainingSamePurposeInSession > 0
      ? 'Next practice question'
      : nextStageId === 'independent'
        ? 'Try on your own'
        : nextStageId === 'transfer'
          ? 'Try a new challenge'
          : nextStageId === 'retention'
            ? 'Quick revisit'
            : 'See session summary';

  const currentStagePurpose =
    stage === 'guided'
      ? 'Guided practice · Hints available anytime'
      : stage === 'independent'
        ? 'Try on your own · Hints paused for this step'
        : stage === 'transfer'
          ? 'New challenge · Same idea in a fresh story'
          : 'Quick revisit · Keep this idea fresh';

  return (
    <div className="space-y-6">
      {isRestoringQuestion ? (
        <SurfaceCard tone="white" padding="lg" className="text-center">
          <p className="text-sm text-[#4B5B70]">Restoring your exact saved question…</p>
        </SurfaceCard>
      ) : restoreError ? (
        <SurfaceCard tone="peach" padding="lg" className="space-y-4 text-center">
          <h2 className="font-display text-xl font-bold text-[#182230]">Let’s start a fresh activity</h2>
          <p className="text-sm text-[#5E3011]">{restoreError} Your previous learning evidence remains saved.</p>
          <WorkspaceButton variant="primary" onClick={onExit}>Return to my learning</WorkspaceButton>
        </SurfaceCard>
      ) : (
      <>
      {/* Calm Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WorkspaceButton variant="ghost" size="sm" onClick={onExit}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to home</span>
        </WorkspaceButton>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2">
            <StrandTag strand={objective.strand} />
            <span aria-hidden="true" className="text-[#94A3B8] text-xs">·</span>
            <MetaLine items={[`${objective.level} ${objective.pathway}`]} />
          </div>
          {stage !== 'summary' && (
            <WorkspaceButton variant="secondary" size="sm" onClick={handlePause}>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause &amp; save</span>
            </WorkspaceButton>
          )}
        </div>
      </div>

      {/* Topic Header Banner tinted with strand colour */}
      <div className={`rounded-3xl border p-5 sm:p-6 ${strandTheme.softBgClass} ${strandTheme.borderClass}`}>
        <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#182230]">
          {objective.title}
        </h2>
        <p className="mt-1.5 text-sm sm:text-[15px] text-[#334155] max-w-2xl leading-relaxed">
          {objective.summary}
        </p>
        {showSimulatedAiLabel && (
          <p className="mt-2 text-xs font-medium text-[#4B5B70]">
            Simulated lesson content &amp; deterministic local hints · Not MOE-approved
          </p>
        )}
      </div>

      {/* Colourful Horizontal Learning Stepper */}
      <nav aria-label="Lesson steps" className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {stages.map((s, idx) => {
          const isCurrent = stage === s.id;
          const isPast = activeStagePos > idx || stage === 'summary';
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goToStage(s.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-2xl border px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[#55B9F5] border-[#2CA1EA] text-[#0E2438] shadow-xs'
                  : isPast
                    ? 'bg-[#E9F9EE] border-[#B9E6C5] text-[#1B6435]'
                    : 'bg-white border-[#EAE4D8] text-[#4B5B70] hover:bg-[#F5F0E6]'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  isCurrent
                    ? 'bg-white/90 text-[#0B5582]'
                    : isPast
                      ? 'bg-[#7BCF91]/40 text-[#1B6435]'
                      : 'bg-[#F3EFE6] text-[#64748B]'
                }`}
              >
                {isPast ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : s.short}
              </span>
              <span>{s.label}</span>
            </button>
          );
        })}
      </nav>

      {/* STAGE 1: VISUAL CONCEPT */}
      {stage === 'learn' && (
        <div className="space-y-6">
          <MathVisualStudio key={objective.id} config={objective.visual} />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {objective.conceptSteps.map((step, idx) => (
              <SurfaceCard
                key={idx}
                tone={IDEA_CARD_TONES[idx % IDEA_CARD_TONES.length]}
                padding="md"
              >
                <p className="text-xs font-bold text-[#182230] mb-1.5">
                  Idea {idx + 1}
                </p>
                <p className="text-sm text-[#1E293B] leading-relaxed">{step}</p>
              </SurfaceCard>
            ))}
          </div>

          <div className="flex justify-end">
            <WorkspaceButton variant="primary" size="lg" onClick={() => goToStage('worked')}>
              <span>See worked example</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </WorkspaceButton>
          </div>
        </div>
      )}

      {/* STAGE 2: WORKED EXAMPLE */}
      {stage === 'worked' && (
        <SurfaceCard tone="white" padding="lg" className="space-y-6 max-w-3xl">
          <div className="rounded-2xl bg-[#FFF7DE] border border-[#F5DB8B] p-4 sm:p-5">
            <p className="text-xs font-bold text-[#7A4F00] mb-1">Worked example (explanation only)</p>
            <p className="text-base sm:text-lg font-semibold text-[#182230] leading-relaxed">
              {objective.workedExample.problem}
            </p>
          </div>

          <div className="space-y-3">
            {objective.workedExample.steps.slice(0, workedStepIndex + 1).map((ws, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-[#FFFCF6] border border-[#EAE4D8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#55B9F5]/25 text-[#0B5582] text-xs font-bold">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#182230]">{ws.title}</p>
                    <p className="text-sm text-[#4B5B70] mt-0.5 leading-relaxed">{ws.explanation}</p>
                  </div>
                </div>
                <p className="pl-10 sm:pl-0 text-sm font-mono tabular-nums font-bold text-[#0A6355] shrink-0">
                  {ws.expression}
                </p>
              </div>
            ))}
          </div>

          {workedStepIndex >= objective.workedExample.steps.length - 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#E9F9EE] border border-[#B9E6C5] px-5 py-4">
              <div>
                <p className="text-xs font-semibold text-[#1B6435]">Worked answer</p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#182230]">
                  {objective.workedExample.finalAnswer}
                </p>
              </div>
              <WorkspaceButton
                variant="turquoise"
                size="lg"
                onClick={() =>
                  goToStage(
                    poolCoverage.hasGuided
                      ? 'guided'
                      : poolCoverage.hasIndependent
                        ? 'independent'
                        : 'guided',
                  )
                }
              >
                <span>
                  {poolCoverage.hasGuided
                    ? 'Try guided practice'
                    : poolCoverage.hasIndependent
                      ? 'Try on your own'
                      : 'Continue'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </WorkspaceButton>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <WorkspaceButton variant="ghost" onClick={() => goToStage('learn')}>
                Back to visual idea
              </WorkspaceButton>
              <WorkspaceButton
                variant="primary"
                onClick={() =>
                  setWorkedStepIndex((i) => Math.min(objective.workedExample.steps.length - 1, i + 1))
                }
              >
                Show step {workedStepIndex + 2} of {objective.workedExample.steps.length}
              </WorkspaceButton>
            </div>
          )}
        </SurfaceCard>
      )}

      {/* STAGES 3–6 WHEN NO VERIFIED STUDENT-SAFE QUESTION IS READY FOR THIS STEP */}
      {isQuestionStage && !activeQuestion && (
        <SurfaceCard tone="sunny" padding="lg" className="max-w-2xl space-y-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/85 text-[#7A4F00]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-[#182230]">
                {poolCoverage.hasAnyPublished
                  ? 'This step is being refreshed for you'
                  : 'Practice questions for this topic are being prepared'}
              </h3>
              <p className="text-sm leading-relaxed text-[#5D3C00]">
                {poolCoverage.hasAnyPublished
                  ? 'Interactive questions for this step are currently being updated. You can move smoothly to the next available practice activity or explore the visual model.'
                  : 'The visual model and step-by-step worked example for this topic are ready anytime while new practice questions are being prepared.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {nextStageId !== 'summary' ? (
              <WorkspaceButton variant="primary" onClick={() => goToStage(nextStageId)}>
                <span>{nextActionLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </WorkspaceButton>
            ) : (
              <WorkspaceButton variant="primary" onClick={() => goToStage('learn')}>
                <span>Explore visual idea</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </WorkspaceButton>
            )}
            <WorkspaceButton variant="secondary" onClick={onExit}>
              Back to topics
            </WorkspaceButton>
          </div>
        </SurfaceCard>
      )}

      {/* STAGES 3–6: GUIDED, INDEPENDENT, TRANSFER, RETENTION */}
      {isQuestionStage && activeQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitItem}
            className={`${
              hintsAllowed ? 'lg:col-span-8' : 'lg:col-span-12 max-w-3xl'
            } bg-white border border-[#EAE4D8] rounded-3xl p-5 sm:p-7 shadow-card space-y-5`}
          >
            <MetaLine items={[currentStagePurpose, activeQuestion.contextLabel]} />

            <p className="text-lg sm:text-xl font-semibold text-[#182230] leading-relaxed">
              {activeQuestion.stem}
            </p>

            {/* Single choice interaction */}
            {activeQuestion.format === 'single_choice' && (
              <div className="space-y-3">
                {activeQuestion.optionsPublic.map((opt) => {
                  const chosen = choiceVal === opt.label;
                  const isCorrectOpt =
                    Boolean(submittedResult?.correctOptionId) &&
                    submittedResult?.correctOptionId === opt.id;
                  let style = 'border-[#E2DCD0] bg-white hover:border-[#55B9F5] hover:bg-[#F3FAFF]';
                  if (submittedResult && isCorrectOpt) style = 'border-[#5BB974] bg-[#E9F9EE]';
                  else if (submittedResult && chosen && !isCorrectOpt)
                    style = 'border-[#F0B483] bg-[#FFF1E6]';
                  else if (chosen) style = 'border-[#0E74B3] bg-[#E8F6FE]';

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(submittedResult)}
                      onClick={() => {
                        setChoiceVal(opt.label);
                        setInlineFormatMsg(null);
                      }}
                      className={`w-full min-h-[52px] text-left px-4 py-3.5 rounded-2xl border-2 transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${style}`}
                    >
                      <span className="text-base font-semibold text-[#182230]">{opt.label}</span>
                      {submittedResult && isCorrectOpt && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B6435] shrink-0">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Correct
                        </span>
                      )}
                      {submittedResult && chosen && !isCorrectOpt && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#824016] shrink-0">
                          <AlertCircle className="h-4 w-4" aria-hidden="true" />
                          Review step
                        </span>
                      )}
                      {!submittedResult && chosen && (
                        <span className="text-xs font-bold text-[#0B5582] shrink-0">Selected</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Fraction input template (WS04 §14) */}
            {activeQuestion.format === 'fraction_input' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex flex-col items-center rounded-2xl border border-[#B2EAE0] bg-[#E4FAF5]/65 p-4">
                    <label htmlFor="lesson-frac-num" className="text-xs font-semibold text-[#0A6355] mb-1.5">
                      Numerator (top)
                    </label>
                    <input
                      id="lesson-frac-num"
                      type="text"
                      inputMode="numeric"
                      disabled={Boolean(submittedResult)}
                      value={fracNum}
                      onChange={(e) => {
                        setFracNum(e.target.value);
                        setInlineFormatMsg(null);
                      }}
                      placeholder="?"
                      className="min-h-[48px] w-24 rounded-xl border-2 border-[#B2EAE0] bg-white text-center font-mono text-xl font-bold text-[#182230]"
                    />
                    <div className="my-2.5 h-[3px] w-28 rounded-full bg-[#182230]" aria-hidden="true" />
                    <input
                      id="lesson-frac-den"
                      type="text"
                      inputMode="numeric"
                      aria-label="Denominator (bottom)"
                      disabled={Boolean(submittedResult)}
                      value={fracDen}
                      onChange={(e) => {
                        setFracDen(e.target.value);
                        setInlineFormatMsg(null);
                      }}
                      placeholder="?"
                      className="min-h-[48px] w-24 rounded-xl border-2 border-[#B2EAE0] bg-white text-center font-mono text-xl font-bold text-[#182230]"
                    />
                    <label htmlFor="lesson-frac-den" className="text-xs font-semibold text-[#0A6355] mt-1.5">
                      Denominator (bottom)
                    </label>
                  </div>

                  {!submittedResult && (fracNum || fracDen) && (
                    <WorkspaceButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setFracNum('');
                        setFracDen('');
                        setInlineFormatMsg(null);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Clear
                    </WorkspaceButton>
                  )}
                </div>
                <p className="text-xs text-[#4B5B70]">
                  Equivalent fractions (like 2/4 and 1/2) are accepted unless the question asks for simplest form.
                </p>
              </div>
            )}

            {/* Numeric input field (WS04 §14) */}
            {activeQuestion.format === 'numeric_input' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="lesson-num-input" className="sr-only">
                    Your numeric answer
                  </label>
                  <input
                    id="lesson-num-input"
                    type="text"
                    inputMode="decimal"
                    disabled={Boolean(submittedResult)}
                    value={numVal}
                    onChange={(e) => {
                      setNumVal(e.target.value);
                      setInlineFormatMsg(null);
                    }}
                    placeholder={activeQuestion.inputPlaceholder ?? 'Type your answer'}
                    className="min-h-[50px] w-52 rounded-xl border-2 border-[#BFE3FB] bg-[#FFFCF6] px-4 font-mono text-xl font-bold text-[#182230]"
                  />
                  {activeQuestion.unitLabel && (
                    <span className="text-sm font-bold text-[#4B5B70]">{activeQuestion.unitLabel}</span>
                  )}
                  {!submittedResult && numVal && (
                    <WorkspaceButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setNumVal('');
                        setInlineFormatMsg(null);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Clear
                    </WorkspaceButton>
                  )}
                </div>
                <p className="text-xs text-[#4B5B70]">
                  Decimals, fractions, and percentages are understood where mathematically equal.
                </p>
              </div>
            )}

            {inlineFormatMsg && (
              <p className="text-sm font-semibold text-[#824016]" role="alert">
                {inlineFormatMsg}
              </p>
            )}

            {/* Calm, non-punitive feedback block */}
            {submittedResult && (
              <div
                className={`p-5 rounded-2xl border space-y-1.5 ${
                  submittedResult.outcome === 'correct'
                    ? 'bg-[#E9F9EE] border-[#B9E6C5]'
                    : 'bg-[#FFF1E6] border-[#F5CAA8]'
                }`}
              >
                <p className="text-sm sm:text-base font-bold text-[#182230]">
                  {submittedResult.feedback}
                </p>
                <p className="text-sm text-[#334155] leading-relaxed">
                  {submittedResult.detailNote}
                </p>
                {submittedResult.summaryLine && (
                  <p className="text-xs text-[#4B5B70] pt-1">
                    <span className="font-bold text-[#182230]">Working:</span> {submittedResult.summaryLine}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0ECE3]">
              {!submittedResult ? (
                <>
                  <WorkspaceButton variant="ghost" onClick={() => void handleSkipItem()} disabled={submitting}>
                    Not sure yet — skip for now
                  </WorkspaceButton>
                  <WorkspaceButton type="submit" variant="primary" size="lg" disabled={submitting}>
                    {stage === 'guided' ? 'Check answer' : 'Submit answer'}
                  </WorkspaceButton>
                </>
              ) : (
                <div className="w-full flex justify-end">
                  <WorkspaceButton variant="turquoise" size="lg" onClick={handleAdvanceAfterSubmit}>
                    <span>{nextActionLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </WorkspaceButton>
                </div>
              )}
            </div>
          </form>

          {/* Warm Light-Lilac Progressive Hint Panel (Guided Practice Only, Strictly L0–L3) */}
          {hintsAllowed && (
            <SurfaceCard tone="lilac" padding="md" className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#182230] inline-flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#A995F5]/30 text-[#46329B]">
                    <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  </span>
                  Progressive hints
                </h4>
                <span className="text-xs font-mono tabular-nums font-bold text-[#46329B]">
                  {revealedHints.length}/4
                </span>
              </div>
              <p className="text-xs text-[#3B2A85]/90 leading-relaxed">
                Ask for a clue anytime — hints never count as failure and always keep the final answer hidden while you think.
              </p>

              <div className="space-y-2.5">
                {revealedHints.map((h) => (
                  <div
                    key={h.level}
                    className="p-3.5 bg-white border border-[#D4C7FA] rounded-2xl text-xs text-[#182230] leading-relaxed space-y-1 shadow-xs"
                  >
                    <p className="font-bold text-[#46329B]">
                      Clue {h.level + 1} · {HINT_LEVEL_NAMES[(Math.min(3, h.level) as 0 | 1 | 2 | 3)]}
                    </p>
                    <p>{h.text}</p>
                    {h.wasFallback && (
                      <p className="text-[11px] text-[#64748B]">
                        Safe static clue used to keep the final answer hidden.
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {!submittedResult && revealedHints.length < 4 && (
                <WorkspaceButton
                  variant="lavender"
                  onClick={() => void handleRequestNextHint()}
                  disabled={hintLoading}
                  className="w-full"
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {hintLoading
                      ? 'Preparing clue…'
                      : `Show clue: ${HINT_LEVEL_NAMES[Math.min(3, revealedHints.length) as 0 | 1 | 2 | 3]}`}
                  </span>
                </WorkspaceButton>
              )}
            </SurfaceCard>
          )}
        </div>
      )}

      {/* STAGE 7: CALM, CELEBRATORY SESSION SUMMARY */}
      {stage === 'summary' && (
        <SurfaceCard tone="white" padding="lg" className="space-y-5 max-w-2xl">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFD45C]/45 text-[#7A4F00]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#0A6355]">Session saved · Great effort</p>
              <h3 className="font-display text-2xl font-bold text-[#182230]">
                Here is what you explored
              </h3>
            </div>
          </div>

          <p className="text-sm text-[#4B5B70] leading-relaxed">
            Every activity helps pick a helpful next step — there is no test grade or ability score to pick.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#E8F6FE] border border-[#BFE3FB] p-4">
              <p className="text-xs font-semibold text-[#0B5582]">Guided practice</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#182230] mt-1">
                {practisedCount} tried
              </p>
            </div>
            <div className="rounded-2xl bg-[#E4FAF5] border border-[#B2EAE0] p-4">
              <p className="text-xs font-semibold text-[#0A6355]">On your own</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#182230] mt-1">
                {independentTriesCount} tried
              </p>
            </div>
            <div className="rounded-2xl bg-[#EEE8FF] border border-[#D4C7FA] p-4">
              <p className="text-xs font-semibold text-[#46329B]">Topic progress</p>
              <p className="text-sm font-bold text-[#182230] mt-1.5">
                {studentFacingStateLabel(progress?.status ?? 'evidence_gathering')}
              </p>
            </div>
          </div>

          {skippedCount > 0 && (
            <p className="text-xs text-[#4B5B70]">
              You skipped {skippedCount} {skippedCount === 1 ? 'question' : 'questions'} — that is completely okay and does not count against you.
            </p>
          )}

          <WorkspaceButton
            variant="primary"
            size="lg"
            onClick={() => {
              onCompleteSession(sessionId);
              onExit();
            }}
          >
            Back to my learning plan
          </WorkspaceButton>
        </SurfaceCard>
      )}
      </>
      )}
    </div>
  );
};
