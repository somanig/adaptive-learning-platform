// Synthetic rows for the MEDHORA browser tests.
//
// Everything here is made up: sample ids, sample learners, a sample topic. No
// live learner data is copied, and the database is a throwaway file under
// `.medhora-e2e/` that is deleted on every start.
//
// Each browser test owns its own accounts, so the suite gives the same result in
// any order:
//   e2e-student   linked to e2e-guardian with consent on, and has practice history
//   e2e-quiet     linked and consented, but has never practised, so the wallet is empty
//   e2e-shopper   linked and consented, with enough points to fill a shopping bag
//   e2e-child     waiting for a guardian to link it with code PAR234
//   e2e-newcomer  never linked, consent off, code XYZ789
import type { DatabaseSync } from 'node:sqlite';

export const LEARNER_UID = 'e2e-student';
export const GUARDIAN_UID = 'e2e-guardian';
export const REVIEWER_UID = 'e2e-reviewer';
export const ADMIN_UID = 'e2e-admin';
export const CHILD_UID = 'e2e-child';
export const CHILD_LINK_CODE = 'PAR234';
export const GUARDIAN_TWO_UID = 'e2e-guardian-two';
export const NEWCOMER_UID = 'e2e-newcomer';
export const QUIET_UID = 'e2e-quiet';
export const SHOPPER_UID = 'e2e-shopper';
export const NEWCOMER_LINK_CODE = 'XYZ789';
export const FRACTIONS_ID = 'mathematics-6-standard-P6-FR-01';
export const PLACE_VALUE_ID = 'mathematics-6-standard-P6-PV-01';
export const TOPIC_ID = 'e2e-topic-fractions';
export const QUESTION_ID = 'e2e-question-fractions-1';
export const GENERATED_ITEM_ID = 'e2e-generated-item-1';
export const REVIEW_TOPIC_ID = 'e2e-topic-review';
export const REVIEW_QUESTION_ID = 'e2e-question-review-1';

const ACCOUNTS = [
  { uid: LEARNER_UID, role: 'student', name: 'Sample Learner', persona: 'student' },
  { uid: CHILD_UID, role: 'student', name: 'Sample Child', persona: 'student' },
  { uid: NEWCOMER_UID, role: 'student', name: 'Sample Newcomer', persona: 'student' },
  { uid: QUIET_UID, role: 'student', name: 'Sample Quiet', persona: 'student' },
  { uid: SHOPPER_UID, role: 'student', name: 'Sample Shopper', persona: 'student' },
  { uid: GUARDIAN_UID, role: 'guardian', name: 'Sample Guardian', persona: 'parent' },
  { uid: GUARDIAN_TWO_UID, role: 'guardian', name: 'Sample Second Guardian', persona: 'parent' },
  { uid: REVIEWER_UID, role: 'reviewer', name: 'Sample Reviewer', persona: null },
  { uid: ADMIN_UID, role: 'admin', name: 'Sample Admin', persona: null },
] as const;

// Learners with saved practice, so the guardian summary has numbers to show.
const LEARNERS_WITH_HISTORY = [LEARNER_UID, CHILD_UID];

function daysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function seedAccounts(db: DatabaseSync): void {
  for (const account of ACCOUNTS) {
    db.prepare('INSERT INTO users(uid, role, enabled) VALUES(?, ?, 1)').run(account.uid, account.role);
    db.prepare('INSERT INTO account_profiles(uid, display_name, created_at, updated_at) VALUES(?, ?, ?, ?)')
      .run(account.uid, account.name, daysAgo(30), daysAgo(1));
    if (account.persona) {
      db.prepare(`INSERT INTO medhora_profiles(uid, persona, full_name, age, primary_level, maths_pathway)
        VALUES(?, ?, ?, ?, 6, 'standard')`)
        .run(account.uid, account.persona, account.name, account.persona === 'parent' ? 40 : 12);
    }
  }
}

