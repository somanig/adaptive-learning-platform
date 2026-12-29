import { P6ReviewWorkspace } from './P6ReviewWorkspace';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  GitBranch,
  Layers,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import reviewerStudioDeskImg from '../assets/images/reviewer_studio_desk_1798366513700.jpg';
import { CURRICULUM_OBJECTIVES } from '../data/curriculum';
import { OFFICIAL_SOURCE_REGISTRY } from '../data/governance';
import {
  ALLOWED_LIFECYCLE_TRANSITIONS,
  CONTENT_LIFECYCLE_LABELS,
  checkPrerequisiteCycles,
} from '../lib/curriculumValidation';
import {
  HUMAN_REVIEW_FLAGGED_QUESTION_IDS,
  isQuestionEligibleForStudentDelivery,
} from '../lib/questionBankPolicy';
import {
  SLP_DIMENSION_LABELS,
  type ContentLifecycleStatus,
  type ContentReviewRecord,
  type CustomDraftTask,
  type GradeLevel,
  type InteractionType,
} from '../types/domain';
import type { QuestionPurpose } from '../types/questionBank';
import { MathVisualStudio } from './MathVisualStudio';
import { CurriculumCompletenessDashboard } from './CurriculumCompletenessDashboard';
import { QuestionBankAdminPanel } from './QuestionBankAdminPanel';
import {
  EmptyState,
  IllustrationFrame,
  MetaLine,
  NoticeBanner,
  SegmentedTabs,
  StatusLabel,
  StrandTag,
  SurfaceCard,
  WorkspaceButton,
  WorkspaceHeader,
  getStrandTheme,
  type SemanticTone,
} from './ui/DesignSystem';

interface Props {
  reviews: ContentReviewRecord[];
  customDraftTasks: CustomDraftTask[];
  onSaveReview: (payload: {
    objectiveId: string;
    status: ContentLifecycleStatus;
    notes: string;
    misconceptionFlag: boolean;
    noMoeClaimVerified: boolean;
  }) => void;
  onCreateDraftTask: (task: CustomDraftTask) => void;
  getAuthToken: () => Promise<string | null>;
}

const FILTER_OPTIONS: ('all' | ContentLifecycleStatus)[] = [
  'all',
  'draft',
  'in_review',
  'validated',
  'changes_requested',
  'approved_published',
  'candidate',
  'unmapped',
  'superseded',
  'retired',
];

