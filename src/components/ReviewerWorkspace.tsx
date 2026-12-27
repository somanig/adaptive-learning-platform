import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Plus,
} from 'lucide-react';
import { CURRICULUM_OBJECTIVES } from '../data/curriculum';
import { OFFICIAL_SOURCE_REGISTRY } from '../data/governance';
import {
  ALLOWED_LIFECYCLE_TRANSITIONS,
  CONTENT_LIFECYCLE_LABELS,
  checkPrerequisiteCycles,
} from '../lib/curriculumValidation';
import {
  SLP_DIMENSION_LABELS,
  type ContentLifecycleStatus,
  type ContentReviewRecord,
  type CustomDraftTask,
  type InteractionType,
} from '../types/domain';
import { MathVisualStudio } from './MathVisualStudio';
import { CurriculumCompletenessDashboard } from './CurriculumCompletenessDashboard';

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

export const ReviewerWorkspace: React.FC<Props> = ({
  reviews,
  customDraftTasks,
  onSaveReview,
  onCreateDraftTask,
}) => {
  const [reviewerView, setReviewerView] = useState<'queue' | 'completeness'>('queue');
  const [filterStatus, setFilterStatus] = useState<'all' | ContentLifecycleStatus>('all');
  const [selectedObjectiveId, setSelectedObjectiveId] = useState(CURRICULUM_OBJECTIVES[0].id);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showAuthorForm, setShowAuthorForm] = useState(false);

  const cycleResult = useMemo(
    () => checkPrerequisiteCycles(CURRICULUM_OBJECTIVES),
    [],
  );

  const reviewByObj = useMemo(() => {
    const map = new Map<string, ContentReviewRecord>();
    for (const r of reviews) map.set(r.objectiveId, r);
    return map;
  }, [reviews]);

  const filteredObjectives = useMemo(() => {
    if (filterStatus === 'all') return CURRICULUM_OBJECTIVES;
    return CURRICULUM_OBJECTIVES.filter((o) => reviewByObj.get(o.id)?.status === filterStatus);
  }, [filterStatus, reviewByObj]);

  const selectedObj =
    CURRICULUM_OBJECTIVES.find((o) => o.id === selectedObjectiveId) ?? CURRICULUM_OBJECTIVES[0];
  const currentReview = reviewByObj.get(selectedObj.id);
  const currentStatus: ContentLifecycleStatus = currentReview?.status ?? selectedObj.initialReviewStatus;
  const allowedNext = useMemo(() => {
    const list = ALLOWED_LIFECYCLE_TRANSITIONS[currentStatus] ?? [];
    return Array.from(new Set<ContentLifecycleStatus>([currentStatus, ...list]));
  }, [currentStatus]);

  const [draftStatus, setDraftStatus] = useState<ContentLifecycleStatus>(currentStatus);
  const [draftNotes, setDraftNotes] = useState(currentReview?.notes ?? '');
  const [misconceptionFlag, setMisconceptionFlag] = useState(currentReview?.misconceptionFlag ?? false);
  const [noMoeClaimVerified, setNoMoeClaimVerified] = useState(currentReview?.noMoeClaimVerified ?? true);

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

  const objDrafts = customDraftTasks.filter((t) => t.objectiveId === selectedObj.id);
  const sampleItem = selectedObj.guidedItems[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Content reviewer workspace (WS03) · 9-stage lifecycle · Author ≠ approver governance
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">Curriculum Review & Authoring</h1>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <GitBranch className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
          <span className={cycleResult.hasCycle ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
            {cycleResult.hasCycle
              ? `Prerequisite cycle detected: ${cycleResult.cyclePath.join(' → ')}`
              : `Prerequisite DAG valid (${cycleResult.edges.length} edges, 0 cycles)`}
          </span>
        </div>
      </div>

      {/* Reviewer sub-view switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setReviewerView('queue')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
            reviewerView === 'queue'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Review queue ({CURRICULUM_OBJECTIVES.length})
        </button>
        <button
          type="button"
          onClick={() => setReviewerView('completeness')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
            reviewerView === 'completeness'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Oct 2025 Syllabus & Completeness (92 topics)
        </button>
      </div>

      {reviewerView === 'completeness' ? (
        <CurriculumCompletenessDashboard
          reviews={reviews}
          onInspectObjective={(id) => {
            selectItem(id);
            setReviewerView('queue');
          }}
        />
      ) : (
        <>
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {FILTER_OPTIONS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
              filterStatus === st
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st === 'all' ? 'All' : CONTENT_LIFECYCLE_LABELS[st]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Queue list */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden h-fit">
            <div className="px-4 py-3 border-b border-slate-100 text-xs font-medium text-slate-600">
              Objectives ({filteredObjectives.length})
            </div>
            <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
              {filteredObjectives.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">No objectives match this lifecycle stage.</p>
              ) : (
                filteredObjectives.map((obj) => {
                  const rev = reviewByObj.get(obj.id);
                  const st = rev?.status ?? obj.initialReviewStatus;
                  const active = obj.id === selectedObj.id;
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => selectItem(obj.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E] ${
                        active ? 'bg-[#0F766E]/8' : 'hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs text-slate-500">
                        {obj.code} · {obj.level} {obj.pathway} · {CONTENT_LIFECYCLE_LABELS[st]}
                      </p>
                      <p className="text-sm font-medium text-slate-900 mt-0.5">{obj.title}</p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Official Source Registry */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Official Source Registry</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Reference documents only. No synthetic lesson claims MOE approval or verified syllabus wording.
            </p>
            <div className="divide-y divide-slate-100">
              {OFFICIAL_SOURCE_REGISTRY.map((src) => (
                <div key={src.sourceId} className="py-3 first:pt-1 last:pb-0 space-y-1 text-xs">
                  <p className="font-medium text-slate-900">{src.title}</p>
                  <p className="text-slate-500">
                    {src.versionLabel} · {src.status.replace(/_/g, ' ')}
                  </p>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
                  >
                    Reference PDF <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Review inspector */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-slate-500">
                  {selectedObj.code} v{selectedObj.version} · {selectedObj.level} {selectedObj.pathway} ·{' '}
                  {selectedObj.strand}
                </p>
                <h2 className="text-xl font-semibold text-slate-900 mt-0.5">{selectedObj.title}</h2>
              </div>
              <span className="text-xs font-medium text-slate-700 inline-flex items-center gap-1">
                {currentStatus === 'approved_published' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                ) : currentStatus === 'changes_requested' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
                ) : null}
                {CONTENT_LIFECYCLE_LABELS[currentStatus]}
              </span>
            </div>

            <p className="text-sm text-slate-600">{selectedObj.summary}</p>

            {/* Oct 2025 Official Syllabus Provenance & Alert */}
            {selectedObj.officialSyllabusRef && (
              <div
                className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                  selectedObj.contentOrigin === 'legacy_demo_needs_remapping' || selectedObj.id === 'p4_angles_turns'
                    ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                    : 'bg-[#F8FAFB] border-slate-200 text-slate-700'
                }`}
              >
                <p className="font-medium">
                  Oct 2025 Syllabus Ref: <span className="font-mono">{selectedObj.officialSyllabusRef}</span>
                  {selectedObj.officialPdfPage ? ` (PDF p. ${selectedObj.officialPdfPage})` : ''}
                </p>
                <p className="text-[11px] opacity-90">
                  Origin: {selectedObj.contentOrigin?.replace(/_/g, ' ') ?? 'unspecified'} · {selectedObj.moeStrand} → {selectedObj.moeSubStrand}
                </p>
                {selectedObj.scopeNote && (
                  <p className="text-[11px] leading-relaxed pt-0.5">{selectedObj.scopeNote}</p>
                )}
              </div>
            )}

            {/* 11-Level Curriculum Metadata Inspector */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
              <div className="space-y-1">
                <p className="font-medium text-slate-800">Topic / Subtopic (L6–L7)</p>
                <p className="text-slate-600">
                  {selectedObj.topic} → {selectedObj.subtopic}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-800">Observable Competency (L11)</p>
                <p className="text-slate-600">{selectedObj.observableCompetency}</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-800">Knowledge Components (L9)</p>
                <p className="text-slate-600">{selectedObj.knowledgeComponents.join(' · ')}</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-800">Skills & Procedures (L10)</p>
                <p className="text-slate-600">{selectedObj.skills.join(' · ')}</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-800">Prerequisites</p>
                <p className="text-slate-600">
                  {selectedObj.prerequisites.length > 0
                    ? selectedObj.prerequisites.join(', ')
                    : 'Entry objective (none)'}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-800">Misconception Hypotheses</p>
                <p className="text-slate-600">
                  {selectedObj.commonMisconceptions.map((m) => m.title).join(' · ')}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-800">SLP Dimensions Mapped</p>
                <p className="text-slate-600">
                  {selectedObj.slpDimensions.map((d) => SLP_DIMENSION_LABELS[d]).join(' · ')}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-800">Sample Task & Evaluator Version</p>
                <p className="text-slate-600 font-mono">
                  {sampleItem?.taskVersionId} · {sampleItem?.variantFamilyId} ·{' '}
                  {sampleItem?.evaluator.evaluatorVersion}
                </p>
              </div>
            </div>

            {/* 9-Attribute Difficulty Vector */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <p className="text-xs font-medium text-slate-800">9-Attribute Difficulty Vector (1–4 scale)</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-[11px]">
                {Object.entries(selectedObj.difficultyVector).map(([key, val]) => (
                  <div key={key} className="p-2 rounded-lg bg-[#F8FAFB] border border-slate-200">
                    <p className="text-slate-500 capitalize truncate">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </p>
                    <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">{val}/4</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <MathVisualStudio key={selectedObj.id} config={selectedObj.visual} />

          {/* 9-Stage Lifecycle Review Form */}
          <form onSubmit={handleSubmitReview} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-900">Record Lifecycle Review Decision</h3>
              <p className="text-xs text-slate-500">
                Author ({currentReview?.authorId ?? selectedObj.authorId ?? 'demo_author_seed'}) ≠ Approver rule applies in production governance. Only valid next transitions are listed.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs space-y-1.5">
                <span className="font-medium text-slate-700">Target lifecycle status</span>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as ContentLifecycleStatus)}
                  className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  {allowedNext.map((st) => (
                    <option key={st} value={st}>
                      {CONTENT_LIFECYCLE_LABELS[st]}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-2 pt-2 sm:pt-6 text-xs text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noMoeClaimVerified}
                    onChange={(e) => setNoMoeClaimVerified(e.target.checked)}
                    className="accent-[#0F766E] w-4 h-4"
                  />
                  <span>Verified no MOE approval claim</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={misconceptionFlag}
                    onChange={(e) => setMisconceptionFlag(e.target.checked)}
                    className="accent-amber-600 w-4 h-4"
                  />
                  <span>Flag misconception wording for check</span>
                </label>
              </div>
            </div>

            <label className="block text-xs space-y-1.5">
              <span className="font-medium text-slate-700">Reviewer rationale</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Document hint clarity, evaluator accuracy, and synthetic content safety notes..."
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              />
            </label>

            <div className="flex items-center justify-between pt-1">
              <button
                type="submit"
                disabled={cycleResult.hasCycle && draftStatus === 'approved_published'}
                className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                Save review decision
              </button>
              {savedNotice && (
                <span className="text-xs font-medium text-emerald-700">Decision logged to audit trail</span>
              )}
            </div>
          </form>

          {/* Draft Content Authoring Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Draft Practice Tasks</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  New authored items always save with status <span className="font-mono">draft</span> and never publish directly to students.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthorForm((v) => !v)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {showAuthorForm ? 'Close form' : 'New draft task'}
              </button>
            </div>

            {showAuthorForm && (
              <form onSubmit={handleCreateDraft} className="space-y-4 pt-3 border-t border-slate-100 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">Task title</span>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Sharing ribbon equally"
                      className="w-full min-h-[44px] border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">Interaction format</span>
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value as InteractionType)}
                      className="w-full min-h-[44px] border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="numeric_input">Numeric input</option>
                      <option value="fraction_input">Fraction input</option>
                      <option value="single_choice">Single choice</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">Question prompt</span>
                  <textarea
                    rows={2}
                    required
                    maxLength={400}
                    value={newPrompt}
                    onChange={(e) => setNewPrompt(e.target.value)}
                    placeholder="Write a calm, clear primary-school maths question..."
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm resize-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">Canonical answer (deterministic key)</span>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={newAnswer}
                      onChange={(e) => setNewAnswer(e.target.value)}
                      placeholder="e.g. 3/4 or 24"
                      className="w-full min-h-[44px] border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">Hint L0 (Gentle focus)</span>
                    <input
                      type="text"
                      maxLength={200}
                      value={newL0}
                      onChange={(e) => setNewL0(e.target.value)}
                      className="w-full min-h-[44px] border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">Hint L1 (Idea clue)</span>
                    <input
                      type="text"
                      maxLength={200}
                      value={newL1}
                      onChange={(e) => setNewL1(e.target.value)}
                      className="w-full min-h-[44px] border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">Hint L2 (First step)</span>
                    <input
                      type="text"
                      maxLength={200}
                      value={newL2}
                      onChange={(e) => setNewL2(e.target.value)}
                      className="w-full min-h-[44px] border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors"
                  >
                    Save as draft
                  </button>
                  {authorNotice && (
                    <span className="text-xs font-medium text-emerald-700">Draft task saved (unpublished)</span>
                  )}
                </div>
              </form>
            )}

            {objDrafts.length > 0 && (
              <div className="divide-y divide-slate-100 pt-2 border-t border-slate-100">
                {objDrafts.map((t) => (
                  <div key={t.id} className="py-3 text-xs space-y-1">
                    <p className="font-medium text-slate-900">
                      {t.title} · {CONTENT_LIFECYCLE_LABELS[t.status]}
                    </p>
                    <p className="text-slate-600">{t.prompt}</p>
                    <p className="font-mono text-slate-500">
                      {t.interactionType} · key: {t.canonicalAnswer}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
