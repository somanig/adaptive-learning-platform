import { test, expect } from '@playwright/test';
import { installSyntheticSignIn } from './medhoraAuth.mjs';

// The phone pass covers 390 wide. A tablet is the size a class set of iPads
// gives a child, and it is the width where a two-column screen has to decide
// what to do with itself, so it gets its own pass over the same jobs.

const LEARNER = { uid: 'e2e-student', displayName: 'Sample Learner' };
const GUARDIAN = { uid: 'e2e-guardian', displayName: 'Sample Guardian' };
const REVIEWER = { uid: 'e2e-reviewer', displayName: 'Sample Reviewer' };
const ADMIN = { uid: 'e2e-admin', displayName: 'Sample Admin' };

async function expectNoSidewaysScroll(page, where) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth, `${where} scrolls sideways`).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

test.describe('tablet portrait', () => {
  test.use({ viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true });

  test('a learner works through practice and the student areas', async ({ page }) => {
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();
    await expectNoSidewaysScroll(page, '/practice');

    for (const [area, heading] of [
      ['Chill corner', 'Chill corner'],
      ['Stories', 'Stories'],
      ['Pet shop', 'Pet shop'],
      ['Study circle', 'Study circle'],
      ['Help', 'Help and questions'],
    ]) {
      await page.getByRole('button', { name: 'Open navigation' }).click();
      await page.getByRole('navigation', { name: 'Learning areas' })
        .getByRole('button', { name: area, exact: true }).click();
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      await expectNoSidewaysScroll(page, area);
    }
  });

  test('a guardian reads the dashboard and starts a donation', async ({ page }) => {
    await installSyntheticSignIn(page, GUARDIAN);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Parent Dashboard' })).toBeVisible();
    await expect(page.getByLabel('Child link code')).toBeVisible();
    await expectNoSidewaysScroll(page, 'Parent Dashboard');

    await page.goto('/donate');
    await expect(page.getByRole('heading', { name: 'Support Medhora', level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page, '/donate');

    await page
      .getByRole('listitem')
      .filter({ hasText: 'Keep Medhora free' })
      .getByRole('button', { name: 'Choose' })
      .first()
      .click();
    await page.getByRole('radio', { name: 'S$5', exact: true }).check();
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: 'Review your donation' })).toBeVisible();
    await expectNoSidewaysScroll(page, 'Review your donation');

    // Backing out before confirming is one tap, and it leaves nothing behind.
    await page.getByRole('button', { name: 'Go back' }).click();
    await expect(page.getByRole('radio', { name: 'S$5', exact: true })).toBeVisible();
    await expectNoSidewaysScroll(page, 'back at the amounts');
  });

  test('an administrator reads the oversight screens', async ({ page }) => {
    await installSyntheticSignIn(page, ADMIN);

    await page.goto('/admin/accounts');
    await expect(page.getByRole('heading', { name: 'Accounts and roles' })).toBeVisible();
    await expect(page.getByRole('row', { name: /e2e-student/ })).toBeVisible();
    await expectNoSidewaysScroll(page, '/admin/accounts');

    await page.goto('/admin/donations');
    await expect(page.getByRole('heading', { name: 'Donations', level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page, '/admin/donations');
  });

  test('the help page is readable', async ({ page }) => {
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page, '/help');
  });
});

test.describe('tablet landscape', () => {
  test.use({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true });

  test('the reviewer console fits', async ({ page }) => {
    await installSyntheticSignIn(page, REVIEWER);
    await page.goto('/reviewer');

    await expect(page.getByRole('heading', { name: 'Review and release workspace' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Reviewer queue and review decisions' })).toBeVisible();
    await expect(page.getByLabel('Topic')).toBeVisible();
    await expectNoSidewaysScroll(page, '/reviewer');
  });

  test('the donation page keeps its causes and amounts in view', async ({ page }) => {
    await installSyntheticSignIn(page, GUARDIAN);
    await page.goto('/donate');

    await expect(page.getByRole('heading', { name: 'Support Medhora', level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page, '/donate');

    const causes = page.getByRole('listitem').filter({ hasText: 'Keep Medhora free' });
    await causes.getByRole('button', { name: 'Choose' }).first().click();
    await expect(page.getByRole('radio', { name: 'S$5', exact: true })).toBeVisible();
    await expectNoSidewaysScroll(page, 'donation amounts');
  });
});
