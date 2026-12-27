import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Search,
  X,
} from 'lucide-react';
import { CURRICULUM_OBJECTIVES } from '../data/curriculum';
import {
  MOE_COHORTS,
  MOE_SYLLABUS_2025_FRAMEWORK,
  MOE_SYLLABUS_PDF_URL,
  MOE_SYLLABUS_TOPICS,
  computeCurriculumCompleteness,
  getObjectivesForSyllabusTopic,
} from '../data/moeSyllabus2025';
import type {
  CohortKey,
  ContentOrigin,
  ContentReviewRecord,
  MoeStrand,
} from '../types/domain';
import {
  EmptyState,
  MetaLine,
  NoticeBanner,
  ProgressBar,
  StatusLabel,
  StrandTag,
  SurfaceCard,
  WorkspaceButton,
  getStrandTheme,
} from './ui/DesignSystem';

interface Props {
  reviews: ContentReviewRecord[];
  onInspectObjective?: (objectiveId: string) => void;
}

const ORIGIN_LABELS: Record<ContentOrigin, { label: string; tone: string }> = {
  official_syllabus_mapped: {
    label: 'Original content · Syllabus mapped',
    tone: 'text-[#0A6355]',
  },
  original_instructional_strategy: {
    label: 'Original strategy · Syllabus mapped',
    tone: 'text-[#0B5582]',
  },
  legacy_demo_needs_remapping: {
    label: 'Legacy demo · Remapping needed',
    tone: 'text-[#7A4F00]',
  },
  temp_demo: { label: 'Temporary demonstration', tone: 'text-[#4B5B70]' },
};

const STRAND_OPTIONS: ('all' | MoeStrand)[] = [
  'all',
  'Number and Algebra',
  'Measurement and Geometry',
  'Statistics',
];

