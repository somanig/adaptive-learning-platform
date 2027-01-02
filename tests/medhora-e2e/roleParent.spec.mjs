import { test, expect } from '@playwright/test';
import { apiHeaders, installSyntheticSignIn } from './medhoraAuth.mjs';

// The parent job: start with no children, link a learner with the child's one-time
// code, turn on progress details, and read the child's saved practice.
const GUARDIAN = { uid: 'e2e-guardian-two', displayName: 'Sample Second Guardian' };
const CHILD_UID = 'e2e-child';
const CHILD_LINK_CODE = 'PAR234';

test.describe('parent job', () => {
  test('a guardian links a learner, grants consent and sees the saved practice', async ({ page, request }) => {
    // The empty state is only honest if this guardian really has no children.
    await request.post('/api/guardian/consent', {
      headers: apiHeaders(GUARDIAN.uid),
      data: { learnerId: CHILD_UID, scope: 'all', granted: false },
    });

    await installSyntheticSignIn(page, GUARDIAN);
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Parent Dashboard' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your family learning space starts here' })).toBeVisible();
    await expect(page.getByText('0 linked children')).toBeVisible();

    // A wrong code is refused instead of quietly linking something.
    await page.getByLabel('Child link code').fill('ZZZZZZ');
    await page.getByRole('button', { name: 'Link child' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid or expired link code.');

    await page.getByLabel('Child link code').fill(CHILD_LINK_CODE);
    await page.getByRole('button', { name: 'Link child' }).click();
    // The dashboard has two live regions while a child's insights load, so the notice
    // is named directly instead of picking between live regions.
    const notice = page.locator('.guardian-notice');
    await expect(notice).toContainText('Child account linked.');
    await expect(page.getByText('1 linked child')).toBeVisible();

    const child = page.locator('.guardian-child-card');
    await expect(child.getByRole('heading', { name: 'Sample Child' })).toBeVisible();
    await expect(child).toContainText('Primary 6 · standard');
    await expect(child).toContainText('Practice is paused · Progress details are off');
    await expect(child).toContainText('Progress details are off for this child.');

    await child.getByRole('button', { name: 'Turn on practice and progress details' }).click();
    await expect(notice).toContainText('Practice and progress details are now on for this child.');
    await expect(child).toContainText('Practice is on · Progress details are on');

    // The numbers come from the child's saved attempts, through the Worker.
    await expect(child.getByLabel('Sample Child learning progress')).toBeVisible();
    const metrics = child.locator('.guardian-metrics');
    await expect(metrics).toContainText('7Attempts');
    await expect(metrics).toContainText('3Correct');
    await expect(metrics).toContainText('4Incorrect');
    await expect(metrics).toContainText('2Topics practised');

    const topicTable = child.locator('.guardian-topic-table');
    await expect(topicTable).toContainText('Addition and Subtraction (fractions)');
    await expect(topicTable).toContainText('75% correct');
    await expect(topicTable).toContainText('Numbers up to 10 million');
    await expect(child.locator('.guardian-recent-list')).toContainText('Correct');

    await child.getByRole('tab', { name: 'Needs practice' }).click();
    const revisit = child.locator('.guardian-revisit-list');
    await expect(revisit).toContainText('Numbers up to 10 million');
    await expect(revisit).toContainText('3 incorrect · 0 correct');

    await child.getByRole('tab', { name: 'Weekly activity' }).click();
    await expect(child.getByRole('tabpanel', { name: 'Weekly activity' })).toContainText('active days in the last 7');

    await child.getByRole('tab', { name: 'Login history' }).click();
    await expect(child.getByRole('tabpanel', { name: 'Login history' })).toContainText('Signed in');

    // The link and consent are saved by the Worker, so a fresh load keeps them.
    await page.reload();
    const reloaded = page.locator('.guardian-child-card');
    await expect(reloaded).toContainText('Sample Child');
    await expect(reloaded).toContainText('Practice is on · Progress details are on');
    await expect(reloaded.locator('.guardian-metrics')).toContainText('7Attempts');

    // Withdrawing consent hides the details again.
    await reloaded.getByRole('button', { name: 'Withdraw consent' }).click();
    await reloaded.getByRole('button', { name: 'Yes, stop practice' }).click();
    await expect(reloaded).toContainText('Practice is paused · Progress details are off');
    await expect(reloaded.getByLabel('Sample Child learning progress')).toHaveCount(0);
  });

  test('the guardian routes refuse a learner and a signed-out caller', async ({ request }) => {
    const asLearner = await request.get('/api/guardian/children', { headers: apiHeaders('e2e-student') });
    expect(asLearner.status()).toBe(403);
    expect(await asLearner.json()).toMatchObject({ error: 'Guardian access required.' });

    const signedOut = await request.get('/api/guardian/children');
    expect(signedOut.status()).toBe(401);
  });
});
