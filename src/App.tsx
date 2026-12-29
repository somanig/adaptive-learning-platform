import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  HeartHandshake,
  MessageSquare,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { getRedirectResult, onAuthStateChanged, signInWithRedirect, signOut, type User } from 'firebase/auth';
import {
  DEFAULT_ADAPTIVE_CONFIG,
  INITIAL_AI_PROVENANCE_LOGS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CONSENT_RECORDS,
  INITIAL_CONTENT_REVIEWS,
  INITIAL_ROLE_DIRECTORY,
  INITIAL_SYNTHETIC_LEARNERS,
} from './data/syntheticSeeds';
import {
  build6LayerEvidenceBundle,
  updateObjectiveLearningState,
} from './lib/adaptiveEngine';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  auth,
  googleProvider,
  testConnection,
} from './lib/firebase';
import {
  QuestionRepository,
  createHttpQuestionBankAdapter,
} from './lib/questionRepository';
import {
  deleteCloudLearningSession,
  ensureCloudLearnerProfile,
  ensureCloudUserRecord,
  fetchUserAssignedRole,
  loadCloudProgressForProfile,
  loadCloudPausedSessions,
  saveCloudAIProvenance,
  saveCloudAdaptiveConfig,
  saveCloudConsentRecord,
  saveCloudContentReview,
  saveCloudCustomDraftTask,
  saveCloudLearningSession,
  saveCloudParentPreferences,
  saveCloudProgressAndAttempt,
  syncLearnerProfileLevel,
  writeCloudAuditLog,
} from './lib/firestoreSync';
import type {
  AIProvenanceRecord,
  AdaptiveConfig,
  AuditLogRecord,
  ConsentRecord,
  ContentLifecycleStatus,
  ContentReviewRecord,
  CustomDraftTask,
  GradeLevel,
  LearningObjective,
  LearningSession,
  ObjectiveProgressRecord,
  Pathway,
  PracticeItem,
  SyntheticLearner,
  UserRole,
} from './types/domain';
import type { StudentDeliveredQuestion } from './types/questionBank';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedbackDialog } from './components/FeedbackDialog';
import { SYNTHETIC_CLOUD_LEARNER_ALIAS } from './lib/learnerIdentity';
import { retainAuthScopedLearners, retainAuthScopedSessions } from './lib/authWorkspaceIsolation';
import { StudentWorkspace } from './components/StudentWorkspace';
import { ParentWorkspace } from './components/ParentWorkspace';
import { ReviewerWorkspace } from './components/ReviewerWorkspace';
import { AdminWorkspace } from './components/AdminWorkspace';
import type { LessonAttemptPayload } from './components/LessonPlayer';
import { BrandLogo, NoticeBanner, WorkspaceButton } from './components/ui/DesignSystem';

const STORAGE_KEY = 'mwa_sg_math_demo_state_v2';

function firebaseSignInErrorMessage(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
      ? error.code
      : '';
  const messages: Record<string, string> = {
    'auth/unauthorized-domain':
      'This website address is not authorised for Firebase sign-in. Add the current domain in Firebase Console → Authentication → Settings → Authorized domains.',
    'auth/operation-not-allowed':
      'Google sign-in is not enabled for this Firebase project. Enable the Google provider in Firebase Console → Authentication → Sign-in method.',
    'auth/network-request-failed':
      'Firebase could not be reached. Check your internet connection and Firebase project configuration.',
    'auth/too-many-requests':
      'Firebase has temporarily limited sign-in attempts. Please try again later.',
  };
  return messages[code] ?? (error instanceof Error ? error.message : 'Unable to complete Google sign-in.');
}

interface LocalDemoState {
  learners: SyntheticLearner[];
  pausedSessions: LearningSession[];
  consentRecords: ConsentRecord[];
  reviews: ContentReviewRecord[];
  customDraftTasks: CustomDraftTask[];
  auditLogs: AuditLogRecord[];
  aiProvenanceLogs: AIProvenanceRecord[];
  adaptiveConfig: AdaptiveConfig;
  selectedLearnerId: string;
  roleDirectory: { uid: string; email: string; role: UserRole; label: string }[];
}

function normalizeLearner(raw: SyntheticLearner): SyntheticLearner {
  return {
    ...raw,
    contextStatus: raw.contextStatus ?? 'confirmed',
    hasCompletedInitialSampling: raw.hasCompletedInitialSampling ?? false,
    studentResponses: Array.isArray(raw.studentResponses) ? raw.studentResponses : [],
    responseEvents: Array.isArray(raw.responseEvents) ? raw.responseEvents : [],
    evaluationResults: Array.isArray(raw.evaluationResults) ? raw.evaluationResults : [],
    evidenceRecords: Array.isArray(raw.evidenceRecords) ? raw.evidenceRecords : [],
    evidenceInterpretations: Array.isArray(raw.evidenceInterpretations) ? raw.evidenceInterpretations : [],
    attempts: Array.isArray(raw.attempts) ? raw.attempts : [],
  };
}

