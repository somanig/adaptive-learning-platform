import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Compass, Play, ShieldCheck, Sparkles } from 'lucide-react';
import {
  CURRICULUM_OBJECTIVES,
  LEVEL_OPTIONS,
  getObjectiveById,
  getObjectivesForLearner,
  pathwaysForLevel,
} from '../data/curriculum';
import {
  selectNextObjective,
  studentFacingStateLabel,
  summarizeStrandEvidence,
} from '../lib/adaptiveEngine';
import type {
  AIProvenanceRecord,
  AdaptiveConfig,
  ConsentRecord,
  GradeLevel,
  LearningObjective,
  LearningSession,
  Pathway,
  PracticeItem,
  SyntheticLearner,
} from '../types/domain';
import { DiagnosticFlow } from './DiagnosticFlow';
import { GuardianOnboarding } from './GuardianOnboarding';
import { LessonPlayer, type LessonAttemptPayload } from './LessonPlayer';

interface Props {
  learner: SyntheticLearner;
  allLearners: SyntheticLearner[];
  pausedSessions: LearningSession[];
  onSelectLearner: (profileId: string) => void;
  onChangeLevelPathway: (level: GradeLevel, pathway: Pathway) => void;
  onCompleteOnboarding: (result: {
    alias: string;
    level: GradeLevel;
    pathway: Pathway;
    contextStatus: 'confirmed' | 'provisional_unconfirmed';
    consent: ConsentRecord;
  }) => void;
  onPauseSession: (session: LearningSession) => void;
  onCompleteSession: (sessionId: string) => void;
  onCompleteDiagnostic: (sessionId: string) => void;
  adaptiveConfig: AdaptiveConfig;
  onRecordAttempt: (payload: LessonAttemptPayload) => void;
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
  onLogProvenance: (record: AIProvenanceRecord) => void;
}

type SubView = 'home' | 'journey' | 'explore';
type ActiveOverlay =
  | { kind: 'none' }
  | { kind: 'onboarding' }
  | { kind: 'diagnostic'; paused?: LearningSession }
  | { kind: 'lesson'; objective: LearningObjective; paused?: LearningSession };

