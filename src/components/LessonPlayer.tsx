import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { studentFacingStateLabel } from '../lib/adaptiveEngine';
import { requestSafeHint } from '../lib/aiTutor';
import { evaluateDeterministicAnswer } from '../lib/mathEvaluator';
import type {
  AIProvenanceRecord,
  HintLevel,
  LearningObjective,
  LearningSession,
  ObjectiveProgressRecord,
  PracticeItem,
} from '../types/domain';
import { MathVisualStudio } from './MathVisualStudio';

export interface LessonAttemptPayload {
  objectiveId: string;
  item: PracticeItem;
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
  sessionId: string;
}

interface Props {
  learnerId: string;
  objective: LearningObjective;
  progress?: ObjectiveProgressRecord;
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

const HINT_LEVEL_NAMES: Record<HintLevel, string> = {
  0: 'Gentle focus',
  1: 'Idea clue',
  2: 'First step',
  3: 'Guided setup',
  4: 'Parallel example',
};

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

export const LessonPlayer: React.FC<Props> = ({
  learnerId,
  objective,
  progress,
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

  // Per-item input & feedback state
  const [guidedIndex, setGuidedIndex] = useState(
    initialStage === 'guided' ? Math.min(pausedSession?.currentIndex ?? 0, objective.guidedItems.length - 1) : 0,
  );
  const [indIndex, setIndIndex] = useState(
    initialStage === 'independent'
      ? Math.min(pausedSession?.currentIndex ?? 0, objective.independentItems.length - 1)
      : 0,
  );

  const [choiceVal, setChoiceVal] = useState(initDraft.choice);
  const [numVal, setNumVal] = useState(initDraft.num);
  const [fracNum, setFracNum] = useState(initDraft.fracN);
  const [fracDen, setFracDen] = useState(initDraft.fracD);
  const [inlineFormatMsg, setInlineFormatMsg] = useState<string | null>(null);

  // Guided L0–L4 hint ladder state
  const [revealedHints, setRevealedHints] = useState<
    { level: HintLevel; text: string; wasFallback: boolean }[]
  >([]);
  const [hintLoading, setHintLoading] = useState(false);

  // Submission state for current active item
  const [submittedResult, setSubmittedResult] = useState<{
    outcome: 'correct' | 'incorrect' | 'skipped' | 'partial';
    feedback: string;
    detailNote: string;
    summaryLine: string;
  } | null>(null);

  // Calm session counters (counts of observed activities, NOT global scores)
  const [practisedCount, setPractisedCount] = useState(0);
  const [independentTriesCount, setIndependentTriesCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);

  const stages: { id: LessonStage; label: string }[] = [
    { id: 'learn', label: '1. Visual Idea' },
    { id: 'worked', label: '2. Worked Example' },
    { id: 'guided', label: '3. Guided Practice' },
    { id: 'independent', label: '4. Try on Your Own' },
    ...(objective.transferItem ? [{ id: 'transfer' as const, label: '5. New Challenge' }] : []),
    ...(objective.retentionItem ? [{ id: 'retention' as const, label: objective.transferItem ? '6. Revisit' : '5. Revisit' }] : []),
  ];

  const activeItem: PracticeItem | undefined =
    stage === 'guided'
      ? objective.guidedItems[guidedIndex]
      : stage === 'independent'
      ? objective.independentItems[indIndex]
      : stage === 'transfer'
      ? objective.transferItem
      : stage === 'retention'
      ? objective.retentionItem
      : undefined;

  const isQuestionStage = stage === 'guided' || stage === 'independent' || stage === 'transfer' || stage === 'retention';
  const hintsAllowed = stage === 'guided';

  const resetItemState = () => {
    setChoiceVal('');
    setNumVal('');
    setFracNum('');
    setFracDen('');
    setInlineFormatMsg(null);
    setSubmittedResult(null);
    setRevealedHints([]);
  };

  const goToStage = (next: LessonStage) => {
    resetItemState();
    setStage(next);
  };

  const encodeCurrentDraft = (item?: PracticeItem): string => {
    if (!item) return '';
    if (item.interactionType === 'fraction_input') return `frac:${fracNum}/${fracDen}`;
    if (item.interactionType === 'numeric_input') return `num:${numVal}`;
    return choiceVal;
  };

  const handlePause = () => {
    const currentIndex =
      stage === 'worked' ? workedStepIndex : stage === 'guided' ? guidedIndex : stage === 'independent' ? indIndex : 0;
    onPauseSession({
      sessionId,
      learnerId,
      sessionType: 'lesson',
      objectiveId: objective.id,
      stage,
      status: 'paused',
      currentIndex,
      draftInput: encodeCurrentDraft(activeItem),
      hintsRevealed: revealedHints.length,
      startedAt,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRequestNextHint = async () => {
    if (!activeItem || !hintsAllowed || submittedResult || hintLoading) return;
    const nextLevel = Math.min(4, revealedHints.length) as HintLevel;
    if (revealedHints.some((h) => h.level === nextLevel)) return;

    setHintLoading(true);
    try {
      const result = await requestSafeHint({
        item: activeItem,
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

  const handleSkipItem = () => {
    if (!activeItem || !isQuestionStage || submittedResult) return;
    const evalRes = evaluateDeterministicAnswer('', activeItem.evaluator, true);
    setSkippedCount((n) => n + 1);
    setSubmittedResult({
      outcome: 'skipped',
      feedback: 'No problem — skipping is always okay. You can look at the working or come back anytime.',
      detailNote: activeItem.solutionSummary,
      summaryLine: activeItem.keyTakeaway,
    });
    onRecordAttempt({
      objectiveId: objective.id,
      item: activeItem,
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
  };

  const handleSubmitItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || !isQuestionStage || submittedResult) return;

    let raw = '';
    if (activeItem.interactionType === 'single_choice') {
      if (!choiceVal) {
        setInlineFormatMsg('Choose an answer option first, or skip for now.');
        return;
      }
      raw = choiceVal;
    } else if (activeItem.interactionType === 'fraction_input') {
      if (!fracNum.trim() || !fracDen.trim()) {
        setInlineFormatMsg('Enter both a top number and a bottom number, or skip for now.');
        return;
      }
      raw = `${fracNum.trim()}/${fracDen.trim()}`;
    } else {
      if (!numVal.trim()) {
        setInlineFormatMsg('Type a number first, or skip for now.');
        return;
      }
      raw = numVal.trim();
    }

    const evalRes = evaluateDeterministicAnswer(raw, activeItem.evaluator, false);
    if (evalRes.outcome === 'invalid_format') {
      setInlineFormatMsg(evalRes.feedback);
      return;
    }

    setInlineFormatMsg(null);
    const matchedOpt = activeItem.options.find((o) => o.label === raw);
    const isCorrect = evalRes.outcome === 'correct';
    const maxHintLevel: HintLevel =
      hintsAllowed && revealedHints.length > 0 ? revealedHints[revealedHints.length - 1].level : 0;

    if (stage === 'guided') setPractisedCount((n) => n + 1);
    else setIndependentTriesCount((n) => n + 1);

    const calmFeedback =
      evalRes.outcome === 'correct'
        ? 'Nice work! Your answer matches the mathematics step.'
        : evalRes.score === 0.5
        ? evalRes.feedback
        : 'Not quite yet — let us look at the idea together.';

    const detailNote = matchedOpt?.simulatedTutorNote ?? activeItem.solutionSummary;

    setSubmittedResult({
      outcome: evalRes.outcome,
      feedback: calmFeedback,
      detailNote,
      summaryLine: stage === 'guided' ? activeItem.solutionSummary : activeItem.keyTakeaway,
    });

    onRecordAttempt({
      objectiveId: objective.id,
      item: activeItem,
      mode: stage,
      rawInput: raw,
      outcome: evalRes.outcome,
      score: evalRes.score,
      normalizedValue: evalRes.normalizedValue,
      feedback: evalRes.feedback,
      correct: isCorrect,
      isSkipped: false,
      hintsUsed: hintsAllowed ? revealedHints.length : 0,
      hintLevelUsed: maxHintLevel,
      misconceptionCode: isCorrect ? '' : matchedOpt?.misconceptionCode ?? '',
      sessionId,
    });
  };

  const handleAdvanceAfterSubmit = () => {
    resetItemState();
    if (stage === 'guided') {
      if (guidedIndex + 1 < objective.guidedItems.length) {
        setGuidedIndex((i) => i + 1);
      } else {
        setStage('independent');
      }
      return;
    }
    if (stage === 'independent') {
      if (indIndex + 1 < objective.independentItems.length) {
        setIndIndex((i) => i + 1);
      } else if (objective.transferItem) {
        setStage('transfer');
      } else if (objective.retentionItem) {
        setStage('retention');
      } else {
        setStage('summary');
      }
      return;
    }
    if (stage === 'transfer') {
      setStage(objective.retentionItem ? 'retention' : 'summary');
      return;
    }
    if (stage === 'retention') {
      setStage('summary');
    }
  };

  const nextActionLabel =
    stage === 'guided'
      ? guidedIndex + 1 < objective.guidedItems.length
        ? 'Next practice question'
        : 'Try on your own'
      : stage === 'independent'
      ? indIndex + 1 < objective.independentItems.length
        ? 'Next question'
        : objective.transferItem
        ? 'Try a new challenge'
        : objective.retentionItem
        ? 'Quick revisit'
        : 'See session summary'
      : stage === 'transfer' && objective.retentionItem
      ? 'Quick revisit'
      : 'See session summary';

  const currentStagePurpose =
    stage === 'guided'
      ? 'Guided practice · Hints available without penalty'
      : stage === 'independent'
      ? 'Try on your own · Hints paused for this step'
      : stage === 'transfer'
      ? 'New challenge · Same idea in a fresh story'
      : 'Quick revisit · Keep this idea fresh';

  return (
    <div className="space-y-6">
      {/* Compact context header with Back + Pause */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to home
        </button>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-xs text-slate-500">
            {objective.level} {objective.pathway} · {objective.strand}
          </span>
          {stage !== 'summary' && (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
            >
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              Pause &amp; save
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-bold text-slate-900">{objective.title}</h2>
        <p className="text-sm text-slate-600 max-w-2xl">{objective.summary}</p>
        {showSimulatedAiLabel && (
          <p className="text-xs text-slate-500">
            Simulated lesson content &amp; deterministic local hints · Not MOE-approved
          </p>
        )}
      </div>

      {/* Stage selector */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {stages.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => goToStage(s.id)}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              stage === s.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* STAGE 1: VISUAL CONCEPT */}
      {stage === 'learn' && (
        <div className="space-y-6">
          <MathVisualStudio key={objective.id} config={objective.visual} />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {objective.conceptSteps.map((step, idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-mono tabular-nums text-slate-500 mb-2">Idea {idx + 1}</p>
                <p className="text-sm text-slate-700 leading-relaxed">{step}</p>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => goToStage('worked')}
              className="inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
            >
              See worked example
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 2: WORKED EXAMPLE */}
      {stage === 'worked' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 max-w-3xl">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1">Worked example (explanation only)</p>
            <p className="text-base font-medium text-slate-900 leading-relaxed">
              {objective.workedExample.problem}
            </p>
          </div>

          <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
            {objective.workedExample.steps.slice(0, workedStepIndex + 1).map((ws, idx) => (
              <div key={idx} className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {idx + 1}. {ws.title}
                  </p>
                  <p className="text-sm text-slate-600 mt-0.5">{ws.explanation}</p>
                </div>
                <p className="text-sm font-mono tabular-nums text-[#0F766E] font-medium shrink-0">
                  {ws.expression}
                </p>
              </div>
            ))}
          </div>

          {workedStepIndex >= objective.workedExample.steps.length - 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F8FAFB] border border-slate-200 rounded-lg px-4 py-3">
              <div>
                <p className="text-xs text-slate-500">Worked answer</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                  {objective.workedExample.finalAnswer}
                </p>
              </div>
              <button
                type="button"
                onClick={() => goToStage('guided')}
                className="inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
              >
                Try guided practice
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap justify-between gap-3">
              <button
                type="button"
                onClick={() => goToStage('learn')}
                className="min-h-[44px] px-4 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                Back to visual idea
              </button>
              <button
                type="button"
                onClick={() =>
                  setWorkedStepIndex((i) => Math.min(objective.workedExample.steps.length - 1, i + 1))
                }
                className="min-h-[44px] px-5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                Show step {workedStepIndex + 2} of {objective.workedExample.steps.length}
              </button>
            </div>
          )}
        </div>
      )}

      {/* STAGES 3–6: GUIDED, INDEPENDENT, TRANSFER, RETENTION */}
      {isQuestionStage && activeItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitItem}
            className={`${hintsAllowed ? 'lg:col-span-8' : 'lg:col-span-12 max-w-3xl'} bg-white border border-slate-200 rounded-xl p-6 space-y-5`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>{currentStagePurpose}</span>
              <span>{activeItem.contextLabel}</span>
            </div>

            <p className="text-lg font-medium text-slate-900 leading-relaxed">{activeItem.prompt}</p>

            {/* Single choice interaction */}
            {activeItem.interactionType === 'single_choice' && (
              <div className="space-y-2.5">
                {activeItem.options.map((opt) => {
                  const chosen = choiceVal === opt.label;
                  let borderStyle = 'border-slate-200 hover:border-slate-300 bg-white';
                  if (submittedResult && opt.isCorrect) borderStyle = 'border-emerald-600 bg-emerald-50/70';
                  else if (submittedResult && chosen && !opt.isCorrect)
                    borderStyle = 'border-amber-600 bg-amber-50/70';
                  else if (chosen) borderStyle = 'border-[#0F766E] bg-[#0F766E]/5';

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(submittedResult)}
                      onClick={() => {
                        setChoiceVal(opt.label);
                        setInlineFormatMsg(null);
                      }}
                      className={`w-full min-h-[48px] text-left px-4 py-3 rounded-lg border transition-colors flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${borderStyle}`}
                    >
                      <span className="text-base font-medium text-slate-900">{opt.label}</span>
                      {submittedResult && opt.isCorrect && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Correct
                        </span>
                      )}
                      {submittedResult && chosen && !opt.isCorrect && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 shrink-0">
                          <AlertCircle className="w-4 h-4" aria-hidden="true" />
                          Review step
                        </span>
                      )}
                      {!submittedResult && chosen && (
                        <span className="text-xs font-semibold text-[#0F766E] shrink-0">Selected</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Fraction input template (WS04 §14) */}
            {activeItem.interactionType === 'fraction_input' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-[#F8FAFB] p-4">
                    <label htmlFor="lesson-frac-num" className="text-[11px] font-medium text-slate-500 mb-1">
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
                      className="min-h-[44px] w-24 rounded-lg border border-slate-300 bg-white text-center font-mono text-lg font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                    />
                    <div className="my-2 h-0.5 w-28 bg-slate-800" aria-hidden="true" />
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
                      className="min-h-[44px] w-24 rounded-lg border border-slate-300 bg-white text-center font-mono text-lg font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                    />
                    <label htmlFor="lesson-frac-den" className="text-[11px] font-medium text-slate-500 mt-1">
                      Denominator (bottom)
                    </label>
                  </div>

                  {!submittedResult && (fracNum || fracDen) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFracNum('');
                        setFracDen('');
                        setInlineFormatMsg(null);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Equivalent fractions (like 2/4 and 1/2) are accepted unless the question asks for simplest form.
                </p>
              </div>
            )}

            {/* Numeric input field (WS04 §14) */}
            {activeItem.interactionType === 'numeric_input' && (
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
                    placeholder={activeItem.inputPlaceholder ?? 'Type your answer'}
                    className="min-h-[48px] w-48 rounded-lg border border-slate-300 px-3 font-mono text-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                  />
                  {activeItem.unitLabel && (
                    <span className="text-sm font-medium text-slate-600">{activeItem.unitLabel}</span>
                  )}
                  {!submittedResult && numVal && (
                    <button
                      type="button"
                      onClick={() => {
                        setNumVal('');
                        setInlineFormatMsg(null);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Decimals, fractions, and percentages are understood where mathematically equal.
                </p>
              </div>
            )}

            {inlineFormatMsg && (
              <p className="text-sm font-medium text-amber-800" role="alert">
                {inlineFormatMsg}
              </p>
            )}

            {/* Calm, non-punitive feedback block */}
            {submittedResult && (
              <div
                className={`p-4 rounded-lg border space-y-1.5 ${
                  submittedResult.outcome === 'correct'
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-[#F8FAFB] border-slate-200'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{submittedResult.feedback}</p>
                <p className="text-sm text-slate-700 leading-relaxed">{submittedResult.detailNote}</p>
                <p className="text-xs text-slate-600 pt-1">
                  <span className="font-medium text-slate-800">Working:</span> {submittedResult.summaryLine}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              {!submittedResult ? (
                <>
                  <button
                    type="button"
                    onClick={handleSkipItem}
                    className="min-h-[44px] px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                  >
                    Not sure yet — skip for now
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {stage === 'guided' ? 'Check answer' : 'Submit answer'}
                  </button>
                </>
              ) : (
                <div className="w-full flex justify-end">
                  <button
                    type="button"
                    onClick={handleAdvanceAfterSubmit}
                    className="inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {nextActionLabel}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Progressive 5-level hint ladder (guided practice only) */}
          {hintsAllowed && (
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  Progressive hints
                </h4>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {revealedHints.length}/5
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Ask for a clue anytime — hints never count as failure. Levels 0–3 pass an automatic check so the final answer stays hidden.
              </p>

              <div className="space-y-2.5">
                {revealedHints.map((h) => (
                  <div
                    key={h.level}
                    className="p-3 bg-[#F8FAFB] border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed space-y-1"
                  >
                    <p className="font-semibold text-slate-900">
                      Step {h.level + 1} · {HINT_LEVEL_NAMES[h.level]}
                    </p>
                    <p>{h.text}</p>
                    {h.wasFallback && (
                      <p className="text-[11px] text-slate-500">
                        Safe static clue used to avoid revealing the final answer.
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {!submittedResult && revealedHints.length < 5 && (
                <button
                  type="button"
                  disabled={hintLoading}
                  onClick={() => void handleRequestNextHint()}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-slate-800 border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                >
                  <HelpCircle className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  {hintLoading
                    ? 'Preparing clue…'
                    : `Show clue: ${HINT_LEVEL_NAMES[Math.min(4, revealedHints.length) as HintLevel]}`}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* STAGE 7: CALM SESSION SUMMARY (Student-safe copy only; zero self-rating or raw internal labels) */}
      {stage === 'summary' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-2xl">
          <p className="text-xs font-semibold text-[#0F766E]">Session saved · Great effort</p>
          <h3 className="font-display text-xl font-bold text-slate-900">
            Here is what you explored
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every activity helps us pick a helpful next step — there is no test grade or rating to pick.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-b border-slate-100 py-4">
            <div>
              <p className="text-xs text-slate-500">Guided practice</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {practisedCount} tried
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">On your own</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-[#0F766E] mt-0.5">
                {independentTriesCount} tried
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Topic progress</p>
              <p className="text-sm font-semibold text-slate-900 mt-1">
                {studentFacingStateLabel(progress?.status ?? 'evidence_gathering')}
              </p>
            </div>
          </div>

          {skippedCount > 0 && (
            <p className="text-xs text-slate-500">
              You skipped {skippedCount} {skippedCount === 1 ? 'question' : 'questions'} — that is completely okay and does not count against you.
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              onCompleteSession(sessionId);
              onExit();
            }}
            className="min-h-[44px] px-5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Back to my learning plan
          </button>
        </div>
      )}
    </div>
  );
};
