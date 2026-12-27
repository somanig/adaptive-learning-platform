import { useEffect, useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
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
  deleteCloudLearningSession,
  ensureCloudLearnerProfile,
  ensureCloudUserRecord,
  fetchUserAssignedRole,
  loadCloudProgressForProfile,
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
  Pathway,
  PracticeItem,
  SyntheticLearner,
  UserRole,
} from './types/domain';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudentWorkspace } from './components/StudentWorkspace';
import { ParentWorkspace } from './components/ParentWorkspace';
import { ReviewerWorkspace } from './components/ReviewerWorkspace';
import { AdminWorkspace } from './components/AdminWorkspace';
import type { LessonAttemptPayload } from './components/LessonPlayer';

const STORAGE_KEY = 'mwa_sg_math_demo_state_v2';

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

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);
  const [activePersona, setActivePersona] = useState<UserRole>('student');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [assignedRole, setAssignedRole] = useState<UserRole>('student');
  const [authError, setAuthError] = useState<string | null>(null);

  const selectedLearner = learners.find((l) => l.profileId === selectedLearnerId) ?? learners[0];

  const isPrivilegedAdmin =
    Boolean(user?.emailVerified) &&
    (user?.email === BOOTSTRAP_ADMIN_EMAIL || assignedRole === 'admin');
  const isPrivilegedReviewer =
    isPrivilegedAdmin || (Boolean(user?.emailVerified) && assignedRole === 'reviewer');

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setAssignedRole('student');
        return;
      }
      try {
        await ensureCloudUserRecord({
          uid: nextUser.uid,
          email: nextUser.email ?? '',
          displayName: nextUser.displayName ?? 'Learner',
        });
        if (nextUser.emailVerified && nextUser.email === BOOTSTRAP_ADMIN_EMAIL) {
          setAssignedRole('admin');
        } else {
          const r = await fetchUserAssignedRole(nextUser.uid);
          if (r) setAssignedRole(r);
        }
        const cloudProfileId = `cloud_${nextUser.uid}`;
        await ensureCloudLearnerProfile(
          nextUser.uid,
          cloudProfileId,
          `${nextUser.displayName?.split(' ')[0] ?? 'Learner'} (Cloud Synthetic)`,
          'P5',
          'Standard',
          20,
        );
        const cloudProgress = await loadCloudProgressForProfile(nextUser.uid, cloudProfileId);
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
              alias: `${nextUser.displayName?.split(' ')[0] ?? 'Learner'} (Cloud Synthetic)`,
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
        console.error('Cloud bootstrap issue:', err);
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
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to complete sign-in.');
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
      mode: payload.mode,
      rawInput: payload.rawInput,
      outcome: payload.outcome,
      score: payload.score,
      normalizedValue: payload.normalizedValue,
      feedback: payload.feedback,
      isSkipped: payload.isSkipped,
      isInvalidFormat: payload.outcome === 'invalid_format',
      hintLevelUsed: payload.hintLevelUsed,
      misconceptionCode: payload.misconceptionCode,
      ruleVersion: adaptiveConfig.slpAlgorithmVersion,
      nowIso: createdAt,
    });

    const updatedProgress = updateObjectiveLearningState({
      existing: current.progress[payload.objectiveId],
      objectiveId: payload.objectiveId,
      mode: payload.mode,
      correct: payload.correct,
      isSkipped: payload.isSkipped,
      isInvalidFormat: payload.outcome === 'invalid_format',
      hintsUsed: payload.hintsUsed,
      maxHintLevel: payload.hintLevelUsed,
      misconceptionCode: payload.misconceptionCode,
      evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
      spacedReviewDays: adaptiveConfig.spacedReviewDays,
      ruleVersion: adaptiveConfig.slpAlgorithmVersion,
      nowIso: createdAt,
    });

    const attempt = {
      attemptId,
      idempotencyKey,
      objectiveId: payload.objectiveId,
      mode: payload.mode,
      itemId: payload.item.id,
      taskVersionId: payload.item.taskVersionId,
      variantFamilyId: payload.item.variantFamilyId,
      evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
      evaluatorVersion: payload.item.evaluator.evaluatorVersion,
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
                [payload.objectiveId]: updatedProgress,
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
      mode: 'diagnostic',
      rawInput: payload.rawInput,
      outcome: payload.outcome,
      score: payload.score,
      normalizedValue: payload.normalizedValue,
      feedback: payload.feedback,
      isSkipped: payload.isSkipped,
      isInvalidFormat: payload.outcome === 'invalid_format',
      hintLevelUsed: 0,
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
      misconceptionCode: payload.misconceptionCode,
      evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
      spacedReviewDays: adaptiveConfig.spacedReviewDays,
      ruleVersion: adaptiveConfig.slpAlgorithmVersion,
      nowIso: createdAt,
    });

    const attempt = {
      attemptId,
      idempotencyKey,
      objectiveId: payload.objective.id,
      mode: 'diagnostic' as const,
      itemId: payload.item.id,
      taskVersionId: payload.item.taskVersionId,
      variantFamilyId: payload.item.variantFamilyId,
      evidenceGroupId: evidenceBundle.evidence.evidenceGroupId,
      evaluatorVersion: payload.item.evaluator.evaluatorVersion,
      correct: payload.outcome === 'correct',
      isSkipped: payload.isSkipped,
      hintsUsed: 0,
      supportLevel: 0 as const,
      independenceFlag: !payload.isSkipped,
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

  const navItems: { id: UserRole; label: string }[] = [
    { id: 'student', label: 'Student' },
    { id: 'parent', label: 'Parent' },
    { id: 'reviewer', label: 'Reviewer' },
    { id: 'admin', label: 'Admin' },
  ];

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#0F172A]">
        {/* Top Bar Contract: Zone 1 Brand — Zone 2 4 Nav Links — Zone 3 1 Primary Action */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setActivePersona('student')}
              className="text-base sm:text-lg font-bold font-display tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              MAKING WORKING APPS
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePersona(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    activePersona === item.id
                      ? 'text-[#0F766E] border-[#0F766E]'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Sign in
                </button>
              )}

              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden p-2 text-slate-600 hover:text-slate-900"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex items-center gap-4 overflow-x-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePersona(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`text-sm font-medium whitespace-nowrap ${
                    activePersona === item.id ? 'text-[#0F766E]' : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {authError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg px-4 py-3 flex items-center justify-between gap-4">
              <span>Sign-in notice: {authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="font-medium underline whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {adaptiveConfig.showNoMoeDisclaimer && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pb-2 border-b border-slate-200/70">
              <span>
                Synthetic demonstration data only · Simulated AI guidance & curriculum content · Not MOE-approved or officially validated
              </span>
              <span className="font-mono tabular-nums">
                {user
                  ? `Cloud connected (${user.email ?? 'verified user'})`
                  : 'Local synthetic demo mode'}
              </span>
            </div>
          )}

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
        </main>

        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
            <p>
              MAKING WORKING APPS · Singapore Primary Mathematics (P1–P6 Core, Standard & Foundation)
            </p>
            <p>
              Demo only · No real children’s data · Not MOE-approved
            </p>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
