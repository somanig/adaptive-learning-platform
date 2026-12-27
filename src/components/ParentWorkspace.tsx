import React, { useMemo, useState } from 'react';
import { Clock, Home, Save, ShieldCheck } from 'lucide-react';
import { CURRICULUM_OBJECTIVES, getObjectivesForLearner } from '../data/curriculum';
import { internalStateLabel, selectNextObjective } from '../lib/adaptiveEngine';
import type {
  AdaptiveConfig,
  ConsentRecord,
  SyntheticLearner,
} from '../types/domain';

interface Props {
  learners: SyntheticLearner[];
  selectedLearnerId: string;
  consentRecords: ConsentRecord[];
  adaptiveConfig: AdaptiveConfig;
  onSelectLearner: (profileId: string) => void;
  onSavePreferences: (
    profileId: string,
    prefs: { dailyTargetMinutes: number; priorityStrand: string; guardianNote: string },
  ) => void;
  onUpdateConsent: (consent: ConsentRecord) => void;
  onUpdateContextStatus: (
    profileId: string,
    status: 'confirmed' | 'provisional_unconfirmed',
  ) => void;
}

const STRAND_OPTIONS = [
  'Whole Numbers',
  'Fractions & Decimals',
  'Ratio & Percentage',
  'Measurement & Geometry',
  'Data Analysis',
  'Algebra',
];

