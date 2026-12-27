import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { pathwaysForLevel, LEVEL_OPTIONS } from '../data/curriculum';
import type { ConsentRecord, GradeLevel, Pathway } from '../types/domain';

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

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-[#DCE1E7] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between border-b border-[#E6EAF0] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
              Guardian setup · Step {step} of 3
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#18212F]">
              Confirm learner context
            </h1>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            Save & exit
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#475569]">
          This synthetic demonstration uses only a nickname and primary level. We do not collect NRIC numbers, dates of birth, home addresses, or audio/video recordings.
        </p>

        {step === 1 && (
          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="onb-alias" className="block text-sm font-semibold text-[#18212F]">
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
                className="mt-2 min-h-[44px] w-full rounded-lg border border-[#CBD5E1] px-3 text-base text-[#18212F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              />
            </div>

            <div className="rounded-lg bg-[#F6F7F9] p-4 text-sm text-[#334155]">
              <p className="font-semibold text-[#18212F]">No ability self-rating</p>
              <p className="mt-1">
                You will never be asked to guess a maths ability score or pick &ldquo;easy/hard&rdquo;. Starting points are inferred gently from ordinary learning activities.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-6">
            <div>
              <p className="text-sm font-semibold text-[#18212F]">Primary level (Singapore Primary Maths demo)</p>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {LEVEL_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleLevelSelect(lvl)}
                    className={`min-h-[44px] rounded-lg border text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                      level === lvl
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#18212F] hover:border-[#0F766E]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#18212F]">Pathway</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {availablePathways.map((pw) => (
                  <button
                    key={pw}
                    type="button"
                    onClick={() => setPathway(pw)}
                    className={`min-h-[44px] rounded-lg border px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                      pathway === pw
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#18212F] hover:border-[#0F766E]'
                    }`}
                  >
                    {pw}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#18212F]">Context confirmation status</p>
              <div className="mt-2 space-y-2">
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-[#DCE1E7] p-3 text-sm">
                  <input
                    type="radio"
                    name="ctxStatus"
                    checked={contextStatus === 'confirmed'}
                    onChange={() => setContextStatus('confirmed')}
                    className="mt-1 h-4 w-4 accent-[#0F766E]"
                  />
                  <span>
                    <strong className="text-[#18212F]">Confirmed by guardian</strong>
                    <span className="block text-xs text-[#64748B]">Level and pathway match current school learning.</span>
                  </span>
                </label>
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-[#DCE1E7] p-3 text-sm">
                  <input
                    type="radio"
                    name="ctxStatus"
                    checked={contextStatus === 'provisional_unconfirmed'}
                    onChange={() => setContextStatus('provisional_unconfirmed')}
                    className="mt-1 h-4 w-4 accent-[#0F766E]"
                  />
                  <span>
                    <strong className="text-[#18212F]">Provisional / unconfirmed</strong>
                    <span className="block text-xs text-[#64748B]">Keep flexible until a guardian confirms the school context.</span>
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-[#CBE7E2] bg-[#F0FDFA] p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" />
              <div className="text-sm text-[#134E4A]">
                <p className="font-semibold">Synthetic Demo Consent Summary</p>
                <p className="mt-1 leading-relaxed">
                  You can change or revoke these preferences anytime inside the Parent/Guardian workspace. This prototype is not officially endorsed by MOE and uses simulated AI guidance.
                </p>
              </div>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-[#DCE1E7] p-3 text-sm">
              <input
                type="checkbox"
                checked={coreConsent}
                onChange={(e) => setCoreConsent(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#0F766E]"
              />
              <span>
                <strong className="text-[#18212F]">Allow synthetic learning activity recording</strong>
                <span className="block text-xs text-[#64748B]">
                  Stores responses and evidence records for this demo profile only.
                </span>
              </span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-[#DCE1E7] p-3 text-sm">
              <input
                type="checkbox"
                checked={aiNoticeAccepted}
                onChange={(e) => setAiNoticeAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#0F766E]"
              />
              <span>
                <strong className="text-[#18212F]">Acknowledge simulated AI &amp; unverified curriculum notice</strong>
                <span className="block text-xs text-[#64748B]">
                  Hints run through a local deterministic MockAdapter and are not real MOE exams.
                </span>
              </span>
            </label>

            <div className="rounded-lg bg-[#F6F7F9] p-4 text-sm text-[#334155]">
              <p className="font-medium text-[#18212F]">
                Summary: {alias.trim() || learnerAlias} · {level} {pathway} ({contextStatus === 'confirmed' ? 'Confirmed' : 'Provisional'})
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#E6EAF0] pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#18212F] hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 2 | 3)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D655E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D655E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Save &amp; start learning
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
