import { test, expect } from '@playwright/test';
import { installSyntheticSignIn } from './medhoraAuth.mjs';

// TASK-083: the help page is published, and every workspace links to it. One
// test per workspace, because the done-when names all four.

const LEARNER = { uid: 'e2e-student', displayName: 'Sample Learner' };
const GUARDIAN = { uid: 'e2e-guardian', displayName: 'Sample Guardian' };
const REVIEWER = { uid: 'e2e-reviewer', displayName: 'Sample Reviewer' };
const ADMIN = { uid: 'e2e-admin', displayName: 'Sample Admin' };

test.describe('help page', () => {
  test('a learner opens help from their menu and reads the learner answers', async ({ page }) => {
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();

    await page.getByRole('button', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Help and questions' })).toBeVisible();
    await expect(page.getByText('What if an answer is wrong?').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Send a message to support' })).toBeVisible();
    // The menu keeps the reader in the practice workspace, with no reload.
    await expect(page.getByRole('button', { name: 'Practice' })).toBeVisible();
  });

  test('a parent opens help from the dashboard and reads the parent answers', async ({ page }) => {
    await installSyntheticSignIn(page, GUARDIAN);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Parent Dashboard' })).toBeVisible();

    await page.getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Help, questions and support' })).toBeVisible();
    await expect(page.getByText('How do I add my child?')).toBeVisible();
    await expect(page.getByRole('link', { name: /privacy notice/i })).toBeVisible();
  });

  test('a reviewer opens help from the review header and reads the reviewer answers', async ({ page }) => {
    await installSyntheticSignIn(page, REVIEWER);
    await page.goto('/reviewer');
    await expect(page.getByRole('heading', { name: 'Review and release workspace' })).toBeVisible();

    await page.getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Help, questions and support' })).toBeVisible();
    await expect(page.getByText('When is a question ready to release?')).toBeVisible();
  });

  test('an administrator opens help from the admin header and reads the admin answers', async ({ page }) => {
    await installSyntheticSignIn(page, ADMIN);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Administrator dashboard' })).toBeVisible();

    await page.getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Help, questions and support' })).toBeVisible();
    await expect(page.getByText('How do I change what someone can do?')).toBeVisible();
  });

  test('the page opens straight from the address for a visitor who has not signed in', async ({ page }) => {
    await page.goto('/help/faq');
    await expect(page.getByRole('heading', { level: 1, name: 'Help, questions and support' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Questions people often ask' })).toBeFocused();
  });
});