export const ParentWorkspace: React.FC<Props> = ({
  learners,
  selectedLearnerId,
  consentRecords,
  adaptiveConfig,
  onSelectLearner,
  onSavePreferences,
  onUpdateConsent,
  onUpdateContextStatus,
}) => {
  const learner = learners.find((l) => l.profileId === selectedLearnerId) ?? learners[0];
  const [targetMinutes, setTargetMinutes] = useState(learner.dailyTargetMinutes);
  const [priorityStrand, setPriorityStrand] = useState(learner.priorityStrand);
  const [guardianNote, setGuardianNote] = useState(learner.guardianNote);
  const [savedNotice, setSavedNotice] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const consent = consentRecords.find((c) => c.learnerId === learner.profileId);

  const handleLearnerSwitch = (id: string) => {
    onSelectLearner(id);
    const next = learners.find((l) => l.profileId === id);
    if (next) {
      setTargetMinutes(next.dailyTargetMinutes);
      setPriorityStrand(next.priorityStrand);
      setGuardianNote(next.guardianNote);
      setSavedNotice(false);
    }
  };

  const levelObjectives = useMemo(
    () => getObjectivesForLearner(learner.level, learner.pathway),
    [learner.level, learner.pathway],
  );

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

  const developingObjectives = useMemo(
    () =>
      levelObjectives.filter((o) => {
        const p = learner.progress[o.id];
        return !p || p.status !== 'demonstrated_independently';
      }),
    [levelObjectives, learner.progress],
  );

  const observedMisconceptions = useMemo(() => {
    const items: { objectiveTitle: string; title: string; remediation: string }[] = [];
    for (const [objId, prog] of Object.entries(learner.progress)) {
      const obj = CURRICULUM_OBJECTIVES.find((o) => o.id === objId);
      if (!obj) continue;
      for (const code of prog.misconceptionTags) {
        const misc = obj.commonMisconceptions.find((m) => m.code === code);
        if (misc) {
          items.push({
            objectiveTitle: obj.title,
            title: misc.title,
            remediation: misc.remediation,
          });
        }
      }
    }
    return items;
  }, [learner.progress]);

  const progressEntries = Object.values(learner.progress);
  const indTotal = progressEntries.reduce((s, p) => s + p.independentTotal, 0);
  const indCorrect = progressEntries.reduce((s, p) => s + p.independentCorrect, 0);
  const demonstratedCount = levelObjectives.filter(
    (o) => learner.progress[o.id]?.status === 'demonstrated_independently',
  ).length;
  const unassessedCount = levelObjectives.filter(
    (o) => !learner.progress[o.id] || learner.progress[o.id].status === 'not_assessed',
  ).length;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreferences(learner.profileId, {
      dailyTargetMinutes: targetMinutes,
      priorityStrand,
      guardianNote,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleToggleConsentStatus = () => {
    const nextStatus = consent?.status === 'revoked' ? 'active' : 'revoked';
    onUpdateConsent({
      consentId: consent?.consentId ?? `consent_${learner.profileId}`,
      learnerId: learner.profileId,
      guardianLabel: consent?.guardianLabel ?? 'Synthetic Guardian Demo Account',
      coreLearningConsent: nextStatus === 'active',
      aiSimulationNoticeAccepted: nextStatus === 'active',
      contextConfirmed: learner.contextStatus === 'confirmed',
      contextStatus: learner.contextStatus,
      policyVersion: consent?.policyVersion ?? 'demo-policy-v0.2',
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Parent & guardian workspace (PAR-01 / PAR-02 / PAR-03) · Synthetic data only
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">Guardian Learning Summary</h1>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <span>Linked demo learner</span>
          <select
            value={learner.profileId}
            onChange={(e) => handleLearnerSwitch(e.target.value)}
            className="min-h-[44px] bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            {learners.map((l) => (
              <option key={l.profileId} value={l.profileId}>
                {l.alias} · {l.level} {l.pathway}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Overview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500">
              {learner.contextStatus === 'confirmed'
                ? 'Context confirmed (synthetic demo)'
                : 'Provisional starting context — confirm below if ready'}
            </p>
            <h2 className="text-lg font-semibold text-slate-900">
              {learner.alias} · {learner.level} {learner.pathway}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              This summary separates directly observed practice from system recommendations. It uses plain, evidence-aware wording without raw confidence numbers or permanent labels. Not an official grade or MOE assessment.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-500">This week</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {learner.weeklyMinutesLogged} min
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Demonstrated</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#0F766E] mt-0.5">
                {demonstratedCount}/{levelObjectives.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Not assessed</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {unassessedCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Independent checks</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {indTotal > 0 ? `${indCorrect}/${indTotal}` : 'None yet'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[200px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/parent_home_study_1798355856055.jpg"
              alt="Calm wooden study table with notebook, ruler, and measuring cup by a Singapore apartment window"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 to-teal-50">
              <Home className="w-8 h-8 text-[#0F766E] mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">Calm Home Reinforcement</p>
            </div>
          )}
        </div>
      </div>

      {/* Observed Activity vs System Recommendation + Consent & Context */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0F766E]">System recommendation (adaptive proposal)</p>
            <h3 className="text-base font-semibold text-slate-900">{recommendation.headline}</h3>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">{recommendation.rationale}</p>
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            Recommendation rule: <span className="font-mono">{recommendation.ruleId}</span> · Estimated session:{' '}
            <span className="font-mono tabular-nums">{recommendation.estimatedMinutes} min</span> · Separate from observed evidence below.
          </p>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">Consent & Context Controls</h3>
          </div>

          <div className="space-y-3 text-xs text-slate-700">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <p className="font-medium text-slate-900">Synthetic demo consent</p>
                <p className="text-slate-500 mt-0.5">
                  Status: {consent?.status === 'revoked' ? 'Revoked (paused)' : 'Active'} · Policy{' '}
                  {consent?.policyVersion ?? 'demo-policy-v0.2'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleConsentStatus}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                  consent?.status === 'revoked'
                    ? 'bg-[#0F766E] text-white border-[#0F766E] hover:bg-[#115E59]'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {consent?.status === 'revoked' ? 'Restore consent' : 'Revoke consent'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900">Level & pathway context</p>
                <p className="text-slate-500 mt-0.5">
                  {learner.contextStatus === 'confirmed'
                    ? 'Confirmed by guardian'
                    : 'Provisional / unconfirmed'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateContextStatus(
                    learner.profileId,
                    learner.contextStatus === 'confirmed' ? 'provisional_unconfirmed' : 'confirmed',
                  )
                }
                className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                {learner.contextStatus === 'confirmed' ? 'Mark provisional' : 'Confirm context'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Observed Concepts to Reinforce + Screen-Free Home Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900">Provisional Patterns to Notice</h3>
            <p className="text-xs text-slate-500">
              Early observations only — never permanent labels. One or two attempts do not define ability.
            </p>
          </div>
          {observedMisconceptions.length === 0 ? (
            <p className="text-sm text-slate-600">
              We are still gathering observations across topics. No recurring patterns are noted right now.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {observedMisconceptions.map((item, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <p className="text-xs text-slate-500">{item.objectiveTitle}</p>
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.remediation}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Screen-Free Home Activities</h3>
          <div className="divide-y divide-slate-100">
            {developingObjectives.slice(0, 3).map((obj) => (
              <div key={obj.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <p className="text-xs text-slate-500">
                  {obj.title} · {obj.parentHomeActivity.setting}
                </p>
                <p className="text-sm font-medium text-slate-900">{obj.parentHomeActivity.title}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{obj.parentHomeActivity.steps}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Topic Evidence Snapshot (Observed Activity) + Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Observed Topic Progress</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Not assessed areas are listed separately from topics currently being practised.
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {levelObjectives.map((obj) => {
              const p = learner.progress[obj.id];
              const state = p?.status ?? 'not_assessed';
              return (
                <div
                  key={obj.id}
                  className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{obj.title}</p>
                    <p className="text-xs text-slate-500">
                      {obj.strand} · {obj.topic}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-medium ${
                        state === 'demonstrated_independently'
                          ? 'text-[#0F766E]'
                          : state === 'not_assessed'
                          ? 'text-slate-500'
                          : 'text-slate-800'
                      }`}
                    >
                      {internalStateLabel(state)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      {p && p.attempts > 0
                        ? `${p.attempts} observed · ${p.distinctEvidenceGroups} varied set${p.distinctEvidenceGroups === 1 ? '' : 's'}`
                        : 'Not yet explored'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit"
        >
          <h3 className="text-base font-semibold text-slate-900">Support Goals & Notes</h3>
          <label className="block text-xs space-y-1.5">
            <span className="font-medium text-slate-700">
              Daily target session length ({targetMinutes} min)
            </span>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={targetMinutes}
              onChange={(e) => setTargetMinutes(Number(e.target.value))}
              className="w-full accent-[#0F766E]"
            />
          </label>
          <label className="block text-xs space-y-1.5">
            <span className="font-medium text-slate-700">Priority strand for adaptive selection</span>
            <select
              value={priorityStrand}
              onChange={(e) => setPriorityStrand(e.target.value)}
              className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              {STRAND_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs space-y-1.5">
            <span className="font-medium text-slate-700">
              Guardian note (private synthetic workspace)
            </span>
            <textarea
              rows={3}
              maxLength={600}
              value={guardianNote}
              onChange={(e) => setGuardianNote(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            />
          </label>
          <div className="flex items-center justify-between pt-1">
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              Save preferences
            </button>
            {savedNotice && <span className="text-xs font-medium text-emerald-700">Saved</span>}
          </div>
        </form>
      </div>

      {/* Recent Learning History Timeline */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-500" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">Recent Learning History</h3>
        </div>
        {learner.attempts.length === 0 ? (
          <p className="px-6 py-6 text-sm text-slate-600">
            No recent session entries yet. Calm observations appear here after completing practice or diagnostic activities.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[280px] overflow-y-auto">
            {learner.attempts.slice(0, 12).map((att) => {
              const obj = CURRICULUM_OBJECTIVES.find((o) => o.id === att.objectiveId);
              const modeLabel =
                att.mode === 'diagnostic'
                  ? 'Warm-up check'
                  : att.mode === 'independent'
                  ? 'Independent check'
                  : att.mode === 'transfer'
                  ? 'New story check'
                  : att.mode === 'retention'
                  ? 'Revisit check'
                  : 'Guided practice';
              return (
                <div
                  key={att.attemptId}
                  className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-900">{obj?.title ?? att.objectiveId}</p>
                    <p className="text-slate-500 mt-0.5">
                      {modeLabel}
                      {att.isSkipped
                        ? ' · Skipped (neutral)'
                        : att.correct
                        ? att.hintsUsed > 0
                          ? ` · Solved with ${att.hintsUsed} clue${att.hintsUsed === 1 ? '' : 's'}`
                          : ' · Solved without clues'
                        : ' · Practising step'}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-slate-500">
                    {new Date(att.createdAt).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