const LEVEL_FILTERS: ('all' | GradeLevel)[] = ['all', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

function lifecycleTone(status: ContentLifecycleStatus): {
  tone: SemanticTone;
  icon: 'check' | 'clock' | 'alert' | 'sparkle' | 'circle' | 'book';
} {
  switch (status) {
    case 'approved_published':
    case 'validated':
      return { tone: 'fresh', icon: 'check' };
    case 'in_review':
      return { tone: 'sky', icon: 'clock' };
    case 'changes_requested':
      return { tone: 'coral', icon: 'alert' };
    case 'draft':
    case 'candidate':
      return { tone: 'sunny', icon: 'sparkle' };
    case 'superseded':
    case 'retired':
      return { tone: 'neutral', icon: 'circle' };
    case 'unmapped':
    default:
      return { tone: 'lavender', icon: 'book' };
  }
}

function difficultyColor(val: number): string {
  if (val >= 4) return 'bg-[#FF887D]';
  if (val === 3) return 'bg-[#FFD45C]';
  if (val === 2) return 'bg-[#40CDB5]';
  return 'bg-[#55B9F5]';
}

export const ReviewerWorkspace: React.FC<Props> = ({
  reviews,
  customDraftTasks,
  onSaveReview,
  onCreateDraftTask,
  getAuthToken,
}) => {
  const [reviewerView, setReviewerView] = useState<'queue' | 'completeness' | 'question-bank' | 'p6-review'>('queue');
  const [filterStatus, setFilterStatus] = useState<'all' | ContentLifecycleStatus>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | GradeLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedObjectiveId, setSelectedObjectiveId] = useState(CURRICULUM_OBJECTIVES[0].id);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showAuthorForm, setShowAuthorForm] = useState(false);
  const [aiPurpose, setAiPurpose] = useState<QuestionPurpose>('guided_practice');
  const [aiDraft, setAiDraft] = useState<Record<string, unknown> | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [draftQueue, setDraftQueue] = useState<Array<Record<string, unknown>>>([]);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewQueueError, setReviewQueueError] = useState<string | null>(null);
  const [reviewQueueBusy, setReviewQueueBusy] = useState(false);
  const [generationJobs, setGenerationJobs] = useState<Array<Record<string, unknown>>>([]);
  const [generationCoverage, setGenerationCoverage] = useState<Array<{ objectiveId: string; purpose: string; difficultyLevel: number; existingDrafts: number; existingPublished: number; existingReserved: number; existingItems: number; targetDrafts: number }>>([]);
  const [generationDailyUsage, setGenerationDailyUsage] = useState<{ utcDate?: string; usedRequests?: number; remainingRequests?: number } | null>(null);
  const [generationBusy, setGenerationBusy] = useState(false);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);


  const cycleResult = useMemo(() => checkPrerequisiteCycles(CURRICULUM_OBJECTIVES), []);

  const reviewByObj = useMemo(() => {
    const map = new Map<string, ContentReviewRecord>();
    for (const r of reviews) map.set(r.objectiveId, r);
    return map;
  }, [reviews]);

  const filteredObjectives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CURRICULUM_OBJECTIVES.filter((o) => {
      const st = reviewByObj.get(o.id)?.status ?? o.initialReviewStatus;
      if (filterStatus !== 'all' && st !== filterStatus) return false;
      if (levelFilter !== 'all' && o.level !== levelFilter) return false;
      if (q) {
        const hay = `${o.code} ${o.title} ${o.topic} ${o.subtopic} ${o.strand} ${o.level} ${o.pathway}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [filterStatus, levelFilter, searchQuery, reviewByObj]);

  const selectedObj =
    CURRICULUM_OBJECTIVES.find((o) => o.id === selectedObjectiveId) ?? CURRICULUM_OBJECTIVES[0];
  const currentReview = reviewByObj.get(selectedObj.id);
  const currentStatus: ContentLifecycleStatus =
    currentReview?.status ?? selectedObj.initialReviewStatus;
  const allowedNext = useMemo(() => {
    const list = ALLOWED_LIFECYCLE_TRANSITIONS[currentStatus] ?? [];
    return Array.from(new Set<ContentLifecycleStatus>([currentStatus, ...list]));
  }, [currentStatus]);

  const [draftStatus, setDraftStatus] = useState<ContentLifecycleStatus>(currentStatus);
  const [draftNotes, setDraftNotes] = useState(currentReview?.notes ?? '');
  const [misconceptionFlag, setMisconceptionFlag] = useState(
    currentReview?.misconceptionFlag ?? false,
  );
  const [noMoeClaimVerified, setNoMoeClaimVerified] = useState(
    currentReview?.noMoeClaimVerified ?? true,
  );

  // Authoring state (always creates status: 'draft')
  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newType, setNewType] = useState<InteractionType>('numeric_input');
  const [newAnswer, setNewAnswer] = useState('');
  const [newL0, setNewL0] = useState('');
  const [newL1, setNewL1] = useState('');
  const [newL2, setNewL2] = useState('');
  const [authorNotice, setAuthorNotice] = useState(false);

  const selectItem = (id: string) => {
    setSelectedObjectiveId(id);
    const rev = reviewByObj.get(id);
    const obj = CURRICULUM_OBJECTIVES.find((o) => o.id === id);
    setDraftStatus(rev?.status ?? obj?.initialReviewStatus ?? 'draft');
    setDraftNotes(rev?.notes ?? '');
    setMisconceptionFlag(rev?.misconceptionFlag ?? false);
    setNoMoeClaimVerified(rev?.noMoeClaimVerified ?? true);
    setSavedNotice(false);
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveReview({
      objectiveId: selectedObj.id,
      status: draftStatus,
      notes: draftNotes,
      misconceptionFlag,
      noMoeClaimVerified,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleCreateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newPrompt.trim() || !newAnswer.trim()) return;
    onCreateDraftTask({
      id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      objectiveId: selectedObj.id,
      title: newTitle.trim(),
      prompt: newPrompt.trim(),
      interactionType: newType,
      canonicalAnswer: newAnswer.trim(),
      hintL0: newL0.trim() || 'Read the question carefully and note the numbers you need.',
      hintL1: newL1.trim() || 'Recall the visual model for this objective.',
      hintL2: newL2.trim() || 'Write the first step using a blank box for the unknown.',
      status: 'draft',
      authorId: 'demo_reviewer',
      createdAt: new Date().toISOString(),
    });
    setNewTitle('');
    setNewPrompt('');
    setNewAnswer('');
    setNewL0('');
    setNewL1('');
    setNewL2('');
    setAuthorNotice(true);
    setTimeout(() => setAuthorNotice(false), 3000);
  };


  const handleGenerateAiDraft = async () => {
    setAiBusy(true);
    setAiError(null);
    setAiDraft(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sign in with a verified reviewer account to generate drafts.');
      const response = await fetch('/api/question-bank/draft/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ objectiveId: selectedObj.id, purpose: aiPurpose }),
      });
      const body = (await response.json()) as {
        draft?: Record<string, unknown>;
        draftId?: string | null;
        reviewStatus?: string;
        persistence?: string;
        qualityReport?: Record<string, unknown>;
        error?: { message?: string };
      };
      if (!response.ok || !body.draft) {
        throw new Error(body.error?.message ?? `Draft generation failed (HTTP ${response.status}).`);
      }
      setAiDraft({ ...body.draft, __draftId: body.draftId ?? null, __reviewStatus: body.reviewStatus ?? 'not_persisted', __persistence: body.persistence ?? 'unavailable', __qualityReport: body.qualityReport ?? null });
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Unable to generate a draft.');
    } finally {
      setAiBusy(false);
    }
  };


  const handleLoadDraftQueue = async () => {
    setReviewQueueBusy(true);
    setReviewQueueError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sign in with a verified reviewer account to access the draft queue.');
      const response = await fetch('/api/question-bank/drafts?status=pending_review', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json() as { items?: Array<Record<string, unknown>>; error?: { message?: string } };
      if (!response.ok) throw new Error(body.error?.message ?? `Unable to load queue (HTTP ${response.status}).`);
      setDraftQueue(body.items ?? []);
    } catch (error) {
      setReviewQueueError(error instanceof Error ? error.message : 'Unable to load reviewer queue.');
    } finally {
      setReviewQueueBusy(false);
    }
  };


  const handleLoadGenerationJobs = async () => {
    setGenerationBusy(true);
    setReviewQueueError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sign in with a verified reviewer account.');
      const response = await fetch('/api/question-bank/generation-jobs', {
        headers: { Authorization: 'Bearer ' + token },
      });
      const body = await response.json() as { items?: Array<Record<string, unknown>>; dailyUsage?: { utcDate?: string; usedRequests?: number; remainingRequests?: number }; error?: { message?: string } };
      if (!response.ok) throw new Error(body.error?.message ?? 'Unable to load generation jobs.');
      setGenerationJobs(body.items ?? []);
      setGenerationDailyUsage(body.dailyUsage ?? null);
    } catch (error) {
      setReviewQueueError(error instanceof Error ? error.message : 'Unable to load generation jobs.');
    } finally {
      setGenerationBusy(false);
    }
  };

  const handlePlanGenerationBatch = async () => {
    setGenerationBusy(true);
    setGenerationNotice(null);
    setReviewQueueError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sign in with a verified reviewer account.');
      const response = await fetch('/api/question-bank/generation-jobs/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ maxItems: 50, targetPerObjectivePurpose: 1 }),
      });
      const body = await response.json() as {
        jobId?: string | null;
        plan?: { tasks?: unknown[]; coverage?: Array<{ objectiveId: string; purpose: string; difficultyLevel: number; existingDrafts: number; existingPublished: number; existingReserved: number; existingItems: number; targetDrafts: number }> };
        error?: { message?: string };
      };
      if (!response.ok) throw new Error(body.error?.message ?? 'Unable to plan a generation batch.');
      const count = body.plan?.tasks?.length ?? 0;
      setGenerationCoverage(body.plan?.coverage ?? []);
      setGenerationNotice(count > 0 ? 'Queued ' + count + ' draft-generation tasks.' : 'No coverage gaps found within the current daily limit.');
      await handleLoadGenerationJobs();
    } catch (error) {
      setReviewQueueError(error instanceof Error ? error.message : 'Unable to plan a generation batch.');
    } finally {
      setGenerationBusy(false);
    }
  };

  const handleRunGenerationJob = async (jobId: string) => {
    setGenerationBusy(true);
    setReviewQueueError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sign in with a verified reviewer account.');
      // Each server call is limited to five items; at most ten bounded chunks per click.
      for (let chunk = 0; chunk < 10; chunk += 1) {
        const response = await fetch('/api/question-bank/generation-jobs/' + encodeURIComponent(jobId) + '/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ maxItems: 5 }),
        });
        const body = await response.json() as { job?: Record<string, unknown>; error?: { message?: string } };
        if (!response.ok) throw new Error(body.error?.message ?? 'Batch processing failed.');
        const status = String(body.job?.status ?? '');
        if (['completed', 'completed_with_errors', 'failed', 'cancelled'].includes(status) || !body.job) break;
      }
      await handleLoadGenerationJobs();
      await handleLoadDraftQueue();
    } catch (error) {
      setReviewQueueError(error instanceof Error ? error.message : 'Unable to process generation job.');
    } finally {
      setGenerationBusy(false);
    }
  };

  const handleDraftReview = async (draftId: string, decision: 'approve' | 'request_changes' | 'reject') => {
    setReviewQueueBusy(true);
    setReviewQueueError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sign in with a verified reviewer account.');
      const response = await fetch(`/api/question-bank/drafts/${encodeURIComponent(draftId)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision, notes: reviewNotes }),
      });
      const body = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(body.error?.message ?? `Review action failed (HTTP ${response.status}).`);
      setReviewNotes('');
      await handleLoadDraftQueue();
    } catch (error) {
      setReviewQueueError(error instanceof Error ? error.message : 'Unable to save review decision.');
    } finally {
      setReviewQueueBusy(false);
    }
  };

  const objDrafts = customDraftTasks.filter((t) => t.objectiveId === selectedObj.id);
  const sampleItem = selectedObj.guidedItems[0];
  const sampleTaskMeta = selectedObj.sampleTaskMeta ?? {
    taskVersionId: sampleItem?.taskVersionId ?? 'n/a',
    variantFamilyId: sampleItem?.variantFamilyId ?? 'n/a',
    evaluatorVersion: sampleItem?.evaluator.evaluatorVersion ?? 'n/a',
  };
  const selectedStatusMeta = lifecycleTone(currentStatus);

  return (
    <div className="space-y-6 animate-soft-rise">
      {/* Studio Banner */}
      <SurfaceCard tone="lilac" padding="lg">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
          <div className="lg:col-span-8 space-y-3">
            <WorkspaceHeader
              kicker="Content reviewer studio · 9-stage lifecycle · Author ≠ approver"
              kickerIcon={<ClipboardCheck className="h-4 w-4 text-[#46329B]" aria-hidden="true" />}
              title="Curriculum Review & Authoring"
              description="Inspect official Oct 2025 syllabus mappings, visual models, difficulty vectors, and misconception notes—or track coverage across all 92 topics."
            />
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/85 px-3 py-1.5 border border-[#D4C7FA]">
                <GitBranch className="h-4 w-4 text-[#46329B]" aria-hidden="true" />
                {cycleResult.hasCycle ? (
                  <StatusLabel
                    tone="coral"
                    icon="alert"
                    label={`Cycle detected: ${cycleResult.cyclePath.join(' → ')}`}
                  />
                ) : (
                  <StatusLabel
                    tone="fresh"
                    icon="check"
                    label={`Prerequisite DAG valid (${cycleResult.edges.length} edges, 0 cycles)`}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4">
            <IllustrationFrame
              src={reviewerStudioDeskImg}
              alt="Organised desk with colour-coded curriculum index tabs, magnifying glass, 3D geometry models, and notebook"
              aspectClass="aspect-[4/3]"
              fallbackTone="lilac"
              className="border border-[#D4C7FA] shadow-card"
            />
          </div>
        </div>
      </SurfaceCard>

      {/* Sub-view Switcher */}
      <SegmentedTabs
        ariaLabel="Reviewer workspace views"
        accent="lavender"
        activeId={reviewerView}
        onChange={setReviewerView}
        tabs={[
          {
            id: 'queue',
            label: 'Review queue',
            icon: ClipboardCheck,
            count: CURRICULUM_OBJECTIVES.length,
          },
          {
            id: 'completeness',
            label: 'Oct 2025 Syllabus & Completeness',
            icon: BookOpen,
            count: 92,
          },
          { id: 'p6-review', label: 'P6 collaborative review', icon: ClipboardCheck, count: undefined },
          {
            id: 'question-bank',
            label: 'Question bank admin',
            icon: Layers,
            count: undefined,
          },
        ]}
      />

      {reviewerView === 'p6-review' ? <P6ReviewWorkspace getAuthToken={getAuthToken} /> : reviewerView === 'completeness' ? (
        <CurriculumCompletenessDashboard
          reviews={reviews}
          onInspectObjective={(id) => {
            selectItem(id);
            setReviewerView('queue');
          }}
        />
      ) : reviewerView === 'question-bank' ? (
        <QuestionBankAdminPanel getAuthToken={getAuthToken} />
      ) : (
        <>
          {/* Search + Level & Status Filters */}
          <SurfaceCard tone="white" padding="sm" className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="relative md:col-span-6">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search objective code, title, topic, or strand..."
                  aria-label="Search curriculum objectives"
                  className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-[#FFFCF6] pl-10 pr-9 text-sm text-[#182230]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#64748B] hover:bg-[#EFEAE0] hover:text-[#182230]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <label className="md:col-span-3 flex items-center gap-2 text-xs font-semibold text-[#4B5B70]">
                <span className="shrink-0">Level</span>
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value as 'all' | GradeLevel)}
                  className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm font-medium text-[#182230]"
                >
                  {LEVEL_FILTERS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv === 'all' ? 'All P1–P6' : lv}
                    </option>
                  ))}
                </select>
              </label>

              <label className="md:col-span-3 flex items-center gap-2 text-xs font-semibold text-[#4B5B70]">
                <span className="shrink-0">Stage</span>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as 'all' | ContentLifecycleStatus)}
                  className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm font-medium text-[#182230]"
                >
                  {FILTER_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st === 'all' ? 'All lifecycle stages' : CONTENT_LIFECYCLE_LABELS[st]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </SurfaceCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            {/* Queue list */}
            <div className="lg:col-span-4 space-y-5">
              <SurfaceCard tone="white" padding="none" className="overflow-hidden">
                <div className="px-4 py-3 border-b border-[#EFEAE0] flex items-center justify-between bg-[#F6F3FF]">
                  <span className="text-xs font-bold text-[#46329B]">
                    Objectives ({filteredObjectives.length})
                  </span>
                  {(searchQuery || levelFilter !== 'all' || filterStatus !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setLevelFilter('all');
                        setFilterStatus('all');
                      }}
                      className="text-xs font-semibold text-[#0B5582] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="divide-y divide-[#F2ECE0] max-h-[580px] overflow-y-auto">
                  {filteredObjectives.length === 0 ? (
                    <div className="p-5">
                      <EmptyState
                        tone="lilac"
                        title="No matching objectives"
                        description="Try clearing a filter or broadening your search term."
                      />
                    </div>
                  ) : (
                    filteredObjectives.map((obj) => {
                      const rev = reviewByObj.get(obj.id);
                      const st = rev?.status ?? obj.initialReviewStatus;
                      const active = obj.id === selectedObj.id;
                      const theme = getStrandTheme(obj.strand);
                      const stMeta = lifecycleTone(st);
                      return (
                        <button
                          key={obj.id}
                          type="button"
                          onClick={() => selectItem(obj.id)}
                          className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#EEE8FF] ring-1 ring-inset ring-[#C5B4FA]'
                              : 'hover:bg-[#FFFCF6]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${theme.barClass}`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <MetaLine items={[obj.code, `${obj.level} ${obj.pathway}`]} />
                              <p className="text-sm font-semibold text-[#182230] leading-snug">
                                {obj.title}
                              </p>
                              <StatusLabel
                                tone={stMeta.tone}
                                icon={stMeta.icon}
                                label={CONTENT_LIFECYCLE_LABELS[st]}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </SurfaceCard>

              {/* Official Source Registry */}
              <SurfaceCard tone="warm" padding="md" className="space-y-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#46329B]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#182230]">Official Source Registry</h3>
                </div>
                <p className="text-xs leading-relaxed text-[#4B5B70]">
                  Reference documents only. No synthetic lesson claims MOE approval or verified syllabus wording.
                </p>
                <div className="divide-y divide-[#EAE4D8]">
                  {OFFICIAL_SOURCE_REGISTRY.map((src) => (
                    <div key={src.sourceId} className="py-3 first:pt-1 last:pb-0 space-y-1 text-xs">
                      <p className="font-semibold text-[#182230]">{src.title}</p>
                      <MetaLine items={[src.versionLabel, src.status.replace(/_/g, ' ')]} />
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#0B5582] hover:underline pt-0.5"
                      >
                        Reference PDF <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </div>

            {/* Review Inspector */}
            <div className="lg:col-span-8 space-y-5">
              <SurfaceCard tone="white" padding="lg" className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StrandTag strand={selectedObj.strand} />
                      <MetaLine
                        items={[
                          `${selectedObj.code} v${selectedObj.version}`,
                          `${selectedObj.level} ${selectedObj.pathway}`,
                        ]}
                      />
                    </div>
                    <h2 className="text-xl font-bold text-[#182230] sm:text-2xl">
                      {selectedObj.title}
                    </h2>
                  </div>

                  <div className="rounded-xl bg-[#F6F3FF] border border-[#D4C7FA] px-3 py-1.5">
                    <StatusLabel
                      tone={selectedStatusMeta.tone}
                      icon={selectedStatusMeta.icon}
                      label={CONTENT_LIFECYCLE_LABELS[currentStatus]}
                    />
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#334155]">{selectedObj.summary}</p>

                {/* Oct 2025 Official Syllabus Provenance */}
                {selectedObj.officialSyllabusRef && (
                  <NoticeBanner
                    tone={
                      selectedObj.contentOrigin === 'legacy_demo_needs_remapping' ||
                      selectedObj.id === 'p4_angles_turns'
                        ? 'sunny'
                        : 'sky'
                    }
                    icon={
                      selectedObj.contentOrigin === 'legacy_demo_needs_remapping' ||
                      selectedObj.id === 'p4_angles_turns' ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )
                    }
                    title={`Oct 2025 Syllabus Ref: ${selectedObj.officialSyllabusRef}${selectedObj.officialPdfPage ? ` (PDF p. ${selectedObj.officialPdfPage})` : ''}`}
                  >
                    <p className="text-xs">
                      Origin: {selectedObj.contentOrigin?.replace(/_/g, ' ') ?? 'unspecified'} ·{' '}
                      {selectedObj.moeStrand} → {selectedObj.moeSubStrand}
                    </p>
                    {selectedObj.scopeNote && (
                      <p className="mt-1 text-xs leading-relaxed">{selectedObj.scopeNote}</p>
                    )}
                  </NoticeBanner>
                )}

                {/* Phase 1.1 Publication Safety & Human-Review Flags (Reviewer Only) */}
                {(() => {
                  const safetySummary = selectedObj.editorialSafetySummary ?? [];
                  const studentSafeCount = safetySummary.filter((q) =>
                    isQuestionEligibleForStudentDelivery(q),
                  ).length;
                  const quarantinedItems = safetySummary.filter(
                    (q) => q.quarantineStatus !== 'none',
                  );
                  const policyFlaggedItems = safetySummary.filter(
                    (q) =>
                      q.quarantineStatus === 'none' &&
                      (q.requiresHumanReview ||
                        HUMAN_REVIEW_FLAGGED_QUESTION_IDS.has(q.questionId)),
                  );
                  return (
                    <NoticeBanner
                      tone={
                        quarantinedItems.length > 0 || policyFlaggedItems.length > 0
                          ? 'sunny'
                          : studentSafeCount > 0
                            ? 'fresh'
                            : 'sky'
                      }
                      icon={
                        quarantinedItems.length > 0 || policyFlaggedItems.length > 0 ? (
                          <AlertTriangle className="h-4 w-4" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )
                      }
                      title={`Question Bank Safety Audit · ${studentSafeCount}/${safetySummary.length} student-safe published`}
                    >
                      <div className="space-y-1 text-xs">
                        {quarantinedItems.length > 0 && (
                          <p>
                            Quarantined from student delivery ({quarantinedItems.length}):{' '}
                            <span className="font-mono">
                              {quarantinedItems
                                .map((q) => `${q.questionId} (${q.quarantineStatus})`)
                                .join(', ')}
                            </span>
                          </p>
                        )}
                        {policyFlaggedItems.length > 0 && (
                          <p>
                            Published with human-review policy guard:{' '}
                            <span className="font-mono">
                              {policyFlaggedItems.map((q) => q.questionId).join(', ')}
                            </span>{' '}
                            — hint-assisted attempts are strictly demoted from independent mastery.
                          </p>
                        )}
                        {quarantinedItems.length === 0 && policyFlaggedItems.length === 0 && (
                          <p>
                            {studentSafeCount > 0
                              ? 'All published items pass L0–L3 hint safety and syllabus mapping checks.'
                              : 'Objective questions remain in editorial workflow and are not delivered to students.'}
                          </p>
                        )}
                      </div>
                    </NoticeBanner>
                  );
                })()}

                {/* 11-Level Curriculum Metadata Inspector */}
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 pt-4 border-t border-[#EFEAE0] text-xs">
                  {[
                    ['Topic / Subtopic (L6–L7)', `${selectedObj.topic} → ${selectedObj.subtopic}`],
                    ['Observable Competency (L11)', selectedObj.observableCompetency],
                    ['Knowledge Components (L9)', selectedObj.knowledgeComponents.join(' · ')],
                    ['Skills & Procedures (L10)', selectedObj.skills.join(' · ')],
                    [
                      'Prerequisites',
                      selectedObj.prerequisites.length > 0
                        ? selectedObj.prerequisites.join(', ')
                        : 'Entry objective (none)',
                    ],
                    [
                      'Misconception Hypotheses',
                      selectedObj.commonMisconceptions.map((m) => m.title).join(' · '),
                    ],
                    [
                      'SLP Dimensions Mapped',
                      selectedObj.slpDimensions.map((d) => SLP_DIMENSION_LABELS[d]).join(' · '),
                    ],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      className="rounded-xl bg-[#FFFCF6] border border-[#EAE4D8] p-3.5 space-y-1"
                    >
                      <p className="font-bold text-[#182230]">{label}</p>
                      <p className="leading-relaxed text-[#4B5B70]">{val}</p>
                    </div>
                  ))}
                  <div className="rounded-xl bg-[#FFFCF6] border border-[#EAE4D8] p-3.5 space-y-1">
                    <p className="font-bold text-[#182230]">Sample Task & Evaluator Version</p>
                    <p className="font-mono text-[#4B5B70] break-all">
                      {sampleTaskMeta.taskVersionId} · {sampleTaskMeta.variantFamilyId} ·{' '}
                      {sampleTaskMeta.evaluatorVersion}
                    </p>
                  </div>
                </div>

                {/* 9-Attribute Difficulty Vector — Visual 4-Segment Bars */}
                <div className="pt-4 border-t border-[#EFEAE0] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#182230]">
                      9-attribute difficulty vector (1–4 scale)
                    </p>
                    <MetaLine items={['1 Sky', '2 Turquoise', '3 Sunny', '4 Coral']} />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {Object.entries(selectedObj.difficultyVector).map(([key, val]) => (
                      <div
                        key={key}
                        className="rounded-xl bg-[#FFFCF6] border border-[#EAE4D8] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#334155] capitalize truncate">
                            {key.replace(/([A-Z])/g, ' $1')}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[#182230]">
                            {val}/4
                          </span>
                        </div>
                        <div className="flex items-center gap-1" aria-hidden="true">
                          {[1, 2, 3, 4].map((seg) => (
                            <span
                              key={seg}
                              className={`h-2 flex-1 rounded-full ${
                                seg <= val ? difficultyColor(val) : 'bg-[#EAE4D8]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </SurfaceCard>

              <MathVisualStudio key={selectedObj.id} config={selectedObj.visual} />

              {/* 9-Stage Lifecycle Review Form */}
              <SurfaceCard tone="white" padding="lg">
                <form onSubmit={handleSubmitReview} className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#182230]">
                      Record lifecycle review decision
                    </h3>
                    <p className="text-xs text-[#4B5B70]">
                      Author ({currentReview?.authorId ?? selectedObj.authorId ?? 'demo_author_seed'}) ≠ Approver rule applies in production governance. Only valid next transitions are listed.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#182230]">Target lifecycle status</span>
                      <select
                        value={draftStatus}
                        onChange={(e) => setDraftStatus(e.target.value as ContentLifecycleStatus)}
                        className="w-full min-h-[44px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm font-medium text-[#182230]"
                      >
                        {allowedNext.map((st) => (
                          <option key={st} value={st}>
                            {CONTENT_LIFECYCLE_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="space-y-2.5 pt-2 sm:pt-6 text-xs font-medium text-[#182230]">
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noMoeClaimVerified}
                          onChange={(e) => setNoMoeClaimVerified(e.target.checked)}
                          className="h-4 w-4 accent-[#0E74B3]"
                        />
                        <span>Verified no MOE approval claim</span>
                      </label>
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={misconceptionFlag}
                          onChange={(e) => setMisconceptionFlag(e.target.checked)}
                          className="h-4 w-4 accent-[#B45309]"
                        />
                        <span>Flag misconception wording for check</span>
                      </label>
                    </div>
                  </div>

                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-[#182230]">Reviewer rationale</span>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="Document hint clarity, evaluator accuracy, and synthetic content safety notes..."
                      className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2.5 text-sm text-[#182230] resize-none"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <WorkspaceButton
                      type="submit"
                      variant="lavender"
                      disabled={cycleResult.hasCycle && draftStatus === 'approved_published'}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Save review decision
                    </WorkspaceButton>
                    {savedNotice && (
                      <StatusLabel tone="fresh" icon="check" label="Decision logged to audit trail" />
                    )}
                  </div>
                </form>
              </SurfaceCard>


              {/* AI-assisted draft generation — reviewer only; never persisted or published */}
              <SurfaceCard tone="lilac" padding="lg" className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#182230]">AI-assisted question draft</h3>
                  <p className="text-xs leading-relaxed text-[#4B5B70]">
                    Generate one original candidate for the selected, curriculum-mapped objective.
                    Passing drafts are saved to the reviewer queue. They remain unpublished and unavailable to students until a separate publication step.
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-[220px] flex-1 space-y-1.5 text-xs">
                    <span className="font-semibold text-[#182230]">Question purpose</span>
                    <select
                      value={aiPurpose}
                      onChange={(e) => setAiPurpose(e.target.value as QuestionPurpose)}
                      className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#182230]"
                    >
                      <option value="diagnostic_broad">Broad diagnostic</option>
                      <option value="diagnostic_targeted">Targeted diagnostic</option>
                      <option value="teaching">Teaching</option>
                      <option value="guided_practice">Guided practice</option>
                      <option value="independent_check">Independent check</option>
                      <option value="transfer">Transfer</option>
                      <option value="retention_check">Retention check</option>
                    </select>
                  </label>
                  <WorkspaceButton
                    type="button"
                    variant="lavender"
                    disabled={aiBusy}
                    onClick={() => void handleGenerateAiDraft()}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    {aiBusy ? 'Generating…' : 'Generate one draft'}
                  </WorkspaceButton>
                </div>
                {aiError && (
                  <div role="alert" className="rounded-xl border border-[#F2B8AE] bg-[#FFF1ED] p-3 text-xs text-[#8B2F25]">
                    {aiError}
                  </div>
                )}
                {aiDraft && (
                  <div className="space-y-3 rounded-2xl border border-[#C9B8F7] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#182230]">Generated candidate · human review required</p>
                      <StatusLabel tone="sunny" icon="sparkle" label="Unpublished draft" />
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {aiDraft.__persistence === 'firestore'
                        ? `Saved to reviewer queue · ${String(aiDraft.__reviewStatus)} · ID ${String(aiDraft.__draftId)}`
                        : 'Not persisted: Firebase Admin Firestore is not configured. This candidate cannot enter the approval workflow yet.'}
                    </p>
                    {Boolean(aiDraft.__qualityReport) && (
                      <div className="rounded-xl bg-[#F7F4FF] p-3 text-xs text-[#46329B]">
                        Deterministic quality checks: {String((aiDraft.__qualityReport as Record<string, unknown>).errorCount ?? 0)} errors · {String((aiDraft.__qualityReport as Record<string, unknown>).warningCount ?? 0)} warnings.
                        {Array.isArray((aiDraft.__qualityReport as Record<string, unknown>).issues) && (
                          <ul className="mt-2 list-disc pl-4">
                            {((aiDraft.__qualityReport as Record<string, unknown>).issues as Array<{code?: string; message?: string}>).map((issue, index) => (
                              <li key={index}>{issue.code}: {issue.message}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                    <p className="text-xs text-[#64748B]">{String(aiDraft.contextLabel ?? '')}</p>
                    <p className="text-sm font-semibold leading-relaxed text-[#182230]">{String(aiDraft.prompt ?? '')}</p>
                    {Array.isArray(aiDraft.options) && aiDraft.options.length > 0 && (
                      <div className="space-y-2">
                        {(aiDraft.options as Array<{label?: string; isCorrect?: boolean; misconceptionCode?: string}>).map((option, index) => (
                          <div key={index} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FFFCF6] px-3 py-2 text-xs">
                            <span>{option.label}</span>
                            <span className={option.isCorrect ? 'font-semibold text-[#087B62]' : 'text-[#64748B]'}>
                              {option.isCorrect ? 'Answer key' : 'Distractor'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg bg-[#F7F4FF] p-3 text-xs">
                        <p className="font-bold text-[#46329B]">Evaluator draft (review only)</p>
                        <p className="mt-1 font-mono break-all">{String((aiDraft.evaluatorDraft as Record<string, unknown> | undefined)?.canonicalAnswer ?? '')}</p>
                        <p className="mt-1 text-[#64748B]">{String((aiDraft.evaluatorDraft as Record<string, unknown> | undefined)?.evaluatorType ?? '')}</p>
                      </div>
                      <div className="rounded-lg bg-[#EAF8F5] p-3 text-xs">
                        <p className="font-bold text-[#0A6355]">Solution summary</p>
                        <p className="mt-1 text-[#334155]">{String(aiDraft.solutionSummary ?? '')}</p>
                      </div>
                    </div>
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-[#182230]">Hints L0–L3</p>
                      {Object.entries((aiDraft.hintLadder ?? {}) as Record<string, string>).map(([level, hint]) => (
                        <p key={level} className="text-[#4B5B70]"><span className="font-semibold">{level}:</span> {hint}</p>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3 border-t border-[#EFEAE0] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-[#182230]">Independent reviewer queue</h4>
                      <p className="text-xs text-[#64748B]">Approval requires a different reviewer from the draft author. Approval does not publish to students.</p>
                    </div>
                    <WorkspaceButton size="sm" variant="secondary" onClick={() => void handleLoadDraftQueue()} disabled={reviewQueueBusy}>
                      {reviewQueueBusy ? 'Loading…' : 'Load pending drafts'}
                    </WorkspaceButton>
                  </div>
                  {reviewQueueError && <p role="alert" className="text-xs text-[#8B2F25]">{reviewQueueError}</p>}
                  {draftQueue.map((record) => {
                    const draft = (record.draft ?? {}) as Record<string, unknown>;
                    const id = String(record.draftId ?? '');
                    return (
                      <div key={id} className="rounded-xl border border-[#DDD5C7] bg-[#FFFCF6] p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#182230]">{String(record.objectiveId ?? '')} · {String(record.status ?? '')}</span>
                          <span className="text-[11px] text-[#64748B]">Author: {String(record.createdBy ?? '')}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#182230]">{String(draft.prompt ?? '')}</p>
                        <p className="text-xs text-[#64748B]">Draft ID: {id}</p>
                        <textarea value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} rows={2} maxLength={2000} placeholder="Record approval, requested changes, or rejection rationale (minimum 5 characters)." className="w-full rounded-lg border border-[#DDD5C7] bg-white p-2 text-xs" />
                        <div className="flex flex-wrap gap-2">
                          <WorkspaceButton size="sm" variant="primary" disabled={reviewQueueBusy || reviewNotes.trim().length < 5} onClick={() => void handleDraftReview(id, 'approve')}>Approve draft</WorkspaceButton>
                          <WorkspaceButton size="sm" variant="secondary" disabled={reviewQueueBusy || reviewNotes.trim().length < 5} onClick={() => void handleDraftReview(id, 'request_changes')}>Request changes</WorkspaceButton>
                          <WorkspaceButton size="sm" variant="secondary" disabled={reviewQueueBusy || reviewNotes.trim().length < 5} onClick={() => void handleDraftReview(id, 'reject')}>Reject draft</WorkspaceButton>
                        </div>
                      </div>
                    );
                  })}
                  {draftQueue.length === 0 && <p className="text-xs text-[#64748B]">Load the queue to see pending quality-passed drafts.</p>}
                </div>
              </SurfaceCard>


              {/* Phase 4D: controlled batch generation, usage limits and reviewer queue integration */}
              <SurfaceCard tone="sunny" padding="lg" className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#182230]">Bulk question generation</h3>
                    <p className="max-w-2xl text-xs leading-relaxed text-[#4B5B70]">
                      Plan replenishment from validated, curriculum-mapped objectives. Every result is quality-checked and placed in the independent reviewer queue; nothing is published automatically.
                    </p>
                  </div>
                  <StatusLabel tone="sunny" icon="sparkle" label="Controlled generation" />
                </div>
                <div className="rounded-xl border border-[#F0DFA8] bg-[#FFFCF1] p-3 text-xs text-[#66521A]">
                  Usage controls: maximum 10 items per job, 25 reserved AI requests per UTC day, 2 drafts per objective and purpose, and 2 items per processing request. Failed attempts still consume the reserved daily allowance.{generationDailyUsage && ' Today (' + String(generationDailyUsage.utcDate ?? '') + ' UTC): ' + String(generationDailyUsage.usedRequests ?? 0) + '/100 reserved; ' + String(generationDailyUsage.remainingRequests ?? 0) + ' remaining.'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <WorkspaceButton size="sm" variant="primary" disabled={generationBusy} onClick={() => void handlePlanGenerationBatch()}>
                    {generationBusy ? 'Working…' : 'Plan next batch'}
                  </WorkspaceButton>
                  <WorkspaceButton size="sm" variant="secondary" disabled={generationBusy} onClick={() => void handleLoadGenerationJobs()}>
                    Refresh job status
                  </WorkspaceButton>
                </div>
                {generationNotice && <p role="status" className="text-xs font-semibold text-[#087B62]">{generationNotice}</p>}
                {generationCoverage.length > 0 && (
                  <div className="rounded-xl border border-[#D4C7FA] bg-white p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#182230]">Question-bank coverage snapshot</p>
                      <span className="text-[11px] text-[#64748B]">
                        {generationCoverage.filter((row) => row.existingItems >= row.targetDrafts).length}/{generationCoverage.length} objective-purpose targets met
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Counts include active published questions, reviewable drafts and already-reserved generation tasks. This is a replenishment planning snapshot, not a publication approval.
                    </p>
                    <div className="space-y-1.5">
                      {generationCoverage.filter((row) => row.existingItems < row.targetDrafts).slice(0, 10).map((row) => (
                        <div key={row.objectiveId + ':' + row.purpose + ':' + row.difficultyLevel} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-[#334155]">{row.objectiveId} · {row.purpose.replaceAll('_', ' ')} · difficulty {row.difficultyLevel}/10</span>
                          <span className="font-mono tabular-nums text-[#64748B]">
                            {row.existingPublished} published + {row.existingDrafts} drafts + {row.existingReserved} reserved / {row.targetDrafts} target
                          </span>
                        </div>
                      ))}
                      {generationCoverage.every((row) => row.existingItems >= row.targetDrafts) && (
                        <p className="text-xs font-semibold text-[#087B62]">All tracked objective-purpose targets are met.</p>
                      )}
                    </div>
                  </div>
                )}
                {generationJobs.map((job) => {
                  const id = String(job.jobId ?? '');
                  const status = String(job.status ?? 'unknown');
                  const tasks = Array.isArray(job.tasks) ? job.tasks as Array<Record<string, unknown>> : [];
                  return (
                    <div key={id} className="rounded-xl border border-[#DDD5C7] bg-white p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#182230]">Job {id}</p>
                          <p className="text-[11px] text-[#64748B]">{String(job.completedItems ?? 0)} completed · {String(job.failedItems ?? 0)} failed · {String(job.totalItems ?? tasks.length)} total</p>
                        </div>
                        <StatusLabel tone={status === 'completed' ? 'fresh' : status === 'completed_with_errors' || status === 'failed' ? 'coral' : 'sky'} icon={status === 'completed' ? 'check' : 'clock'} label={status.replaceAll('_', ' ')} />
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#F1EEE8]">
                        <div className="h-full rounded-full bg-[#40CDB5]" style={{ width: Math.min(100, ((Number(job.completedItems ?? 0) + Number(job.failedItems ?? 0)) / Math.max(1, Number(job.totalItems ?? tasks.length))) * 100) + '%' }} />
                      </div>
                      {['queued', 'processing'].includes(status) && (
                        <WorkspaceButton size="sm" variant="lavender" disabled={generationBusy} onClick={() => void handleRunGenerationJob(id)}>
                          {generationBusy ? 'Processing…' : 'Run next batch'}
                        </WorkspaceButton>
                      )}
                      <p className="text-[11px] text-[#64748B]">Quality-passed drafts enter the reviewer queue. Failed quality checks remain blocked.</p>
                    </div>
                  );
                })}
                {generationJobs.length === 0 && <p className="text-xs text-[#64748B]">No jobs loaded yet. Plan a batch to identify current coverage gaps.</p>}
              </SurfaceCard>

              {/* Draft Content Authoring Panel */}
              <SurfaceCard tone="white" padding="lg" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#182230]">Draft practice tasks</h3>
                    <p className="mt-0.5 text-xs text-[#4B5B70]">
                      New authored items always save as <span className="font-mono font-semibold">draft</span> and never publish directly to students.
                    </p>
                  </div>
                  <WorkspaceButton
                    size="sm"
                    variant={showAuthorForm ? 'secondary' : 'sky'}
                    onClick={() => setShowAuthorForm((v) => !v)}
                  >
                    {showAuthorForm ? (
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {showAuthorForm ? 'Close form' : 'New draft task'}
                  </WorkspaceButton>
                </div>

                {showAuthorForm && (
                  <form
                    onSubmit={handleCreateDraft}
                    className="space-y-4 pt-4 border-t border-[#EFEAE0] text-xs"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block space-y-1.5">
                        <span className="font-semibold text-[#182230]">Task title</span>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="e.g. Sharing ribbon equally"
                          className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#182230]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="font-semibold text-[#182230]">Interaction format</span>
                        <select
                          value={newType}
                          onChange={(e) => setNewType(e.target.value as InteractionType)}
                          className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#182230]"
                        >
                          <option value="numeric_input">Numeric input</option>
                          <option value="fraction_input">Fraction input</option>
                          <option value="single_choice">Single choice</option>
                        </select>
                      </label>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="font-semibold text-[#182230]">Question prompt</span>
                      <textarea
                        rows={2}
                        required
                        maxLength={400}
                        value={newPrompt}
                        onChange={(e) => setNewPrompt(e.target.value)}
                        placeholder="Write a calm, clear primary-school maths question..."
                        className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2.5 text-sm text-[#182230] resize-none"
                      />
                    </label>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block space-y-1.5">
                        <span className="font-semibold text-[#182230]">
                          Canonical answer (deterministic key)
                        </span>
                        <input
                          type="text"
                          required
                          maxLength={40}
                          value={newAnswer}
                          onChange={(e) => setNewAnswer(e.target.value)}
                          placeholder="e.g. 3/4 or 24"
                          className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm font-mono text-[#182230]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="font-semibold text-[#182230]">Hint L0 (Gentle focus)</span>
                        <input
                          type="text"
                          maxLength={200}
                          value={newL0}
                          onChange={(e) => setNewL0(e.target.value)}
                          className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#182230]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block space-y-1.5">
                        <span className="font-semibold text-[#182230]">Hint L1 (Idea clue)</span>
                        <input
                          type="text"
                          maxLength={200}
                          value={newL1}
                          onChange={(e) => setNewL1(e.target.value)}
                          className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#182230]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="font-semibold text-[#182230]">Hint L2 (First step)</span>
                        <input
                          type="text"
                          maxLength={200}
                          value={newL2}
                          onChange={(e) => setNewL2(e.target.value)}
                          className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#182230]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <WorkspaceButton type="submit" variant="primary">
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        Save as draft
                      </WorkspaceButton>
                      {authorNotice && (
                        <StatusLabel tone="fresh" icon="check" label="Draft saved (unpublished)" />
                      )}
                    </div>
                  </form>
                )}

                {objDrafts.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-[#EFEAE0]">
                    {objDrafts.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl bg-[#FFF7DE] border border-[#F5DB8B] p-3.5 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-bold text-[#182230]">{t.title}</p>
                          <StatusLabel
                            tone="sunny"
                            icon="sparkle"
                            label={CONTENT_LIFECYCLE_LABELS[t.status]}
                          />
                        </div>
                        <p className="text-[#4B5B70]">{t.prompt}</p>
                        <p className="font-mono text-[#64748B]">
                          {t.interactionType} · key: {t.canonicalAnswer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
