import { test, expect } from '@playwright/test';
import { installSyntheticSignIn } from './medhoraAuth.mjs';

// The administrator job: see the account list, change a role, disable and enable
// an account, and find the change still there after a reload.
test.describe('admin job', () => {
  test('an administrator changes a role and disables an account, and both stick', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-admin', displayName: 'Sample Admin' });
    await page.goto('/admin/accounts');

    await expect(page.getByRole('heading', { name: 'Accounts and roles' })).toBeVisible();
    const learnerRow = page.getByRole('row', { name: /e2e-student/ });
    await expect(learnerRow).toBeVisible();
    await expect(learnerRow).toContainText('Sample Learner');
    await expect(learnerRow.getByRole('combobox')).toHaveValue('student');

    await expect(learnerRow.getByRole('cell').nth(4)).toHaveText('Primary 6 · standard');

    await learnerRow.getByRole('combobox').selectOption('guardian');
    await expect(page.getByText('Role updated.')).toBeVisible();
    await expect(learnerRow.getByRole('combobox')).toHaveValue('guardian');

    // The change is saved by the Worker, not remembered in the page.
    await page.reload();
    const reloadedRow = page.getByRole('row', { name: /e2e-student/ });
    await expect(reloadedRow.getByRole('combobox')).toHaveValue('guardian');

    await reloadedRow.getByRole('button', { name: 'Disable' }).click();
    await expect(page.getByText('Account disabled.')).toBeVisible();
    await expect(reloadedRow).toContainText('Disabled');

    await page.reload();
    const disabledRow = page.getByRole('row', { name: /e2e-student/ });
    await expect(disabledRow).toContainText('Disabled');
    await expect(disabledRow.getByRole('button', { name: 'Enable' })).toBeVisible();

    await disabledRow.getByRole('button', { name: 'Enable' }).click();
    await expect(page.getByText('Account enabled.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('row', { name: /e2e-student/ })).toContainText('Active');

    // Put the learner back so the other jobs see a student account.
    const restored = page.getByRole('row', { name: /e2e-student/ });
    await restored.getByRole('combobox').selectOption('student');
    await expect(page.getByText('Role updated.')).toBeVisible();
    await expect(restored.getByRole('combobox')).toHaveValue('student');
  });

  test('the account list is not readable without the administrator role', async ({ page }) => {
    await installSyntheticSignIn(page, { uid: 'e2e-student', displayName: 'Sample Learner' });
    await page.goto('/admin/accounts');

    await expect(page.getByRole('heading', { name: 'Administrator access only' })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(0);
  });
});
