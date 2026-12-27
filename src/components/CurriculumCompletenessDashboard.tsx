import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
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

interface Props {
  reviews: ContentReviewRecord[];
  onInspectObjective?: (objectiveId: string) => void;
}

const ORIGIN_LABELS: Record<ContentOrigin, { label: string; tone: string }> = {
  official_syllabus_mapped: { label: 'Original content · Syllabus mapped', tone: 'text-[#0F766E]' },
  original_instructional_strategy: { label: 'Original strategy · Syllabus mapped', tone: 'text-slate-700' },
  legacy_demo_needs_remapping: { label: 'Legacy demo · Remapping needed', tone: 'text-amber-800' },
  temp_demo: { label: 'Temporary demonstration', tone: 'text-slate-500' },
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

  const visibleTopics = useMemo(() => {
    return MOE_SYLLABUS_TOPICS.filter((topic) => {
      if (selectedCohort !== 'all' && topic.cohort !== selectedCohort) return false;
      if (selectedStrand !== 'all' && topic.strand !== selectedStrand) return false;
      if (showOnlyGaps && getObjectivesForSyllabusTopic(topic, CURRICULUM_OBJECTIVES).length > 0) return false;
      return true;
    });
  }, [selectedCohort, selectedStrand, showOnlyGaps]);

  const auditAlerts = useMemo(() => {
    return CURRICULUM_OBJECTIVES.filter(
      (o) =>
        o.contentOrigin === 'legacy_demo_needs_remapping' ||
        (o.id === 'p4_angles_turns' && o.scopeNote),
    );
  }, []);

  const activeCohortMeta = selectedCohort === 'all' ? null : MOE_COHORTS.find((c) => c.key === selectedCohort);

  return (
    <div className="space-y-6">
      {/* Header & Source Reference */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <p className="text-xs font-medium text-slate-500">
              Authoritative source · MOE Primary Mathematics Syllabus (2021 Cohort · Updated Oct 2025)
            </p>
            <h2 className="text-xl font-semibold text-slate-900">
              Curriculum Completeness Dashboard (P1–P6)
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {MOE_SYLLABUS_2025_FRAMEWORK.cohortTransitionNote}{' '}
              {MOE_SYLLABUS_2025_FRAMEWORK.pathwayStructureNote}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFramework((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              {showFramework ? 'Hide framework' : 'Syllabus framework'}
            </button>
            <a
              href={MOE_SYLLABUS_PDF_URL}
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Open Oct 2025 PDF
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Summary KPI Strip — 7 Separate Completeness Indicators */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 pt-4 border-t border-slate-100 gap-4">
          <div>
            <p className="text-[11px] text-slate-500">1. Topics mapped</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-[#0F766E] mt-0.5">
              {totals.withContent}/{totals.extracted}
            </p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
              {Math.round((totals.withContent / Math.max(1, totals.extracted)) * 100)}% ({totals.outcomes} outcomes)
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">2. Objectives created</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {totals.objectivesCreated}
            </p>
            <p className="text-[11px] text-slate-500">
              {totals.objectivesMapped} syllabus-mapped
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">3. Teaching packages</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {totals.teaching}
            </p>
            <p className="text-[11px] text-slate-500">
              Visual + worked + notes
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">4. Practice complete</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {totals.practice}
            </p>
            <p className="text-[11px] text-slate-500">
              Guided + L0–L4 hints
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">5. Indep. verification</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {totals.independent}
            </p>
            <p className="text-[11px] text-slate-500">
              Check + transfer + retain
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">6. Adaptive integrated</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {totals.adaptive}
            </p>
            <p className="text-[11px] text-slate-500">
              WS02 SLP + evaluator
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">7. Educator reviewed</p>
            <p className={`text-xl font-semibold font-mono tabular-nums mt-0.5 ${reviews.filter((r) => r.status === 'validated' || r.status === 'approved_published').length === 0 ? 'text-amber-700' : 'text-[#0F766E]'}`}>
              {totals.reviewed}/{totals.objectivesCreated}
            </p>
            <p className="text-[11px] text-slate-500">
              {reviews.filter((r) => r.status === 'validated' || r.status === 'approved_published').length === 0
                ? '11 legacy seeds · 0 new QA'
                : 'Human reviews recorded'}
            </p>
          </div>
        </div>

        {/* Honesty Disclaimer */}
        <p className="text-[11px] text-slate-500 pt-3 border-t border-slate-100">
          {MOE_SYLLABUS_2025_FRAMEWORK.disclaimer}
        </p>
      </div>

      {/* Expandable Curriculum Framework Reference (pp. 5–28) */}
      {showFramework && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-xs">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Oct 2025 Syllabus Framework Reference (pp. 5–28)
            </h3>
            <span className="font-mono text-slate-500">Updated Oct 2025</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-2">
              <p className="font-semibold text-slate-900">4 Recurring Themes (pp. 8–10)</p>
              <ul className="space-y-1.5 text-slate-600">
                {MOE_SYLLABUS_2025_FRAMEWORK.recurringThemes.map((th) => (
                  <li key={th.name}>
                    <span className="font-medium text-slate-800">{th.name}</span>{' '}
                    <span className="font-mono text-[10px] text-slate-400">p.{th.page}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-2">
              <p className="font-semibold text-slate-900">6 Big Idea Clusters (pp. 11–12)</p>
              <ul className="space-y-1.5 text-slate-600">
                {MOE_SYLLABUS_2025_FRAMEWORK.bigIdeas.map((bi) => (
                  <li key={bi.name}>
                    <span className="font-medium text-slate-800">{bi.name}</span>{' '}
                    <span className="font-mono text-[10px] text-slate-400">p.{bi.page}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-2">
              <p className="font-semibold text-slate-900">Pentagon Framework (pp. 13–14)</p>
              <ul className="space-y-1.5 text-slate-600">
                {MOE_SYLLABUS_2025_FRAMEWORK.pentagonComponents.map((pc) => (
                  <li key={pc.name}>
                    <span className="font-medium text-slate-800">{pc.name}</span> — {pc.summary}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-2">
              <p className="font-semibold text-slate-900">Phases of Learning (pp. 19–20)</p>
              <ul className="space-y-1.5 text-slate-600">
                {MOE_SYLLABUS_2025_FRAMEWORK.pedagogyPhases.map((pp) => (
                  <li key={pp.phase}>
                    <span className="font-medium text-slate-800">{pp.phase}:</span>{' '}
                    {pp.approaches.join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Placement & Scope Audit Banner */}
      {auditAlerts.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-900 text-sm font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            Syllabus Audit Findings (Legacy Demonstration Content)
          </div>
          <div className="space-y-2 text-xs text-amber-900/90">
            {auditAlerts.map((obj) => (
              <div key={obj.id} className="flex flex-wrap items-start justify-between gap-2">
                <p className="leading-relaxed">
                  <span className="font-mono font-semibold">{obj.code}</span> ({obj.level} {obj.pathway} — {obj.title}):{' '}
                  {obj.scopeNote}
                </p>
                {onInspectObjective && (
                  <button
                    type="button"
                    onClick={() => onInspectObjective(obj.id)}
                    className="text-xs font-medium text-[#0F766E] hover:underline shrink-0"
                  >
                    Inspect record
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8-Cohort Completeness Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Completeness Across All 8 Level / Pathway Cohorts
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any cohort row to filter its official topics, numbered outcomes, and outstanding gaps below.
            </p>
          </div>
          {selectedCohort !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCohort('all')}
              className="text-xs font-medium text-[#0F766E] hover:underline"
            >
              Show all cohorts
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFB] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">Level / Pathway</th>
                <th className="px-3 py-3 font-medium text-right">PDF pp.</th>
                <th className="px-3 py-3 font-medium text-right">Topics</th>
                <th className="px-3 py-3 font-medium text-right">Obj.</th>
                <th className="px-3 py-3 font-medium text-right">Teaching</th>
                <th className="px-3 py-3 font-medium text-right">Practice</th>
                <th className="px-3 py-3 font-medium text-right">Indep.</th>
                <th className="px-3 py-3 font-medium text-right">Adaptive</th>
                <th className="px-3 py-3 font-medium text-right">Educator Rev.</th>
                <th className="px-4 py-3 font-medium w-44">Topic Coverage & Gaps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cohortStats.map((row) => {
                const isSelected = selectedCohort === row.cohort;
                const gapCount = row.outstandingGapTopics.length;
                return (
                  <tr
                    key={row.cohort}
                    onClick={() => setSelectedCohort(isSelected ? 'all' : row.cohort)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#0F766E]/8' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {row.label}
                      {row.misplacedOrDriftAlerts.length > 0 && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-600 inline-block ml-1.5"
                          aria-label="Scope or placement alert"
                        />
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {row.pdfPages}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900">
                      {row.topicsWithContent}/{row.officialTopicsExtracted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#0F766E] font-medium">
                      {row.objectivesCreated}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {row.originalTeachingCompleted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {row.practiceQuestionsCompleted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {row.independentVerificationCompleted}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {row.adaptiveIntegrationCompleted}
                    </td>
                    <td className={`px-3 py-3 text-right font-mono tabular-nums ${row.curriculumReviewCompleted === 0 ? 'text-amber-700' : 'text-[#0F766E]'}`}>
                      {row.curriculumReviewCompleted}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0F766E] rounded-full transition-all"
                            style={{ width: `${row.percentTopicsWithContent}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-slate-600 w-9 text-right">
                          {row.percentTopicsWithContent}%
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {gapCount} topic gap{gapCount === 1 ? '' : 's'} remaining
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Topic & Numbered Outcome Explorer */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {activeCohortMeta ? `${activeCohortMeta.label} — Official Topics` : 'Official Syllabus Topic Explorer'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeCohortMeta
                  ? activeCohortMeta.notes
                  : `Showing ${visibleTopics.length} of ${MOE_SYLLABUS_TOPICS.length} extracted topics with PDF page references.`}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showOnlyGaps}
                onChange={(e) => setShowOnlyGaps(e.target.checked)}
                className="accent-[#0F766E] w-4 h-4"
              />
              <span>Show only uncovered gaps</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value as 'all' | CohortKey)}
              className="min-h-[38px] bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="all">All 8 cohorts</option>
              {MOE_COHORTS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {STRAND_OPTIONS.map((strand) => (
                <button
                  key={strand}
                  type="button"
                  onClick={() => setSelectedStrand(strand)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    selectedStrand === strand
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {strand === 'all' ? 'All strands' : strand}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 max-h-[580px] overflow-y-auto">
          {visibleTopics.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No syllabus topics match the current filters (note: P5 Standard has no Statistics strand in the Oct 2025 PDF).
            </p>
          ) : (
            visibleTopics.map((topic) => {
              const isExpanded = expandedTopicId === topic.id;
              const mappedObjs = getObjectivesForSyllabusTopic(topic, CURRICULUM_OBJECTIVES);
              const hasContent = mappedObjs.length > 0;
              return (
                <div key={topic.id} className="bg-white">
                  <button
                    type="button"
                    onClick={() => setExpandedTopicId(isExpanded ? null : topic.id)}
                    className="w-full text-left px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">
                          {topic.level} {topic.pathway} · {topic.strand} · {topic.subStrand} ·{' '}
                          <span className="font-mono">p. {topic.pdfPage}</span>
                        </p>
                        <p className="text-sm font-medium text-slate-900 mt-0.5">
                          {topic.topicNumber}. {topic.topic}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 text-xs">
                      {hasContent ? (
                        <span className="font-medium text-[#0F766E]">
                          {mappedObjs.length} lesson{mappedObjs.length === 1 ? '' : 's'} mapped
                        </span>
                      ) : (
                        <span className="text-slate-400">Gap — no lesson yet</span>
                      )}
                      <p className="text-[11px] font-mono tabular-nums text-slate-500">
                        {topic.outcomes.length} outcomes
                      </p>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-12 pb-5 pt-1 bg-[#F8FAFB] border-t border-slate-100 space-y-4 text-xs">
                      <div className="space-y-1.5">
                        <p className="font-semibold text-slate-800">
                          Official Learning Outcomes (Oct 2025 PDF, p. {topic.pdfPage})
                        </p>
                        <ul className="space-y-1.5 text-slate-700">
                          {topic.outcomes.map((oc) => (
                            <li key={oc.ref} className="leading-relaxed">
                              <span className="font-mono font-medium text-slate-900 mr-2">{oc.ref}</span>
                              {oc.statement}
                              {oc.noCalculator && (
                                <span className="ml-2 text-[10px] font-medium text-amber-800">
                                  (without calculator)
                                </span>
                              )}
                              {oc.subPoints && oc.subPoints.length > 0 && (
                                <ul className="list-disc pl-8 mt-1 space-y-0.5 text-slate-600">
                                  {oc.subPoints.map((sp) => (
                                    <li key={sp}>{sp}</li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70">
                        <div>
                          <p className="font-medium text-slate-800">Related skills & processes</p>
                          <p className="text-slate-600 mt-0.5">
                            {[...topic.relatedSkills, ...topic.relatedProcesses].join(' · ')}
                          </p>
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">Prerequisite official topics</p>
                          <p className="text-slate-600 mt-0.5 font-mono text-[11px]">
                            {topic.prerequisites.length > 0 ? topic.prerequisites.join(', ') : 'Entry topic (none)'}
                          </p>
                        </div>
                      </div>

                      {mappedObjs.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/70 space-y-2">
                          <p className="font-semibold text-slate-800">Mapped Platform Lessons</p>
                          <div className="space-y-1.5">
                            {mappedObjs.map((obj) => {
                              const origin = obj.contentOrigin ? ORIGIN_LABELS[obj.contentOrigin] : ORIGIN_LABELS.temp_demo;
                              return (
                                <div
                                  key={obj.id}
                                  className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white border border-slate-200 rounded-lg"
                                >
                                  <div>
                                    <p className="font-medium text-slate-900">
                                      <span className="font-mono text-slate-500 mr-1.5">{obj.code}</span>
                                      {obj.title}
                                    </p>
                                    <p className={`text-[11px] ${origin.tone}`}>
                                      {origin.label} · {obj.officialSyllabusRef}
                                    </p>
                                  </div>
                                  {onInspectObjective && (
                                    <button
                                      type="button"
                                      onClick={() => onInspectObjective(obj.id)}
                                      className="text-xs font-medium text-[#0F766E] hover:underline"
                                    >
                                      Review lesson
                                    </button>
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
      </div>
    </div>
  );
};
