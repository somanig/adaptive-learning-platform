import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { pathwaysForLevel, LEVEL_OPTIONS } from '../data/curriculum';
import type { ConsentRecord, GradeLevel, Pathway } from '../types/domain';
import { BrandLogo, NoticeBanner, SurfaceCard, WorkspaceButton } from './ui/DesignSystem';

interface GuardianOnboardingProps {
  learnerAlias: string;
  initialLevel: GradeLevel;
  initialPathway: Pathway;
  initialContextStatus: 'confirmed' | 'provisional_unconfirmed';
  onComplete: (result: {
    alias: string;
    level: GradeLevel;
    pathway: Pathway;
    contextStatus: 'confirmed' | 'provisional_unconfirmed';
    consent: ConsentRecord;
  }) => void;
  onCancel: () => void;
  learnerId: string;
}

/**
 * WS04 ONB-01 / ONB-02 Guardian-aware onboarding & learner context confirmation.
 * Minimal data only: zero NRIC, DOB, home address, or continuous AV.
 * Never asks students to self-rate ability or choose difficulty.
 */
export const GuardianOnboarding: React.FC<GuardianOnboardingProps> = ({
  learnerAlias,
  initialLevel,
  initialPathway,
  initialContextStatus,
  onComplete,
  onCancel,
  learnerId,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [alias, setAlias] = useState(learnerAlias);
  const [level, setLevel] = useState<GradeLevel>(initialLevel);
  const [pathway, setPathway] = useState<Pathway>(initialPathway);
  const [contextStatus, setContextStatus] = useState<'confirmed' | 'provisional_unconfirmed'>(initialContextStatus);
  const [coreConsent, setCoreConsent] = useState(true);
  const [aiNoticeAccepted, setAiNoticeAccepted] = useState(true);

  const availablePathways = pathwaysForLevel(level);

  const handleLevelSelect = (lvl: GradeLevel) => {
    setLevel(lvl);
    const nextPathways = pathwaysForLevel(lvl);
    if (!nextPathways.includes(pathway)) {
      setPathway(nextPathways[0]);
    }
  };

  const handleFinish = () => {
    const cleanAlias = alias.trim() || learnerAlias;
    const nowIso = new Date().toISOString();
    onComplete({
      alias: cleanAlias,
      level,
      pathway,
      contextStatus,
      consent: {
        consentId: `consent_${learnerId}_${Date.now()}`,
        learnerId,
        guardianLabel: 'Synthetic Guardian Demo Account',
        coreLearningConsent: coreConsent,
        aiSimulationNoticeAccepted: aiNoticeAccepted,
        contextConfirmed: contextStatus === 'confirmed',
        contextStatus,
        policyVersion: 'demo-policy-v0.2',
        status: coreConsent ? 'active' : 'revoked',
        updatedAt: nowIso,
      },
    });
  };

  const stepMeta = [
    { id: 1, label: 'Nickname', barClass: 'bg-[#55B9F5]' },
    { id: 2, label: 'Level & pathway', barClass: 'bg-[#40CDB5]' },
    { id: 3, label: 'Consent summary', barClass: 'bg-[#FFD45C]' },
  ];

  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-6">
      <SurfaceCard tone="white" padding="lg" className="rounded-3xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#F0ECE3] pb-5">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <div>
              <p className="text-sm font-semibold text-[#0B5582]">
                Guardian setup · Step {step} of 3
              </p>
              <h1 className="font-display text-2xl font-bold text-[#182230]">
                Confirm learner context
              </h1>
            </div>
          </div>
          <WorkspaceButton variant="ghost" size="sm" onClick={onCancel}>
            Save &amp; exit
          </WorkspaceButton>
        </div>

        {/* Visual 3-step bar */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          {stepMeta.map((s) => (
            <div key={s.id} className="space-y-1.5">
              <div
                className={`h-2 rounded-full transition-colors ${
                  step >= s.id ? s.barClass : 'bg-[#EFEAE0]'
                }`}
              />
              <p className={`text-xs font-semibold ${step >= s.id ? 'text-[#182230]' : 'text-[#64748B]'}`}>
                {s.label}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-5 text-sm leading-relaxed text-[#4B5B70]">
          This synthetic demonstration uses only a nickname and primary level. We do not collect NRIC numbers, dates of birth, home addresses, or audio/video recordings.
        </p>

        {step === 1 && (
          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="onb-alias" className="block text-sm font-bold text-[#182230]">
                Synthetic learner nickname
              </label>
              <p className="mt-1 text-xs text-[#64748B]">
                Please use a demo alias only (never a real child&apos;s full name).
              </p>
              <input
                id="onb-alias"
                type="text"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                maxLength={40}
                className="mt-2 min-h-[48px] w-full rounded-xl border-2 border-[#BFE3FB] bg-[#FFFCF6] px-4 text-base font-medium text-[#182230]"
              />
            </div>

            <NoticeBanner tone="lilac" title="No ability self-rating">
              You will never be asked to guess a maths ability score or pick &ldquo;easy / hard&rdquo;. Starting points are inferred gently from ordinary learning activities.
            </NoticeBanner>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-6">
            <div>
              <p className="text-sm font-bold text-[#182230]">Primary level (Singapore Primary Maths demo)</p>
              <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {LEVEL_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleLevelSelect(lvl)}
                    className={`min-h-[46px] rounded-xl border-2 text-sm font-bold transition-colors cursor-pointer ${
                      level === lvl
                        ? 'border-[#0E74B3] bg-[#55B9F5] text-[#0E2438]'
                        : 'border-[#E2DCD0] bg-white text-[#182230] hover:border-[#55B9F5]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-[#182230]">Pathway</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {availablePathways.map((pw) => (
                  <button
                    key={pw}
                    type="button"
                    onClick={() => setPathway(pw)}
                    className={`min-h-[46px] rounded-xl border-2 px-5 text-sm font-bold transition-colors cursor-pointer ${
                      pathway === pw
                        ? 'border-[#1E9E89] bg-[#40CDB5] text-[#0C2924]'
                        : 'border-[#E2DCD0] bg-white text-[#182230] hover:border-[#40CDB5]'
                    }`}
                  >
                    {pw}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-[#182230]">Context confirmation status</p>
              <div className="mt-2.5 space-y-2.5">
                <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-[#EAE4D8] bg-[#FFFCF6] p-3.5 text-sm">
                  <input
                    type="radio"
                    name="ctxStatus"
                    checked={contextStatus === 'confirmed'}
                    onChange={() => setContextStatus('confirmed')}
                    className="mt-1 h-4 w-4 accent-[#0E74B3]"
                  />
                  <span>
                    <strong className="text-[#182230]">Confirmed by guardian</strong>
                    <span className="block text-xs text-[#4B5B70] mt-0.5">
                      Level and pathway match current school learning.
                    </span>
                  </span>
                </label>
                <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-[#EAE4D8] bg-[#FFFCF6] p-3.5 text-sm">
                  <input
                    type="radio"
                    name="ctxStatus"
                    checked={contextStatus === 'provisional_unconfirmed'}
                    onChange={() => setContextStatus('provisional_unconfirmed')}
                    className="mt-1 h-4 w-4 accent-[#0E74B3]"
                  />
                  <span>
                    <strong className="text-[#182230]">Provisional / unconfirmed</strong>
                    <span className="block text-xs text-[#4B5B70] mt-0.5">
                      Keep flexible until a guardian confirms the school context.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-4">
            <NoticeBanner
              tone="turquoise"
              title="Synthetic Demo Consent Summary"
              icon={<ShieldCheck className="h-5 w-5 text-[#0A6355]" />}
            >
              You can change or revoke these preferences anytime inside the Parent/Guardian workspace. This prototype is not officially endorsed by MOE and uses simulated AI guidance.
            </NoticeBanner>

            <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-[#EAE4D8] bg-[#FFFCF6] p-3.5 text-sm">
              <input
                type="checkbox"
                checked={coreConsent}
                onChange={(e) => setCoreConsent(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#0E74B3]"
              />
              <span>
                <strong className="text-[#182230]">Allow synthetic learning activity recording</strong>
                <span className="block text-xs text-[#4B5B70] mt-0.5">
                  Stores responses and evidence records for this demo profile only.
                </span>
              </span>
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-[#EAE4D8] bg-[#FFFCF6] p-3.5 text-sm">
              <input
                type="checkbox"
                checked={aiNoticeAccepted}
                onChange={(e) => setAiNoticeAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#0E74B3]"
              />
              <span>
                <strong className="text-[#182230]">Acknowledge simulated AI &amp; unverified curriculum notice</strong>
                <span className="block text-xs text-[#4B5B70] mt-0.5">
                  Hints run through a local deterministic MockAdapter and are not real MOE exams.
                </span>
              </span>
            </label>

            <div className="rounded-2xl bg-[#FFF7DE] border border-[#F5DB8B] p-4 text-sm text-[#182230]">
              <p className="font-bold">
                Summary: {alias.trim() || learnerAlias} · {level} {pathway} (
                {contextStatus === 'confirmed' ? 'Confirmed' : 'Provisional'})
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#F0ECE3] pt-5">
          {step > 1 ? (
            <WorkspaceButton variant="secondary" onClick={() => setStep((s) => (s - 1) as 1 | 2)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </WorkspaceButton>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <WorkspaceButton variant="primary" size="lg" onClick={() => setStep((s) => (s + 1) as 2 | 3)}>
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </WorkspaceButton>
          ) : (
            <WorkspaceButton variant="turquoise" size="lg" onClick={handleFinish}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Save &amp; start learning</span>
            </WorkspaceButton>
          )}
        </div>
      </SurfaceCard>
    </div>
  );
};
