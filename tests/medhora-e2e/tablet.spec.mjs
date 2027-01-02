import { test, expect } from '@playwright/test';
import { apiHeaders, installSyntheticSignIn } from './medhoraAuth.mjs';

// Tablet widths sit either side of the shell's 1023px breakpoint: below it the fixed
// rail becomes a drawer, above it the rail stays. Both sides have to hold the four
// student areas without the page scrolling sideways.
const LEARNER = { uid: 'e2e-student', displayName: 'Sample Learner' };
const AREAS = [
  ['Chill corner', 'Chill corner'],
  ['Stories', 'Stories'],
  ['Pet shop', 'Pet shop'],
  ['Study circle', 'Study circle'],
];

async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

async function openArea(page, name) {
  const menu = page.getByRole('button', { name: 'Open navigation' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Learning areas' })
    .getByRole('button', { name, exact: true }).click();
}

for (const [label, viewport, railVisible] of [
  ['portrait 768', { width: 768, height: 1024 }, false],
  ['landscape 1024', { width: 1024, height: 768 }, true],
]) {
  test.describe(`tablet ${label}`, () => {
    test.use({ viewport, hasTouch: true });

    test(`the four student areas fit a tablet screen and show the central balance (${label})`, async ({ page, request }) => {
      const wallet = await (await request.get('/api/world/wallet', { headers: apiHeaders(LEARNER.uid) })).json();

      await installSyntheticSignIn(page, LEARNER);
      await page.goto('/practice');
      await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();
      await expectNoSidewaysScroll(page);

      const menu = page.getByRole('button', { name: 'Open navigation' });
      if (railVisible) await expect(menu).toBeHidden();
      else await expect(menu).toBeVisible();

      for (const [area, heading] of AREAS) {
        await openArea(page, area);
        await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
        await expectNoSidewaysScroll(page);
        await expect(page.locator('.w-wallet-strip')).toContainText(`${wallet.balance} points`);
      }
    });
  });
}
