import { test, expect } from '@playwright/test';
import { apiHeaders, installSyntheticSignIn } from './medhoraAuth.mjs';

const LEARNER_UID = 'e2e-student';
const REVIEWER_UID = 'e2e-reviewer';
const GUARDIAN_UID = 'e2e-guardian';
const NEWCOMER_UID = 'e2e-newcomer';
const NEWCOMER_LINK_CODE = 'XYZ789';
const FRACTIONS_ID = 'mathematics-6-standard-P6-FR-01';

async function wallet(request) {
  const response = await request.get('/api/world/wallet', { headers: apiHeaders(LEARNER_UID) });
  expect(response.status()).toBe(200);
  return response.json();
}

async function attemptsFor(request, curriculumId) {
  const response = await request.get('/api/me/progress', { headers: apiHeaders(LEARNER_UID) });
  expect(response.status()).toBe(200);
  const progress = await response.json();
  const objective = progress.objectives.find((row) => row.objectiveId === curriculumId);
  return objective ? objective.attempts : 0;
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

// The fractions template asks "What is a/d + b/d?" and expects the simplified sum.
function solve(prompt) {
  const match = /What is (\d+)\/(\d+) \+ (\d+)\/(\d+)\?/.exec(prompt);
  if (!match) throw new Error(`Unexpected question: ${prompt}`);
  const a = Number(match[1]);
  const d = Number(match[2]);
  const b = Number(match[3]);
  const divisor = gcd(a + b, d);
  return `${(a + b) / divisor}/${d / divisor}`;
}

async function openPracticeSession(page) {
  await page.goto('/practice');
  await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();
  await page.getByText('Continue lesson').first().click();

  const resume = page.getByRole('button', { name: 'Start something else' });
  if (await resume.isVisible().catch(() => false)) await resume.click();

  await page.locator('.practice-option-grid').getByRole('button', { name: /Independent practice/ }).click();
  await expect(page.locator('.practice-session')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Practice progress' })).toBeVisible();
}

// The learner job: practise, answer, earn points once, and see the same balance
// in the one wallet every area uses.
test.describe('student job', () => {
  test('practice stays locked until a guardian links and consents', async ({ page, request }) => {
    // A separate sample learner keeps this test independent of the others: this
    // account has never been linked, so the one-time code is still waiting.
    await installSyntheticSignIn(page, { uid: NEWCOMER_UID, displayName: 'Sample Newcomer' });
    await page.goto('/practice');

    await expect(page.getByRole('main', { name: 'Guardian consent required' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ask a parent or guardian to link your account' })).toBeVisible();
    await expect(page.getByText('Practice stays paused until a parent or guardian links to your account and says yes to practice.')).toBeVisible();
    await expect(page.getByText(NEWCOMER_LINK_CODE)).toBeVisible();
    await expect(page.locator('.practice-session')).toHaveCount(0);

    const link = await request.post('/api/guardian/link', {
      headers: apiHeaders(GUARDIAN_UID),
      data: { code: NEWCOMER_LINK_CODE },
    });
    expect(link.status()).toBe(200);
    const consent = await request.post('/api/guardian/consent', {
      headers: apiHeaders(GUARDIAN_UID),
      data: { learnerId: NEWCOMER_UID, scope: 'all', granted: true },
    });
    expect(consent.ok()).toBe(true);

    await page.getByRole('button', { name: 'Check again' }).click();
    await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();
  });

  test('a learner answers a question, earns points once and the wallet matches', async ({ page, request }) => {
    const before = await wallet(request);
    const attemptsBefore = await attemptsFor(request, FRACTIONS_ID);

    await installSyntheticSignIn(page, { uid: LEARNER_UID, displayName: 'Sample Learner' });
    await openPracticeSession(page);

    const prompt = await page.locator('.mh-question-text').innerText();
    await expect(page.getByText('Question 1 of 5')).toBeVisible();
    await page.getByLabel('Your answer').fill(solve(prompt));
    await page.getByRole('button', { name: 'Check my answer' }).click();

    const feedback = page.locator('.mh-feedback');
    await expect(feedback).toContainText('That is correct!');
    await expect(feedback).toContainText(`Correct answer: ${solve(prompt)}`);
    await expect(feedback).toContainText('+10 points added to your wallet.');

    const after = await wallet(request);
    expect(after.balance).toBe(before.balance + 10);
    expect(after.lifetimeEarned).toBe(before.lifetimeEarned + 10);
    expect(after.history[0]).toMatchObject({ direction: 'earn', amount: 10, source: 'practice' });

    // The attempt itself is saved, so the learner's progress moved by one.
    expect(await attemptsFor(request, FRACTIONS_ID)).toBe(attemptsBefore + 1);
  });

  test('a learner asks a doubt, gets a safe hint and a reviewer can answer it', async ({ page, request }) => {
    await installSyntheticSignIn(page, { uid: LEARNER_UID, displayName: 'Sample Learner' });
    await openPracticeSession(page);

    const doubtText = 'I do not know which operation to use here';
    await page.getByRole('button', { name: /stuck on this question/i }).click();
    await page.getByLabel('What is confusing?').fill(doubtText);
    await page.getByRole('button', { name: 'Send my question' }).click();

    // The child gets one hint back on the same screen, and the hint is not the answer.
    const answer = page.locator('.mh-doubt-result');
    await expect(answer).toBeVisible();
    await expect(answer).toContainText('Here is a hint while you wait.');
    const hintText = await answer.locator('p').first().innerText();
    expect(hintText.toLowerCase()).not.toContain('answer is');

    // A learner cannot read the reviewer list.
    const asLearner = await request.get('/api/review-doubts', { headers: apiHeaders(LEARNER_UID) });
    expect(asLearner.status()).toBe(403);

    // A reviewer sees the doubt, without any account id or name for the child.
    const asReviewer = await request.get('/api/review-doubts', { headers: apiHeaders(REVIEWER_UID) });
    expect(asReviewer.status()).toBe(200);
    const queue = await asReviewer.json();
    const doubt = queue.doubts.find((item) => item.message.includes('which operation to use here'));
    expect(doubt).toBeTruthy();
    expect(JSON.stringify(queue)).not.toContain(LEARNER_UID);
    expect(doubt.actorRef).toMatch(/^[0-9A-F]{8}$/);

    // The reviewer replies, and the child sees the reply in their own list.
    const replied = await request.post(`/api/review-doubts/${doubt.id}`, {
      headers: apiHeaders(REVIEWER_UID),
      data: { reply: 'Look at the words in the question that tell you what to do.' },
    });
    expect(replied.status()).toBe(200);

    const mine = await request.get('/api/me/doubts', { headers: apiHeaders(LEARNER_UID) });
    expect(mine.status()).toBe(200);
    const { doubts } = await mine.json();
    expect(doubts[0]).toMatchObject({
      status: 'answered',
      reply: 'Look at the words in the question that tell you what to do.',
    });
  });

  test('the same answer submitted twice is only paid once', async ({ request }) => {
    const question = await request.get(`/api/practice/next?curriculumId=${FRACTIONS_ID}&method=independent`, {
      headers: apiHeaders(LEARNER_UID),
    });
    expect(question.status()).toBe(200);
    const asked = await question.json();
    const answer = solve(asked.question.text);
    const before = await wallet(request);

    const first = await request.post('/api/practice/answer', {
      headers: apiHeaders(LEARNER_UID),
      data: { attemptId: asked.attemptId, answer },
    });
    expect(first.status()).toBe(200);
    expect(await first.json()).toMatchObject({ outcome: 'correct', duplicate: false, pointsAwarded: 10 });

    const second = await request.post('/api/practice/answer', {
      headers: apiHeaders(LEARNER_UID),
      data: { attemptId: asked.attemptId, answer },
    });
    expect(second.status()).toBe(200);
    expect(await second.json()).toMatchObject({ outcome: 'correct', duplicate: true });

    const after = await wallet(request);
    expect(after.balance).toBe(before.balance + 10);
    expect(after.history.filter((entry) => entry.direction === 'earn' && entry.amount === 10)).toHaveLength(
      before.history.filter((entry) => entry.direction === 'earn' && entry.amount === 10).length + 1,
    );
  });

  test('answers are refused without an account, consent or the learner’s own question', async ({ request }) => {
    const signedOut = await request.post('/api/practice/answer', { data: { attemptId: 'e2e-attempt-1', answer: '1/2' } });
    expect(signedOut.status()).toBe(401);

    const notOwned = await request.post('/api/practice/answer', {
      headers: apiHeaders(GUARDIAN_UID),
      data: { attemptId: 'e2e-attempt-1', answer: '1/2' },
    });
    expect(notOwned.status()).toBe(403);
  });
});
