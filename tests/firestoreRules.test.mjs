import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, serverTimestamp, Timestamp, where } from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { FirestoreP6ReviewStore, getP6ReviewCatalog } from '../server/services/p6CollaborativeReview.ts';

const projectId = 'demo-adaptive-learning-rules';

test('P6 review transactions preserve concurrent decisions and withdraw releases', async () => {
  // Never allow this test to connect to a live Firebase project.
  assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? '', /^(127\.0\.0\.1|localhost):\d+$/);
  const app = initializeApp({ projectId }, 'p6-review-emulator-test');
  try {
    const store = new FirestoreP6ReviewStore(getFirestore(app));
    const source = getP6ReviewCatalog().values().next().value;
    const topic = { ...source, id: 'sg-math-p6-emulator-test', questions: [source.questions[0]] };
    const questionId = topic.questions[0].questionId;
    const decision = (uid) => ({ uid, decision: 'approve', note: '', at: new Date().toISOString() });
    await Promise.all([
      store.decide(topic, questionId, 'curriculum', decision('reviewer_a')),
      store.decide(topic, questionId, 'mathematics', decision('reviewer_b')),
    ]);
    await store.decide(topic, questionId, 'hintSafety', decision('reviewer_a'));
    assert.equal((await store.getProgress([topic.id]))[0].completeCount, 1);
    await store.publish(topic, 'admin_a');
    assert.equal((await store.getRelease(topic.id)).publishedBy, 'admin_a');
    await store.decide(topic, questionId, 'hintSafety', decision('reviewer_a'));
    assert.equal(await store.getRelease(topic.id), null);
    assert.equal((await store.getActivity(topic.id)).length, 5);
  } finally {
    await deleteApp(app);
  }
});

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

test('verified owner can create only their own synthetic learner profile', async () => {
  const owner = verifiedUser('owner_create');
  const record = {
    profileId: 'learner_created', ownerId: 'owner_create', alias: 'Synthetic Learner',
    level: 'P3', pathway: 'Core', isSynthetic: true, dailyTargetMinutes: 15,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(owner, 'learnerProfiles/learner_created'), record));
  await assertFails(setDoc(doc(owner, 'learnerProfiles/learner_impersonated'), {
    ...record, profileId: 'learner_impersonated', ownerId: 'someone_else',
  }));
});

test('administrator access requires a verified account with a server-provisioned marker', async () => {
  const admin = verifiedUser('admin_1');
  const emailOnly = testEnv.authenticatedContext('email_only_admin', {
    email: 'gksomani@gmail.com', email_verified: true,
  }).firestore();
  await assertSucceeds(getDocs(collection(admin, 'userRoles')));
  await assertFails(getDocs(collection(emailOnly, 'userRoles')));
  await assertFails(getDoc(doc(emailOnly, 'admins/admin_1')));
  await assertFails(setDoc(doc(admin, 'userRoles/second_admin'), {
    uid: 'second_admin', email: 'second_admin@example.test', role: 'admin',
    assignedBy: 'admin_1', updatedAt: Timestamp.now(),
  }));
});

test('client cannot grant itself reviewer or administrator roles', async () => {
  const student = verifiedUser('student_1');
  const now = Timestamp.now();
  await assertFails(setDoc(doc(student, 'userRoles/student_1'), {
    uid: 'student_1', email: 'student_1@example.test', role: 'reviewer',
    assignedBy: 'student_1', updatedAt: now,
  }));
  await assertFails(setDoc(doc(student, 'admins/student_1'), { grantedAt: now, grantedBy: 'student_1' }));
});

test('public question get requires published, active and explicit non-quarantined status', async () => {
  const student = verifiedUser('student_public');
  await assertSucceeds(getDoc(doc(student, 'questionBankPublic/published_safe')));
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

test('question bank and confidential records are immutable from client SDKs', async () => {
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

test('P6 preview and review records cannot be read or changed through client SDKs', async () => {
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