function loadInitialState(): LocalDemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalDemoState>;
      if (Array.isArray(parsed.learners) && parsed.learners.length > 0) {
        const learners = parsed.learners.map(normalizeLearner);
        return {
          learners,
          pausedSessions: Array.isArray(parsed.pausedSessions) ? parsed.pausedSessions : [],
          consentRecords: Array.isArray(parsed.consentRecords)
            ? parsed.consentRecords
            : INITIAL_CONSENT_RECORDS,
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : INITIAL_CONTENT_REVIEWS,
          customDraftTasks: Array.isArray(parsed.customDraftTasks) ? parsed.customDraftTasks : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : INITIAL_AUDIT_LOGS,
          aiProvenanceLogs: Array.isArray(parsed.aiProvenanceLogs)
            ? parsed.aiProvenanceLogs
            : INITIAL_AI_PROVENANCE_LOGS,
          adaptiveConfig: parsed.adaptiveConfig
            ? {
                ...DEFAULT_ADAPTIVE_CONFIG,
                ...parsed.adaptiveConfig,
                proposalWeights: {
                  ...DEFAULT_ADAPTIVE_CONFIG.proposalWeights,
                  ...(parsed.adaptiveConfig.proposalWeights ?? {}),
                },
              }
            : DEFAULT_ADAPTIVE_CONFIG,
          selectedLearnerId: parsed.selectedLearnerId ?? learners[0].profileId,
          roleDirectory: Array.isArray(parsed.roleDirectory)
            ? parsed.roleDirectory
            : INITIAL_ROLE_DIRECTORY,
        };
      }
    }
  } catch {
    // Ignore corrupted local cache and restore synthetic defaults.
  }
  return {
    learners: INITIAL_SYNTHETIC_LEARNERS,
    pausedSessions: [],
    consentRecords: INITIAL_CONSENT_RECORDS,
    reviews: INITIAL_CONTENT_REVIEWS,
    customDraftTasks: [],
    auditLogs: INITIAL_AUDIT_LOGS,
    aiProvenanceLogs: INITIAL_AI_PROVENANCE_LOGS,
    adaptiveConfig: DEFAULT_ADAPTIVE_CONFIG,
    selectedLearnerId: INITIAL_SYNTHETIC_LEARNERS[0].profileId,
    roleDirectory: INITIAL_ROLE_DIRECTORY,
  };
}

