import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Map,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import studentHeroLearningImg from '../assets/images/student_hero_learning_1798366513324.jpg';
import studentJourneyMapImg from '../assets/images/student_journey_map_1798366514547.jpg';
import {
  CURRICULUM_OBJECTIVES,
  LEVEL_OPTIONS,
  getObjectiveById,
  getObjectivesForLearner,
  pathwaysForLevel,
} from '../data/curriculum';
import {
  runRecommendationPipelineAsync,
  selectNextObjective,
  studentFacingStateLabel,
  summarizeStrandEvidence,
} from '../lib/adaptiveEngine';
import {
  defaultQuestionRepository,
  type QuestionRepository,
} from '../lib/questionRepository';
import type {
  AIProvenanceRecord,
  AdaptiveConfig,
  ConsentRecord,
  GradeLevel,
  LearningObjective,
  LearningSession,
  MathStrand,
  Pathway,
  PracticeItem,
  SyntheticLearner,
} from '../types/domain';
import type { StudentDeliveredQuestion } from '../types/questionBank';
import { DiagnosticFlow } from './DiagnosticFlow';
import { GuardianOnboarding } from './GuardianOnboarding';
import { LessonPlayer, type LessonAttemptPayload } from './LessonPlayer';
import {
  EmptyState,
  IllustrationFrame,
  MetaLine,
  NoticeBanner,
  ProgressBar,
  STRAND_THEME,
  SegmentedTabs,
  StatusLabel,
  StrandTag,
  SurfaceCard,
  WorkspaceButton,
  getStrandTheme,
} from './ui/DesignSystem';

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
  repository?: QuestionRepository;
  onRecordAttempt: (payload: LessonAttemptPayload) => void;
  onRecordDiagnostic: (payload: {
    objective: LearningObjective;
    item: PracticeItem;
    deliveredQuestion?: StudentDeliveredQuestion;
    evaluatorVersion?: string;
    deliveredAt?: string;
    retries?: number;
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

const HERO_ILLUSTRATION = studentHeroLearningImg;
const JOURNEY_ILLUSTRATION = studentJourneyMapImg;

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
  repository = defaultQuestionRepository,
  onRecordAttempt,
  onRecordDiagnostic,
  onLogProvenance,
}) => {
  const [subView, setSubView] = useState<SubView>('home');
  const [overlay, setOverlay] = useState<ActiveOverlay>({ kind: 'none' });
  const [browseLevel, setBrowseLevel] = useState<GradeLevel>(learner.level);
  const [browsePathway, setBrowsePathway] = useState<Pathway>(learner.pathway);
  const [browseStrand, setBrowseStrand] = useState<MathStrand | 'all'>('all');
  const [managedP6, setManagedP6] = useState(import.meta.env?.VITE_APP_ENV === 'production');
  const [releasedP6, setReleasedP6] = useState<LearningObjective[]>([]);
  useEffect(() => {
    let active = true;
    void fetch('/api/p6-review/published-objectives').then(async (response) => {
      if (!response.ok) return;
      const data = await response.json() as { managed: boolean; objectives: LearningObjective[] };
      if (active && Array.isArray(data.objectives)) {
        setManagedP6(data.managed); setReleasedP6(data.objectives);
      }
    }).catch(() => { /* Production stays closed until the release service responds. */ });
    return () => { active = false; };
  }, []);
  const visibleObjectives = useMemo(() => managedP6
    ? [...CURRICULUM_OBJECTIVES.filter((o) => o.level !== 'P6'), ...releasedP6]
    : CURRICULUM_OBJECTIVES, [managedP6, releasedP6]);
  const [browseQuery, setBrowseQuery] = useState('');

  const exposedQuestionIds = useMemo(
    () =>
      learner.attempts
        .map((a) => a.questionId ?? a.itemId)
        .filter((id): id is string => Boolean(id)),
    [learner.attempts],
  );
  const recentVariantFamilies = useMemo(
    () =>
      learner.attempts
        .slice(0, 8)
        .map((a) => a.variantFamilyId)
        .filter((id): id is string => Boolean(id)),
    [learner.attempts],
  );

  const syncRecommendation = useMemo(
    () =>
      selectNextObjective(
        learner.level,
        learner.pathway,
        learner.progress,
        adaptiveConfig,
        learner.priorityStrand,
        {
          exposedQuestionIds,
          recentVariantFamilies,
          repository,
        },
      ),
    [
      learner.level,
      learner.pathway,
      learner.progress,
      adaptiveConfig,
      learner.priorityStrand,
      exposedQuestionIds,
      recentVariantFamilies,
      repository,
    ],
  );

  const [rawRecommendation, setRecommendation] = useState(syncRecommendation);

  useEffect(() => {
    setRecommendation(syncRecommendation);
    let active = true;
    void runRecommendationPipelineAsync(
      {
        grade: learner.level,
        pathway: learner.pathway,
        priorityStrand: learner.priorityStrand,
        exposedQuestionIds,
        recentVariantFamilies,
        repository,
      },
      learner.progress,
      adaptiveConfig,
    ).then((nextRec) => {
      if (active) setRecommendation(nextRec);
    });
    return () => {
      active = false;
    };
  }, [
    syncRecommendation,
    learner.level,
    learner.pathway,
    learner.priorityStrand,
    learner.progress,
    adaptiveConfig,
    exposedQuestionIds,
    recentVariantFamilies,
    repository,
  ]);

  const activeLevelObjectives = useMemo(
    () => visibleObjectives.filter((o) => o.level === learner.level && o.pathway === learner.pathway),
    [visibleObjectives, learner.level, learner.pathway],
  );

  const browseObjectives = useMemo(
    () => visibleObjectives.filter((o) => o.level === browseLevel && o.pathway === browsePathway),
    [visibleObjectives, browseLevel, browsePathway],
  );

  const managedObjective = managedP6 && learner.level === 'P6'
    ? activeLevelObjectives.find((o) => o.id === rawRecommendation.objective.id) ?? activeLevelObjectives[0]
    : undefined;
  const recommendation = managedObjective ? {
    ...rawRecommendation, objective: managedObjective, selectedQuestion: undefined, selectedTask: undefined,
    studentHeadline: 'Explore ' + managedObjective.title,
    studentRationale: 'This topic is available for your learning pathway.',
  } : rawRecommendation;
  const availableBrowseStrands = useMemo(() => {
    const set = new Set<MathStrand>();
    browseObjectives.forEach((o) => set.add(o.strand));
    return Array.from(set);
  }, [browseObjectives]);

  const filteredBrowseObjectives = useMemo(() => {
    const q = browseQuery.trim().toLowerCase();
    return browseObjectives.filter((o) => {
      if (browseStrand !== 'all' && o.strand !== browseStrand) return false;
      if (!q) return true;
      return (
        o.title.toLowerCase().includes(q) ||
        o.summary.toLowerCase().includes(q) ||
        o.strand.toLowerCase().includes(q) ||
        o.topic.toLowerCase().includes(q)
      );
    });
  }, [browseObjectives, browseStrand, browseQuery]);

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

  if (managedP6 && overlay.kind === 'lesson' && overlay.objective.level === 'P6' &&
      !releasedP6.some((o) => o.id === overlay.objective.id)) {
    return <div role="status">This lesson is no longer available. <button onClick={() => setOverlay({ kind: 'none' })}>Return to topics</button></div>;
  }
  if (managedP6 && learner.level === 'P6' && activeLevelObjectives.length === 0 && overlay.kind === 'none') {
    return <div role="status" className="rounded-xl border bg-white p-5">P6 lessons are awaiting administrator release. Please check again later.</div>;
  }
  const recTheme = getStrandTheme(recommendation.objective.strand);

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
        priorAttempts={learner.attempts}
        repository={repository}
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
        priorAttempts={learner.attempts}
        repository={repository}
        initialQuestion={
          overlay.objective.id === recommendation.objective.id
            ? recommendation.selectedQuestion
            : undefined
        }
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
    const obj = sess.objectiveId ? visibleObjectives.find((o) => o.id === sess.objectiveId) : undefined;
    if (obj) {
      setOverlay({ kind: 'lesson', objective: obj, paused: sess });
    }
  };

  return (
    <div className="space-y-7">
      {/* Friendly Student Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedTabs<SubView>
          ariaLabel="Student workspace views"
          accent="sky"
          activeId={subView}
          onChange={setSubView}
          tabs={[
            { id: 'home', label: 'Home', icon: Sparkles },
            { id: 'journey', label: 'My Journey', icon: Map },
            { id: 'explore', label: 'Browse Topics', icon: Compass },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <WorkspaceButton
            variant="secondary"
            size="sm"
            onClick={() => setOverlay({ kind: 'onboarding' })}
          >
            <ShieldCheck className="h-4 w-4 text-[#0A6355]" aria-hidden="true" />
            <span>Learner setup</span>
          </WorkspaceButton>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4B5B70]">
            <span className="hidden lg:inline">Demo learner</span>
            <select
              value={learner.profileId}
              onChange={(e) => onSelectLearner(e.target.value)}
              className="min-h-[38px] rounded-xl border border-[#D8D1C2] bg-white px-3 text-xs font-semibold text-[#182230] shadow-xs cursor-pointer"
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

      {/* STU-01: JOYFUL, CALM STUDENT HOME */}
      {subView === 'home' && (
        <div className="space-y-7">
          {learner.contextStatus === 'provisional_unconfirmed' && (
            <NoticeBanner tone="turquoise">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  Your level ({learner.level} {learner.pathway}) is provisional until a guardian confirms it.
                </span>
                <WorkspaceButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setOverlay({ kind: 'onboarding' })}
                >
                  Confirm context
                </WorkspaceButton>
              </div>
            </NoticeBanner>
          )}

          {latestPaused && (
            <SurfaceCard tone="peach" padding="md" className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF887D]/30 text-[#7D241C]">
                  <Play className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#824016]">Pick up right where you left off</p>
                  <p className="text-base font-bold text-[#182230] truncate">
                    {latestPaused.sessionType === 'diagnostic'
                      ? 'Getting-started questions'
                      : visibleObjectives.find((o) => o.id === latestPaused.objectiveId)?.title ?? 'Paused lesson'}
                  </p>
                </div>
              </div>
              <WorkspaceButton variant="coral" onClick={() => handleResumePaused(latestPaused)}>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Continue</span>
              </WorkspaceButton>
            </SurfaceCard>
          )}

          {/* Dominant Recommended Activity Hero Card + Bright Editorial Illustration */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-[#E8F6FE] via-white to-[#E4FAF5] border border-[#BFE3FB] p-6 sm:p-8 shadow-hero flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold">
                  <span className="text-[#0B5582]">
                    Ready when you are, {learner.alias}
                  </span>
                  <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                  <span className="text-[#0A6355]">
                    {learner.level} {learner.pathway}
                  </span>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#182230] leading-tight">
                  {recommendation.studentHeadline}
                </h1>
                <p className="text-sm sm:text-[15px] text-[#4B5B70] leading-relaxed max-w-xl">
                  {recommendation.studentRationale}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                  <StrandTag strand={recommendation.objective.strand} />
                  <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                  <MetaLine
                    items={[
                      recommendation.studentPurposeLabel,
                      recommendation.estimatedMinutes > 0 && `About ${recommendation.estimatedMinutes} min`,
                    ]}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#D6EBF8]">
                <WorkspaceButton
                  variant="sky"
                  size="lg"
                  onClick={() => setOverlay({ kind: 'lesson', objective: recommendation.objective })}
                >
                  <span>Start activity</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </WorkspaceButton>

                {!learner.hasCompletedInitialSampling && (
                  <WorkspaceButton
                    variant="secondary"
                    size="lg"
                    onClick={() => setOverlay({ kind: 'diagnostic' })}
                  >
                    <Sparkles className="h-4 w-4 text-[#0A6355]" aria-hidden="true" />
                    <span>Try warm-up questions</span>
                  </WorkspaceButton>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <IllustrationFrame
                src={HERO_ILLUSTRATION}
                alt="Sunlit learning desk with colourful wooden geometric blocks, fraction tiles, sketchbook, ruler, and houseplant"
                aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[220px]"
                className="border border-[#EAE4D8] shadow-card rounded-3xl"
                fallbackTone="sky"
              />
            </div>
          </section>

          {/* Calm Non-Numerical Milestone Strip (Zero % scores, zero rankings) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SurfaceCard tone="sky" padding="md" className="flex flex-col justify-between gap-2">
              <p className="text-xs font-semibold text-[#0B5582]">Topics explored</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#182230]">
                {topicsExplored}{' '}
                <span className="text-sm font-medium text-[#4B5B70]">of {activeLevelObjectives.length}</span>
              </p>
              <ProgressBar
                value={topicsExplored}
                max={activeLevelObjectives.length}
                label="Topics explored"
                barColorClass="bg-[#55B9F5]"
                trackColorClass="bg-white/80"
              />
            </SurfaceCard>

            <SurfaceCard tone="fresh" padding="md" className="flex flex-col justify-between gap-2">
              <p className="text-xs font-semibold text-[#1B6435]">Demonstrated independently</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#182230]">
                {topicsDemonstrated}
              </p>
              <p className="text-xs text-[#1B6435] font-medium">
                Without needing step-by-step hints
              </p>
            </SurfaceCard>

            <SurfaceCard tone="sunny" padding="md" className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#7A4F00]">Optional check-in</p>
                <p className="text-base font-bold text-[#182230]">
                  {learner.hasCompletedInitialSampling ? 'Completed' : 'No score · Low pressure'}
                </p>
                <p className="text-xs text-[#7A4F00]">Helps pick a friendly place to start</p>
              </div>
              <WorkspaceButton
                variant="sunny"
                size="sm"
                onClick={() => setOverlay({ kind: 'diagnostic' })}
              >
                {learner.hasCompletedInitialSampling ? 'Try again' : 'Start'}
              </WorkspaceButton>
            </SurfaceCard>
          </section>

          {/* Pathway Topics Grid — colour-coded by strand */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#182230]">
                  Your {learner.level} {learner.pathway} topics
                </h2>
                <p className="text-sm text-[#4B5B70] mt-0.5">
                  Each colour groups a maths idea so it is easy to spot as you learn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubView('explore')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B5582] hover:underline cursor-pointer"
              >
                <span>Browse all P1–P6 topics</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeLevelObjectives.map((obj) => {
                const p = learner.progress[obj.id];
                const state = p?.status ?? 'not_assessed';
                const friendlyLabel = studentFacingStateLabel(state);
                const theme = getStrandTheme(obj.strand);
                const StrandIcon = theme.icon;
                const isDemo = state === 'demonstrated_independently';
                const isRecommended = obj.id === recommendation.objective.id;
                const actionText =
                  state === 'demonstrated_independently' ||
                  state === 'retention_check_due' ||
                  state === 'refresh_needed'
                    ? 'Revisit'
                    : p && p.attempts > 0
                      ? 'Continue'
                      : 'Open';

                return (
                  <div
                    key={obj.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-shadow shadow-card hover:shadow-card-hover ${
                      isRecommended
                        ? `${theme.surfaceClass} ${theme.borderClass}`
                        : 'bg-white border-[#EAE4D8]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${theme.iconBgClass}`}
                      >
                        <StrandIcon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className={`font-semibold ${theme.inkClass}`}>{obj.strand}</span>
                          {isRecommended && (
                            <>
                              <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                              <span className="font-semibold text-[#0B5582]">Suggested next</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-[#182230] leading-snug">{obj.title}</h3>
                        <p className="text-sm text-[#4B5B70] leading-relaxed">{obj.summary}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFEAE0]">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <StatusLabel
                          tone={isDemo ? 'fresh' : p && p.attempts > 0 ? 'sky' : 'neutral'}
                          icon={isDemo ? 'check' : p && p.attempts > 0 ? 'clock' : 'circle'}
                          label={friendlyLabel}
                        />
                        <span aria-hidden="true" className="text-[#94A3B8] text-xs">·</span>
                        <span className="text-xs font-mono tabular-nums text-[#64748B]">
                          ~{obj.estimatedMinutes} min
                        </span>
                      </div>
                      <WorkspaceButton
                        variant={isRecommended ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setOverlay({ kind: 'lesson', objective: obj })}
                      >
                        {actionText}
                      </WorkspaceButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* STU-10: JOYFUL LEARNING JOURNEY (Zero raw states, zero confidence, zero %) */}
      {subView === 'journey' && (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-3xl border border-[#EAE4D8] bg-white shadow-card">
            <IllustrationFrame
              src={JOURNEY_ILLUSTRATION}
              alt="Winding pastel stepping-stone pathway across sunlit hills with geometric arches and a gliding paper airplane"
              aspectClass="aspect-[21/7] min-h-[150px] max-h-[240px]"
              className="rounded-none"
              fallbackTone="sky"
            />
            <div className="p-5 sm:p-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="space-y-1 max-w-2xl">
                <h2 className="font-display text-2xl font-bold text-[#182230]">My Learning Journey</h2>
                <p className="text-sm text-[#4B5B70] leading-relaxed">
                  See what you have explored, what you are practising, and what you can revisit anytime. There are no grades or rankings here.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <label className="flex items-center gap-1.5 font-medium text-[#4B5B70]">
                  <span>Level</span>
                  <select
                    value={learner.level}
                    onChange={(e) => {
                      const nextLevel = e.target.value as GradeLevel;
                      const nextPathway = pathwaysForLevel(nextLevel)[0];
                      onChangeLevelPathway(nextLevel, nextPathway);
                    }}
                    className="min-h-[40px] bg-white border border-[#D8D1C2] rounded-xl px-2.5 text-xs font-semibold text-[#182230] cursor-pointer"
                  >
                    {LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 font-medium text-[#4B5B70]">
                  <span>Pathway</span>
                  <select
                    value={learner.pathway}
                    onChange={(e) => onChangeLevelPathway(learner.level, e.target.value as Pathway)}
                    className="min-h-[40px] bg-white border border-[#D8D1C2] rounded-xl px-2.5 text-xs font-semibold text-[#182230] cursor-pointer"
                  >
                    {pathwaysForLevel(learner.level).map((pw) => (
                      <option key={pw} value={pw}>
                        {pw}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>

          {/* Strand milestone cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {strandSummary.map((s) => {
              const theme = getStrandTheme(s.strand);
              const Icon = theme.icon;
              return (
                <div
                  key={s.strand}
                  className={`rounded-2xl border p-5 space-y-3 ${theme.softBgClass} ${theme.borderClass}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white/80 ${theme.inkClass}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="text-sm font-bold text-[#182230]">{s.strand}</p>
                  </div>
                  <p className="text-sm font-mono tabular-nums font-bold text-[#182230]">
                    {s.observed} <span className="text-xs font-sans font-medium text-[#4B5B70]">of {s.total} explored</span>
                  </p>
                  <ProgressBar
                    value={s.observed}
                    max={s.total}
                    label={`${s.strand} topics explored`}
                    barColorClass={theme.barClass}
                    trackColorClass="bg-white/85"
                  />
                  <p className={`text-xs font-semibold ${theme.inkClass}`}>
                    {s.demonstrated > 0
                      ? `${s.demonstrated} demonstrated independently`
                      : s.observed > 0
                        ? 'Practising steadily'
                        : 'Ready whenever you want to explore'}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Connected topic journey list */}
          <SurfaceCard tone="white" padding="none" className="overflow-hidden divide-y divide-[#F0ECE3]">
            {visibleObjectives.filter(
              (o) => (o.level === learner.level && o.pathway === learner.pathway) || learner.progress[o.id],
            ).map((obj) => {
              const p = learner.progress[obj.id];
              const state = p?.status ?? 'not_assessed';
              const friendly = studentFacingStateLabel(state);
              const isDemo = state === 'demonstrated_independently';
              const theme = getStrandTheme(obj.strand);
              const Icon = theme.icon;

              return (
                <div
                  key={obj.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FFFCF6] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${theme.iconBgClass}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[#182230]">{obj.title}</p>
                      <MetaLine items={[`${obj.level} ${obj.pathway}`, obj.strand]} className="mt-0.5" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-12 sm:pl-0">
                    <StatusLabel
                      tone={isDemo ? 'fresh' : p && p.attempts > 0 ? 'sky' : 'neutral'}
                      icon={isDemo ? 'check' : p && p.attempts > 0 ? 'clock' : 'circle'}
                      label={friendly}
                    />
                    <WorkspaceButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setOverlay({ kind: 'lesson', objective: obj })}
                    >
                      {p && p.attempts > 0 ? 'Revisit' : 'Start'}
                    </WorkspaceButton>
                  </div>
                </div>
              );
            })}
          </SurfaceCard>
        </div>
      )}

      {/* STU-02/03: COLOURFUL CURRICULUM EXPLORER P1–P6 */}
      {subView === 'explore' && (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#182230]">P1–P6 Mathematics Topics</h2>
            <p className="text-sm text-[#4B5B70]">
              Explore every level, including Standard and Foundation pathways for P5 and P6. Simulated demo content — not MOE-approved.
            </p>
          </div>

          <SurfaceCard tone="white" padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Level Switcher */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto p-1 bg-[#F5F0E6] rounded-xl">
                {LEVEL_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setBrowseLevel(lvl);
                      setBrowsePathway(pathwaysForLevel(lvl)[0]);
                      setBrowseStrand('all');
                    }}
                    className={`min-h-[38px] px-3.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      browseLevel === lvl
                        ? 'bg-[#55B9F5] text-[#0E2438] shadow-xs'
                        : 'text-[#4B5B70] hover:text-[#182230]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              {/* Search box */}
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
                <input
                  type="search"
                  value={browseQuery}
                  onChange={(e) => setBrowseQuery(e.target.value)}
                  placeholder="Find a topic…"
                  aria-label="Search topics"
                  className="min-h-[40px] w-full rounded-xl border border-[#D8D1C2] bg-[#FFFCF6] pl-9 pr-8 text-sm text-[#182230] placeholder:text-[#64748B]"
                />
                {browseQuery && (
                  <button
                    type="button"
                    onClick={() => setBrowseQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#182230] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {pathwaysForLevel(browseLevel).length > 1 && (
                <div className="flex items-center gap-1 p-1 bg-[#E4FAF5] border border-[#B2EAE0] rounded-xl">
                  {pathwaysForLevel(browseLevel).map((pw) => (
                    <button
                      key={pw}
                      type="button"
                      onClick={() => {
                        setBrowsePathway(pw);
                        setBrowseStrand('all');
                      }}
                      className={`min-h-[34px] px-3 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        browsePathway === pw
                          ? 'bg-[#40CDB5] text-[#0C2924] shadow-xs'
                          : 'text-[#0A6355] hover:bg-white/60'
                      }`}
                    >
                      {pw}
                    </button>
                  ))}
                </div>
              )}

              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setBrowseStrand('all')}
                  className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    browseStrand === 'all'
                      ? 'bg-[#182230] text-white border-[#182230]'
                      : 'bg-white text-[#4B5B70] border-[#D8D1C2] hover:bg-[#F5F0E6]'
                  }`}
                >
                  All strands
                </button>
                {availableBrowseStrands.map((st) => {
                  const t = STRAND_THEME[st];
                  const active = browseStrand === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setBrowseStrand(st)}
                      className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? `${t.softBgClass} ${t.inkClass} ${t.borderClass} shadow-xs`
                          : 'bg-white text-[#4B5B70] border-[#D8D1C2] hover:bg-[#F5F0E6]'
                      }`}
                    >
                      {t.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </SurfaceCard>

          {filteredBrowseObjectives.length === 0 ? (
            <EmptyState
              title="No matching topics"
              description="Try clearing your search or choosing a different maths strand."
              action={
                <WorkspaceButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setBrowseQuery('');
                    setBrowseStrand('all');
                  }}
                >
                  Show all {browseLevel} topics
                </WorkspaceButton>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBrowseObjectives.map((obj) => {
                const theme = getStrandTheme(obj.strand);
                const Icon = theme.icon;
                return (
                  <div
                    key={obj.id}
                    className="bg-white border border-[#EAE4D8] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-card hover:shadow-card-hover transition-shadow"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${theme.iconBgClass}`}>
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="space-y-1.5 min-w-0">
                        <MetaLine items={[obj.strand, `${obj.level} ${obj.pathway}`]} />
                        <h3 className="text-lg font-bold text-[#182230] leading-snug">{obj.title}</h3>
                        <p className="text-sm text-[#4B5B70] leading-relaxed">{obj.summary}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#F0ECE3]">
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#64748B]">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        ~{obj.estimatedMinutes} min
                      </span>
                      <WorkspaceButton
                        variant="primary"
                        size="sm"
                        onClick={() => setOverlay({ kind: 'lesson', objective: obj })}
                      >
                        Open topic
                      </WorkspaceButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Subtle invisible reference to recTheme to keep imports crisp */}
          <span className="sr-only" aria-hidden="true">{recTheme.label}</span>
        </div>
      )}
    </div>
  );
};
