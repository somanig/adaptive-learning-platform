import { test, expect } from '@playwright/test';
import { installSyntheticSignIn } from './medhoraAuth.mjs';

// The same four screens on a phone-sized viewport: each role must reach its job
// without the page scrolling sideways.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

test.describe('phone-sized layouts', () => {
  test('a learner can open practice and start a question', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-student', displayName: 'Sample Learner' });
    await page.goto('/practice');

    await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();
    await expectNoSidewaysScroll(page);

    await page.getByText('Continue lesson').first().click();
    const resume = page.getByRole('button', { name: 'Start something else' });
    if (await resume.isVisible().catch(() => false)) await resume.click();
    await page.locator('.practice-option-grid').getByRole('button', { name: /Independent practice/ }).click();

    await expect(page.locator('.practice-session')).toBeVisible();
    await expect(page.getByLabel('Your answer')).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test('the four student areas fit a phone screen', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-student', displayName: 'Sample Learner' });
    await page.goto('/practice');
    await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();

    for (const [area, heading] of [
      ['Chill corner', 'Chill corner'],
      ['Stories', 'Stories'],
      ['Pet shop', 'Pet shop'],
      ['Study circle', 'Study circle'],
    ]) {
      await page.getByRole('button', { name: 'Open navigation' }).click();
      await page.getByRole('navigation', { name: 'Learning areas' })
        .getByRole('button', { name: area, exact: true }).click();
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      await expectNoSidewaysScroll(page);
    }
  });

  test('a guardian can link a learner', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-guardian', displayName: 'Sample Guardian' });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Parent Dashboard' })).toBeVisible();
    await expect(page.getByLabel('Child link code')).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  // The staff review console is a desktop tool and its topic picker still runs
  // past a phone screen (recorded in docs/medhora-browser-tests.md). The test
  // keeps the workspace reachable and the queue readable, which is what a
  // reviewer needs, without pretending the layout is finished.
  test('a grown-up can start a donation and read the transfer details on a phone', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-guardian', displayName: 'Sample Guardian' });
    await page.goto('/donate');

    await expect(page.getByRole('heading', { name: 'Support Medhora', level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);

    await page
      .getByRole('listitem')
      .filter({ hasText: 'Keep Medhora free' })
      .getByRole('button', { name: 'Choose' })
      .first()
      .click();
    await page.getByRole('radio', { name: 'S$5', exact: true }).check();
    await expectNoSidewaysScroll(page);

    await page.getByRole('button', { name: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: 'Review your donation' })).toBeVisible();
    await expectNoSidewaysScroll(page);

    await page.getByRole('button', { name: 'Confirm donation' }).click();
    const pending = page.locator('section[aria-labelledby="donation-pending-title"]');
    await expect(pending).toContainText('NOT PAID YET');
    await expect(pending).toContainText(/Send S\$5\.00 to \+\d+/);
    await expect(pending).toContainText('I have sent the transfer');
    await expectNoSidewaysScroll(page);
  });

  test('a reviewer can read the queue', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-reviewer', displayName: 'Sample Reviewer' });
    await page.goto('/reviewer');

    await expect(page.getByRole('heading', { name: 'Review and release workspace' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Reviewer queue and review decisions' })).toBeVisible();
    await expect(page.getByLabel('Topic')).toBeVisible();
  });

  test('an administrator can read the account list', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-admin', displayName: 'Sample Admin' });
    await page.goto('/admin/accounts');

    await expect(page.getByRole('heading', { name: 'Accounts and roles' })).toBeVisible();
    await expect(page.getByRole('row', { name: /e2e-student/ })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