export const StudentWorkspace: React.FC<Props> = ({
  learner,
  allLearners,
  pausedSessions,
  onSelectLearner,
  onChangeLevelPathway,
  onCompleteOnboarding,
  onPauseSession,
  onCompleteSession,
  onCompleteDiagnostic,
  adaptiveConfig,
  onRecordAttempt,
  onRecordDiagnostic,
  onLogProvenance,
}) => {
  const [subView, setSubView] = useState<SubView>('home');
  const [overlay, setOverlay] = useState<ActiveOverlay>({ kind: 'none' });
  const [browseLevel, setBrowseLevel] = useState<GradeLevel>(learner.level);
  const [browsePathway, setBrowsePathway] = useState<Pathway>(learner.pathway);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const recommendation = useMemo(
    () =>
      selectNextObjective(
        learner.level,
        learner.pathway,
        learner.progress,
        adaptiveConfig,
        learner.priorityStrand,
      ),
    [learner.level, learner.pathway, learner.progress, adaptiveConfig, learner.priorityStrand],
  );

  const activeLevelObjectives = useMemo(
    () => getObjectivesForLearner(learner.level, learner.pathway),
    [learner.level, learner.pathway],
  );

  const browseObjectives = useMemo(
    () => getObjectivesForLearner(browseLevel, browsePathway),
    [browseLevel, browsePathway],
  );

  const strandSummary = useMemo(
    () => summarizeStrandEvidence(activeLevelObjectives, learner.progress),
    [activeLevelObjectives, learner.progress],
  );

  const learnerPaused = pausedSessions.filter(
    (s) => s.learnerId === learner.profileId && s.status === 'paused',
  );
  const latestPaused = learnerPaused[0];

  const topicsExplored = activeLevelObjectives.filter(
    (o) => (learner.progress[o.id]?.attempts ?? 0) > 0,
  ).length;
  const topicsDemonstrated = activeLevelObjectives.filter(
    (o) => learner.progress[o.id]?.status === 'demonstrated_independently',
  ).length;

  // Full-focus overlays separate active learning from broad navigation (WS04 §6)
  if (overlay.kind === 'onboarding') {
    return (
      <GuardianOnboarding
        learnerId={learner.profileId}
        learnerAlias={learner.alias}
        initialLevel={learner.level}
        initialPathway={learner.pathway}
        initialContextStatus={learner.contextStatus}
        onCancel={() => setOverlay({ kind: 'none' })}
        onComplete={(result) => {
          onCompleteOnboarding(result);
          setOverlay({ kind: 'none' });
        }}
      />
    );
  }

  if (overlay.kind === 'diagnostic') {
    return (
      <DiagnosticFlow
        learnerId={learner.profileId}
        level={learner.level}
        pathway={learner.pathway}
        progressMap={learner.progress}
        pausedSession={overlay.paused}
        onRecordDiagnostic={onRecordDiagnostic}
        onPauseSession={(sess) => {
          onPauseSession(sess);
          setOverlay({ kind: 'none' });
        }}
        onComplete={(sid) => {
          onCompleteDiagnostic(sid);
          setOverlay({ kind: 'none' });
        }}
        onExit={() => setOverlay({ kind: 'none' })}
      />
    );
  }

  if (overlay.kind === 'lesson') {
    return (
      <LessonPlayer
        learnerId={learner.profileId}
        objective={overlay.objective}
        progress={learner.progress[overlay.objective.id]}
        showSimulatedAiLabel={adaptiveConfig.showSimulatedAiLabel}
        pausedSession={overlay.paused}
        recommendationId={recommendation.recommendationId}
        recommendationRuleId={recommendation.ruleId}
        onExit={() => setOverlay({ kind: 'none' })}
        onPauseSession={(sess) => {
          onPauseSession(sess);
          setOverlay({ kind: 'none' });
        }}
        onCompleteSession={onCompleteSession}
        onRecordAttempt={onRecordAttempt}
        onLogProvenance={onLogProvenance}
      />
    );
  }

  const handleResumePaused = (sess: LearningSession) => {
    if (sess.sessionType === 'diagnostic') {
      setOverlay({ kind: 'diagnostic', paused: sess });
      return;
    }
    const obj = sess.objectiveId ? getObjectiveById(sess.objectiveId) : undefined;
    if (obj) {
      setOverlay({ kind: 'lesson', objective: obj, paused: sess });
    }
  };

  return (
    <div className="space-y-8">
      {/* Workspace toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSubView('home')}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              subView === 'home' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => setSubView('journey')}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              subView === 'journey' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Journey
          </button>
          <button
            type="button"
            onClick={() => setSubView('explore')}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              subView === 'explore' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Browse Topics
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => setOverlay({ kind: 'onboarding' })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
            Learner setup
          </button>
          <label className="flex items-center gap-2 text-slate-600">
            <span className="hidden sm:inline">Demo learner</span>
            <select
              value={learner.profileId}
              onChange={(e) => onSelectLearner(e.target.value)}
              className="min-h-[40px] bg-white border border-slate-200 rounded-lg px-2.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
            >
              {allLearners.map((l) => (
                <option key={l.profileId} value={l.profileId}>
                  {l.alias} · {l.level} {l.pathway}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* STU-01: CALM STUDENT HOME */}
      {subView === 'home' && (
        <div className="space-y-6">
          {/* Provisional context banner when guardian hasn't confirmed */}
          {learner.contextStatus === 'provisional_unconfirmed' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBE7E2] bg-[#F0FDFA] px-5 py-3.5 text-sm text-[#134E4A]">
              <span>
                Your level ({learner.level} {learner.pathway}) is currently provisional until a guardian confirms it.
              </span>
              <button
                type="button"
                onClick={() => setOverlay({ kind: 'onboarding' })}
                className="min-h-[40px] rounded-lg bg-white border border-[#99D5CB] px-3.5 text-xs font-semibold text-[#0F766E] hover:bg-slate-50 whitespace-nowrap"
              >
                Confirm context
              </button>
            </div>
          )}

          {/* Resume paused session banner (STU-11) */}
          {latestPaused && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
              <div>
                <p className="text-xs font-semibold text-[#0F766E]">Saved where you left off</p>
                <p className="text-sm font-medium text-slate-900 mt-0.5">
                  {latestPaused.sessionType === 'diagnostic'
                    ? 'Getting-started questions'
                    : getObjectiveById(latestPaused.objectiveId ?? '')?.title ?? 'Paused lesson'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleResumePaused(latestPaused)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Continue
              </button>
            </div>
          )}

          {/* Single Dominant Recommended Activity Card */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#0F766E]">
                  {recommendation.studentPurposeLabel} · {learner.level} {learner.pathway} Mathematics
                </p>
                <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 leading-tight">
                  {recommendation.studentHeadline}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  {recommendation.studentRationale}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {recommendation.objective.strand}
                  {recommendation.estimatedMinutes > 0 && ` · ~${recommendation.estimatedMinutes} min`}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {!learner.hasCompletedInitialSampling && (
                    <button
                      type="button"
                      onClick={() => setOverlay({ kind: 'diagnostic' })}
                      className="inline-flex min-h-[44px] items-center gap-1.5 px-4 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                      Try a few warm-up questions
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOverlay({ kind: 'lesson', objective: recommendation.objective })}
                    className="inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Start activity
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[240px]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_math_models_1798355853422.jpg"
                  alt="Wooden geometric solids, teal math bar model blocks, brass compass, and grid notebook"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 to-teal-50">
                  <Compass className="w-8 h-8 text-[#0F766E] mb-2" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-700">Visual Mathematics Studio</p>
                  <p className="text-xs text-slate-500 mt-1">P1–P6 Core, Standard &amp; Foundation</p>
                </div>
              )}
            </div>
          </section>

          {/* Calm non-numerical snapshot (no global %, no rankings) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5">
              <p className="text-xs text-slate-500">Topics explored</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {topicsExplored} <span className="text-sm font-normal text-slate-500">of {activeLevelObjectives.length}</span>
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500">Demonstrated independently</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F766E] mt-1">
                {topicsDemonstrated}
              </p>
            </div>
            <div className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Getting-started check-in</p>
                <p className="text-sm font-semibold text-slate-900 mt-1">
                  {learner.hasCompletedInitialSampling ? 'Completed' : 'Optional · No score'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverlay({ kind: 'diagnostic' })}
                className="min-h-[40px] px-3 text-xs font-medium text-[#0F766E] border border-[#CBE7E2] bg-[#F0FDFA] hover:bg-[#E1F7F3] rounded-lg whitespace-nowrap"
              >
                {learner.hasCompletedInitialSampling ? 'Try again' : 'Start'}
              </button>
            </div>
          </section>

          {/* Pathway topics list */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-900">
                Your {learner.level} {learner.pathway} Topics
              </h2>
              <button
                type="button"
                onClick={() => setSubView('explore')}
                className="text-xs font-medium text-[#0F766E] hover:underline"
              >
                Browse all P1–P6 topics
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {activeLevelObjectives.map((obj) => {
                const p = learner.progress[obj.id];
                const state = p?.status ?? 'not_assessed';
                const friendlyLabel = studentFacingStateLabel(state);
                const actionText =
                  state === 'demonstrated_independently' || state === 'retention_check_due' || state === 'refresh_needed'
                    ? 'Revisit'
                    : p && p.attempts > 0
                    ? 'Continue'
                    : 'Open';

                return (
                  <div
                    key={obj.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">
                        {obj.strand} · {friendlyLabel}
                      </p>
                      <h3 className="text-base font-semibold text-slate-900">{obj.title}</h3>
                      <p className="text-sm text-slate-600">{obj.summary}</p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        ~{obj.estimatedMinutes} min
                      </span>
                      <button
                        type="button"
                        onClick={() => setOverlay({ kind: 'lesson', objective: obj })}
                        className="min-h-[44px] px-4 text-xs font-semibold text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        {actionText}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* STU-10: CALM LEARNING JOURNEY (Zero raw states, zero confidence ratings, zero % scores, zero misconception tags) */}
      {subView === 'journey' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-slate-900">My Learning Journey</h2>
              <p className="text-sm text-slate-600 max-w-2xl">
                See what you have explored, what you are practising, and what you can try next. You can always revisit any topic without losing progress.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="text-slate-600">Level</label>
              <select
                value={learner.level}
                onChange={(e) => {
                  const nextLevel = e.target.value as GradeLevel;
                  const nextPathway = pathwaysForLevel(nextLevel)[0];
                  onChangeLevelPathway(nextLevel, nextPathway);
                }}
                className="min-h-[40px] bg-white border border-slate-200 rounded-lg px-2.5 text-xs font-medium text-slate-900"
              >
                {LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              <label className="text-slate-600">Pathway</label>
              <select
                value={learner.pathway}
                onChange={(e) => onChangeLevelPathway(learner.level, e.target.value as Pathway)}
                className="min-h-[40px] bg-white border border-slate-200 rounded-lg px-2.5 text-xs font-medium text-slate-900"
              >
                {pathwaysForLevel(learner.level).map((pw) => (
                  <option key={pw} value={pw}>
                    {pw}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Strand topic counts (NO average percentage bars) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {strandSummary.map((s) => (
              <div key={s.strand} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <p className="text-sm font-semibold text-slate-900">{s.strand}</p>
                <p className="text-xs text-slate-600 font-mono tabular-nums">
                  {s.observed} of {s.total} explored
                </p>
                <p className="text-xs text-[#0F766E]">
                  {s.demonstrated > 0
                    ? `${s.demonstrated} demonstrated independently`
                    : s.observed > 0
                    ? 'Practising steadily'
                    : 'Not explored yet'}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {CURRICULUM_OBJECTIVES.filter(
              (o) => (o.level === learner.level && o.pathway === learner.pathway) || learner.progress[o.id],
            ).map((obj) => {
              const p = learner.progress[obj.id];
              const state = p?.status ?? 'not_assessed';
              const friendly = studentFacingStateLabel(state);
              const isDemo = state === 'demonstrated_independently';

              return (
                <div
                  key={obj.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="space-y-1">
                    <p className="font-medium text-slate-900">{obj.title}</p>
                    <p className="text-xs text-slate-500">
                      {obj.level} {obj.pathway} · {obj.strand}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        isDemo ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {isDemo && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      {friendly}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOverlay({ kind: 'lesson', objective: obj })}
                      className="min-h-[40px] px-3.5 text-xs font-semibold text-slate-800 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap"
                    >
                      {p && p.attempts > 0 ? 'Revisit' : 'Start'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STU-02/03: CURRICULUM EXPLORER P1–P6 */}
      {subView === 'explore' && (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-slate-900">P1–P6 Mathematics Topics</h2>
            <p className="text-sm text-slate-600">
              Includes Standard and Foundation pathways for P5 and P6. Simulated demo content — not MOE-approved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
              {LEVEL_OPTIONS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setBrowseLevel(lvl);
                    setBrowsePathway(pathwaysForLevel(lvl)[0]);
                  }}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    browseLevel === lvl ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            {pathwaysForLevel(browseLevel).length > 1 && (
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                {pathwaysForLevel(browseLevel).map((pw) => (
                  <button
                    key={pw}
                    type="button"
                    onClick={() => setBrowsePathway(pw)}
                    className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      browsePathway === pw ? 'bg-[#0F766E] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {pw}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {browseObjectives.map((obj) => (
              <div
                key={obj.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <p className="text-xs text-slate-500">
                    {obj.strand} · {obj.level} {obj.pathway}
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900">{obj.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{obj.summary}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 font-mono tabular-nums">
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    ~{obj.estimatedMinutes} min
                  </span>
                  <button
                    type="button"
                    onClick={() => setOverlay({ kind: 'lesson', objective: obj })}
                    className="min-h-[44px] px-4 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Open topic
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