function seedCurriculum(db: DatabaseSync): void {
  // Ids follow the platform convention the practice screen builds:
  // <subject>-<level>-<pathway>-<objective code>. Topics must have a question
  // template, otherwise the student is sent to "no template for this topic".
  const objectives = [
    {
      id: FRACTIONS_ID, topic: 'Addition and Subtraction (fractions)', subStrand: 'Fractions',
      code: 'P6-FR-01', text: 'Add and subtract fractions with different denominators.',
    },
    {
      id: PLACE_VALUE_ID, topic: 'Numbers up to 10 million', subStrand: 'Whole numbers',
      code: 'P6-PV-01', text: 'Read and write numbers up to 10 000 000 and state their place value.',
    },
  ];
  for (const objective of objectives) {
    db.prepare(`INSERT INTO curriculum(id, subject, level, pathway, content_strand, sub_strand, topic, objective_code, objective_text)
      VALUES(?, 'mathematics', 6, 'standard', 'Number and Algebra', ?, ?, ?, ?)`)
      .run(objective.id, objective.subStrand, objective.topic, objective.code, objective.text);
  }
}

function seedPracticeHistory(db: DatabaseSync, uid: string): void {
  const question = {
    id: 'e2e-question-fractions',
    text: 'What is 1/2 + 1/4?',
    format: 'numeric',
    answer: '3/4',
    difficulty: 'easy',
    steps: ['Make the denominators the same.'],
    misconceptionTag: 'fraction_add_denominator',
  };
  const attempts = [
    { index: 1, curriculumId: FRACTIONS_ID, outcome: 'correct', day: 1 },
    { index: 2, curriculumId: FRACTIONS_ID, outcome: 'correct', day: 2 },
    { index: 3, curriculumId: FRACTIONS_ID, outcome: 'correct', day: 3 },
    { index: 4, curriculumId: FRACTIONS_ID, outcome: 'incorrect', day: 3 },
    { index: 5, curriculumId: PLACE_VALUE_ID, outcome: 'incorrect', day: 4 },
    { index: 6, curriculumId: PLACE_VALUE_ID, outcome: 'incorrect', day: 5 },
    { index: 7, curriculumId: PLACE_VALUE_ID, outcome: 'incorrect', day: 6 },
  ];
  for (const attempt of attempts) {
    db.prepare(`INSERT INTO practice_attempts(id, uid, curriculum_id, question_json, difficulty, answer_text, outcome, created_at)
      VALUES(?, ?, ?, ?, 'easy', ?, ?, ?)`).run(
      `${uid}-attempt-${attempt.index}`,
      uid,
      attempt.curriculumId,
      JSON.stringify(question),
      attempt.outcome === 'correct' ? '3/4' : '2/6',
      attempt.outcome,
      daysAgo(attempt.day),
    );
  }
  db.prepare('INSERT INTO learner_login_activity(id, learner_id, signed_in_at) VALUES(?, ?, ?)')
    .run(`${uid}-login-1`, uid, daysAgo(1));
}

// Saved answers are the only thing the wallet rebuilds from, so a learner who
// needs a full wallet gets one by having answered correctly.
function seedCorrectAnswers(db: DatabaseSync, uid: string, count: number): void {
  const question = JSON.stringify({
    id: 'e2e-question-fractions',
    text: 'What is 1/2 + 1/4?',
    format: 'numeric',
    answer: '3/4',
    difficulty: 'easy',
    steps: ['Make the denominators the same.'],
    misconceptionTag: 'fraction_add_denominator',
  });
  for (let index = 1; index <= count; index += 1) {
    db.prepare(`INSERT INTO practice_attempts(id, uid, curriculum_id, question_json, difficulty, answer_text, outcome, created_at)
      VALUES(?, ?, ?, ?, 'easy', '3/4', 'correct', ?)`).run(
      `${uid}-answer-${index}`, uid, FRACTIONS_ID, question, daysAgo(1),
    );
  }
}

