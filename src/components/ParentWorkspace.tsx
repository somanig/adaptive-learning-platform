import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Compass,
  HeartHandshake,
  Home,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import parentLearningHomeImg from '../assets/images/parent_learning_home_1798366513678.jpg';
import { CURRICULUM_OBJECTIVES, getObjectivesForLearner } from '../data/curriculum';
import { internalStateLabel, selectNextObjective } from '../lib/adaptiveEngine';
import { defaultQuestionRepository, type QuestionRepository } from '../lib/questionRepository';
import type {
  AdaptiveConfig,
  ConsentRecord,
  MathStrand,
  SyntheticLearner,
} from '../types/domain';
import {
  EmptyState,
  IllustrationFrame,
  MetaLine,
  NoticeBanner,
  ProgressBar,
  STRAND_THEME,
  StackedEvidenceBar,
  StatusLabel,
  StrandTag,
  SurfaceCard,
  WorkspaceButton,
  WorkspaceHeader,
  getStrandTheme,
} from './ui/DesignSystem';

interface Props {
  learners: SyntheticLearner[];
  selectedLearnerId: string;
  consentRecords: ConsentRecord[];
  adaptiveConfig: AdaptiveConfig;
  repository?: QuestionRepository;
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

const STRAND_OPTIONS: MathStrand[] = [
  'Whole Numbers',
  'Fractions & Decimals',
  'Ratio & Percentage',
  'Measurement & Geometry',
  'Data Analysis',
  'Algebra',
];

function statusToneForProgress(status: string): {
  tone: 'fresh' | 'sky' | 'turquoise' | 'sunny' | 'neutral';
  icon: 'check' | 'sparkle' | 'clock' | 'compass' | 'circle';
} {
  if (status === 'demonstrated_independently') {
    return { tone: 'fresh', icon: 'check' };
  }
  if (status === 'approaching_independent' || status === 'developing_with_support') {
    return { tone: 'turquoise', icon: 'sparkle' };
  }
  if (status === 'retention_check_due' || status === 'refresh_needed') {
    return { tone: 'sunny', icon: 'clock' };
  }
  if (status === 'evidence_gathering' || status === 'introduced_learning') {
    return { tone: 'sky', icon: 'compass' };
  }
  return { tone: 'neutral', icon: 'circle' };
}

export const ParentWorkspace: React.FC<Props> = ({
  learners,
  selectedLearnerId,
  consentRecords,
  adaptiveConfig,
  repository = defaultQuestionRepository,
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
        {
          repository,
          exposedQuestionIds: learner.attempts
            .map((a) => a.questionId ?? a.itemId)
            .filter((id): id is string => Boolean(id)),
          recentVariantFamilies: learner.attempts
            .slice(0, 8)
            .map((a) => a.variantFamilyId)
            .filter((id): id is string => Boolean(id)),
        },
      ),
    [
      learner.level,
      learner.pathway,
      learner.progress,
      learner.attempts,
      adaptiveConfig,
      learner.priorityStrand,
      repository,
    ],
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
    const items: { objectiveTitle: string; strand: MathStrand; title: string; remediation: string }[] = [];
    for (const [objId, prog] of Object.entries(learner.progress)) {
      const obj = CURRICULUM_OBJECTIVES.find((o) => o.id === objId);
      if (!obj) continue;
      for (const code of prog.misconceptionTags) {
        const misc = obj.commonMisconceptions.find((m) => m.code === code);
        if (misc) {
          items.push({
            objectiveTitle: obj.title,
            strand: obj.strand,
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
  const inProgressCount = Math.max(0, levelObjectives.length - demonstratedCount - unassessedCount);

  const strandBreakdown = useMemo(() => {
    return STRAND_OPTIONS.map((strand) => {
      const objs = levelObjectives.filter((o) => o.strand === strand);
      if (objs.length === 0) return null;
      const demonstrated = objs.filter(
        (o) => learner.progress[o.id]?.status === 'demonstrated_independently',
      ).length;
      const explored = objs.filter((o) => {
        const p = learner.progress[o.id];
        return p && p.status !== 'not_assessed';
      }).length;
      return { strand, total: objs.length, demonstrated, explored };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [levelObjectives, learner.progress]);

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

  const recTheme = recommendation.objective ? getStrandTheme(recommendation.objective.strand) : null;

  return (
    <div className="space-y-7 animate-soft-rise">
      {/* Header & Learner Switcher */}
      <WorkspaceHeader
        kicker="Parent & guardian workspace · Synthetic demo data"
        kickerIcon={<Users className="h-4 w-4 text-[#0A6355]" aria-hidden="true" />}
        title="Guardian Learning Summary"
        description="Plain, evidence-aware updates that keep observed practice separate from adaptive suggestions—without grades, rankings, or raw confidence scores."
        rightSlot={
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#4B5B70]">
            <span>Linked demo learner</span>
            <select
              value={learner.profileId}
              onChange={(e) => handleLearnerSwitch(e.target.value)}
              className="min-h-[44px] min-w-[210px] rounded-xl border border-[#B2EAE0] bg-white px-3.5 py-2 text-sm font-semibold text-[#182230] shadow-card"
            >
              {learners.map((l) => (
                <option key={l.profileId} value={l.profileId}>
                  {l.alias} · {l.level} {l.pathway}
                </option>
              ))}
            </select>
          </label>
        }
      />

      {/* Hero Split — Calm Home Learning + Observed Snapshot */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <SurfaceCard tone="turquoise" padding="lg" className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <StatusLabel
              tone={learner.contextStatus === 'confirmed' ? 'fresh' : 'sunny'}
              icon={learner.contextStatus === 'confirmed' ? 'check' : 'clock'}
              label={
                learner.contextStatus === 'confirmed'
                  ? 'Level & pathway context confirmed (demo)'
                  : 'Provisional starting context — confirm below when ready'
              }
            />
            <h2 className="text-2xl font-bold tracking-tight text-[#182230]">
              {learner.alias}{' '}
              <span className="font-medium text-[#0A6355]">
                · {learner.level} {learner.pathway}
              </span>
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-[#2D4742]">
              This overview highlights what {learner.alias} has practised recently and suggests calm next steps. Learning states are provisional and change as fresh, varied evidence comes in.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white/90 p-3.5 border border-[#B2EAE0]">
              <p className="text-xs font-medium text-[#4B5B70]">This week</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#182230]">
                {learner.weeklyMinutesLogged} <span className="text-xs font-semibold text-[#4B5B70]">min</span>
              </p>
            </div>
            <div className="rounded-2xl bg-[#E9F9EE] p-3.5 border border-[#B9E6C5]">
              <p className="text-xs font-medium text-[#1B6435]">Demonstrated</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#1B6435]">
                {demonstratedCount}/{levelObjectives.length}
              </p>
            </div>
            <div className="rounded-2xl bg-[#E8F6FE] p-3.5 border border-[#BFE3FB]">
              <p className="text-xs font-medium text-[#0B5582]">Exploring</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0B5582]">
                {inProgressCount}
              </p>
            </div>
            <div className="rounded-2xl bg-white/90 p-3.5 border border-[#E7E0D2]">
              <p className="text-xs font-medium text-[#4B5B70]">Not assessed</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#182230]">
                {unassessedCount}
              </p>
            </div>
          </div>
        </SurfaceCard>

        <div className="lg:col-span-5 flex">
          <IllustrationFrame
            src={parentLearningHomeImg}
            alt="Sunlit Singapore apartment study desk with open bar-diagram workbook, wooden fraction discs, and potted tropical plant"
            aspectClass="aspect-[4/3] lg:aspect-auto lg:h-full min-h-[220px]"
            fallbackTone="peach"
            className="border border-[#E7E0D2] shadow-card"
          />
        </div>
      </section>

      {/* Visual Learning Breakdown (Real Data Charts) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SurfaceCard tone="white" className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#182230]">Observed evidence map</h3>
              <p className="mt-0.5 text-xs text-[#4B5B70]">
                Count of {learner.level} {learner.pathway} objectives by current evidence state (no overall score).
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A6355]">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              {indTotal > 0 ? `${indCorrect}/${indTotal} independent checks` : 'No independent checks yet'}
            </span>
          </div>

          <StackedEvidenceBar
            ariaLabel={`${demonstratedCount} demonstrated independently, ${inProgressCount} in progress, and ${unassessedCount} not yet assessed out of ${levelObjectives.length} objectives`}
            heightClass="h-4"
            segments={[
              {
                label: 'Demonstrated independently',
                count: demonstratedCount,
                barClass: 'bg-[#7BCF91]',
                textClass: 'text-[#1B6435]',
                swatchHex: '#7BCF91',
              },
              {
                label: 'Practising & exploring',
                count: inProgressCount,
                barClass: 'bg-[#55B9F5]',
                textClass: 'text-[#0B5582]',
                swatchHex: '#55B9F5',
              },
              {
                label: 'Not yet assessed',
                count: unassessedCount,
                barClass: 'bg-[#DFD8CA]',
                textClass: 'text-[#4B5B70]',
                swatchHex: '#DFD8CA',
              },
            ]}
          />

          <div className="space-y-3.5 pt-2 border-t border-[#EFEAE0]">
            <p className="text-xs font-semibold text-[#182230]">Progress by maths strand</p>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {strandBreakdown.map(({ strand, total, demonstrated, explored }) => {
                const theme = STRAND_THEME[strand];
                return (
                  <div
                    key={strand}
                    className={`rounded-xl border p-3 space-y-2 ${theme.surfaceClass} ${theme.borderClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StrandTag strand={strand} />
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#182230]">
                        {demonstrated}/{total}
                      </span>
                    </div>
                    <ProgressBar
                      value={demonstrated}
                      max={total}
                      label={`${strand}: ${demonstrated} of ${total} demonstrated independently`}
                      barColorClass={theme.barClass}
                      trackColorClass="bg-white/80"
                      heightClass="h-2"
                    />
                    <p className="text-[11px] font-medium text-[#4B5B70]">
                      {explored} of {total} explored so far
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </SurfaceCard>

        {/* System Recommendation (Sky Blue / Lilac) + Consent & Context (Soft Peach) */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <SurfaceCard tone="sky" className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0B5582]">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>System recommendation · Adaptive proposal</span>
            </div>
            <h3 className="text-base font-bold text-[#182230]">{recommendation.headline}</h3>
            <p className="text-sm leading-relaxed text-[#2C4558]">{recommendation.rationale}</p>
            <div className="pt-2 border-t border-[#BFE3FB] space-y-1">
              {recTheme && recommendation.objective && (
                <StrandTag strand={recommendation.objective.strand} />
              )}
              <MetaLine
                items={[
                  `Rule: ${recommendation.ruleId}`,
                  `Est. ${recommendation.estimatedMinutes} min`,
                  'Separate from observed evidence',
                ]}
              />
            </div>
          </SurfaceCard>

          <SurfaceCard tone="peach" className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#824016]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#182230]">Consent & context controls</h3>
                <p className="text-xs text-[#6B3816]">Manage synthetic demo permissions anytime</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-white/85 p-3 border border-[#F5C5A3]">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#182230]">Synthetic demo consent</p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#4B5B70]">
                    {consent?.status === 'revoked' ? 'Revoked (paused)' : 'Active'} ·{' '}
                    {consent?.policyVersion ?? 'demo-policy-v0.2'}
                  </p>
                </div>
                <WorkspaceButton
                  size="sm"
                  variant={consent?.status === 'revoked' ? 'turquoise' : 'secondary'}
                  onClick={handleToggleConsentStatus}
                >
                  {consent?.status === 'revoked' ? 'Restore' : 'Revoke'}
                </WorkspaceButton>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-white/85 p-3 border border-[#F5C5A3]">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#182230]">Level & pathway context</p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#4B5B70]">
                    {learner.contextStatus === 'confirmed'
                      ? 'Confirmed by guardian'
                      : 'Provisional / unconfirmed'}
                  </p>
                </div>
                <WorkspaceButton
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onUpdateContextStatus(
                      learner.profileId,
                      learner.contextStatus === 'confirmed' ? 'provisional_unconfirmed' : 'confirmed',
                    )
                  }
                >
                  {learner.contextStatus === 'confirmed' ? 'Mark provisional' : 'Confirm'}
                </WorkspaceButton>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </section>

      {/* Provisional Patterns & Screen-Free Home Activities */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SurfaceCard tone="sunny" className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/85 text-[#7A4F00]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#182230]">Provisional patterns to notice</h3>
              <p className="mt-0.5 text-xs text-[#5D3C00]">
                Early observations only—never permanent labels. One or two slips never define ability.
              </p>
            </div>
          </div>

          {observedMisconceptions.length === 0 ? (
            <NoticeBanner tone="fresh" icon={<CheckCircle2 className="h-4 w-4" />}>
              We are still gathering observations across topics. No recurring stumbling patterns are noted right now.
            </NoticeBanner>
          ) : (
            <div className="space-y-2.5">
              {observedMisconceptions.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white/90 p-3.5 border border-[#F5DB8B] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StrandTag strand={item.strand} />
                    <span className="text-[11px] font-medium text-[#4B5B70]">{item.objectiveTitle}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#182230]">{item.title}</p>
                  <p className="text-xs leading-relaxed text-[#4B5B70]">{item.remediation}</p>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard tone="lilac" className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/85 text-[#46329B]">
              <Home className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#182230]">Screen-free home activities</h3>
              <p className="mt-0.5 text-xs text-[#3B2A85]">
                Everyday hands-on ideas you can try together at home—no worksheets needed.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {developingObjectives.slice(0, 3).map((obj) => (
              <div
                key={obj.id}
                className="rounded-xl bg-white/90 p-3.5 border border-[#D4C7FA] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StrandTag strand={obj.strand} />
                  <span className="text-[11px] font-medium text-[#4B5B70]">
                    {obj.parentHomeActivity.setting}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#182230]">{obj.parentHomeActivity.title}</p>
                <p className="text-xs leading-relaxed text-[#4B5B70]">{obj.parentHomeActivity.steps}</p>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </section>

      {/* Observed Topic Progress + Support Preferences */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <SurfaceCard tone="white" padding="none" className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFEAE0]">
            <h3 className="text-base font-bold text-[#182230]">Observed topic progress</h3>
            <p className="mt-0.5 text-xs text-[#4B5B70]">
              Not-assessed areas stay distinct from topics currently being practised.
            </p>
          </div>
          <div className="divide-y divide-[#F2ECE0] max-h-[540px] overflow-y-auto">
            {levelObjectives.map((obj) => {
              const p = learner.progress[obj.id];
              const state = p?.status ?? 'not_assessed';
              const { tone, icon } = statusToneForProgress(state);
              const theme = getStrandTheme(obj.strand);
              return (
                <div
                  key={obj.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FFFCF6] transition-colors"
                >
                  <div className="min-w-0 flex items-start gap-3">
                    <span
                      className={`mt-1 h-2.5 w-2.5 rounded-full shrink-0 ${theme.barClass}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#182230]">{obj.title}</p>
                      <MetaLine items={[obj.strand, obj.topic]} className="mt-0.5" />
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <StatusLabel tone={tone} icon={icon} label={internalStateLabel(state)} />
                    <p className="font-mono text-[11px] tabular-nums text-[#64748B]">
                      {p && p.attempts > 0
                        ? `${p.attempts} observed · ${p.distinctEvidenceGroups} varied set${p.distinctEvidenceGroups === 1 ? '' : 's'}`
                        : 'Not yet explored'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>

        <SurfaceCard tone="white" className="lg:col-span-5">
          <form onSubmit={handleSave} className="space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E4FAF5] text-[#0A6355]">
                <HeartHandshake className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#182230]">Support goals & notes</h3>
                <p className="text-xs text-[#4B5B70]">Gentle pacing preferences for {learner.alias}</p>
              </div>
            </div>

            <label className="block space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#182230]">Daily target session length</span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#0A6355]">
                  {targetMinutes} min
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={targetMinutes}
                onChange={(e) => setTargetMinutes(Number(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-[11px] text-[#64748B]">
                <span>5 min</span>
                <span>30 min</span>
                <span>60 min</span>
              </div>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold text-[#182230]">Priority strand for adaptive selection</span>
              <select
                value={priorityStrand}
                onChange={(e) => setPriorityStrand(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2 text-sm font-medium text-[#182230]"
              >
                {STRAND_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold text-[#182230]">
                Guardian note (private synthetic workspace)
              </span>
              <textarea
                rows={3}
                maxLength={600}
                value={guardianNote}
                onChange={(e) => setGuardianNote(e.target.value)}
                placeholder="Note topics your child feels curious about or prefers exploring slowly..."
                className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2.5 text-sm text-[#182230] resize-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <WorkspaceButton type="submit" variant="turquoise">
                <Save className="h-4 w-4" aria-hidden="true" />
                Save preferences
              </WorkspaceButton>
              {savedNotice && (
                <StatusLabel tone="fresh" icon="check" label="Preferences saved" />
              )}
            </div>
          </form>
        </SurfaceCard>
      </section>

      {/* Recent Learning History Timeline */}
      <SurfaceCard tone="white" padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFEAE0] flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#0A6355]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[#182230]">Recent learning history</h3>
        </div>
        {learner.attempts.length === 0 ? (
          <div className="p-6">
            <EmptyState
              tone="peach"
              title="No session entries yet"
              description="Calm observations appear here after completing practice or warm-up activities."
            />
          </div>
        ) : (
          <div className="divide-y divide-[#F2ECE0] max-h-[300px] overflow-y-auto">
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
              const outcome = att.isSkipped
                ? { tone: 'neutral' as const, icon: 'circle' as const, label: 'Skipped (neutral)' }
                : att.correct
                  ? att.hintsUsed > 0
                    ? {
                        tone: 'sky' as const,
                        icon: 'sparkle' as const,
                        label: `Solved with ${att.hintsUsed} clue${att.hintsUsed === 1 ? '' : 's'}`,
                      }
                    : { tone: 'fresh' as const, icon: 'check' as const, label: 'Solved without clues' }
                  : { tone: 'sunny' as const, icon: 'compass' as const, label: 'Practising step' };

              return (
                <div
                  key={att.attemptId}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FFFCF6]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-[#182230]">
                      {obj?.title ?? att.objectiveId}
                    </p>
                    <MetaLine items={[modeLabel, obj?.strand]} />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 shrink-0">
                    <StatusLabel tone={outcome.tone} icon={outcome.icon} label={outcome.label} />
                    <span className="font-mono text-xs tabular-nums text-[#64748B]">
                      {new Date(att.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
};
