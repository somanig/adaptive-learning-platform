import { P6ReviewWorkspace } from './P6ReviewWorkspace';
import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  DollarSign,
  FlaskConical,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { CURRICULUM_OBJECTIVES, LEVEL_OPTIONS } from '../data/curriculum';
import {
  RELEASE_GATES,
  REQUIREMENTS_TRACEABILITY_MATRIX,
  WS10_COST_SNAPSHOT,
} from '../data/governance';
import { selectNextObjective } from '../lib/adaptiveEngine';
import { checkHintForAnswerLeak, runSafetyPreScreen } from '../lib/aiTutor';
import { evaluateDeterministicAnswer } from '../lib/mathEvaluator';
import { CurriculumCompletenessDashboard } from './CurriculumCompletenessDashboard';
import {
  MetaLine,
  NoticeBanner,
  SegmentedTabs,
  StatusLabel,
  SurfaceCard,
  WorkspaceButton,
  WorkspaceHeader,
  type SemanticTone,
} from './ui/DesignSystem';
import type {
  AIProvenanceRecord,
  AdaptiveConfig,
  AuditLogRecord,
  ContentReviewRecord,
  HintLevel,
  SyntheticLearner,
  UserRole,
} from '../types/domain';

interface RoleEntry {
  uid: string;
  email: string;
  role: UserRole;
  label: string;
}

interface Props {
  adaptiveConfig: AdaptiveConfig;
  getAuthToken: () => Promise<string | null>;
  onSaveConfig: (next: AdaptiveConfig) => void;
  learners: SyntheticLearner[];
  reviews: ContentReviewRecord[];
  auditLogs: AuditLogRecord[];
  aiProvenanceLogs: AIProvenanceRecord[];
  roleDirectory: RoleEntry[];
  onChangeRole: (uid: string, role: UserRole) => void;
}

type AdminTab = 'governance' | 'completeness' | 'logs' | 'readiness' | 'costs' | 'harness';

function gateTone(status: string): {
  tone: SemanticTone;
  icon: 'check' | 'clock' | 'alert' | 'circle';
} {
  const s = status.toLowerCase();
  if (s.includes('pass') || s.includes('done') || s.includes('complete')) {
    return { tone: 'fresh', icon: 'check' };
  }
  if (s.includes('blocked') || s.includes('fail') || s.includes('hold')) {
    return { tone: 'coral', icon: 'alert' };
  }
  if (s.includes('demo') || s.includes('partial') || s.includes('progress')) {
    return { tone: 'sunny', icon: 'clock' };
  }
  return { tone: 'lavender', icon: 'circle' };
}

