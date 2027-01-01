import assert from 'node:assert/strict';

// Recorded reply samples from the MEDHORA Worker read handlers, filled with
// made-up ids and values only. No real names, emails, ages or learner data
// and no keys appear here.
export const RECORDED_PROFILE = {
  profile: {
    persona: 'student',
    fullName: 'Sample Learner A',
    age: 10,
    primaryLevel: 4,
    mathsPathway: null,
    practiseAsStudent: true,
  },
};

export const RECORDED_SUMMARY = {
  attempts: 2,
  correct: 1,
  incorrect: 1,
  topicsPractised: 1,
  activityDaysLast7: 1,
  lastActive: '2026-01-06T10:00:00.000Z',
  points: 14,
  streakDays: 1,
  activityDatesLast7: ['2026-01-06'],
  recentAttempts: [
    {
      attemptId: 'attempt-2',
      curriculumId: 'obj-1',
      topic: 'obj-1',
      outcome: 'incorrect',
      createdAt: '2026-01-06T10:00:00.000Z',
    },
    {
      attemptId: 'attempt-1',
      curriculumId: 'obj-1',
      topic: 'obj-1',
      outcome: 'correct',
      createdAt: '2026-01-06T09:00:00.000Z',
    },
  ],
  accuracyByTopic: [{ topic: 'obj-1', correct: 1, incorrect: 1, accuracy: 50 }],
};

export const RECORDED_ADMIN_SUMMARY = {
  students: 2,
  attempts: 5,
  correct: 3,
  incorrect: 2,
  activeDaysLast7: 2,
  objectivesPractised: 2,
  curriculumObjectives: 3,
};

export const RECORDED_ADMIN_STUDENTS = {
  students: [
    {
      uid: 'student-a',
      displayName: 'Sample Learner A',
      level: 4,
      pathway: null,
      attempts: 2,
      lastActive: '2026-01-06T10:00:00.000Z',
    },
  ],
};

export const RECORDED_ADMIN_STUDENT_DETAIL = {
  student: {
    uid: 'student-a',
    displayName: 'Sample Learner A',
    level: 4,
    pathway: null,
  },
  ...RECORDED_SUMMARY,
};

export const RECORDED_CONFIG_ON = {
  configured: true,
  firebase: {
    apiKey: 'test-public-placeholder-key',
    authDomain: 'sample.test',
    projectId: 'sample-project',
    appId: '1:000000000000:web:sample',
  },
};

export const RECORDED_CONFIG_OFF = { configured: false };

export const RECORDED_SUBJECTS = { subjects: [] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Compares a live reply with a recorded sample: same object keys at every
// level, same JSON types for values, same array element shape.
export function assertSameShape(actual: unknown, recorded: unknown, path = '$'): void {
  if (Array.isArray(recorded)) {
    assert.ok(Array.isArray(actual), `${path}: expected an array`);
    if (recorded.length > 0) {
      for (let index = 0; index < actual.length; index += 1) {
        assertSameShape(actual[index], recorded[0], `${path}[${index}]`);
      }
    }
    return;
  }
  if (isRecord(recorded)) {
    assert.ok(isRecord(actual), `${path}: expected an object`);
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(recorded).sort(), `${path}: keys differ`);
    for (const key of Object.keys(recorded)) {
      assertSameShape(actual[key], recorded[key], `${path}.${key}`);
    }
    return;
  }
  if (recorded === null) {
    assert.equal(actual, null, `${path}: expected null`);
    return;
  }
  if (typeof recorded === 'number') {
    assert.equal(typeof actual, 'number', `${path}: expected a number`);
    return;
  }
  assert.equal(typeof actual, typeof recorded, `${path}: type differs`);
}
