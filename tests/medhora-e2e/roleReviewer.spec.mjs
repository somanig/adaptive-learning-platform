import { test, expect } from '@playwright/test';
import { apiHeaders, installSyntheticSignIn } from './medhoraAuth.mjs';

// The reviewer job: pick a topic, read the queued question, record a review
// decision, and find the decision still there after a reload.
test.describe('reviewer job', () => {
  test('a reviewer approves a queued question and the decision is saved', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-reviewer', displayName: 'Sample Reviewer' });
    await page.goto('/reviewer');

    await expect(page.getByRole('heading', { name: 'Review and release workspace' })).toBeVisible();

    await page.getByLabel('Topic').selectOption('e2e-topic-review');
    const queue = page.locator('.admin-panel', { hasText: 'Reviewer queue and review decisions' });
    await expect(queue.getByRole('heading', { name: 'Review 1 of 1' })).toBeVisible();
    await expect(queue).toContainText('What is the value of the digit 4 in 3 407 512?');
    await expect(queue).toContainText('Answer · 400 000');
    await expect(queue).toContainText('curriculum: 0/2 · mathematics: 0/2 · hintSafety: 0/2');

    await queue.getByRole('button', { name: 'Approve area' }).click();
    await expect(queue.getByRole('status')).toHaveText('Review saved.');
    await expect(queue).toContainText('curriculum: 1/2');
    await expect(queue).toContainText('curriculum · approve · reviewer e2e-reviewer');

    // One approval per area per reviewer, so the area now leaves their queue.
    await queue.getByRole('button', { name: 'Next needing my review' }).click();
    await expect(queue.getByRole('status')).toContainText('Review queue is clear for this area in this topic.');

    // A different area still needs this reviewer.
    await queue.getByLabel('Review area').selectOption('hintSafety');
    await queue.getByRole('button', { name: 'Next needing my review' }).click();
    await expect(queue.getByRole('status')).toContainText('1 question(s) still need your hintSafety review');
    await queue.getByLabel('Note').fill('Hints give the place value away too quickly.');
    await queue.getByRole('button', { name: 'Request changes' }).click();
    await expect(queue.getByRole('status')).toHaveText('Review saved.');
    await expect(queue).toContainText('hintSafety · changes_requested · reviewer e2e-reviewer · Hints give the place value away too quickly.');

    // The decisions are stored by the Worker.
    await page.reload();
    const reloadedQueue = page.locator('.admin-panel', { hasText: 'Reviewer queue and review decisions' });
    await page.getByLabel('Topic').selectOption('e2e-topic-review');
    await expect(reloadedQueue).toContainText('curriculum · approve · reviewer e2e-reviewer');
    await expect(reloadedQueue).toContainText('hintSafety · changes_requested · reviewer e2e-reviewer');

    // A reviewer cannot release a topic; only an administrator can.
    await expect(reloadedQueue.getByRole('button', { name: 'Release topic (review gate)' })).toHaveCount(0);
  });

  test('the reviewer workspace shows served generated questions to sample', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-reviewer', displayName: 'Sample Reviewer' });
    await page.goto('/reviewer');

    const samples = page.locator('.admin-panel', { hasText: 'Sample served generated questions' });
    await expect(samples).toContainText('e2e-generated-item-1');
    await expect(samples).toContainText('Template: place-value-blank');
    await expect(samples).toContainText('Served 12 time(s)');
    await samples.getByRole('button', { name: 'Refresh sample questions' }).click();
    await expect(samples).toContainText('Served 12 time(s)');
  });

  test('a learner and a signed-out visitor are refused', async ({ page, request }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-student', displayName: 'Sample Learner' });
    await page.goto('/reviewer');
    await expect(page.getByRole('heading', { name: 'Reviewer access only' })).toBeVisible();

    const asLearner = await request.get('/api/review-samples?limit=10', { headers: apiHeaders('e2e-student') });
    expect(asLearner.status()).toBe(403);

    const signedOut = await request.get('/api/review-samples?limit=10');
    expect(signedOut.status()).toBe(401);
  });
});
