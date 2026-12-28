import { test, expect } from '@playwright/test';

const workspaces = ['Student', 'Parent', 'Reviewer', 'Admin'];

test.describe('workspace navigation smoke checks', () => {
  test('desktop: all four workspaces can be selected and render content', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Workspace selector' });
    await expect(navigation).toBeVisible();

    for (const workspace of workspaces) {
      const button = navigation.getByRole('button', { name: workspace, exact: true });
      await expect(button).toBeVisible();
      await button.click();
      await expect(button).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('main')).toBeVisible();
      expect((await page.locator('main').innerText()).trim().length).toBeGreaterThan(0);
    }

    expect(pageErrors, 'The app should not throw uncaught browser errors while switching workspaces').toEqual([]);
  });

  test('mobile: workspace menu opens and all four workspaces remain reachable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menuToggle = page.getByRole('button', { name: 'Toggle workspace menu' });
    await expect(menuToggle).toBeVisible();
    await menuToggle.click();

    const navigation = page.getByRole('navigation', { name: 'Mobile workspace selector' });
    await expect(navigation).toBeVisible();

    for (const workspace of workspaces) {
      const button = navigation.getByRole('button', { name: workspace, exact: true });
      await button.click();
      await expect(navigation).toBeHidden();

      // The mobile menu unmounts when closed, so reopen it before checking
      // the selected workspace's aria-current state.
      await menuToggle.click();
      await expect(navigation).toBeVisible();
      await expect(
        navigation.getByRole('button', { name: workspace, exact: true }),
      ).toHaveAttribute('aria-current', 'page');
    }

    await expect(page.locator('main')).toBeVisible();
  });
});
