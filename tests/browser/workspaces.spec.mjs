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


test.describe('student learning journey and session recovery', () => {
  test('student resumes the exact guided question and draft, then continues through independent, transfer and retention stages', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();

    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P1', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Number Bonds to 10', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();

    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) {
      await showNextStep.click();
    }

    await page.getByRole('button', { name: 'Try guided practice' }).click();
    const questionStem = 'Which number pairs with 4 to make 10?';
    await expect(page.getByText(questionStem, { exact: true })).toBeVisible();

    const answerInput = page.getByLabel('Your numeric answer');
    await answerInput.fill('6');
    await page.getByRole('button', { name: 'Pause & save' }).click();

    await page.getByRole('tablist', { name: 'Student workspace views' })
      .getByRole('tab', { name: 'Home', exact: true }).click();
    const continueButton = page.getByRole('button', { name: 'Continue', exact: true }).first();
    await expect(continueButton).toBeVisible();
    await continueButton.click();

    await expect(page.getByText(questionStem, { exact: true })).toBeVisible();
    await expect(page.getByLabel('Your numeric answer')).toHaveValue('6');

    // Skip is intentionally neutral; the browser journey does not depend on a live answer-evaluation service.
    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    const tryOnYourOwn = page.locator('form').getByRole('button', { name: 'Try on your own' });
    await expect(tryOnYourOwn).toBeVisible();
    await tryOnYourOwn.click();

    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    const tryTransfer = page.locator('form').getByRole('button', { name: 'Try a new challenge' });
    await expect(tryTransfer).toBeVisible();
    await tryTransfer.click();

    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    const revisit = page.locator('form').getByRole('button', { name: 'Quick revisit' });
    await expect(revisit).toBeVisible();
    await revisit.click();

    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    await page.locator('form').getByRole('button', { name: 'See session summary' }).click();
    await expect(page.getByRole('heading', { name: 'Here is what you explored' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to my learning plan' }).click();
    await expect(page.getByRole('button', { name: 'Start activity' })).toBeVisible();
  });
});
