import React, { useMemo, useState } from 'react';
import { ArrowRight, Pause, Sparkles } from 'lucide-react';
import { selectDiagnosticItems } from '../lib/adaptiveEngine';
import { evaluateDeterministicAnswer } from '../lib/mathEvaluator';
import type {
  GradeLevel,
  LearningObjective,
  LearningSession,
  ObjectiveProgressRecord,
  Pathway,
  PracticeItem,
} from '../types/domain';

interface DiagnosticFlowProps {
  learnerId: string;
  level: GradeLevel;
  pathway: Pathway;
  progressMap: Record<string, ObjectiveProgressRecord>;
  pausedSession?: LearningSession;
  onRecordDiagnostic: (payload: {
    objective: LearningObjective;
    item: PracticeItem;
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
 * - Never displays a diagnostic score, grade, or rank
 * - Offers "Not sure yet — skip for now" without penalty
 * - Offers calm pause/break prompt after repeated uncertainty
 * - Transitions directly into learning after completion
 */
export const DiagnosticFlow: React.FC<DiagnosticFlowProps> = ({
  learnerId,
  level,
  pathway,
  progressMap,
  pausedSession,
  onRecordDiagnostic,
  onPauseSession,
  onComplete,
  onExit,
}) => {
  const tasks = useMemo(() => selectDiagnosticItems(level, pathway, progressMap, 3), [level, pathway, progressMap]);
  const [sessionId] = useState(pausedSession?.sessionId ?? `sess_diag_${Date.now().toString(36)}`);
  const [startedAt] = useState(pausedSession?.startedAt ?? new Date().toISOString());
  const [index, setIndex] = useState(pausedSession?.currentIndex ?? 0);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [numInput, setNumInput] = useState('');
  const [fracNum, setFracNum] = useState('');
  const [fracDen, setFracDen] = useState('');
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [uncertaintyCount, setUncertaintyCount] = useState(0);
  const [showBreakPrompt, setShowBreakPrompt] = useState(false);

  const current = tasks[index];

  if (!current) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-xl border border-[#DCE1E7] bg-white p-8 text-center">
          <Sparkles className="mx-auto h-7 w-7 text-[#0F766E]" />
          <h1 className="mt-3 font-display text-2xl font-bold text-[#18212F]">
            We have a helpful place to start
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            Thanks for trying those activities. There is no test score — we simply picked a calm first lesson to explore next.
          </p>
          <button
            type="button"
            onClick={() => onComplete(sessionId)}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D655E]"
          >
            Go to my next activity
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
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

  const handleSkip = () => {
    const evalRes = evaluateDeterministicAnswer('', current.item.evaluator, true);
    onRecordDiagnostic({
      objective: current.objective,
      item: current.item,
      rawInput: '',
      outcome: 'skipped',
      score: 0,
      normalizedValue: '',
      feedback: evalRes.feedback,
      isSkipped: true,
      sessionId,
      misconceptionCode: '',
    });
    advanceOrFinish(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { item } = current;
    let raw = '';
    if (item.interactionType === 'single_choice') {
      raw = selectedOption;
    } else if (item.interactionType === 'fraction_input') {
      if (!fracNum.trim() || !fracDen.trim()) {
        setInlineNotice('Enter both a top number and a bottom number, or skip for now.');
        return;
      }
      raw = `${fracNum.trim()}/${fracDen.trim()}`;
    } else {
      raw = numInput.trim();
    }

    const evalRes = evaluateDeterministicAnswer(raw, item.evaluator, false);
    if (evalRes.outcome === 'invalid_format') {
      setInlineNotice(evalRes.feedback);
      return;
    }

    const matchedOpt = item.options.find((o) => o.label === raw);
    onRecordDiagnostic({
      objective: current.objective,
      item,
      rawInput: raw,
      outcome: evalRes.outcome,
      score: evalRes.score,
      normalizedValue: evalRes.normalizedValue,
      feedback: evalRes.feedback,
      isSkipped: false,
      sessionId,
      misconceptionCode: evalRes.outcome === 'incorrect' ? matchedOpt?.misconceptionCode ?? '' : '',
    });
    advanceOrFinish(evalRes.outcome === 'incorrect');
  };

  const handlePause = () => {
    onPauseSession({
      sessionId,
      learnerId,
      sessionType: 'diagnostic',
      stage: current.stage === 'broad' ? 'diag_broad' : 'diag_targeted',
      status: 'paused',
      currentIndex: index,
      startedAt,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-[#DCE1E7] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#E6EAF0] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
              {current.stage === 'broad' ? 'Getting started · Exploring topics' : 'Quick follow-up'}
            </p>
            <h1 className="mt-1 font-display text-xl font-bold text-[#18212F]">
              Let&apos;s try a few questions so we can choose a good place to start
            </h1>
            <p className="mt-1 text-xs text-[#64748B]">
              No grades, no timer, and skipping is always okay.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePause}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-3 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            <Pause className="h-4 w-4" />
            Pause
          </button>
        </div>

        {showBreakPrompt ? (
          <div className="mt-6 rounded-xl bg-[#F6F7F9] p-6">
            <h2 className="font-display text-lg font-bold text-[#18212F]">
              Would you like to jump straight into a guided lesson?
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              We already have enough clues to start gently with visual models and step-by-step hints. You do not need to finish every warm-up question.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onComplete(sessionId)}
                className="min-h-[44px] rounded-lg bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D655E]"
              >
                Start learning now
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowBreakPrompt(false);
                  setIndex((i) => Math.min(tasks.length - 1, i + 1));
                }}
                className="min-h-[44px] rounded-lg border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#18212F] hover:bg-[#F8FAFC]"
              >
                Try one more
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-[#64748B] hover:text-[#18212F]"
              >
                Return home
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6">
            <p className="text-xs font-medium text-[#64748B]">
              Activity {index + 1} of {tasks.length} · {current.objective.strand}
            </p>
            <p className="mt-2 text-lg font-medium leading-relaxed text-[#18212F]">
              {current.item.prompt}
            </p>

            <div className="mt-5">
              {current.item.interactionType === 'single_choice' && (
                <div className="space-y-2.5">
                  {current.item.options.map((opt) => {
                    const active = selectedOption === opt.label;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedOption(opt.label);
                          setInlineNotice(null);
                        }}
                        className={`flex min-h-[48px] w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-base font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                          active
                            ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                            : 'border-[#CBD5E1] bg-white text-[#18212F] hover:border-[#0F766E]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <span className="text-xs font-semibold">Selected</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {current.item.interactionType === 'fraction_input' && (
                <div className="flex flex-col items-start gap-2">
                  <div className="flex flex-col items-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-4">
                    <label htmlFor="diag-num" className="sr-only">Numerator (top number)</label>
                    <input
                      id="diag-num"
                      inputMode="numeric"
                      value={fracNum}
                      onChange={(e) => {
                        setFracNum(e.target.value);
                        setInlineNotice(null);
                      }}
                      placeholder="Top"
                      className="min-h-[44px] w-24 rounded-md border border-[#CBD5E1] bg-white text-center font-mono text-lg font-semibold text-[#18212F]"
                    />
                    <div className="my-2 h-0.5 w-28 bg-[#18212F]" aria-hidden="true" />
                    <label htmlFor="diag-den" className="sr-only">Denominator (bottom number)</label>
                    <input
                      id="diag-den"
                      inputMode="numeric"
                      value={fracDen}
                      onChange={(e) => {
                        setFracDen(e.target.value);
                        setInlineNotice(null);
                      }}
                      placeholder="Bottom"
                      className="min-h-[44px] w-24 rounded-md border border-[#CBD5E1] bg-white text-center font-mono text-lg font-semibold text-[#18212F]"
                    />
                  </div>
                </div>
              )}

              {current.item.interactionType === 'numeric_input' && (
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
                    placeholder={current.item.inputPlaceholder ?? 'Type your answer'}
                    className="min-h-[48px] w-48 rounded-lg border border-[#CBD5E1] px-3 font-mono text-lg text-[#18212F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                  />
                  {current.item.unitLabel && (
                    <span className="text-sm font-semibold text-[#475569]">{current.item.unitLabel}</span>
                  )}
                </div>
              )}
            </div>

            {inlineNotice && (
              <p className="mt-3 text-sm font-medium text-[#B45309]" role="alert">
                {inlineNotice}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EAF0] pt-5">
              <button
                type="button"
                onClick={handleSkip}
                className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                Not sure yet — skip for now
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D655E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                {index + 1 >= tasks.length ? 'Finish & start learning' : 'Continue'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