export const CurriculumCompletenessDashboard: React.FC<Props> = ({
  reviews,
  onInspectObjective,
}) => {
  const [selectedCohort, setSelectedCohort] = useState<'all' | CohortKey>('all');
  const [selectedStrand, setSelectedStrand] = useState<'all' | MoeStrand>('all');
  const [showOnlyGaps, setShowOnlyGaps] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [showFramework, setShowFramework] = useState(false);

  const cohortStats = useMemo(
    () => computeCurriculumCompleteness(CURRICULUM_OBJECTIVES, reviews),
    [reviews],
  );

  const totals = useMemo(() => {
    return cohortStats.reduce(
      (acc, c) => ({
        extracted: acc.extracted + c.officialTopicsExtracted,
        outcomes: acc.outcomes + c.officialOutcomesCount,
        withContent: acc.withContent + c.topicsWithContent,
        objectivesMapped: acc.objectivesMapped + c.objectivesMapped,
        objectivesCreated: acc.objectivesCreated + c.objectivesCreated,
        teaching: acc.teaching + c.originalTeachingCompleted,
        practice: acc.practice + c.practiceQuestionsCompleted,
        independent: acc.independent + c.independentVerificationCompleted,
        adaptive: acc.adaptive + c.adaptiveIntegrationCompleted,
        reviewed: acc.reviewed + c.curriculumReviewCompleted,
        alerts: acc.alerts + c.misplacedOrDriftAlerts.length,
      }),
      {
        extracted: 0,
        outcomes: 0,
        withContent: 0,
        objectivesMapped: 0,
        objectivesCreated: 0,
        teaching: 0,
        practice: 0,
        independent: 0,
        adaptive: 0,
        reviewed: 0,
        alerts: 0,
      },
    );
  }, [cohortStats]);

  const humanReviewsCount = reviews.filter(
    (r) => r.status === 'validated' || r.status === 'approved_published',
  ).length;

  const visibleTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MOE_SYLLABUS_TOPICS.filter((topic) => {
      if (selectedCohort !== 'all' && topic.cohort !== selectedCohort) return false;
      if (selectedStrand !== 'all' && topic.strand !== selectedStrand) return false;
      if (showOnlyGaps && getObjectivesForSyllabusTopic(topic, CURRICULUM_OBJECTIVES).length > 0) {
        return false;
      }
      if (q) {
        const hay = `${topic.topic} ${topic.subStrand} ${topic.strand} ${topic.level} ${topic.pathway} p.${topic.pdfPage} ${topic.outcomes.map((o) => o.ref).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedCohort, selectedStrand, showOnlyGaps, searchQuery]);

  const auditAlerts = useMemo(() => {
    return CURRICULUM_OBJECTIVES.filter(
      (o) =>
        o.contentOrigin === 'legacy_demo_needs_remapping' ||
        (o.id === 'p4_angles_turns' && o.scopeNote),
    );
  }, []);

  const activeCohortMeta =
    selectedCohort === 'all' ? null : MOE_COHORTS.find((c) => c.key === selectedCohort);

  const kpiCards = [
    {
      label: '1. Topics mapped',
      value: `${totals.withContent}/${totals.extracted}`,
      sub: `${Math.round((totals.withContent / Math.max(1, totals.extracted)) * 100)}% (${totals.outcomes} outcomes)`,
      bg: 'bg-[#E8F6FE] border-[#BFE3FB]',
      ink: 'text-[#0B5582]',
    },
    {
      label: '2. Objectives created',
      value: String(totals.objectivesCreated),
      sub: `${totals.objectivesMapped} syllabus-mapped`,
      bg: 'bg-[#E4FAF5] border-[#B2EAE0]',
      ink: 'text-[#0A6355]',
    },
    {
      label: '3. Teaching packages',
      value: String(totals.teaching),
      sub: 'Visual + worked + notes',
      bg: 'bg-[#FFF7DE] border-[#F5DB8B]',
      ink: 'text-[#7A4F00]',
    },
    {
      label: '4. Practice complete',
      value: String(totals.practice),
      sub: 'Guided + L0–L4 hints',
      bg: 'bg-[#FFEFED] border-[#F9C6C0]',
      ink: 'text-[#992C22]',
    },
    {
      label: '5. Indep. verification',
      value: String(totals.independent),
      sub: 'Check + transfer + retain',
      bg: 'bg-[#EEE8FF] border-[#D4C7FA]',
      ink: 'text-[#46329B]',
    },
    {
      label: '6. Adaptive integrated',
      value: String(totals.adaptive),
      sub: 'WS02 SLP + evaluator',
      bg: 'bg-[#E9F9EE] border-[#B9E6C5]',
      ink: 'text-[#1B6435]',
    },
    {
      label: '7. Educator reviewed',
      value: `${totals.reviewed}/${totals.objectivesCreated}`,
      sub: humanReviewsCount === 0 ? '11 legacy seeds · 0 new QA' : 'Human reviews recorded',
      bg:
        humanReviewsCount === 0
          ? 'bg-[#FFF1E6] border-[#F5C5A3]'
          : 'bg-[#E9F9EE] border-[#B9E6C5]',
      ink: humanReviewsCount === 0 ? 'text-[#824016]' : 'text-[#1B6435]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & 7-KPI Strip */}
      <SurfaceCard tone="white" padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <p className="text-xs font-semibold text-[#0B5582]">
              Authoritative source · MOE Primary Mathematics Syllabus (2021 Cohort · Updated Oct 2025)
            </p>
            <h2 className="text-xl font-bold text-[#182230] sm:text-2xl">
              Curriculum Completeness Dashboard (P1–P6)
            </h2>
            <p className="text-xs leading-relaxed text-[#4B5B70]">
              {MOE_SYLLABUS_2025_FRAMEWORK.cohortTransitionNote}{' '}
              {MOE_SYLLABUS_2025_FRAMEWORK.pathwayStructureNote}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <WorkspaceButton
              size="sm"
              variant="secondary"
              onClick={() => setShowFramework((v) => !v)}
            >
              <BookOpen className="h-3.5 w-3.5 text-[#46329B]" aria-hidden="true" />
              {showFramework ? 'Hide framework' : 'Syllabus framework'}
            </WorkspaceButton>
            <a
              href={MOE_SYLLABUS_PDF_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0E74B3] px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0B5E92] transition-colors whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Open Oct 2025 PDF
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {kpiCards.map((card) => (
            <div key={card.label} className={`rounded-2xl border p-3.5 ${card.bg}`}>
              <p className="text-[11px] font-semibold text-[#334155]">{card.label}</p>
              <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${card.ink}`}>
                {card.value}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#4B5B70]">{card.sub}</p>
            </div>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-[#64748B] pt-3 border-t border-[#EFEAE0]">
          {MOE_SYLLABUS_2025_FRAMEWORK.disclaimer}
        </p>
      </SurfaceCard>

      {/* Expandable Oct 2025 Framework Reference */}
      {showFramework && (
        <SurfaceCard tone="white" padding="lg" className="space-y-4 text-xs">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-bold text-[#182230]">
              Oct 2025 Syllabus Framework Reference (pp. 5–28)
            </h3>
            <span className="font-mono text-xs text-[#64748B]">Updated Oct 2025</span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#E8F6FE] border border-[#BFE3FB] p-4 space-y-2">
              <p className="font-bold text-[#0B5582]">4 Recurring Themes (pp. 8–10)</p>
              <ul className="space-y-1.5 text-[#2C4558]">
                {MOE_SYLLABUS_2025_FRAMEWORK.recurringThemes.map((th) => (
                  <li key={th.name}>
                    <span className="font-semibold text-[#182230]">{th.name}</span>{' '}
                    <span className="font-mono text-[10px] text-[#4B5B70]">p.{th.page}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#E4FAF5] border border-[#B2EAE0] p-4 space-y-2">
              <p className="font-bold text-[#0A6355]">6 Big Idea Clusters (pp. 11–12)</p>
              <ul className="space-y-1.5 text-[#2D4742]">
                {MOE_SYLLABUS_2025_FRAMEWORK.bigIdeas.map((bi) => (
                  <li key={bi.name}>
                    <span className="font-semibold text-[#182230]">{bi.name}</span>{' '}
                    <span className="font-mono text-[10px] text-[#4B5B70]">p.{bi.page}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#FFF7DE] border border-[#F5DB8B] p-4 space-y-2">
              <p className="font-bold text-[#7A4F00]">Pentagon Framework (pp. 13–14)</p>
              <ul className="space-y-1.5 text-[#4D3600]">
                {MOE_SYLLABUS_2025_FRAMEWORK.pentagonComponents.map((pc) => (
                  <li key={pc.name}>
                    <span className="font-semibold text-[#182230]">{pc.name}</span> — {pc.summary}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#EEE8FF] border border-[#D4C7FA] p-4 space-y-2">
              <p className="font-bold text-[#46329B]">Phases of Learning (pp. 19–20)</p>
              <ul className="space-y-1.5 text-[#3B2A85]">
                {MOE_SYLLABUS_2025_FRAMEWORK.pedagogyPhases.map((pp) => (
                  <li key={pp.phase}>
                    <span className="font-semibold text-[#182230]">{pp.phase}:</span>{' '}
                    {pp.approaches.join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* Placement & Scope Audit Banner */}
      {auditAlerts.length > 0 && (
        <NoticeBanner
          tone="peach"
          icon={<AlertTriangle className="h-4 w-4" />}
          title="Syllabus audit findings (legacy demonstration content)"
        >
          <div className="mt-2 space-y-2 text-xs">
            {auditAlerts.map((obj) => (
              <div key={obj.id} className="flex flex-wrap items-start justify-between gap-2">
                <p className="leading-relaxed">
                  <span className="font-mono font-bold text-[#182230]">{obj.code}</span> ({obj.level}{' '}
                  {obj.pathway} — {obj.title}): {obj.scopeNote}
                </p>
                {onInspectObjective && (
                  <button
                    type="button"
                    onClick={() => onInspectObjective(obj.id)}
                    className="font-semibold text-[#0B5582] hover:underline shrink-0 cursor-pointer"
                  >
                    Inspect record
                  </button>
                )}
              </div>
            ))}
          </div>
        </NoticeBanner>
      )}

      {/* 8-Cohort Completeness Table */}
      <SurfaceCard tone="white" padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFEAE0] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#182230]">
              Completeness across all 8 level / pathway cohorts
            </h3>
            <p className="mt-0.5 text-xs text-[#4B5B70]">
              Click any cohort row to filter its official topics, numbered outcomes, and gaps below.
            </p>
          </div>
          {selectedCohort !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCohort('all')}
              className="text-xs font-semibold text-[#0B5582] hover:underline cursor-pointer"
            >
              Show all cohorts
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FFFCF6] text-[#4B5B70] border-b border-[#EAE4D8]">
              <tr>
                <th className="px-4 py-3 font-semibold">Level / Pathway</th>
                <th className="px-3 py-3 font-semibold text-right">PDF pp.</th>
                <th className="px-3 py-3 font-semibold text-right">Topics</th>
                <th className="px-3 py-3 font-semibold text-right">Obj.</th>
                <th className="px-3 py-3 font-semibold text-right">Teaching</th>
                <th className="px-3 py-3 font-semibold text-right">Practice</th>
                <th className="px-3 py-3 font-semibold text-right">Indep.</th>
                <th className="px-3 py-3 font-semibold text-right">Adaptive</th>
                <th className="px-3 py-3 font-semibold text-right">Educator Rev.</th>
                <th className="px-4 py-3 font-semibold w-48">Topic coverage & gaps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE0]">
              {cohortStats.map((row) => {
                const isSelected = selectedCohort === row.cohort;
                const gapCount = row.outstandingGapTopics.length;
                const barTone =
                  row.percentTopicsWithContent >= 100
                    ? 'bg-[#7BCF91]'
                    : row.percentTopicsWithContent >= 50
                      ? 'bg-[#40CDB5]'
                      : 'bg-[#FFD45C]';
                return (
                  <tr
                    key={row.cohort}
                    onClick={() => setSelectedCohort(isSelected ? 'all' : row.cohort)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#EEE8FF]/70' : 'hover:bg-[#FFFCF6]'
                    }`}
                  >
                    <td className="px-4 py-3 font-semibold text-[#182230] whitespace-nowrap">
                      {row.label}
                      {row.misplacedOrDriftAlerts.length > 0 && (
                        <AlertTriangle
                          className="ml-1.5 inline-block h-3.5 w-3.5 text-[#B45309]"
                          aria-label="Scope or placement alert"
                        />
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                      {row.pdfPages}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#182230]">
                      {row.topicsWithContent}/{row.officialTopicsExtracted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-[#0B5582]">
                      {row.objectivesCreated}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#334155]">
                      {row.originalTeachingCompleted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#334155]">
                      {row.practiceQuestionsCompleted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#334155]">
                      {row.independentVerificationCompleted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#334155]">
                      {row.adaptiveIntegrationCompleted}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                        row.curriculumReviewCompleted === 0 ? 'text-[#824016]' : 'text-[#1B6435]'
                      }`}
                    >
                      {row.curriculumReviewCompleted}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <ProgressBar
                            value={row.percentTopicsWithContent}
                            max={100}
                            label={`${row.label} topic coverage`}
                            barColorClass={barTone}
                            heightClass="h-2.5"
                          />
                        </div>
                        <span className="w-9 text-right font-mono text-[11px] font-semibold tabular-nums text-[#182230]">
                          {row.percentTopicsWithContent}%
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        {gapCount === 0
                          ? 'No remaining gaps'
                          : `${gapCount} topic gap${gapCount === 1 ? '' : 's'} remaining`}
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {/* Topic & Numbered Outcome Explorer */}
      <SurfaceCard tone="white" padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFEAE0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#182230]">
                {activeCohortMeta
                  ? `${activeCohortMeta.label} — Official Topics`
                  : 'Official Syllabus Topic Explorer'}
              </h3>
              <p className="mt-0.5 text-xs text-[#4B5B70]">
                {activeCohortMeta
                  ? activeCohortMeta.notes
                  : `Showing ${visibleTopics.length} of ${MOE_SYLLABUS_TOPICS.length} extracted topics with PDF page references.`}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={showOnlyGaps}
                onChange={(e) => setShowOnlyGaps(e.target.checked)}
                className="h-4 w-4 accent-[#0E74B3]"
              />
              <span>Show only uncovered gaps</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-center">
            <div className="relative lg:col-span-4">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter topic, sub-strand, or PDF page..."
                aria-label="Filter syllabus topics"
                className="w-full min-h-[40px] rounded-xl border border-[#DDD5C7] bg-[#FFFCF6] pl-9 pr-8 text-xs text-[#182230]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear topic filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:bg-[#EFEAE0]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value as 'all' | CohortKey)}
              aria-label="Select cohort"
              className="lg:col-span-3 min-h-[40px] rounded-xl border border-[#DDD5C7] bg-white px-3 text-xs font-semibold text-[#182230]"
            >
              <option value="all">All 8 cohorts</option>
              {MOE_COHORTS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>

            <div className="lg:col-span-5 flex flex-wrap items-center gap-1 rounded-xl bg-[#F5F0E6] p-1">
              {STRAND_OPTIONS.map((strand) => (
                <button
                  key={strand}
                  type="button"
                  onClick={() => setSelectedStrand(strand)}
                  className={`flex-1 min-w-fit rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedStrand === strand
                      ? 'bg-white text-[#182230] shadow-sm'
                      : 'text-[#4B5B70] hover:text-[#182230]'
                  }`}
                >
                  {strand === 'all' ? 'All strands' : strand}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#F2ECE0] max-h-[580px] overflow-y-auto">
          {visibleTopics.length === 0 ? (
            <div className="p-6">
              <EmptyState
                tone="lilac"
                title="No matching syllabus topics"
                description="Note: P5 Standard has no Statistics strand in the Oct 2025 PDF. Try adjusting your filters or clearing the search box."
              />
            </div>
          ) : (
            visibleTopics.map((topic) => {
              const isExpanded = expandedTopicId === topic.id;
              const mappedObjs = getObjectivesForSyllabusTopic(topic, CURRICULUM_OBJECTIVES);
              const hasContent = mappedObjs.length > 0;
              const theme = getStrandTheme(topic.strand);
              return (
                <div key={topic.id} className="bg-white">
                  <button
                    type="button"
                    onClick={() => setExpandedTopicId(isExpanded ? null : topic.id)}
                    className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FFFCF6] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {isExpanded ? (
                        <ChevronDown
                          className="mt-1 h-4 w-4 shrink-0 text-[#46329B]"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronRight
                          className="mt-1 h-4 w-4 shrink-0 text-[#94A3B8]"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${theme.barClass}`}
                            aria-hidden="true"
                          />
                          <StrandTag strand={topic.strand} showIcon={false} />
                          <MetaLine
                            items={[
                              `${topic.level} ${topic.pathway}`,
                              topic.subStrand,
                              `p. ${topic.pdfPage}`,
                            ]}
                          />
                        </div>
                        <p className="text-sm font-semibold text-[#182230]">
                          {topic.topicNumber}. {topic.topic}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      {hasContent ? (
                        <StatusLabel
                          tone="fresh"
                          icon="check"
                          label={`${mappedObjs.length} lesson${mappedObjs.length === 1 ? '' : 's'} mapped`}
                        />
                      ) : (
                        <StatusLabel tone="sunny" icon="clock" label="Gap — no lesson yet" />
                      )}
                      <p className="font-mono text-[11px] tabular-nums text-[#64748B]">
                        {topic.outcomes.length} outcomes
                      </p>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-6 sm:px-12 pb-5 pt-3 bg-[#FFFCF6] border-t border-[#EFEAE0] space-y-4 text-xs">
                      <div className="space-y-2">
                        <p className="font-bold text-[#182230]">
                          Official Learning Outcomes (Oct 2025 PDF, p. {topic.pdfPage})
                        </p>
                        <ul className="space-y-1.5 text-[#334155]">
                          {topic.outcomes.map((oc) => (
                            <li key={oc.ref} className="leading-relaxed">
                              <span className="font-mono font-bold text-[#0B5582] mr-2">
                                {oc.ref}
                              </span>
                              {oc.statement}
                              {oc.noCalculator && (
                                <span className="ml-2 text-[11px] font-semibold text-[#824016]">
                                  (without calculator)
                                </span>
                              )}
                              {oc.subPoints && oc.subPoints.length > 0 && (
                                <ul className="list-disc pl-8 mt-1 space-y-0.5 text-[#4B5B70]">
                                  {oc.subPoints.map((sp) => (
                                    <li key={sp}>{sp}</li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 pt-3 border-t border-[#EAE4D8]">
                        <div className="rounded-xl bg-white border border-[#EAE4D8] p-3">
                          <p className="font-bold text-[#182230]">Related skills & processes</p>
                          <p className="mt-1 text-[#4B5B70]">
                            {[...topic.relatedSkills, ...topic.relatedProcesses].join(' · ')}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white border border-[#EAE4D8] p-3">
                          <p className="font-bold text-[#182230]">Prerequisite official topics</p>
                          <p className="mt-1 font-mono text-[11px] text-[#4B5B70]">
                            {topic.prerequisites.length > 0
                              ? topic.prerequisites.join(', ')
                              : 'Entry topic (none)'}
                          </p>
                        </div>
                      </div>

                      {mappedObjs.length > 0 && (
                        <div className="pt-2 space-y-2">
                          <p className="font-bold text-[#182230]">Mapped platform lessons</p>
                          <div className="space-y-2">
                            {mappedObjs.map((obj) => {
                              const origin = obj.contentOrigin
                                ? ORIGIN_LABELS[obj.contentOrigin]
                                : ORIGIN_LABELS.temp_demo;
                              return (
                                <div
                                  key={obj.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#EAE4D8] p-3"
                                >
                                  <div>
                                    <p className="font-semibold text-[#182230]">
                                      <span className="font-mono text-[#64748B] mr-1.5">
                                        {obj.code}
                                      </span>
                                      {obj.title}
                                    </p>
                                    <p className={`text-[11px] font-medium ${origin.tone}`}>
                                      {origin.label} · {obj.officialSyllabusRef}
                                    </p>
                                  </div>
                                  {onInspectObjective && (
                                    <WorkspaceButton
                                      size="sm"
                                      variant="lavender"
                                      onClick={() => onInspectObjective(obj.id)}
                                    >
                                      Review lesson
                                    </WorkspaceButton>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </SurfaceCard>
    </div>
  );
};
