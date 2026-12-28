import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Pause, Sparkles } from 'lucide-react';
import {
  selectDiagnosticItems,
  selectDiagnosticItemsAsync,
  restoreDiagnosticItems,
  type DiagnosticTaskSelection,
} from '../lib/adaptiveEngine';
import {
  defaultQuestionRepository,
  type QuestionRepository,
} from '../lib/questionRepository';
import type {
  AttemptRecord,
  GradeLevel,
  LearningObjective,
  LearningSession,
  ObjectiveProgressRecord,
  Pathway,
  PracticeItem,
} from '../types/domain';
import type { StudentDeliveredQuestion } from '../types/questionBank';
import { MetaLine, SurfaceCard, WorkspaceButton } from './ui/DesignSystem';

interface DiagnosticFlowProps {
  learnerId: string;
  level: GradeLevel;
  pathway: Pathway;
  progressMap: Record<string, ObjectiveProgressRecord>;
  priorAttempts?: AttemptRecord[];
  repository?: QuestionRepository;
  pausedSession?: LearningSession;
  onRecordDiagnostic: (payload: {
    objective: LearningObjective;
    item: PracticeItem;
    deliveredQuestion: StudentDeliveredQuestion;
    evaluatorVersion: string;
    deliveredAt: string;
    retries: number;
    rawInput: string;
    outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format';
    score: number;
    normalizedValue: string;
    feedback: string;
    isSkipped: boolean;
    sessionId: string;
    misconceptionCode: string;
  }) => void;
  onPauseSession: (session: LearningSession) => void;
  onComplete: (sessionId: string) => void;
  onExit: () => void;
}

/**
 * WS02 §3 / WS04 STU-05 Low-pressure initial two-stage diagnostic sampling.
 * - Retrieves only published, active, non-quarantined questions from QuestionRepository
 * - Never displays a diagnostic score, grade, or rank
 * - Offers "Not sure yet — skip for now" without penalty
 * - Offers calm pause/break prompt after repeated uncertainty
 */
