import { test, expect } from '@playwright/test';

test.describe('P6 preview publication guard', () => {
  test('unapproved P6 Standard preview shows a clear preparing state without practice questions', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();

    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P6', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Percentage increase and decrease', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();

    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) {
      await showNextStep.click();
    }

    // Unapproved P6 previews have no student-safe questions yet, so the worked
    // example ends with Continue instead of a practice stage button.
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByText(/Practice questions for this topic are being prepared/i)).toBeVisible();
    await expect(page.locator('form:visible')).toHaveCount(0);
  });
});
