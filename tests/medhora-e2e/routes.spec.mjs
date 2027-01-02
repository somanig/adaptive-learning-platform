import { test, expect } from '@playwright/test';
import { installSyntheticSignIn } from './medhoraAuth.mjs';

// Every route MEDHORA can open, for the three personas that reach the app. The
// help regression showed how a page can vanish while the suite stays green, so
// this walks the whole route table: one heading, no uncaught error, no sideways
// scroll, and the role gates still refuse what they should.

const PUBLIC_ROUTES = ['/privacy', '/terms', '/help'];
const LEARNER_ROUTES = ['/', '/practice', '/progress', '/next-steps', '/starting-check'];
const PARENT_ROUTES = ['/'];
const ADMIN_ROUTES = ['/admin', '/admin/accounts', '/admin/audit', '/admin/donations', '/reviewer'];
// What a learner or guardian sees when they open a staff screen.
const STAFF_REFUSALS = {
  '/admin': 'Administrator access only',
  '/admin/accounts': 'Administrator access only',
  '/admin/audit': 'Administrator access only',
  '/admin/donations': 'Administrator access only',
  '/reviewer': 'Reviewer access only',
  '/teacher': 'Teacher access only',
};

const LEARNER = { uid: 'e2e-student', displayName: 'Sample Learner' };
const GUARDIAN = { uid: 'e2e-guardian', displayName: 'Sample Guardian' };
const ADMIN = { uid: 'e2e-admin', displayName: 'Sample Admin' };

async function openAndCheck(page, route, seenErrors) {
  seenErrors.length = 0;
  await page.goto(route);
  await expect(page.locator('h1')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('h1')).toBeVisible();
  expect(seenErrors, `${route} threw while rendering`).toEqual([]);
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth, `${route} scrolls sideways`).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

test.describe('every route opens', () => {
  test('a learner reaches the learning routes and is refused the grown-up ones', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await installSyntheticSignIn(page, LEARNER);

    for (const route of [...PUBLIC_ROUTES, ...LEARNER_ROUTES]) {
      await openAndCheck(page, route, errors);
    }

    for (const [route, refusal] of Object.entries(STAFF_REFUSALS)) {
      await openAndCheck(page, route, errors);
      await expect(page.locator('h1')).toHaveText(refusal);
    }

    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('Welcome back, Sample ✦');
  });

  test('a guardian reaches the parent routes and is refused the staff ones', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await installSyntheticSignIn(page, GUARDIAN);

    for (const route of [...PUBLIC_ROUTES, ...PARENT_ROUTES]) {
      await openAndCheck(page, route, errors);
    }

    for (const [route, refusal] of Object.entries(STAFF_REFUSALS)) {
      await openAndCheck(page, route, errors);
      await expect(page.locator('h1')).toHaveText(refusal);
    }

    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('Parent Dashboard');
  });

  test('an administrator reaches every oversight screen', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await installSyntheticSignIn(page, ADMIN);

    for (const route of [...PUBLIC_ROUTES, ...ADMIN_ROUTES]) {
      await openAndCheck(page, route, errors);
    }

    await page.goto('/admin/donations');
    await expect(page.locator('h1')).toHaveText('Donations');
    await page.goto('/admin/accounts');
    await expect(page.locator('h1')).toHaveText('Accounts and roles');
    await page.goto('/admin/audit');
    await expect(page.locator('h1')).toHaveText('Audit trail');
    await page.goto('/reviewer');
    await expect(page.locator('h1')).toHaveText('Review and release workspace');
  });

  test('a visitor with no account still reads the legal pages and help', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));

    for (const route of PUBLIC_ROUTES) {
      await openAndCheck(page, route, errors);
    }
    await page.goto('/privacy');
    await expect(page.locator('h1')).toHaveText('MEDHORA Privacy Notice');
    await page.goto('/terms');
    await expect(page.locator('h1')).toHaveText('MEDHORA Terms and Conditions');
  });
});
