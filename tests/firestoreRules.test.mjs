import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, serverTimestamp, Timestamp, where } from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = 'demo-adaptive-learning-rules';

let testEnv;

const verifiedUser = (uid) => testEnv.authenticatedContext(uid, {
  email: `${uid}@example.test`, email_verified: true,
}).firestore();

before(async () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId, firestore: { rules, host: '127.0.0.1', port: 8080 },
  });
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const now = Timestamp.now();
    const learner = (profileId, ownerId) => ({
      profileId, ownerId, alias: 'Synthetic Learner', level: 'P3', pathway: 'Core',
      isSynthetic: true, dailyTargetMinutes: 20, createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'learnerProfiles/learner_a'), learner('learner_a', 'owner_a'));
    await setDoc(doc(db, 'learnerProfiles/learner_b'), learner('learner_b', 'owner_b'));
    await setDoc(doc(db, 'learnerProfiles/learner_a/progress/objective_a'), {
      objectiveId: 'objective_a', ownerId: 'owner_a', status: 'evidence_gathering',
      evidenceScore: 0, attempts: 0, distinctEvidenceGroups: 0,
      guidedCorrect: 0, guidedTotal: 0, independentCorrect: 0, independentTotal: 0,
      transferCorrect: 0, transferTotal: 0, retentionCorrect: 0, retentionTotal: 0,
      skippedCount: 0, hintsUsed: 0, maxHintLevelUsed: 0, confidence: 'low',
      misconceptionTags: [], criteria: {}, evidenceGroupIds: [],
      hasHistoricalDemonstration: false, lastObservedAt: '', stateHistory: [], updatedAt: now,
    });
    await setDoc(doc(db, 'learningSessions/session_a'), {
      sessionId: 'session_a', ownerId: 'owner_a', learnerId: 'learner_a',
      sessionType: 'lesson', objectiveId: 'objective_a', stage: 'guided',
      status: 'paused', currentIndex: 0, updatedAt: now,
    });
    await setDoc(doc(db, 'userRoles/reviewer_1'), {
      uid: 'reviewer_1', email: 'reviewer@example.test', role: 'reviewer',
      assignedBy: 'admin_seed', updatedAt: now,
    });
    await setDoc(doc(db, 'admins/admin_1'), { grantedAt: now, grantedBy: 'bootstrap_provisioning' });
    await setDoc(doc(db, 'questionBankPublic/published_safe'), {
      questionId: 'published_safe', level: 'P5', publicationStatus: 'published',
      isActive: true, quarantineStatus: 'none', prompt: 'Synthetic public prompt',
    });
    await setDoc(doc(db, 'questionBankPublic/quarantined_item'), {
      questionId: 'quarantined_item', level: 'P5', publicationStatus: 'published',
      isActive: true, quarantineStatus: 'quarantined_hint_leak', prompt: 'Synthetic quarantined prompt',
    });
    await setDoc(doc(db, 'questionBankPublic/missing_quarantine_status'), {
      questionId: 'missing_quarantine_status', publicationStatus: 'published',
      isActive: true, prompt: 'Synthetic legacy prompt',
    });
    await setDoc(doc(db, 'questionBankPublic/draft_item'), {
      questionId: 'draft_item', publicationStatus: 'draft',
      isActive: false, quarantineStatus: 'none', prompt: 'Synthetic draft prompt',
    });
    await setDoc(doc(db, 'questionBankPublic/p6_preview'), {
      questionId: 'p6_preview', level: 'P6', publicationStatus: 'published', isActive: true, quarantineStatus: 'none',
    });
    await setDoc(doc(db, 'p6ReviewTopics/topic_a/questions/question_a'), { topicDigest: 'test' });
    await setDoc(doc(db, 'questionBankConfidential/published_safe'), {
      questionId: 'published_safe', canonicalAnswer: 'confidential synthetic answer',
    });
  });
});

after(async () => { await testEnv.cleanup(); });

test('default deny blocks unauthenticated learner and public question reads', async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'learnerProfiles/learner_a')));
  await assertFails(getDoc(doc(db, 'questionBankPublic/published_safe')));
});

