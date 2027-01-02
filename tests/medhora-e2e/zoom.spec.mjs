import { test, expect } from '@playwright/test';
import { installSyntheticSignIn } from './medhoraAuth.mjs';

// WCAG 1.4.4 (resize text) and 1.4.10 (reflow): at 200% zoom a 640px-wide window
// gives a 320px CSS viewport, which must still show the screen in one column with
// no sideways scrolling, and the keyboard must be able to skip the header.
test.use({ viewport: { width: 320, height: 640 } });

async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

async function expectSkipLinkReachesMain(page) {
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
}

test.describe('200% zoom', () => {
  test('the landing page reflows and the skip link reaches main', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Build understanding/ })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectSkipLinkReachesMain(page);
  });

  test('the student practice screen reflows and the skip link reaches main', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-student', displayName: 'Sample Learner' });
    await page.goto('/practice');
    await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectSkipLinkReachesMain(page);
  });

  test('the administrator dashboard reflows and the skip link reaches main', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-admin', displayName: 'Sample Admin' });
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Administrator dashboard' })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectSkipLinkReachesMain(page);
  });

  test('the account list stays inside its own scroller', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-admin', displayName: 'Sample Admin' });
    await page.goto('/admin/accounts');
    await expect(page.getByRole('row', { name: /e2e-student/ })).toBeVisible();
    // The wide table scrolls inside its wrapper, never the page.
    await expectNoSidewaysScroll(page);
    await expectSkipLinkReachesMain(page);
  });

  test('the donations screen reflows and the skip link reaches main', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-admin', displayName: 'Sample Admin' });
    await page.goto('/donate');
    await expect(page.getByRole('heading', { name: 'Support Medhora' })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectSkipLinkReachesMain(page);
  });

  test('every screen names itself in the browser tab', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('MEDHORA — Singapore Primary Mathematics Practice');

    await installSyntheticSignIn(page, { uid: 'e2e-admin', displayName: 'Sample Admin' });
    await page.goto('/admin/accounts');
    await expect(page).toHaveTitle('Accounts and roles — MEDHORA');
  });
});