const PERSONA_NAV: {
  id: UserRole;
  label: string;
  activeClass: string;
  mobileActiveClass: string;
  icon: typeof BookOpen;
}[] = [
  {
    id: 'student',
    label: 'Student',
    activeClass: 'text-[#0B5582] bg-[#E8F6FE] border-[#99D2F7]',
    mobileActiveClass: 'bg-[#E8F6FE] text-[#0B5582] border-[#99D2F7]',
    icon: BookOpen,
  },
  {
    id: 'parent',
    label: 'Parent',
    activeClass: 'text-[#0A6355] bg-[#E4FAF5] border-[#82DCCB]',
    mobileActiveClass: 'bg-[#E4FAF5] text-[#0A6355] border-[#82DCCB]',
    icon: HeartHandshake,
  },
  {
    id: 'reviewer',
    label: 'Reviewer',
    activeClass: 'text-[#46329B] bg-[#EEE8FF] border-[#C5B4FA]',
    mobileActiveClass: 'bg-[#EEE8FF] text-[#46329B] border-[#C5B4FA]',
    icon: ClipboardCheck,
  },
  {
    id: 'admin',
    label: 'Admin',
    activeClass: 'text-[#992C22] bg-[#FFEFED] border-[#F6B2AA]',
    mobileActiveClass: 'bg-[#FFEFED] text-[#992C22] border-[#F6B2AA]',
    icon: ShieldCheck,
  },
];

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);
  const [activePersona, setActivePersona] = useState<UserRole>('student');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const [learners, setLearners] = useState<SyntheticLearner[]>(initial.learners);
  const [selectedLearnerId, setSelectedLearnerId] = useState<string>(initial.selectedLearnerId);
  const [pausedSessions, setPausedSessions] = useState<LearningSession[]>(initial.pausedSessions);
  const [consentRecords, setConsentRecords] = useState<ConsentRecord[]>(initial.consentRecords);
  const [reviews, setReviews] = useState<ContentReviewRecord[]>(initial.reviews);
  const [customDraftTasks, setCustomDraftTasks] = useState<CustomDraftTask[]>(initial.customDraftTasks);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(initial.auditLogs);
  const [aiProvenanceLogs, setAiProvenanceLogs] = useState<AIProvenanceRecord[]>(initial.aiProvenanceLogs);
  const [adaptiveConfig, setAdaptiveConfig] = useState<AdaptiveConfig>(initial.adaptiveConfig);
  const [roleDirectory, setRoleDirectory] = useState(initial.roleDirectory);

  const authTransitionRef = useRef(0);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [assignedRole, setAssignedRole] = useState<UserRole>('student');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const questionRepository = useMemo(
    () =>
      new QuestionRepository({
        adapter: createHttpQuestionBankAdapter({
          getAuthToken: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
        }),
      }),
    [],
  );

  const selectedLearner = learners.find((l) => l.profileId === selectedLearnerId) ?? learners[0];

  const isPrivilegedAdmin =
    Boolean(user?.emailVerified) &&
    (user?.email === BOOTSTRAP_ADMIN_EMAIL || assignedRole === 'admin');
  const isPrivilegedReviewer =
    isPrivilegedAdmin || (Boolean(user?.emailVerified) && assignedRole === 'reviewer');

  useEffect(() => {
    void getRedirectResult(auth).catch((error) => {
      setAuthBusy(false);
      setAuthError(firebaseSignInErrorMessage(error));
    });
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      const transitionId = ++authTransitionRef.current;
      const nextUid = nextUser?.uid ?? null;
      const nextCloudProfileId = nextUid ? `cloud_${nextUid}` : null;
      setUser(nextUser);
      // Fail closed on every account transition; never carry a prior user's privileged workspace.
      setAssignedRole('student');
      setActivePersona('student');
      setLearners((prev) => retainAuthScopedLearners(prev, nextUid));
      setPausedSessions((prev) => retainAuthScopedSessions(prev, nextUid));
      if (nextCloudProfileId) {
        setSelectedLearnerId(nextCloudProfileId);
      } else {
        // Preserve the locally selected synthetic learner across reloads and sign-out.
        // Never retain a cloud profile after its authenticated account has been removed.
        setSelectedLearnerId((currentId) =>
          initial.learners.some((learner) => learner.profileId === currentId)
            ? currentId
            : initial.selectedLearnerId,
        );
      }
      setAuthBusy(false);
      setAuthReady(true);
      if (!nextUser) return;
      const cloudProfileId = `cloud_${nextUser.uid}`;
      try {
        await ensureCloudUserRecord({
          uid: nextUser.uid,
          email: nextUser.email ?? '',
          displayName: nextUser.displayName ?? 'Learner',
        });
        if (transitionId !== authTransitionRef.current || auth.currentUser?.uid !== nextUser.uid) return;
        if (nextUser.emailVerified && nextUser.email?.trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
          setAssignedRole('admin');
        } else {
          const r = await fetchUserAssignedRole(nextUser.uid);
          if (transitionId !== authTransitionRef.current || auth.currentUser?.uid !== nextUser.uid) return;
          if (r) setAssignedRole(r);
        }
        await ensureCloudLearnerProfile(
          nextUser.uid,
          cloudProfileId,
          SYNTHETIC_CLOUD_LEARNER_ALIAS,
          'P5',
          'Standard',
          20,
        );
        if (transitionId !== authTransitionRef.current || auth.currentUser?.uid !== nextUser.uid) return;
        const cloudProgress = await loadCloudProgressForProfile(nextUser.uid, cloudProfileId);
        if (transitionId !== authTransitionRef.current || auth.currentUser?.uid !== nextUser.uid) return;
        const cloudPausedSessions = await loadCloudPausedSessions(nextUser.uid, cloudProfileId);
        if (transitionId !== authTransitionRef.current || auth.currentUser?.uid !== nextUser.uid) return;
        setPausedSessions((prev) => [
          ...cloudPausedSessions,
          ...prev.filter((session) => session.learnerId !== cloudProfileId),
        ].slice(0, 24));
        setLearners((prev) => {
          const exists = prev.some((l) => l.profileId === cloudProfileId);
          if (exists) {
            return prev.map((l) =>
              l.profileId === cloudProfileId
                ? { ...l, progress: { ...l.progress, ...cloudProgress } }
                : l,
            );
          }
          return [
            {
              profileId: cloudProfileId,
              alias: SYNTHETIC_CLOUD_LEARNER_ALIAS,
              level: 'P5',
              pathway: 'Standard',
              contextStatus: 'provisional_unconfirmed',
              isSynthetic: true,
              dailyTargetMinutes: 20,
              weeklyMinutesLogged: 0,
              lastActiveDate: new Date().toISOString(),
              priorityStrand: 'Fractions & Decimals',
              guardianNote: 'Cloud-synced synthetic learning workspace.',
              hasCompletedInitialSampling: false,
              progress: cloudProgress,
              attempts: [],
              studentResponses: [],
              responseEvents: [],
              evaluationResults: [],
              evidenceRecords: [],
              evidenceInterpretations: [],
            },
            ...prev,
          ];
        });
        setSelectedLearnerId(cloudProfileId);
      } catch (err) {
        if (transitionId === authTransitionRef.current) console.error('Cloud bootstrap issue:', err);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    try {
      const payload: LocalDemoState = {
        learners,
        pausedSessions,
        consentRecords,
        reviews,
        customDraftTasks,
        auditLogs,
        aiProvenanceLogs,
        adaptiveConfig,
        selectedLearnerId,
        roleDirectory,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors in restricted frames.
    }
  }, [
    learners,
    pausedSessions,
    consentRecords,
    reviews,
    customDraftTasks,
    auditLogs,
    aiProvenanceLogs,
    adaptiveConfig,
    selectedLearnerId,
    roleDirectory,
  ]);

  const handleSignIn = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      // Redirect avoids browsers silently blocking the sign-in popup.
      await signInWithRedirect(auth, googleProvider);
      // If the browser remains on this page, show a visible next step instead of a dead button.
      setAuthBusy(false);
      setAuthError('Google sign-in did not redirect this page. Check that Google is enabled in Firebase Authentication and that localhost is listed under Authorized domains, then refresh and try again.');
    } catch (error) {
      setAuthBusy(false);
      setAuthError(firebaseSignInErrorMessage(error));
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const handleRecordAttempt = (payload: LessonAttemptPayload) => {
    const attemptId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const idempotencyKey = `idem_${payload.sessionId}_${payload.item.taskVersionId}_${attemptId}`;
    const createdAt = new Date().toISOString();
    const current = learners.find((l) => l.profileId === selectedLearnerId);
    if (!current) return;

    const evidenceBundle = build6LayerEvidenceBundle({
      sessionId: payload.sessionId,
      idempotencyKey,
      objectiveId: payload.objectiveId,
      item: payload.item,
      deliveredQuestion: payload.deliveredQuestion,
      mode: payload.mode,
      rawInput: payload.rawInput,
      outcome: payload.outcome,
      score: payload.score,
      normalizedValue: payload.normalizedValue,
      feedback: payload.feedback,
      isSkipped: payload.isSkipped,
      isInvalidFormat: payload.outcome === 'invalid_format',
      hintsUsed: payload.hintsUsed,
      hintLevelUsed: payload.hintLevelUsed,
      retries: payload.retries,
      deliveredAt: payload.deliveredAt,
      evaluatorVersion: payload.evaluatorVersion,
      misconceptionCode: payload.misconceptionCode,
      ruleVersion: adaptiveConfig.slpAlgorithmVersion,
      nowIso: createdAt,
    });

    const updateProgressFor = (existing: ObjectiveProgressRecord | undefined) =>
      updateObjectiveLearningState({
        existing,
        objectiveId: payload.objectiveId,
        mode: payload.mode,
        correct: payload.correct,
        isSkipped: payload.isSkipped,
        isInvalidFormat: payload.outcome === 'invalid_format',
        hintsUsed: payload.hintsUsed,
        maxHintLevel: payload.hintLevelUsed,
        retries: payload.retries,
        misconceptionCode: payload.misconceptionCode,
        resolvesMisconceptionCodes: payload.correct ? payload.resolvesMisconceptionCodes ?? [] : [],
        evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
        spacedReviewDays: adaptiveConfig.spacedReviewDays,
        ruleVersion: adaptiveConfig.slpAlgorithmVersion,
        nowIso: createdAt,
      });
    const updatedProgress = updateProgressFor(current.progress[payload.objectiveId]);

    const dq = payload.deliveredQuestion;
    const attempt = {
      attemptId,
      idempotencyKey,
      objectiveId: payload.objectiveId,
      mode: payload.mode,
      itemId: dq?.questionId ?? payload.item.id,
      questionId: dq?.questionId ?? payload.item.id,
      questionVersion: dq?.questionVersion,
      officialTopicId: dq?.officialTopicId ?? null,
      cohort: dq?.cohort,
      purpose: dq?.purpose ?? payload.item.purpose,
      difficulty: dq?.difficulty ?? payload.item.difficulty,
      difficultyVersion: dq?.difficultyVersion,
      deliveredAt: payload.deliveredAt ?? dq?.deliveredAt,
      retries: payload.retries ?? 0,
      hintUsage: {
        count: payload.hintsUsed,
        maxLevel: payload.hintLevelUsed,
      },
      taskVersionId: dq?.taskVersionId ?? payload.item.taskVersionId,
      variantFamilyId: dq?.variantFamilyId ?? payload.item.variantFamilyId,
      evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
      evaluatorVersion: payload.evaluatorVersion ?? payload.item.evaluator.evaluatorVersion,
      correct: payload.correct,
      isSkipped: payload.isSkipped,
      hintsUsed: payload.hintsUsed,
      supportLevel: payload.hintLevelUsed,
      independenceFlag: evidenceBundle.evidence.independenceFlag,
      misconceptionCode: payload.misconceptionCode,
      rawInput: payload.rawInput,
      createdAt,
    };

    setLearners((prev) =>
      prev.map((l) =>
        l.profileId === selectedLearnerId
          ? {
              ...l,
              weeklyMinutesLogged:
                l.weeklyMinutesLogged + (payload.mode === 'independent' ? 2 : 3),
              lastActiveDate: createdAt,
              progress: {
                ...l.progress,
                // Use the latest state inside the functional updater so rapid consecutive
                // stage submissions cannot overwrite a newer SLP hypothesis update.
                [payload.objectiveId]: updateProgressFor(l.progress[payload.objectiveId]),
              },
              attempts: [attempt, ...l.attempts].slice(0, 60),
              studentResponses: [evidenceBundle.response, ...l.studentResponses].slice(0, 80),
              responseEvents: [...evidenceBundle.events, ...l.responseEvents].slice(0, 120),
              evaluationResults: [evidenceBundle.evaluation, ...l.evaluationResults].slice(0, 80),
              evidenceRecords: [evidenceBundle.evidence, ...l.evidenceRecords].slice(0, 80),
              evidenceInterpretations: [
                evidenceBundle.interpretation,
                ...l.evidenceInterpretations,
              ].slice(0, 80),
            }
          : l,
      ),
    );

    if (authReady && user && selectedLearnerId === `cloud_${user.uid}`) {
      void saveCloudProgressAndAttempt(user.uid, selectedLearnerId, updatedProgress, attempt).catch(
        (err) => console.error('Progress sync deferred:', err),
      );
    }
  };

  const handleRecordDiagnostic = (payload: {
    objective: LearningObjective;
    item: PracticeItem;
    deliveredQuestion?: StudentDeliveredQuestion;
    evaluatorVersion?: string;
    deliveredAt?: string;
    retries?: number;
    rawInput: string;
    outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format';
    score: number;
    normalizedValue: string;
    feedback: string;
    isSkipped: boolean;
    sessionId: string;
    misconceptionCode: string;
  }) => {
    const attemptId = `diag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const idempotencyKey = `idem_${payload.sessionId}_${payload.item.taskVersionId}_${attemptId}`;
    const createdAt = new Date().toISOString();
    const current = learners.find((l) => l.profileId === selectedLearnerId);
    if (!current) return;

    const evidenceBundle = build6LayerEvidenceBundle({
      sessionId: payload.sessionId,
      idempotencyKey,
      objectiveId: payload.objective.id,
      item: payload.item,
      deliveredQuestion: payload.deliveredQuestion,
      mode: 'diagnostic',
      rawInput: payload.rawInput,
      outcome: payload.outcome,
      score: payload.score,
      normalizedValue: payload.normalizedValue,
      feedback: payload.feedback,
      isSkipped: payload.isSkipped,
      isInvalidFormat: payload.outcome === 'invalid_format',
      hintsUsed: 0,
      hintLevelUsed: 0,
      retries: payload.retries,
      deliveredAt: payload.deliveredAt,
      evaluatorVersion: payload.evaluatorVersion,
      misconceptionCode: payload.misconceptionCode,
      ruleVersion: adaptiveConfig.slpAlgorithmVersion,
      nowIso: createdAt,
    });

    const updatedProgress = updateObjectiveLearningState({
      existing: current.progress[payload.objective.id],
      objectiveId: payload.objective.id,
      mode: 'diagnostic',
      correct: payload.outcome === 'correct',
      isSkipped: payload.isSkipped,
      isInvalidFormat: payload.outcome === 'invalid_format',
      hintsUsed: 0,
      maxHintLevel: 0,
      retries: payload.retries,
      misconceptionCode: payload.misconceptionCode,
      evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
      spacedReviewDays: adaptiveConfig.spacedReviewDays,
      ruleVersion: adaptiveConfig.slpAlgorithmVersion,
      nowIso: createdAt,
    });

    const dq = payload.deliveredQuestion;
    const attempt = {
      attemptId,
      idempotencyKey,
      objectiveId: payload.objective.id,
      mode: 'diagnostic' as const,
      itemId: dq?.questionId ?? payload.item.id,
      questionId: dq?.questionId ?? payload.item.id,
      questionVersion: dq?.questionVersion,
      officialTopicId: dq?.officialTopicId ?? payload.objective.officialTopicId ?? null,
      cohort: dq?.cohort,
      purpose: dq?.purpose ?? payload.item.purpose,
      difficulty: dq?.difficulty ?? payload.item.difficulty,
      difficultyVersion: dq?.difficultyVersion,
      deliveredAt: payload.deliveredAt ?? dq?.deliveredAt,
      retries: payload.retries ?? 0,
      hintUsage: { count: 0, maxLevel: 0 as const },
      taskVersionId: dq?.taskVersionId ?? payload.item.taskVersionId,
      variantFamilyId: dq?.variantFamilyId ?? payload.item.variantFamilyId,
      evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
      evaluatorVersion: payload.evaluatorVersion ?? payload.item.evaluator.evaluatorVersion,
      correct: payload.outcome === 'correct',
      isSkipped: payload.isSkipped,
      hintsUsed: 0,
      supportLevel: 0 as const,
      independenceFlag: evidenceBundle.evidence.independenceFlag,
      misconceptionCode: payload.misconceptionCode,
      rawInput: payload.rawInput,
      createdAt,
    };

    setLearners((prev) =>
      prev.map((l) =>
        l.profileId === selectedLearnerId
          ? {
              ...l,
              lastActiveDate: createdAt,
              progress: {
                ...l.progress,
                [payload.objective.id]: updatedProgress,
              },
              attempts: [attempt, ...l.attempts].slice(0, 60),
              studentResponses: [evidenceBundle.response, ...l.studentResponses].slice(0, 80),
              responseEvents: [...evidenceBundle.events, ...l.responseEvents].slice(0, 120),
              evaluationResults: [evidenceBundle.evaluation, ...l.evaluationResults].slice(0, 80),
              evidenceRecords: [evidenceBundle.evidence, ...l.evidenceRecords].slice(0, 80),
              evidenceInterpretations: [
                evidenceBundle.interpretation,
                ...l.evidenceInterpretations,
              ].slice(0, 80),
            }
          : l,
      ),
    );

    if (authReady && user && selectedLearnerId === `cloud_${user.uid}`) {
      void saveCloudProgressAndAttempt(user.uid, selectedLearnerId, updatedProgress, attempt).catch(
        (err) => console.error('Diagnostic sync deferred:', err),
      );
    }
  };

  const handleChangeLevelPathway = (level: GradeLevel, pathway: Pathway) => {
    setLearners((prev) =>
      prev.map((l) => (l.profileId === selectedLearnerId ? { ...l, level, pathway } : l)),
    );
    if (authReady && user && selectedLearnerId === `cloud_${user.uid}`) {
      void syncLearnerProfileLevel(
        selectedLearnerId,
        selectedLearner.alias,
        level,
        pathway,
        selectedLearner.dailyTargetMinutes,
      ).catch((err) => console.error('Profile sync deferred:', err));
    }
  };

  const handleCompleteOnboarding = (result: {
    alias: string;
    level: GradeLevel;
    pathway: Pathway;
    contextStatus: 'confirmed' | 'provisional_unconfirmed';
    consent: ConsentRecord;
  }) => {
    setLearners((prev) =>
      prev.map((l) =>
        l.profileId === selectedLearnerId
          ? {
              ...l,
              alias: result.alias,
              level: result.level,
              pathway: result.pathway,
              contextStatus: result.contextStatus,
            }
          : l,
      ),
    );
    setConsentRecords((prev) => {
      const rest = prev.filter((c) => c.learnerId !== result.consent.learnerId);
      return [result.consent, ...rest];
    });
    if (authReady && user && selectedLearnerId === `cloud_${user.uid}`) {
      void saveCloudConsentRecord(user.uid, result.consent).catch((err) =>
        console.error('Consent sync deferred:', err),
      );
    }
  };

  const handlePauseSession = (session: LearningSession) => {
    setPausedSessions((prev) => {
      const rest = prev.filter((s) => s.sessionId !== session.sessionId);
      return [session, ...rest].slice(0, 12);
    });
    if (authReady && user && session.learnerId === `cloud_${user.uid}`) {
      void saveCloudLearningSession(user.uid, session).catch((err) =>
        console.error('Session pause sync deferred:', err),
      );
    }
  };

  const handleCompleteSession = (sessionId: string) => {
    setPausedSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
    if (authReady && user) {
      void deleteCloudLearningSession(sessionId).catch(() => {
        // Ignore if session was local-only
      });
    }
  };

  const handleCompleteDiagnostic = (sessionId: string) => {
    setPausedSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
    setLearners((prev) =>
      prev.map((l) =>
        l.profileId === selectedLearnerId ? { ...l, hasCompletedInitialSampling: true } : l,
      ),
    );
    if (authReady && user) {
      void deleteCloudLearningSession(sessionId).catch(() => {
        // Ignore if session was local-only
      });
    }
  };

  const handleLogProvenance = (record: AIProvenanceRecord) => {
    setAiProvenanceLogs((prev) => [record, ...prev].slice(0, 80));
    if (authReady && user) {
      void saveCloudAIProvenance(user.uid, record).catch((err) =>
        console.error('AI provenance sync deferred:', err),
      );
    }
  };

  const handleSavePreferences = (
    profileId: string,
    prefs: { dailyTargetMinutes: number; priorityStrand: string; guardianNote: string },
  ) => {
    setLearners((prev) =>
      prev.map((l) => (l.profileId === profileId ? { ...l, ...prefs } : l)),
    );
    if (authReady && user && profileId === `cloud_${user.uid}`) {
      void saveCloudParentPreferences(user.uid, profileId, prefs).catch((err) =>
        console.error('Preference sync deferred:', err),
      );
    }
  };

  const handleUpdateConsent = (consent: ConsentRecord) => {
    setConsentRecords((prev) => {
      const rest = prev.filter((c) => c.learnerId !== consent.learnerId);
      return [consent, ...rest];
    });
    if (authReady && user && consent.learnerId === `cloud_${user.uid}`) {
      void saveCloudConsentRecord(user.uid, consent).catch((err) =>
        console.error('Consent sync deferred:', err),
      );
    }
  };

  const handleUpdateContextStatus = (
    profileId: string,
    contextStatus: 'confirmed' | 'provisional_unconfirmed',
  ) => {
    setLearners((prev) =>
      prev.map((l) => (l.profileId === profileId ? { ...l, contextStatus } : l)),
    );
  };

  const handleSaveReview = (payload: {
    objectiveId: string;
    status: ContentLifecycleStatus;
    notes: string;
    misconceptionFlag: boolean;
    noMoeClaimVerified: boolean;
  }) => {
    const now = new Date().toISOString();
    const reviewerId = user?.uid ?? 'demo_reviewer';
    const reviewerEmail = user?.email ?? 'reviewer-demo@example.invalid';

    setReviews((prev) =>
      prev.map((r) =>
        r.objectiveId === payload.objectiveId
          ? {
              ...r,
              status: payload.status,
              notes: payload.notes,
              misconceptionFlag: payload.misconceptionFlag,
              noMoeClaimVerified: payload.noMoeClaimVerified,
              reviewerId,
              reviewerEmail,
              updatedAt: now,
            }
          : r,
      ),
    );

    const logSummary = `Set ${payload.objectiveId} to ${payload.status.replace(/_/g, ' ')} (no-MOE check: ${payload.noMoeClaimVerified ? 'verified' : 'pending'}).`;
    setAuditLogs((prev) => [
      {
        logId: `log_${Date.now()}`,
        actorId: reviewerId,
        actorRole: isPrivilegedAdmin ? 'admin' : 'reviewer',
        action: `content.${payload.status}`,
        targetId: payload.objectiveId,
        summary: logSummary,
        createdAt: now,
      },
      ...prev,
    ]);

    if (authReady && user && isPrivilegedReviewer) {
      void saveCloudContentReview(user.uid, user.email ?? '', payload).catch((err) =>
        console.error('Review sync deferred:', err),
      );
      void writeCloudAuditLog(
        user.uid,
        isPrivilegedAdmin ? 'admin' : 'reviewer',
        `content.${payload.status}`,
        payload.objectiveId,
        logSummary,
      ).catch((err) => console.error('Audit sync deferred:', err));
    }
  };

  const handleCreateDraftTask = (task: CustomDraftTask) => {
    setCustomDraftTasks((prev) => [task, ...prev]);
    const summary = `Authored new draft task "${task.title}" for ${task.objectiveId} (unpublished).`;
    setAuditLogs((prev) => [
      {
        logId: `log_${Date.now()}`,
        actorId: user?.uid ?? 'demo_reviewer',
        actorRole: isPrivilegedAdmin ? 'admin' : 'reviewer',
        action: 'content.create_draft',
        targetId: task.objectiveId,
        summary,
        createdAt: task.createdAt,
      },
      ...prev,
    ]);
    if (authReady && user && isPrivilegedReviewer) {
      void saveCloudCustomDraftTask(user.uid, task).catch((err) =>
        console.error('Draft task sync deferred:', err),
      );
    }
  };

  const handleSaveConfig = (next: AdaptiveConfig) => {
    const updated: AdaptiveConfig = {
      ...next,
      updatedBy: user?.uid ?? 'demo_admin',
      updatedAt: new Date().toISOString(),
    };
    setAdaptiveConfig(updated);

    const summary = `Updated WS06 proposal weights (misconception ${next.proposalWeights.wMisconception}, review ${next.proposalWeights.wReviewDue}, pause ${next.proposalWeights.maxSuggestedMinutes}m).`;
    setAuditLogs((prev) => [
      {
        logId: `log_${Date.now()}`,
        actorId: updated.updatedBy,
        actorRole: 'admin',
        action: 'adaptive.update_config',
        targetId: 'platformSettings/adaptiveConfig',
        summary,
        createdAt: updated.updatedAt,
      },
      ...prev,
    ]);

    if (authReady && user && isPrivilegedAdmin) {
      void saveCloudAdaptiveConfig(user.uid, updated).catch((err) =>
        console.error('Config sync deferred:', err),
      );
      void writeCloudAuditLog(
        user.uid,
        'admin',
        'adaptive.update_config',
        'platformSettings/adaptiveConfig',
        summary,
      ).catch((err) => console.error('Audit sync deferred:', err));
    }
  };

  const handleChangeRole = (uid: string, role: UserRole) => {
    setRoleDirectory((prev) => prev.map((e) => (e.uid === uid ? { ...e, role } : e)));
    const summary = `Changed demo role assignment for ${uid} to ${role}.`;
    setAuditLogs((prev) => [
      {
        logId: `log_${Date.now()}`,
        actorId: user?.uid ?? 'demo_admin',
        actorRole: 'admin',
        action: 'rbac.change_role',
        targetId: uid,
        summary,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#FFFCF6] text-[#182230]">
        {/* Clean 3-Zone Top Bar: Brand — 4 Workspace Links — 1 Auth Action */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md shadow-[0_1px_0_0_#EAE4D8]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
            <button
              type="button"
              onClick={() => {
                setActivePersona('student');
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer rounded-xl py-1 pr-2 hover:opacity-90 transition-opacity"
            >
              <BrandLogo size="md" />
              <span className="text-[15px] sm:text-base font-bold font-display tracking-tight text-[#182230]">
                MAKING WORKING APPS
              </span>
            </button>

            <nav aria-label="Workspace selector" className="hidden md:flex items-center gap-2">
              {PERSONA_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activePersona === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setActivePersona(item.id)}
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? item.activeClass
                        : 'border-transparent text-[#4B5B70] hover:bg-[#F5F0E6] hover:text-[#182230]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                aria-label="Send feedback"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#D9D0F3] bg-[#F5F0FF] px-3 text-sm font-semibold text-[#51409A] hover:bg-[#EEE8FF]"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Feedback</span>
              </button>
              {user ? (
                <WorkspaceButton
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleSignOut()}
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign out</span>
                </WorkspaceButton>
              ) : (
                <WorkspaceButton
                  variant="primary"
                  size="sm"
                  onClick={() => void handleSignIn()}
                  disabled={authBusy}
                  aria-busy={authBusy}
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>{authBusy ? 'Connecting…' : 'Sign in'}</span>
                </WorkspaceButton>
              )}

              <button
                type="button"
                aria-label="Toggle workspace menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#EAE4D8] bg-white text-[#182230] hover:bg-[#F5F0E6] cursor-pointer"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Subtle multi-colour learning ribbon along header base */}
          <div
            className="h-[3px] w-full"
            style={{
              background:
                'linear-gradient(90deg, #55B9F5 0%, #40CDB5 25%, #FFD45C 50%, #FF887D 75%, #A995F5 100%)',
            }}
            aria-hidden="true"
          />

          {mobileMenuOpen && (
            <nav
              aria-label="Mobile workspace selector"
              className="md:hidden no-scrollbar flex items-center gap-2 overflow-x-auto bg-[#FFFCF6] border-b border-[#EAE4D8] px-4 py-2.5"
            >
              {PERSONA_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activePersona === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setActivePersona(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? item.mobileActiveClass
                        : 'border-[#EAE4D8] bg-white text-[#4B5B70]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </header>

        {feedbackOpen && <FeedbackDialog onClose={() => setFeedbackOpen(false)} />}

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {authError && (
            <NoticeBanner tone="sunny">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Sign-in notice: {authError}</span>
                <button
                  type="button"
                  onClick={() => setAuthError(null)}
                  className="font-semibold underline whitespace-nowrap cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </NoticeBanner>
          )}

          {adaptiveConfig.showNoMoeDisclaimer && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFF1E6]/85 border border-[#F5D2B8] px-4 py-2.5 text-xs font-medium text-[#6B3815]">
              <span>
                Synthetic demonstration data · Simulated AI guidance and original curriculum content · Not MOE-approved or officially validated
              </span>
              <span className="font-mono tabular-nums text-[#824016]">
                {user
                  ? `Cloud connected (${user.email ?? 'verified user'})`
                  : 'Local synthetic demo'}
              </span>
            </div>
          )}

          <div className="animate-soft-rise" key={activePersona}>
            {activePersona === 'student' && (
              <StudentWorkspace
                learner={selectedLearner}
                allLearners={learners}
                pausedSessions={pausedSessions.filter((s) => s.learnerId === selectedLearner.profileId)}
                onSelectLearner={setSelectedLearnerId}
                onChangeLevelPathway={handleChangeLevelPathway}
                onCompleteOnboarding={handleCompleteOnboarding}
                onPauseSession={handlePauseSession}
                onCompleteSession={handleCompleteSession}
                onCompleteDiagnostic={handleCompleteDiagnostic}
                adaptiveConfig={adaptiveConfig}
                repository={questionRepository}
                onRecordAttempt={handleRecordAttempt}
                onRecordDiagnostic={handleRecordDiagnostic}
                onLogProvenance={handleLogProvenance}
              />
            )}

            {activePersona === 'parent' && (
              <ParentWorkspace
                learners={learners}
                selectedLearnerId={selectedLearnerId}
                consentRecords={consentRecords}
                adaptiveConfig={adaptiveConfig}
                repository={questionRepository}
                onSelectLearner={setSelectedLearnerId}
                onSavePreferences={handleSavePreferences}
                onUpdateConsent={handleUpdateConsent}
                onUpdateContextStatus={handleUpdateContextStatus}
              />
            )}

            {activePersona === 'reviewer' && (
              <ReviewerWorkspace
                reviews={reviews}
                customDraftTasks={customDraftTasks}
                onSaveReview={handleSaveReview}
                onCreateDraftTask={handleCreateDraftTask}
                getAuthToken={async () => (auth.currentUser ? auth.currentUser.getIdToken() : null)}
              />
            )}

            {activePersona === 'admin' && (
              <AdminWorkspace
                adaptiveConfig={adaptiveConfig}
                onSaveConfig={handleSaveConfig}
                learners={learners}
                reviews={reviews}
                auditLogs={auditLogs}
                aiProvenanceLogs={aiProvenanceLogs}
                roleDirectory={roleDirectory}
                onChangeRole={handleChangeRole}
              />
            )}
          </div>
        </main>

        <footer className="mt-12 border-t border-[#EAE4D8] bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#4B5B70]">
            <div className="inline-flex items-center gap-2.5">
              <BrandLogo size="sm" />
              <span className="font-semibold text-[#182230]">MAKING WORKING APPS</span>
              <span aria-hidden="true" className="text-[#94A3B8]">·</span>
              <span>Singapore Primary Mathematics (P1–P6 Core, Standard &amp; Foundation)</span>
            </div>
            <p className="font-medium">
              Synthetic demonstration · No real children’s data · Not MOE-approved
            </p>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