function seedGuardianLinks(db: DatabaseSync): void {
  // The learner the practice tests use is already linked and consented.
  db.prepare(`INSERT INTO guardian_links(id, guardian_user_id, learner_id, link_code, status, created_at, updated_at)
    VALUES('e2e-active-link', ?, ?, NULL, 'active', ?, ?)`)
    .run(GUARDIAN_UID, LEARNER_UID, daysAgo(20), daysAgo(20));
  db.prepare(`INSERT INTO consents(id, learner_id, guardian_user_id, scope, version, granted_at)
    VALUES('e2e-consent', ?, ?, 'all', 'v1', ?)`)
    .run(LEARNER_UID, GUARDIAN_UID, daysAgo(20));
  // Two more learners share the same consented guardian, so the world tests can
  // start from an empty wallet and from a full one without touching each other.
  for (const learner of [QUIET_UID, SHOPPER_UID]) {
    db.prepare(`INSERT INTO guardian_links(id, guardian_user_id, learner_id, link_code, status, created_at, updated_at)
      VALUES(?, ?, ?, NULL, 'active', ?, ?)`)
      .run(`${learner}-link`, GUARDIAN_UID, learner, daysAgo(20), daysAgo(20));
    db.prepare(`INSERT INTO consents(id, learner_id, guardian_user_id, scope, version, granted_at)
      VALUES(?, ?, ?, 'all', 'v1', ?)`)
      .run(`${learner}-consent`, learner, GUARDIAN_UID, daysAgo(20));
  }
  // Two learners still waiting for a guardian, each with its own one-time code.
  for (const link of [
    { id: 'e2e-child-link', learner: CHILD_UID, code: CHILD_LINK_CODE },
    { id: 'e2e-newcomer-link', learner: NEWCOMER_UID, code: NEWCOMER_LINK_CODE },
  ]) {
    db.prepare(`INSERT INTO guardian_links(id, guardian_user_id, learner_id, link_code, status, created_at, updated_at)
      VALUES(?, NULL, ?, ?, 'pending', ?, ?)`)
      .run(link.id, link.learner, link.code, daysAgo(1), daysAgo(1));
  }
}

function seedReleasedTopic(db: DatabaseSync): void {
  const objective = {
    title: 'Addition and Subtraction (fractions)',
    pathway: 'P6 Standard',
    summary: 'Add and subtract fractions with different denominators.',
    workedExample: {
      problem: 'What is 1/2 + 1/4?',
      steps: [{ title: 'Use a common denominator', explanation: '1/2 is the same as 2/4.' }],
      finalAnswer: '3/4',
    },
  };
  db.prepare(`INSERT INTO topics(id, objective_id, digest, objective_json, question_count, release_digest, published_by, published_at)
    VALUES(?, ?, 'e2e-v1', ?, 1, 'e2e-v1', ?, ?)`)
    .run(TOPIC_ID, FRACTIONS_ID, JSON.stringify(objective), ADMIN_UID, daysAgo(5));
  db.prepare(`INSERT INTO questions(id, topic_id, digest, ordinal, purpose, difficulty, public_json, private_json, review_json, valid, example)
    VALUES(?, ?, 'e2e-v1', 0, 'guided_practice', 1, ?, ?, ?, 1, 0)`).run(
    QUESTION_ID,
    TOPIC_ID,
    JSON.stringify({
      questionId: QUESTION_ID,
      stem: 'What is 1/2 + 1/4?',
      optionsPublic: ['3/4', '2/6', '1/6', '2/4'],
      hintsSafe: {},
      format: 'multiple_choice',
    }),
    JSON.stringify({
      evaluator: {
        evaluatorId: 'e2e_fraction_eval',
        evaluatorVersion: '1.0.0',
        evaluatorType: 'deterministic_choice',
        canonicalAnswer: '3/4',
      },
      explanation: '1/2 is 2/4, so 2/4 + 1/4 = 3/4.',
    }),
    JSON.stringify({
      questionId: QUESTION_ID,
      prompt: 'What is 1/2 + 1/4?',
      answer: '3/4',
      workedSolution: 'Use a common denominator.',
      hintLadder: {},
      options: [],
    }),
  );
}