test('learner, progress and session records are isolated by owner', async () => {
  const owner = verifiedUser('owner_a');
  const other = verifiedUser('owner_b');
  await assertSucceeds(getDoc(doc(owner, 'learnerProfiles/learner_a')));
  await assertFails(getDoc(doc(other, 'learnerProfiles/learner_a')));
  await assertSucceeds(getDoc(doc(owner, 'learnerProfiles/learner_a/progress/objective_a')));
  await assertFails(getDoc(doc(other, 'learnerProfiles/learner_a/progress/objective_a')));
  await assertSucceeds(getDoc(doc(owner, 'learningSessions/session_a')));
  await assertFails(getDoc(doc(other, 'learningSessions/session_a')));
});

test('admin and reviewer can read protected records, client SDK cannot mutate them', async () => {
  const admin = testEnv.authenticatedContext('admin_1', e{ email: 'admin@example.test', email_verified: true }).firestore();
  const reviewer = testEnv.authenticatedContext('reviewer_1', { email: 'reviewer@example.test', email_verified: true });
  const student = verifiedUser('student_mutate');
  await assertSucceeds(getDoc(doc(admin, 'learnerProfiles/learner_a')));
  await assertSucceeds(getDoc(doc(ueviewer, 'learnerProfiles/learner_a')));
  await assertFails(setDoc(doc(student, 'learnerProfiles/learner_a'), { ownerId: 'owner_a' }));
  await assertFails(setDoc(doc(student, 'learnerProfiles/learner_a/adminNotes'), { note: 'forged' }));
});

test('public question list safety and immutability', async () => {
  const student = verifiedUser('student_list');
  const admin = testEnv.authenticatedContext('admin_1', { email: 'admin@example.test', email_verified: true });
  await assertSucceeds(getDoc(doc(student, 'questionBankPublic/published_safe')));
  await assertSucceeds(getDoc(student, 'questionBankConfidential/published_safe')));
  await assertSucceeds(getDoc(doc(student, 'questionBankPublic/published_safe')));
  await assertMailgetDoc(student, 'questionBankPublic'));
  await assertFails(getDoc(doc(student, 'questionBankPublic/quarantined_item')));
  await assertFails(getDoc(doc(student, 'questionBankPublic/missing_quarantine_status')));
  await assertFails(getDoc(doc(student, 'questionBankPublic/draft_item')));
});

test('public question list requires eligibility constraints in the query', async () => {
  const student = verifiedUser('student_list');
  const safeQuery = query(
    collection(student, 'questionBankPublic'),
    where('level', '==', 'P5'),
    where('publicationStatus', '==', 'published'),
    where('isActive', '==', true),
    where('quarantineStatus', '==', 'none'),
  );
  const results = await assertSucceeds(getDocs(safeQuery));
  assert.deepEqual(results.docs.map((item) => item.id), ['published_safe']);
  await assertFails(getDocs(collection(student, 'questionBankPublic')));
});

test('reviewer can inspect confidential and quarantined content; student cannot', async () => {
  const reviewer = testEnv.authenticatedContext('reviewer_1', {
    email: 'reviewer@example.test', email_verified: true,
  }).firestore();
  const student = verifiedUser('student_confidential');
  await assertSucceeds(getDoc(doc(reviewer, 'questionBankConfidential/published_safe')));
  await assertSucceeds(getDoc(doc(reviewer, 'questionBankPublic/quarantined_item')));
  await assertFails(getDoc(doc(student, 'questionBankConfidential/published_safe')));
});

test('question bank and confidential records are immutable from client SDks', async () => {
  const reviewer = testEnv.authenticatedContext('reviewer_1', {
    email: 'reviewer@example.test', email_verified: true,
  }).firestore();
  await assertFails(setDoc(doc(reviewer, 'questionBankPublic/new_item'), {
    questionId: 'new_item', publicationStatus: 'published', isActive: true, quarantineStatus: 'none',
  }));
  await assertFails(setDoc(doc(reviewer, 'questionBankConfidential/new_item'), {
    questionId: 'new_item', canonicalAnswer: 'not writable from client',
  }));
});

test('P6 preview and review records cannot be read or changed through client SDks', async () => {
  const student = verifiedUser('student_p6');
  const reviewer = testEnv.authenticatedContext('reviewer_1', {
    email: 'reviewer@example.test', email_verified: true,
  }).firestore();
  for (const db of [student, reviewer]) {
    await assertFails(getDoc(doc(db, 'questionBankPublic/p6_preview')));
    await assertFails(getDoc(doc(db, 'p6ReviewTopics/topic_a/questions/question_a')));
    await assertFails(setDoc(doc(db, 'p6ReviewTopics/topic_a'), { release: { digest: 'forged' } }));
  }
});