export const DiagnosticFlow: React.FC<DiagnosticFlowProps> = ({
  learnerId,
  level,
  pathway,
  progressMap,
  priorAttempts = [],
  repository = defaultQuestionRepository,
  pausedSession,
  onRecordDiagnostic,
  onPauseSession,
  onComplete,
  onExit,
}) => {
  const exposedQuestionIds = useMemo(
    () =>
      priorAttempts
        .map((a) => a.questionId ?? a.itemId)
        .filter((id): id is string => Boolean(id)),
    [priorAttempts],
  );
  const recentVariantFamilies = useMemo(
    () =>
      priorAttempts
        .slice(0, 8)
        .map((a) => a.variantFamilyId)
        .filter((id): id is string => Boolean(id)),
    [priorAttempts],
  );

  const initialTasks = useMemo(
    () =>
      selectDiagnosticItems(level, pathway, progressMap, 3, {
        repository,
        exposedQuestionIds,
        recentVariantFamilies,
      }),
    [level, pathway, progressMap, repository, exposedQuestionIds, recentVariantFamilies],
  );

  const parseDraft = (draft?: string) => {
    if (!draft) return { choice: '', num: '', fracNum: '', fracDen: '' };
    if (draft.startsWith('frac:')) {
      const [fracNum = '', fracDen = ''] = draft.slice(5).split('/');
      return { choice: '', num: '', fracNum, fracDen };
    }
    if (draft.startsWith('num:')) {
      return { choice: '', num: draft.slice(4), fracNum: '', fracDen: '' };
    }
    if (draft.startsWith('choice:')) {
      return { choice: draft.slice(7), num: '', fracNum: '', fracDen: '' };
    }
    return { choice: draft, num: draft, fracNum: '', fracDen: '' };
  };
  const restoredDraft = parseDraft(pausedSession?.draftInput);

  const [tasks, setTasks] = useState<DiagnosticTaskSelection[]>(
    pausedSession ? [] : initialTasks,
  );
  const [isRestoringSession, setIsRestoringSession] = useState(Boolean(pausedSession));
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [sessionId] = useState(pausedSession?.sessionId ?? `sess_diag_${Date.now().toString(36)}`);
  const [startedAt] = useState(pausedSession?.startedAt ?? new Date().toISOString());
  const [index, setIndex] = useState(pausedSession?.currentIndex ?? 0);
  const [selectedOption, setSelectedOption] = useState<string>(restoredDraft.choice);
  const [numInput, setNumInput] = useState(restoredDraft.num);
  const [fracNum, setFracNum] = useState(restoredDraft.fracNum);
  const [fracDen, setFracDen] = useState(restoredDraft.fracDen);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [uncertaintyCount, setUncertaintyCount] = useState(pausedSession?.uncertaintyCount ?? 0);
  const [retries, setRetries] = useState(pausedSession?.retries ?? 0);
  const [diagnosticAnswers, setDiagnosticAnswers] = useState(
    pausedSession?.diagnosticAnswers ?? {},
  );
  const [submitting, setSubmitting] = useState(false);
  const [showBreakPrompt, setShowBreakPrompt] = useState(pausedSession?.showBreakPrompt ?? false);
  const [deliveredAt, setDeliveredAt] = useState(
    () => pausedSession?.deliveredAt ?? new Date().toISOString(),
  );
  const didMountIndex = useRef(false);

  useEffect(() => {
    if (!pausedSession) return;
    let active = true;
    if (!pausedSession.diagnosticTaskRefs?.length) {
      setRestoreError('This saved activity is from an older version and cannot be restored exactly. You can safely start a fresh activity.');
      setIsRestoringSession(false);
      return () => { active = false; };
    }
    setIsRestoringSession(true);
    void restoreDiagnosticItems(
      pausedSession.diagnosticTaskRefs,
      level,
      pathway,
      repository,
    ).then((restored) => {
      if (!active) return;
      if (!restored || pausedSession.currentIndex >= restored.length) {
        setRestoreError('The exact saved questions are no longer available. You can safely start a fresh activity.');
        setTasks([]);
      } else {
        setTasks(restored);
        setRestoreError(null);
      }
      setIsRestoringSession(false);
    }).catch(() => {
      if (!active) return;
      setRestoreError('We could not restore this saved activity. You can safely start a fresh activity.');
      setIsRestoringSession(false);
    });
    return () => { active = false; };
  }, [pausedSession?.sessionId, level, pathway, repository]);

  useEffect(() => {
    if (pausedSession || index > 0) return;
    let active = true;
    void selectDiagnosticItemsAsync(level, pathway, progressMap, 3, {
      repository,
      exposedQuestionIds,
      recentVariantFamilies,
    }).then((remoteTasks) => {
      if (active && remoteTasks.length > 0) setTasks(remoteTasks);
    });
    return () => { active = false; };
  }, [pausedSession?.sessionId, level, pathway, progressMap, repository, exposedQuestionIds, recentVariantFamilies, index]);

  useEffect(() => {
    if (!didMountIndex.current) {
      didMountIndex.current = true;
      return;
    }
    setDeliveredAt(new Date().toISOString());
    setRetries(0);
    setSelectedOption('');
    setNumInput('');
    setFracNum('');
    setFracDen('');
  }, [index]);

  const current = tasks[index];

  if (isRestoringSession) {
    return <div className="mx-auto max-w-2xl py-10 text-center text-sm text-[#4B5B70]">Restoring your saved activity…</div>;
  }

  if (restoreError) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <SurfaceCard tone="peach" padding="lg" className="space-y-4 text-center">
          <h2 className="font-display text-xl font-bold text-[#182230]">Let’s start a fresh activity</h2>
          <p className="text-sm text-[#5E3011]">{restoreError} Your previous learning evidence remains saved.</p>
          <WorkspaceButton variant="primary" onClick={onExit}>Return to my learning</WorkspaceButton>
        </SurfaceCard>
      </div>
    );
  }

  if (!current) {
    const emptyPool = tasks.length === 0;
    return (
      <div className="mx-auto max-w-2xl py-6">
        <SurfaceCard tone="turquoise" padding="lg" className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/85 text-[#0A6355]">
            <Sparkles className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#182230]">
            {emptyPool
              ? `Visual learning is ready for ${level} ${pathway}`
              : 'We have a helpful place to start'}
          </h1>
          <p className="mt-2 text-sm text-[#0B5348] max-w-md mx-auto leading-relaxed">
            {emptyPool
              ? `Interactive warm-up questions for ${level} ${pathway} are currently being prepared. You can still explore every visual model and worked example at your own pace.`
              : 'Thanks for trying those warm-up activities. There is no test score — we simply picked a friendly first lesson to explore next.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <WorkspaceButton variant="primary" size="lg" onClick={() => onComplete(sessionId)}>
              <span>Go to my next activity</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </WorkspaceButton>
            {emptyPool && (
              <WorkspaceButton variant="secondary" size="lg" onClick={onExit}>
                Return home
              </WorkspaceButton>
            )}
          </div>
        </SurfaceCard>
      </div>
    );
  }

  const clearInputs = () => {
    setSelectedOption('');
    setNumInput('');
    setFracNum('');
    setFracDen('');
    setInlineNotice(null);
  };

  const advanceOrFinish = (wasUncertain: boolean) => {
    const nextUncertainty = wasUncertain ? uncertaintyCount + 1 : uncertaintyCount;
    setUncertaintyCount(nextUncertainty);
    clearInputs();

    if (nextUncertainty >= 2 && index + 1 < tasks.length) {
      setShowBreakPrompt(true);
      return;
    }

    if (index + 1 >= tasks.length) {
      onComplete(sessionId);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const handleSkip = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const evalRes = await repository.evaluateSubmittedAnswer({
        question: current.question,
        rawInput: '',
        isSkipped: true,
      });
      if (evalRes.outcome === 'unavailable') {
        setInlineNotice(evalRes.feedback);
        return;
      }
      onRecordDiagnostic({
        objective: current.objective,
        item: current.item,
        deliveredQuestion: current.question,
        evaluatorVersion: evalRes.evaluatorVersion,
        deliveredAt,
        retries,
        rawInput: '',
        outcome: 'skipped',
        score: 0,
        normalizedValue: '',
        feedback: evalRes.feedback,
        isSkipped: true,
        sessionId,
        misconceptionCode: '',
      });
      setDiagnosticAnswers((prev) => ({
        ...prev,
        [current.question.questionId]: {
          outcome: 'skipped',
          objectiveId: current.objective.id,
          isSkipped: true,
        },
      }));
      advanceOrFinish(true);
    } finally {
      setSubmitting(false);
    }
  };

  const submitDiagnostic = async () => {
    if (submitting) return;
    const { question } = current;
    let raw = '';
    if (question.format === 'single_choice') {
      if (!selectedOption) {
        setRetries((r) => r + 1);
        setInlineNotice('Choose an option or skip for now.');
        return;
      }
      raw = selectedOption;
    } else if (question.format === 'fraction_input') {
      if (!fracNum.trim() || !fracDen.trim()) {
        setRetries((r) => r + 1);
        setInlineNotice('Enter both a top number and a bottom number, or skip for now.');
        return;
      }
      raw = `${fracNum.trim()}/${fracDen.trim()}`;
    } else {
      if (!numInput.trim()) {
        setRetries((r) => r + 1);
        setInlineNotice('Type a number first, or skip for now.');
        return;
      }
      raw = numInput.trim();
    }

    setSubmitting(true);
    try {
      const evalRes = await repository.evaluateSubmittedAnswer({
        question,
        rawInput: raw,
        isSkipped: false,
      });
      if (evalRes.outcome === 'unavailable' || !evalRes.verified) {
        setInlineNotice(evalRes.feedback);
        return;
      }
      if (evalRes.outcome === 'invalid_format') {
        setRetries((r) => r + 1);
        setInlineNotice(evalRes.feedback);
        return;
      }

      const diagnosticOutcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' =
        evalRes.outcome === 'partial' ? 'incorrect' : evalRes.outcome;

      onRecordDiagnostic({
        objective: current.objective,
        item: current.item,
        deliveredQuestion: question,
        evaluatorVersion: evalRes.evaluatorVersion,
        deliveredAt,
        retries,
        rawInput: raw,
        outcome: diagnosticOutcome,
        score: evalRes.score,
        normalizedValue: evalRes.normalizedValue,
        feedback: evalRes.feedback,
        isSkipped: false,
        sessionId,
        misconceptionCode: evalRes.misconceptionCode,
      });
      setDiagnosticAnswers((prev) => ({
        ...prev,
        [question.questionId]: {
          outcome: diagnosticOutcome,
          objectiveId: current.objective.id,
          isSkipped: false,
        },
      }));
      advanceOrFinish(evalRes.outcome === 'incorrect' || evalRes.outcome === 'partial');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitDiagnostic();
  };

  const handlePause = () => {
    onPauseSession({
      sessionId,
      learnerId,
      sessionType: 'diagnostic',
      stage: current.stage === 'broad' ? 'diag_broad' : 'diag_targeted',
      status: 'paused',
      currentIndex: index,
      draftInput: current.question.format === 'single_choice'
        ? `choice:${selectedOption}`
        : current.question.format === 'fraction_input'
          ? `frac:${fracNum}/${fracDen}`
          : `num:${numInput}`,
      diagnosticTaskRefs: tasks.map((task) => ({
        questionId: task.question.questionId,
        taskVersionId: task.question.taskVersionId,
        objectiveId: task.objective.id,
        stage: task.stage,
      })),
      diagnosticAnswers,
      retries,
      uncertaintyCount,
      deliveredAt,
      showBreakPrompt,
      startedAt,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-6">
      <SurfaceCard tone="white" padding="lg" className="rounded-3xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#F0ECE3] pb-5">
          <div>
            <p className="text-sm font-semibold text-[#0A6355]">
              {current.stage === 'broad' ? 'Getting started · Exploring topics' : 'Quick follow-up'}
            </p>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#182230]">
              Let&apos;s try a few questions to choose a good place to start
            </h1>
            <p className="mt-1.5 text-xs text-[#4B5B70]">
              No grades, no timer, and skipping is always okay.
            </p>
          </div>
          <WorkspaceButton variant="secondary" size="sm" onClick={handlePause}>
            <Pause className="h-4 w-4" aria-hidden="true" />
            <span>Pause</span>
          </WorkspaceButton>
        </div>

        {/* Neutral visual step indicator (non-scoring) */}
        <div className="mt-5 flex items-center gap-2" aria-label={`Activity ${index + 1} of ${tasks.length}`}>
          {tasks.map((_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded-full transition-colors ${
                i < index
                  ? 'bg-[#40CDB5]'
                  : i === index
                    ? 'bg-[#55B9F5]'
                    : 'bg-[#EFEAE0]'
              }`}
            />
          ))}
        </div>

        {showBreakPrompt ? (
          <SurfaceCard tone="peach" padding="md" className="mt-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#182230]">
              Would you like to jump straight into a guided lesson?
            </h2>
            <p className="text-sm text-[#5E3011] leading-relaxed">
              We already have enough clues to start gently with visual models and step-by-step hints. You do not need to finish every warm-up question.
            </p>
            <div className="flex flex-wrap gap-3">
              <WorkspaceButton variant="primary" onClick={() => onComplete(sessionId)}>
                Start learning now
              </WorkspaceButton>
              <WorkspaceButton
                variant="secondary"
                onClick={() => {
                  setShowBreakPrompt(false);
                  setIndex((i) => Math.min(tasks.length - 1, i + 1));
                }}
              >
                Try one more
              </WorkspaceButton>
              <WorkspaceButton variant="ghost" onClick={onExit}>
                Return home
              </WorkspaceButton>
            </div>
          </SurfaceCard>
        ) : (
          <form
            data-testid="diagnostic-question-form"
            data-question-id={current.question.questionId}
            data-question-format={current.question.format}
            onSubmit={handleSubmit}
            className="mt-6"
          >
            <MetaLine
              items={[
                `Activity ${index + 1} of ${tasks.length}`,
                current.objective.strand,
                current.question.contextLabel,
              ]}
            />
            <p className="mt-2.5 text-lg sm:text-xl font-semibold leading-relaxed text-[#182230]">
              {current.question.stem}
            </p>

            <div className="mt-5">
              {current.question.format === 'single_choice' && (
                <div className="space-y-3">
                  {current.question.optionsPublic.map((opt) => {
                    const active = selectedOption === opt.label;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedOption(opt.label);
                          setInlineNotice(null);
                        }}
                        className={`flex min-h-[52px] w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left text-base font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0E74B3] bg-[#E8F6FE] text-[#0B5582]'
                            : 'border-[#E2DCD0] bg-white text-[#182230] hover:border-[#55B9F5] hover:bg-[#F3FAFF]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <span className="text-xs font-bold">Selected</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {current.question.format === 'fraction_input' && (
                <div className="flex flex-col items-start gap-2">
                  <div className="flex flex-col items-center rounded-2xl border border-[#B2EAE0] bg-[#E4FAF5]/60 p-4">
                    <label htmlFor="diag-num" className="text-xs font-semibold text-[#0A6355] mb-1.5">
                      Numerator (top)
                    </label>
                    <input
                      id="diag-num"
                      inputMode="numeric"
                      value={fracNum}
                      onChange={(e) => {
                        setFracNum(e.target.value);
                        setInlineNotice(null);
                      }}
                      placeholder="?"
                      className="min-h-[48px] w-24 rounded-xl border-2 border-[#B2EAE0] bg-white text-center font-mono text-xl font-bold text-[#182230]"
                    />
                    <div className="my-2.5 h-[3px] w-28 rounded-full bg-[#182230]" aria-hidden="true" />
                    <input
                      id="diag-den"
                      inputMode="numeric"
                      aria-label="Denominator (bottom)"
                      value={fracDen}
                      onChange={(e) => {
                        setFracDen(e.target.value);
                        setInlineNotice(null);
                      }}
                      placeholder="?"
                      className="min-h-[48px] w-24 rounded-xl border-2 border-[#B2EAE0] bg-white text-center font-mono text-xl font-bold text-[#182230]"
                    />
                    <label htmlFor="diag-den" className="text-xs font-semibold text-[#0A6355] mt-1.5">
                      Denominator (bottom)
                    </label>
                  </div>
                </div>
              )}

              {current.question.format === 'numeric_input' && (
                <div className="flex items-center gap-3">
                  <label htmlFor="diag-input" className="sr-only">Your answer</label>
                  <input
                    id="diag-input"
                    type="text"
                    inputMode="decimal"
                    value={numInput}
                    onChange={(e) => {
                      setNumInput(e.target.value);
                      setInlineNotice(null);
                    }}
                    placeholder={current.question.inputPlaceholder ?? 'Type your answer'}
                    className="min-h-[50px] w-52 rounded-xl border-2 border-[#BFE3FB] bg-[#FFFCF6] px-4 font-mono text-xl font-bold text-[#182230]"
                  />
                  {current.question.unitLabel && (
                    <span className="text-sm font-bold text-[#4B5B70]">{current.question.unitLabel}</span>
                  )}
                </div>
              )}
            </div>

            {inlineNotice && (
              <p className="mt-3 text-sm font-semibold text-[#824016]" role="alert">
                {inlineNotice}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0ECE3] pt-5">
              <WorkspaceButton variant="ghost" onClick={() => void handleSkip()} disabled={submitting}>
                Not sure yet — skip for now
              </WorkspaceButton>
              <WorkspaceButton type="submit" variant="primary" size="lg" disabled={submitting}>
                <span>{index + 1 >= tasks.length ? 'Finish & start learning' : 'Continue'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </WorkspaceButton>
            </div>
          </form>
        )}
      </SurfaceCard>
    </div>
  );
};
