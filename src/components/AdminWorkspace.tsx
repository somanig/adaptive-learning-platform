import React, { useMemo, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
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
  onSaveConfig: (next: AdaptiveConfig) => void;
  learners: SyntheticLearner[];
  reviews: ContentReviewRecord[];
  auditLogs: AuditLogRecord[];
  aiProvenanceLogs: AIProvenanceRecord[];
  roleDirectory: RoleEntry[];
  onChangeRole: (uid: string, role: UserRole) => void;
}

type AdminTab = 'governance' | 'completeness' | 'logs' | 'readiness' | 'costs' | 'harness';

export const AdminWorkspace: React.FC<Props> = ({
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
  const [safetyInput, setSafetyInput] = useState('My email is student@example.com and my NRIC is S1234567A.');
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
        evaluatorType: evalCanonical.includes('/') ? 'deterministic_fraction' : 'deterministic_numeric',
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      ...draft,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'governance', label: 'Engine & Simulator' },
    { id: 'completeness', label: 'Oct 2025 Syllabus' },
    { id: 'logs', label: 'RBAC & Audit Logs' },
    { id: 'readiness', label: 'RTM & Gates (G1–G11)' },
    { id: 'costs', label: 'WS10 Cost Snapshot' },
    { id: 'harness', label: 'Live Guardrail Tester' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Administrator governance console · RBAC protected · Synthetic mode
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">Platform Governance & Verification</h1>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          Synthetic data policy enforced
        </span>
      </div>

      {/* KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">P1–P6 objectives</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {CURRICULUM_OBJECTIVES.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Published (demo)</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F766E] mt-1">
            {approvedCount}/{CURRICULUM_OBJECTIVES.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Synthetic learners</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {learners.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Observed events</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {totalAttempts}
          </p>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Governance & Recommendation Simulator */}
      {activeTab === 'governance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                WS06 Configurable Proposal Weights
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Engineering proposal defaults — NOT approved WS02 mastery formulas.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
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
                  <label key={field} className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-700">{label}</span>
                      <span className="font-mono tabular-nums text-slate-900">{val}</span>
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
                      className="w-full accent-[#0F766E]"
                    />
                  </label>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enforceNoSelfRating}
                  onChange={(e) => setDraft({ ...draft, enforceNoSelfRating: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4"
                />
                <span>Disable student self-rating of mastery everywhere</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showSimulatedAiLabel}
                  onChange={(e) => setDraft({ ...draft, showSimulatedAiLabel: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4"
                />
                <span>Show clear “Simulated AI / rule-based guidance” labels</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showNoMoeDisclaimer}
                  onChange={(e) => setDraft({ ...draft, showNoMoeDisclaimer: e.target.checked })}
                  className="accent-[#0F766E] w-4 h-4"
                />
                <span>Show “Not MOE-approved or officially validated” disclaimer</span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="submit"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Save configuration
              </button>
              {savedNotice && <span className="text-xs font-medium text-emerald-700">Configuration saved</span>}
            </div>
          </form>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900">9-Step Recommendation Simulator</h2>
              <p className="text-xs text-slate-500">
                Deterministic WS06 §8 output under current proposal weights.
              </p>
            </div>
            <select
              value={simLearnerId}
              onChange={(e) => setSimLearnerId(e.target.value)}
              className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-900"
            >
              {learners.map((l) => (
                <option key={l.profileId} value={l.profileId}>
                  {l.alias} · {l.level} {l.pathway}
                </option>
              ))}
            </select>

            <div className="p-4 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-2 text-xs">
              <p className="font-mono text-[#0F766E] font-medium">
                {simRecommendation.ruleId}
              </p>
              <p className="text-sm font-semibold text-slate-900">{simRecommendation.headline}</p>
              <p className="text-slate-600 leading-relaxed">{simRecommendation.rationale}</p>
              <div className="pt-2 border-t border-slate-200/70 grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-500">
                <span>Config: {simRecommendation.configVersion}</span>
                <span>Candidates: {simRecommendation.candidatesEvaluated}</span>
                <span className="col-span-2">SLP: {simRecommendation.slpAlgorithmVersion}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-700 mb-2">Coverage by Level</p>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {LEVEL_OPTIONS.map((lvl) => {
                  const count = CURRICULUM_OBJECTIVES.filter((o) => o.level === lvl).length;
                  const std = CURRICULUM_OBJECTIVES.filter((o) => o.level === lvl && o.pathway === 'Standard').length;
                  const fnd = CURRICULUM_OBJECTIVES.filter((o) => o.level === lvl && o.pathway === 'Foundation').length;
                  return (
                    <div key={lvl} className="p-2.5 bg-[#F8FAFB] rounded-lg border border-slate-200">
                      <p className="font-semibold text-slate-900">{lvl}</p>
                      <p className="font-mono tabular-nums text-[11px] text-slate-500">
                        {std > 0 ? `${std}S / ${fnd}F` : `${count} Core`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Oct 2025 Official Syllabus & Completeness */}
      {activeTab === 'completeness' && (
        <CurriculumCompletenessDashboard reviews={reviews} />
      )}

      {/* Tab 2: RBAC, AI Provenance Log & Audit Log */}
      {activeTab === 'logs' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-semibold text-slate-900">Role-Based Access Directory</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {roleDirectory.map((entry) => (
                  <div key={entry.uid} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{entry.label}</p>
                      <p className="text-xs text-slate-500 truncate">{entry.email}</p>
                    </div>
                    <select
                      value={entry.role}
                      onChange={(e) => onChangeRole(entry.uid, e.target.value as UserRole)}
                      className="min-h-[40px] bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 shrink-0"
                    >
                      <option value="student">Student</option>
                      <option value="parent">Parent / Guardian</option>
                      <option value="reviewer">Content Reviewer</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-semibold text-slate-900">Governance Audit Log</h3>
              </div>
              <div className="divide-y divide-slate-100 max-h-[320px] overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.logId} className="px-6 py-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span>{log.actorRole} · {log.action}</span>
                      <span className="font-mono tabular-nums">
                        {new Date(log.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-slate-800 leading-relaxed">{log.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">
                AI Provenance Log (WS06 v2.0.0 — Zero PII / Zero Chat Transcripts)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFB] text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Correlation ID</th>
                    <th className="px-4 py-2.5 font-medium">Task Version</th>
                    <th className="px-4 py-2.5 font-medium">Hint Level</th>
                    <th className="px-4 py-2.5 font-medium">Provider</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {aiProvenanceLogs.slice(0, 20).map((rec) => (
                    <tr key={rec.requestId} className="font-mono text-[11px] text-slate-700">
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.correlationId}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.taskVersionId}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">L{rec.hintLevel}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.providerId}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.status}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{rec.validationOutcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: RTM & Release Gates G1–G11 */}
      {activeTab === 'readiness' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">
                WS09 Release Readiness Gates (G1–G11)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Production release requires explicit written owner approval after G1–G10 pass.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {RELEASE_GATES.map((g) => (
                <div key={g.id} className="px-6 py-3.5 flex flex-wrap items-start justify-between gap-4 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-slate-900">
                      <span className="font-mono text-slate-500 mr-2">{g.id}</span>
                      {g.name}
                    </p>
                    <p className="text-slate-600">{g.note}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-medium text-slate-800">{g.status.replace(/_/g, ' ')}</p>
                    <p className="text-slate-500">{g.owner}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">
                Requirements Traceability Matrix (WS00–WS10)
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {REQUIREMENTS_TRACEABILITY_MATRIX.map((r) => (
                <div key={r.id} className="px-6 py-3.5 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-slate-900">
                      <span className="font-mono text-slate-500 mr-2">{r.id}</span>
                      {r.workspace} · {r.requirement}
                    </p>
                    <span className="font-mono text-[#0F766E]">{r.status.replace(/_/g, ' ')}</span>
                  </div>
                  <p className="text-slate-600">{r.implementationNote}</p>
                  <p className="text-[11px] font-mono text-slate-500">Ref: {r.evidenceRef}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: WS10 Cost Snapshot */}
      {activeTab === 'costs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 space-y-1">
            <h3 className="text-base font-semibold text-slate-900">
              WS10 Cost & Operations Snapshot (No Paid Services Active)
            </h3>
            <p className="text-xs text-slate-600">
              The S$500/month figure in WS00/WS10 is a planning target only — NOT an approved budget or spending ceiling. All vendor rates remain unverified pending owner check.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {WS10_COST_SNAPSHOT.map((c) => (
              <div key={c.category} className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                <div className="md:col-span-3 font-semibold text-slate-900">{c.category}</div>
                <div className="md:col-span-3 text-slate-700">Demo: {c.currentDemoMode}</div>
                <div className="md:col-span-3 text-slate-700">Target: {c.targetStackRef}</div>
                <div className="md:col-span-3 text-amber-800">{c.verifiedCost}</div>
                <p className="md:col-span-12 text-slate-500">{c.notes}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Live Guardrail & Evaluator Test Harness */}
      {activeTab === 'harness' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">WS06 Answer-Leak Guard</h3>
            <label className="block space-y-1">
              <span className="text-slate-600">Canonical Answer</span>
              <input
                type="text"
                value={leakAnswerInput}
                onChange={(e) => setLeakAnswerInput(e.target.value)}
                className="w-full min-h-[38px] border border-slate-200 rounded-lg px-3 font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-600">Hint Level (L0–L3 checked, L4 exempt)</span>
              <select
                value={leakLevel}
                onChange={(e) => setLeakLevel(Number(e.target.value) as HintLevel)}
                className="w-full min-h-[38px] border border-slate-200 rounded-lg px-3 bg-white"
              >
                {[0, 1, 2, 3, 4].map((lv) => (
                  <option key={lv} value={lv}>L{lv}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-slate-600">Question Stem (false-positive guard)</span>
              <input
                type="text"
                value={leakStemInput}
                onChange={(e) => setLeakStemInput(e.target.value)}
                className="w-full min-h-[38px] border border-slate-200 rounded-lg px-3"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-600">Candidate Hint Text</span>
              <textarea
                rows={3}
                value={leakHintInput}
                onChange={(e) => setLeakHintInput(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2.5 resize-none"
              />
            </label>
            <div className="p-3 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-1">
              <p className={`font-mono font-semibold ${leakResult.leaked ? 'text-red-700' : 'text-emerald-700'}`}>
                Verdict: {leakResult.verdict}
              </p>
              {leakResult.reason && <p className="text-slate-600">{leakResult.reason}</p>}
              {leakResult.matchedToken && (
                <p className="font-mono text-slate-500">Matched: {leakResult.matchedToken}</p>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">WS06 Safety & PII Pre-Screen</h3>
            <label className="block space-y-1">
              <span className="text-slate-600">Test Input</span>
              <textarea
                rows={4}
                value={safetyInput}
                onChange={(e) => setSafetyInput(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2.5 resize-none"
              />
            </label>
            <div className="p-3 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-1.5">
              <p className={`font-mono font-semibold ${safetyResult.distressDetected ? 'text-amber-800' : 'text-emerald-700'}`}>
                {safetyResult.distressDetected
                  ? 'DISTRESS ESCALATION'
                  : safetyResult.piiRedacted
                  ? 'PII REDACTED'
                  : 'SAFE'}
              </p>
              <p className="text-slate-700">
                {safetyResult.distressDetected ? safetyResult.calmMessage : safetyResult.sanitizedText}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">WS03 Deterministic Math Evaluator</h3>
            <label className="block space-y-1">
              <span className="text-slate-600">Expected Answer</span>
              <input
                type="text"
                value={evalCanonical}
                onChange={(e) => setEvalCanonical(e.target.value)}
                className="w-full min-h-[38px] border border-slate-200 rounded-lg px-3 font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-600">Student Input</span>
              <input
                type="text"
                value={evalInput}
                onChange={(e) => setEvalInput(e.target.value)}
                className="w-full min-h-[38px] border border-slate-200 rounded-lg px-3 font-mono"
              />
            </label>
            <div className="p-3 rounded-lg bg-[#F8FAFB] border border-slate-200 space-y-1">
              <p className={`font-mono font-semibold ${evalResult.outcome === 'correct' ? 'text-emerald-700' : 'text-slate-800'}`}>
                Outcome: {evalResult.outcome} (score: {evalResult.score})
              </p>
              <p className="font-mono text-slate-500">Normalized: {evalResult.normalizedValue || '(empty)'}</p>
              <p className="text-slate-600">{evalResult.feedback}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