// An unreleased topic with one question, so a reviewer has something to review
// and an administrator has something to release.
function seedReviewTopic(db: DatabaseSync): void {
  const objective = {
    title: 'Numbers up to 10 million',
    pathway: 'P6 Standard',
    summary: 'Read and write numbers up to 10 000 000.',
    workedExample: {
      problem: 'What is the value of the digit 4 in 3 407 512?',
      steps: [{ title: 'Count the places', explanation: 'The 4 sits in the hundred-thousands place.' }],
      finalAnswer: '400 000',
    },
  };
  db.prepare(`INSERT INTO topics(id, objective_id, digest, objective_json, question_count, release_digest, published_by, published_at)
    VALUES(?, ?, 'e2e-review-v1', ?, 1, NULL, NULL, NULL)`)
    .run(REVIEW_TOPIC_ID, PLACE_VALUE_ID, JSON.stringify(objective));
  const reviewJson = {
    questionId: REVIEW_QUESTION_ID,
    prompt: 'What is the value of the digit 4 in 3 407 512?',
    answer: '400 000',
    workedSolution: 'The digit 4 is in the hundred-thousands place, so it is worth 400 000.',
    hintLadder: { 1: 'Which place is the 4 in?', 2: 'Hundred thousands means groups of 100 000.' },
    options: [],
  };
  db.prepare(`INSERT INTO questions(id, topic_id, digest, ordinal, purpose, difficulty, public_json, private_json, review_json, valid, example)
    VALUES(?, ?, 'e2e-review-v1', 0, 'guided_practice', 2, ?, ?, ?, 1, 0)`).run(
    REVIEW_QUESTION_ID,
    REVIEW_TOPIC_ID,
    JSON.stringify({ questionId: REVIEW_QUESTION_ID, stem: reviewJson.prompt, optionsPublic: [], hintsSafe: {}, format: 'numeric' }),
    JSON.stringify({
      evaluator: {
        evaluatorId: 'e2e_place_value_eval',
        evaluatorVersion: '1.0.0',
        evaluatorType: 'deterministic_numeric',
        canonicalAnswer: '400000',
      },
      explanation: reviewJson.workedSolution,
    }),
    JSON.stringify(reviewJson),
  );
  db.prepare(`INSERT INTO generated_items(id, objective_id, generator_version, seed_params_json, flagged, served_count)
    VALUES(?, ?, 'template-v1', ?, 0, 12)`).run(
    GENERATED_ITEM_ID,
    PLACE_VALUE_ID,
    JSON.stringify({ templateId: 'place-value-blank', maxValue: 10000000, digits: 7 }),
  );
}

function seedStudyWorld(db: DatabaseSync): void {
  db.prepare(`INSERT INTO study_circles(id, name, join_code, created_by, created_at)
    VALUES('e2e-circle', 'Sample class circle', 'E2E123', ?, ?)`)
    .run(ADMIN_UID, daysAgo(3));
  db.prepare(`INSERT INTO study_sessions(id, uid, topic, goal_minutes, status, started_at)
    VALUES('e2e-open-study', ?, 'Fractions', 5, 'active', datetime('now', '-20 minutes'))`)
    .run(LEARNER_UID);
}

export function seedDatabase(db: DatabaseSync): void {
  seedAccounts(db);
  seedCurriculum(db);
  for (const uid of LEARNERS_WITH_HISTORY) seedPracticeHistory(db, uid);
  seedCorrectAnswers(db, SHOPPER_UID, 12);
  seedGuardianLinks(db);
  seedReleasedTopic(db);
  seedReviewTopic(db);
  seedStudyWorld(db);
}