export const AdminWorkspace: React.FC<Props> = ({
  getAuthToken,
  adaptiveConfig,
  onSaveConfig,
  learners,
  reviews,
  auditLogs,
  aiProvenanceLogs,
  roleDirectory,
  onChangeRole,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('governance');
  const [draft, setDraft] = useState<AdaptiveConfig>(adaptiveConfig);
  const [simLearnerId, setSimLearnerId] = useState(learners[0].profileId);
  const [savedNotice, setSavedNotice] = useState(false);

  // Live Verification Harness state
  const [leakHintInput, setLeakHintInput] = useState('Try shading 3 out of 4 parts, giving 3/4.');
  const [leakAnswerInput, setLeakAnswerInput] = useState('3/4');
  const [leakLevel, setLeakLevel] = useState<HintLevel>(1);
  const [leakStemInput, setLeakStemInput] = useState('Share 12 apples equally among 3 friends.');
  const [safetyInput, setSafetyInput] = useState(
    'My email is student@example.com and my NRIC is S1234567A.',
  );
  const [evalInput, setEvalInput] = useState('2/4');
  const [evalCanonical, setEvalCanonical] = useState('1/2');

  const simLearner = learners.find((l) => l.profileId === simLearnerId) ?? learners[0];

  const simRecommendation = useMemo(
    () =>
      selectNextObjective(
        simLearner.level,
        simLearner.pathway,
        simLearner.progress,
        draft,
        simLearner.priorityStrand,
      ),
    [simLearner, draft],
  );

  const leakResult = useMemo(
    () => checkHintForAnswerLeak(leakHintInput, leakAnswerInput, leakLevel, leakStemInput),
    [leakHintInput, leakAnswerInput, leakLevel, leakStemInput],
  );

  const safetyResult = useMemo(() => runSafetyPreScreen(safetyInput), [safetyInput]);

  const evalResult = useMemo(
    () =>
      evaluateDeterministicAnswer(evalInput, {
        evaluatorId: 'harness_eval',
        evaluatorVersion: 'eval-v1.0',
        evaluatorType: evalCanonical.includes('/')
          ? 'deterministic_fraction'
          : 'deterministic_numeric',
        canonicalAnswer: evalCanonical,
        allowEquivalentForms: true,
      }),
    [evalInput, evalCanonical],
  );

  const approvedCount = reviews.filter((r) => r.status === 'approved_published').length;
  const totalAttempts = learners.reduce(
    (sum, l) => sum + Object.values(l.progress).reduce((s, p) => s + p.attempts, 0),
    0,
  );

  const levelCoverage = useMemo(() => {
    const rows = LEVEL_OPTIONS.map((lvl) => {
      const objs = CURRICULUM_OBJECTIVES.filter((o) => o.level === lvl);
      const std = objs.filter((o) => o.pathway === 'Standard').length;
      const fnd = objs.filter((o) => o.pathway === 'Foundation').length;
      const core = objs.filter((o) => o.pathway !== 'Standard' && o.pathway !== 'Foundation').length;
      return { level: lvl, total: objs.length, std, fnd, core };
    });
    const maxTotal = Math.max(1, ...rows.map((r) => r.total));
    return { rows, maxTotal };
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      ...draft,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="space-y-7 animate-soft-rise">
      {/* Header */}
      <WorkspaceHeader
        kicker="Administrator governance console · RBAC protected · Synthetic mode"
        kickerIcon={<ShieldCheck className="h-4 w-4 text-[#992C22]" aria-hidden="true" />}
        title="Platform Governance & Verification"
        description="Configure adaptive proposal weights, inspect Oct 2025 syllabus coverage, review RBAC and AI provenance logs, and test deterministic safety guardrails live."
        rightSlot={
          <div className="rounded-xl bg-[#E9F9EE] border border-[#B9E6C5] px-3.5 py-2">
            <StatusLabel tone="fresh" icon="check" label="Synthetic data policy enforced" />
          </div>
        }
      />

      {/* Colourful KPI Strip */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <SurfaceCard tone="sky" padding="md">
          <p className="text-xs font-semibold text-[#0B5582]">P1–P6 objectives</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#182230]">
            {CURRICULUM_OBJECTIVES.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#2C4558]">Core, Standard & Foundation</p>
        </SurfaceCard>
        <SurfaceCard tone="turquoise" padding="md">
          <p className="text-xs font-semibold text-[#0A6355]">Published (demo)</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#182230]">
            {approvedCount}/{CURRICULUM_OBJECTIVES.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#2D4742]">Seeded synthetic catalogue</p>
        </SurfaceCard>
        <SurfaceCard tone="lavender" padding="md">
          <p className="text-xs font-semibold text-[#46329B]">Synthetic learners</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#182230]">
            {learners.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#3B2A85]">Zero real children&apos;s data</p>
        </SurfaceCard>
        <SurfaceCard tone="coral" padding="md">
          <p className="text-xs font-semibold text-[#992C22]">Observed events</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#182230]">
            {totalAttempts}
          </p>
          <p className="mt-0.5 text-[11px] text-[#7D241C]">Deterministic evidence log</p>
        </SurfaceCard>
      </section>

      {/* Real-Data P1–P6 Objective Coverage Chart */}
      <SurfaceCard tone="white" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#992C22]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#182230]">
              Objective coverage by level & pathway
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#4B5B70]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#55B9F5]" aria-hidden="true" />
              Core / Standard
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#40CDB5]" aria-hidden="true" />
              Foundation
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          {levelCoverage.rows.map((row) => {
            const primaryCount = row.std > 0 ? row.std : row.core;
            const primaryPct = (primaryCount / levelCoverage.maxTotal) * 100;
            const fndPct = (row.fnd / levelCoverage.maxTotal) * 100;
            return (
              <div key={row.level} className="grid grid-cols-12 items-center gap-3 text-xs">
                <span className="col-span-2 sm:col-span-1 font-bold text-[#182230]">
                  {row.level}
                </span>
                <div className="col-span-7 sm:col-span-9 flex h-5 w-full overflow-hidden rounded-full bg-[#EFEAE0]">
                  {primaryCount > 0 && (
                    <div
                      className="h-full bg-[#55B9F5] transition-all duration-300"
                      style={{ width: `${primaryPct}%` }}
                      title={`${row.level} ${row.std > 0 ? 'Standard' : 'Core'}: ${primaryCount}`}
                    />
                  )}
                  {row.fnd > 0 && (
                    <div
                      className="h-full bg-[#40CDB5] transition-all duration-300"
                      style={{ width: `${fndPct}%` }}
                      title={`${row.level} Foundation: ${row.fnd}`}
                    />
                  )}
                </div>
                <span className="col-span-3 sm:col-span-2 text-right font-mono font-semibold tabular-nums text-[#334155]">
                  {row.std > 0 ? `${row.std}S / ${row.fnd}F` : `${row.total} Core`}
                </span>
              </div>
            );
          })}
        </div>
      </SurfaceCard>

      {/* Tabs */}
      <details className="rounded-xl border bg-white p-3">
        <summary className="cursor-pointer font-semibold">P6 collaborative review and publishing</summary>
        <P6ReviewWorkspace getAuthToken={getAuthToken} />
      </details>
      <SegmentedTabs
        ariaLabel="Administrator governance sections"
        accent="coral"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'governance', label: 'Engine & Simulator', icon: SlidersHorizontal },
          { id: 'completeness', label: 'Oct 2025 Syllabus', icon: BookOpen },
          { id: 'logs', label: 'RBAC & Audit Logs', icon: ShieldCheck },
          { id: 'readiness', label: 'RTM & Gates (G1–G11)', icon: Activity },
          { id: 'costs', label: 'WS10 Cost Snapshot', icon: DollarSign },
          { id: 'harness', label: 'Live Guardrail Tester', icon: FlaskConical },
        ]}
      />

      {/* Tab 1: Governance & Recommendation Simulator */}
      {activeTab === 'governance' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <SurfaceCard tone="white" padding="lg" className="lg:col-span-7">
            <form onSubmit={handleSave} className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-[#182230]">
                  WS06 configurable proposal weights
                </h2>
                <p className="mt-0.5 text-xs text-[#4B5B70]">
                  Engineering proposal defaults—NOT approved WS02 mastery formulas.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                {(
                  [
                    ['wMisconception', 'Misconception priority weight', 0, 150, 5],
                    ['wReviewDue', 'Spaced review due weight', 0, 150, 5],
                    ['wActive', 'Active learning weight', 0, 120, 5],
                    ['wNew', 'New unassessed weight', 0, 100, 5],
                    ['wExtension', 'Extension / transfer weight', 0, 80, 5],
                    ['maxSuggestedMinutes', 'Session pause prompt (min)', 10, 45, 5],
                    ['varietyWindow', 'Recent variant-family window', 1, 5, 1],
                    ['spacedReviewDays', 'Spaced review interval (days)', 3, 21, 1],
                  ] as const
                ).map(([field, label, min, max, step]) => {
                  const isRootField = field === 'spacedReviewDays';
                  const val = isRootField ? draft.spacedReviewDays : draft.proposalWeights[field];
                  return (
                    <label
                      key={field}
                      className="rounded-xl bg-[#FFFCF6] border border-[#EAE4D8] p-3 space-y-2"
                    >
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-[#182230]">{label}</span>
                        <span className="font-mono font-bold tabular-nums text-[#0B5582]">{val}</span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={val}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          if (isRootField) {
                            setDraft({ ...draft, spacedReviewDays: num });
                          } else {
                            setDraft({
                              ...draft,
                              proposalWeights: { ...draft.proposalWeights, [field]: num },
                            });
                          }
                        }}
                        className="w-full"
                      />
                    </label>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-[#EFEAE0] space-y-2.5 text-xs font-medium text-[#182230]">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.enforceNoSelfRating}
                    onChange={(e) =>
                      setDraft({ ...draft, enforceNoSelfRating: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0E74B3]"
                  />
                  <span>Disable student self-rating of mastery everywhere</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showSimulatedAiLabel}
                    onChange={(e) =>
                      setDraft({ ...draft, showSimulatedAiLabel: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0E74B3]"
                  />
                  <span>Show clear “Simulated AI / rule-based guidance” labels</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showNoMoeDisclaimer}
                    onChange={(e) =>
                      setDraft({ ...draft, showNoMoeDisclaimer: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0E74B3]"
                  />
                  <span>Show “Not MOE-approved or officially validated” disclaimer</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <WorkspaceButton type="submit" variant="coral">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save configuration
                </WorkspaceButton>
                {savedNotice && (
                  <StatusLabel tone="fresh" icon="check" label="Configuration saved" />
                )}
              </div>
            </form>
          </SurfaceCard>

          <SurfaceCard tone="sky" padding="lg" className="lg:col-span-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0B5582]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Live deterministic preview</span>
              </div>
              <h2 className="text-base font-bold text-[#182230]">
                9-step recommendation simulator
              </h2>
              <p className="text-xs text-[#2C4558]">
                WS06 §8 output computed live under the slider weights on the left.
              </p>
            </div>

            <select
              value={simLearnerId}
              onChange={(e) => setSimLearnerId(e.target.value)}
              aria-label="Select simulated learner"
              className="w-full min-h-[44px] rounded-xl border border-[#BFE3FB] bg-white px-3.5 text-sm font-semibold text-[#182230]"
            >
              {learners.map((l) => (
                <option key={l.profileId} value={l.profileId}>
                  {l.alias} · {l.level} {l.pathway}
                </option>
              ))}
            </select>

            <div className="rounded-2xl bg-white/95 border border-[#BFE3FB] p-4 space-y-2.5 text-xs">
              <p className="font-mono font-bold text-[#0B5582]">{simRecommendation.ruleId}</p>
              <p className="text-base font-bold text-[#182230]">{simRecommendation.headline}</p>
              <p className="leading-relaxed text-[#4B5B70]">{simRecommendation.rationale}</p>
              <div className="pt-2.5 border-t border-[#EFEAE0]">
                <MetaLine
                  items={[
                    `Config: ${simRecommendation.configVersion}`,
                    `Candidates: ${simRecommendation.candidatesEvaluated}`,
                    `SLP: ${simRecommendation.slpAlgorithmVersion}`,
                  ]}
                />
              </div>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* Tab 2: Oct 2025 Official Syllabus & Completeness */}
      {activeTab === 'completeness' && <CurriculumCompletenessDashboard reviews={reviews} />}

      {/* Tab 3: RBAC, Audit Log & AI Provenance Log */}
      {activeTab === 'logs' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <SurfaceCard tone="white" padding="none" className="lg:col-span-6 overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EFEAE0] bg-[#FFEFED]/60">
                <h3 className="text-base font-bold text-[#182230]">
                  Role-based access directory
                </h3>
              </div>
              <div className="divide-y divide-[#F2ECE0]">
                {roleDirectory.map((entry) => (
                  <div
                    key={entry.uid}
                    className="px-5 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#182230] truncate">{entry.label}</p>
                      <p className="text-xs text-[#64748B] truncate">{entry.email}</p>
                    </div>
                    <select
                      value={entry.role}
                      aria-label={`Role for ${entry.label}`}
                      onChange={(e) => onChangeRole(entry.uid, e.target.value as UserRole)}
                      className="min-h-[40px] rounded-xl border border-[#DDD5C7] bg-white px-3 text-xs font-semibold text-[#182230] shrink-0"
                    >
                      <option value="student">Student</option>
                      <option value="parent">Parent / Guardian</option>
                      <option value="reviewer">Content Reviewer</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard tone="white" padding="none" className="lg:col-span-6 overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EFEAE0] bg-[#EEE8FF]/60">
                <h3 className="text-base font-bold text-[#182230]">Governance audit log</h3>
              </div>
              <div className="divide-y divide-[#F2ECE0] max-h-[340px] overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.logId} className="px-5 py-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <MetaLine items={[log.actorRole, log.action]} />
                      <span className="font-mono tabular-nums text-[#64748B]">
                        {new Date(log.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[#182230] leading-relaxed">{log.summary}</p>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard tone="white" padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFEAE0] bg-[#E8F6FE]/70">
              <h3 className="text-base font-bold text-[#182230]">
                AI provenance log (WS06 v2.0.0 — zero PII / zero chat transcripts)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFFCF6] text-[#4B5B70] border-b border-[#EAE4D8]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Correlation ID</th>
                    <th className="px-4 py-3 font-semibold">Task Version</th>
                    <th className="px-4 py-3 font-semibold">Hint Level</th>
                    <th className="px-4 py-3 font-semibold">Provider</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2ECE0]">
                  {aiProvenanceLogs.slice(0, 20).map((rec) => (
                    <tr
                      key={rec.requestId}
                      className="font-mono text-[11px] text-[#334155] hover:bg-[#FFFCF6]"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.correlationId}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.taskVersionId}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap font-bold text-[#46329B]">
                        L{rec.hintLevel}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.providerId}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.status}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.validationOutcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* Tab 4: RTM & Release Gates G1–G11 */}
      {activeTab === 'readiness' && (
        <div className="space-y-6">
          <SurfaceCard tone="white" padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFEAE0]">
              <h3 className="text-base font-bold text-[#182230]">
                WS09 release readiness gates (G1–G11)
              </h3>
              <p className="mt-0.5 text-xs text-[#4B5B70]">
                Production release requires explicit written owner approval after G1–G10 pass.
              </p>
            </div>
            <div className="divide-y divide-[#F2ECE0]">
              {RELEASE_GATES.map((g) => {
                const { tone, icon } = gateTone(g.status);
                return (
                  <div
                    key={g.id}
                    className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-4 text-xs hover:bg-[#FFFCF6]"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-[#182230]">
                        <span className="font-mono font-bold text-[#992C22] mr-2">{g.id}</span>
                        {g.name}
                      </p>
                      <p className="text-[#4B5B70] leading-relaxed">{g.note}</p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <StatusLabel
                        tone={tone}
                        icon={icon}
                        label={g.status.replace(/_/g, ' ')}
                      />
                      <p className="text-[11px] font-medium text-[#64748B]">{g.owner}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>

          <SurfaceCard tone="white" padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFEAE0]">
              <h3 className="text-base font-bold text-[#182230]">
                Requirements traceability matrix (WS00–WS10)
              </h3>
            </div>
            <div className="divide-y divide-[#F2ECE0]">
              {REQUIREMENTS_TRACEABILITY_MATRIX.map((r) => {
                const { tone, icon } = gateTone(r.status);
                return (
                  <div key={r.id} className="px-5 py-3.5 space-y-1 text-xs hover:bg-[#FFFCF6]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[#182230]">
                        <span className="font-mono font-bold text-[#0B5582] mr-2">{r.id}</span>
                        {r.workspace} · {r.requirement}
                      </p>
                      <StatusLabel
                        tone={tone}
                        icon={icon}
                        label={r.status.replace(/_/g, ' ')}
                      />
                    </div>
                    <p className="text-[#4B5B70]">{r.implementationNote}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">Ref: {r.evidenceRef}</p>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* Tab 5: WS10 Cost Snapshot */}
      {activeTab === 'costs' && (
        <div className="space-y-4">
          <NoticeBanner
            tone="peach"
            title="WS10 planning notice — no paid services active"
          >
            The S$500/month figure in WS00/WS10 is a planning target only—NOT an approved budget or spending ceiling. All vendor rates remain unverified pending owner check.
          </NoticeBanner>

          <SurfaceCard tone="white" padding="none" className="overflow-hidden">
            <div className="divide-y divide-[#F2ECE0]">
              {WS10_COST_SNAPSHOT.map((c) => (
                <div
                  key={c.category}
                  className="px-5 py-4 grid grid-cols-1 gap-2.5 md:grid-cols-12 text-xs hover:bg-[#FFFCF6]"
                >
                  <div className="md:col-span-3 font-bold text-[#182230]">{c.category}</div>
                  <div className="md:col-span-3 font-medium text-[#0A6355]">
                    Demo: {c.currentDemoMode}
                  </div>
                  <div className="md:col-span-3 text-[#334155]">Target: {c.targetStackRef}</div>
                  <div className="md:col-span-3 font-semibold text-[#824016]">
                    {c.verifiedCost}
                  </div>
                  <p className="md:col-span-12 text-[#64748B]">{c.notes}</p>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* Tab 6: Live Guardrail & Evaluator Test Harness */}
      {activeTab === 'harness' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <SurfaceCard tone="lilac" padding="md" className="space-y-3.5 text-xs">
            <div>
              <h3 className="text-sm font-bold text-[#182230]">WS06 Answer-Leak Guard</h3>
              <p className="text-[11px] text-[#3B2A85]">Checks L0–L3 hints against canonical answers</p>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-[#182230]">Canonical answer</span>
              <input
                type="text"
                value={leakAnswerInput}
                onChange={(e) => setLeakAnswerInput(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#D4C7FA] bg-white px-3 font-mono text-[#182230]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#182230]">
                Hint level (L0–L3 checked, L4 exempt)
              </span>
              <select
                value={leakLevel}
                onChange={(e) => setLeakLevel(Number(e.target.value) as HintLevel)}
                className="w-full min-h-[40px] rounded-xl border border-[#D4C7FA] bg-white px-3 text-[#182230]"
              >
                {[0, 1, 2, 3, 4].map((lv) => (
                  <option key={lv} value={lv}>
                    L{lv}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#182230]">
                Question stem (false-positive guard)
              </span>
              <input
                type="text"
                value={leakStemInput}
                onChange={(e) => setLeakStemInput(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#D4C7FA] bg-white px-3 text-[#182230]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#182230]">Candidate hint text</span>
              <textarea
                rows={3}
                value={leakHintInput}
                onChange={(e) => setLeakHintInput(e.target.value)}
                className="w-full rounded-xl border border-[#D4C7FA] bg-white p-2.5 text-[#182230] resize-none"
              />
            </label>
            <div className="rounded-xl bg-white/95 border border-[#D4C7FA] p-3 space-y-1">
              <StatusLabel
                tone={leakResult.leaked ? 'coral' : 'fresh'}
                icon={leakResult.leaked ? 'alert' : 'check'}
                label={`Verdict: ${leakResult.verdict}`}
              />
              {leakResult.reason && <p className="text-[#4B5B70]">{leakResult.reason}</p>}
              {leakResult.matchedToken && (
                <p className="font-mono text-[#64748B]">Matched: {leakResult.matchedToken}</p>
              )}
            </div>
          </SurfaceCard>

          <SurfaceCard tone="coral" padding="md" className="space-y-3.5 text-xs">
            <div>
              <h3 className="text-sm font-bold text-[#182230]">WS06 Safety & PII Pre-Screen</h3>
              <p className="text-[11px] text-[#7D241C]">Redacts emails, NRIC & detects distress cues</p>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-[#182230]">Test input</span>
              <textarea
                rows={5}
                value={safetyInput}
                onChange={(e) => setSafetyInput(e.target.value)}
                className="w-full rounded-xl border border-[#F9C6C0] bg-white p-2.5 text-[#182230] resize-none"
              />
            </label>
            <div className="rounded-xl bg-white/95 border border-[#F9C6C0] p-3 space-y-1.5">
              <StatusLabel
                tone={
                  safetyResult.distressDetected
                    ? 'sunny'
                    : safetyResult.piiRedacted
                      ? 'coral'
                      : 'fresh'
                }
                icon={
                  safetyResult.distressDetected || safetyResult.piiRedacted ? 'alert' : 'check'
                }
                label={
                  safetyResult.distressDetected
                    ? 'DISTRESS ESCALATION'
                    : safetyResult.piiRedacted
                      ? 'PII REDACTED'
                      : 'SAFE'
                }
              />
              <p className="text-[#334155] leading-relaxed">
                {safetyResult.distressDetected
                  ? safetyResult.calmMessage
                  : safetyResult.sanitizedText}
              </p>
            </div>
          </SurfaceCard>

          <SurfaceCard tone="turquoise" padding="md" className="space-y-3.5 text-xs">
            <div>
              <h3 className="text-sm font-bold text-[#182230]">
                WS03 Deterministic Math Evaluator
              </h3>
              <p className="text-[11px] text-[#0A6355]">Exact equivalent fraction & numeric checking</p>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-[#182230]">Expected answer</span>
              <input
                type="text"
                value={evalCanonical}
                onChange={(e) => setEvalCanonical(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#B2EAE0] bg-white px-3 font-mono text-[#182230]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#182230]">Student input</span>
              <input
                type="text"
                value={evalInput}
                onChange={(e) => setEvalInput(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#B2EAE0] bg-white px-3 font-mono text-[#182230]"
              />
            </label>
            <div className="rounded-xl bg-white/95 border border-[#B2EAE0] p-3 space-y-1.5">
              <StatusLabel
                tone={evalResult.outcome === 'correct' ? 'fresh' : 'sunny'}
                icon={evalResult.outcome === 'correct' ? 'check' : 'clock'}
                label={`Outcome: ${evalResult.outcome} (score: ${evalResult.score})`}
              />
              <p className="font-mono text-[#64748B]">
                Normalized: {evalResult.normalizedValue || '(empty)'}
              </p>
              <p className="text-[#334155] leading-relaxed">{evalResult.feedback}</p>
            </div>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
};
