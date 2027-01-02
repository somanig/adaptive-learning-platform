import { test, expect } from '@playwright/test';
import { apiHeaders, installSyntheticSignIn } from './medhoraAuth.mjs';

// The donation job: a grown-up creates a PayNow donation, is told plainly that
// nothing is paid yet, says the transfer was sent, and an administrator makes it
// received. The payee here is the made-up number the e2e server configures, so no
// live account is ever involved.
const GUARDIAN = { uid: 'e2e-guardian', displayName: 'Sample Guardian' };
const OTHER_GUARDIAN = { uid: 'e2e-guardian-two', displayName: 'Sample Second Guardian' };
const CHILD = { uid: 'e2e-student', displayName: 'Sample Learner' };
const ADMIN = { uid: 'e2e-admin', displayName: 'Sample Admin' };
const PAYNOW_NUMBER = process.env.MEDHORA_E2E_PAYNOW_NUMBER ?? '+6590000000';
const CAUSE = 'Keep Medhora free';

function idempotencyKey() {
  return `e2e-${Math.random().toString(36).slice(2, 12)}`;
}

async function createDonation(request, uid, overrides = {}) {
  const reply = await request.post('/api/donations', {
    headers: apiHeaders(uid),
    data: { causeId: 'keep-medhora-free', amountCents: 1000, idempotencyKey: idempotencyKey(), ...overrides },
  });
  expect(reply.status(), await reply.text()).toBe(201);
  return (await reply.json()).donation;
}

async function readMine(request, uid) {
  const reply = await request.get('/api/donations/me', { headers: apiHeaders(uid) });
  expect(reply.status()).toBe(200);
  return reply.json();
}

test.describe('donation job', () => {
  test('a grown-up gives through the page, stays honest about payment, and the administrator makes it received', async ({ page, request }) => {
    const before = await readMine(request, GUARDIAN.uid);
    const startedVerified = before.totals.verifiedCents;

    await installSyntheticSignIn(page, GUARDIAN);
    await page.goto('/donate');

    await expect(page.getByRole('heading', { name: 'Support Medhora', level: 1 })).toBeVisible();
    await expect(page.getByText('Supporting is voluntary')).toBeVisible();
    for (const title of ['Keep Medhora free', 'More practice questions', 'Videos and accessibility']) {
      await expect(page.getByText(title, { exact: true })).toBeVisible();
    }
    await expect(page.getByText('not open for payments yet')).toHaveCount(0);

    await page
      .getByRole('listitem')
      .filter({ hasText: CAUSE })
      .getByRole('button', { name: 'Choose' })
      .first()
      .click();

    await expect(page.getByText('STEP 2 OF 4 · CHOOSE AN AMOUNT')).toBeVisible();
    await page.getByRole('radio', { name: 'S$10', exact: true }).check();
    await page.getByRole('button', { name: 'Continue to review' }).click();

    const review = page.locator('section[aria-labelledby="donation-review-title"]');
    await expect(review.getByRole('heading', { name: 'Review your donation' })).toBeVisible();
    const summary = review.locator('dl.donation-summary');
    await expect(summary).toContainText(`MEDHORA · ${CAUSE}`);
    await expect(summary).toContainText('S$10.00');
    await expect(summary).toContainText('SGD (Singapore dollars)');
    await expect(summary).toContainText('Not started');

    await page.getByRole('button', { name: 'Confirm donation' }).click();

    await expect(page.getByText('STEP 4 OF 4 · NOT PAID YET')).toBeVisible();
    await expect(page.getByText('Send your transfer, then tell us')).toBeVisible();
    await expect(page.getByText(PAYNOW_NUMBER)).toBeVisible();
    await expect(page.getByText(/only shows as received after/)).toBeVisible();

    const created = (await readMine(request, GUARDIAN.uid)).donations.find((item) => item.amountCents === 1000);
    expect(created, 'the page created the record the donor was just shown').toBeTruthy();
    expect(created).toMatchObject({ status: 'awaiting_transfer', currency: 'SGD', causeId: 'keep-medhora-free' });
    expect(created.reference).toMatch(/^MDH-[A-Z0-9]+$/);
    const pending = page.locator('section[aria-labelledby="donation-pending-title"]');
    await expect(pending).toContainText(created.reference);

    await page.getByLabel('Your bank reference (optional)').fill('sent 4821');
    await page.getByRole('button', { name: 'I have sent the transfer' }).click();
    await expect(pending).toContainText('Waiting for MEDHORA to check');
    await expect(pending.getByText('Thank you. Medhora will check the transfer')).toBeVisible();

    const sent = await readMine(request, GUARDIAN.uid);
    expect(sent.totals.verifiedCents, 'nothing is received before the transfer is checked').toBe(startedVerified);
    expect(sent.totals.pendingCents).toBeGreaterThanOrEqual(1000);
    expect(sent.donations.find((item) => item.id === created.id)).toMatchObject({ status: 'submitted' });

    const donorCannotVerify = await request.post(`/api/admin/donations/${created.id}/verify`, {
      headers: apiHeaders(GUARDIAN.uid),
      data: { note: 'I checked it myself' },
    });
    expect(donorCannotVerify.status(), 'a donor cannot mark their own donation paid').toBe(403);

    const verified = await request.post(`/api/admin/donations/${created.id}/verify`, {
      headers: apiHeaders(ADMIN.uid),
      data: { note: 'Seen in the Medhora account' },
    });
    expect(verified.status(), await verified.text()).toBe(200);

    await page.reload();
    await expect(page.getByText('Received', { exact: true }).first()).toBeVisible();
    const after = await readMine(request, GUARDIAN.uid);
    expect(after.totals.verifiedCents).toBe(startedVerified + 1000);
    expect(after.totals.pendingCents).toBe(sent.totals.pendingCents - 1000);
  });

  test('a grown-up cancels before sending, so nothing is counted', async ({ page, request }) => {
    await installSyntheticSignIn(page, OTHER_GUARDIAN);
    await page.goto('/donate');

    const before = await readMine(request, OTHER_GUARDIAN.uid);
    const noticed = before.donations.length;

    await page.getByRole('listitem').filter({ hasText: CAUSE }).getByRole('button', { name: 'Choose' }).first().click();
    await page.getByRole('radio', { name: 'S$5', exact: true }).check();
    await page.getByRole('button', { name: 'Continue to review' }).click();
    await page.getByRole('button', { name: 'Confirm donation' }).click();
    await expect(page.getByText('STEP 4 OF 4 · NOT PAID YET')).toBeVisible();

    await page.getByRole('button', { name: 'Cancel this donation' }).click();
    await expect(page.getByText('This donation is closed. No money is being collected for it.')).toBeVisible();

    const after = await readMine(request, OTHER_GUARDIAN.uid);
    expect(after.donations.length).toBe(noticed + 1);
    expect(after.donations[0]).toMatchObject({ status: 'cancelled', amountCents: 500 });
    expect(after.totals).toMatchObject({ verifiedCents: before.totals.verifiedCents, pendingCents: before.totals.pendingCents });
  });

  test('a child reads what support pays for and is never asked to give', async ({ page, request }) => {
    await installSyntheticSignIn(page, CHILD);
    await page.goto('/donate');

    await expect(page.getByRole('heading', { name: 'Supporting Medhora is a grown-up choice' })).toBeVisible();
    await expect(page.getByText('You never need to pay')).toBeVisible();
    await expect(page.getByText('There is nothing to buy')).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Choose' })).toHaveCount(0);
    await expect(page.getByText(PAYNOW_NUMBER)).toHaveCount(0);
    await expect(page.getByText('Your support so far')).toHaveCount(0);

    const refused = await request.post('/api/donations', {
      headers: apiHeaders(CHILD.uid),
      data: { causeId: 'keep-medhora-free', amountCents: 1000, idempotencyKey: idempotencyKey() },
    });
    expect(refused.status()).toBe(403);

    const mine = await readMine(request, CHILD.uid);
    expect(mine.payment, 'a child account is never given the payee number').toBeNull();
    expect(mine.canDonate).toBe(false);
  });

  test('one grown-up cannot read or cancel another grown-up’s donation', async ({ request }) => {
    const donation = await createDonation(request, GUARDIAN.uid);

    const otherList = await readMine(request, OTHER_GUARDIAN.uid);
    expect(otherList.donations.some((item) => item.id === donation.id)).toBe(false);

    const otherCancel = await request.post(`/api/donations/${donation.id}/cancel`, { headers: apiHeaders(OTHER_GUARDIAN.uid) });
    expect(otherCancel.status()).toBe(404);

    const otherSent = await request.post(`/api/donations/${donation.id}/submitted`, {
      headers: apiHeaders(OTHER_GUARDIAN.uid),
      data: { transferReference: 'not mine' },
    });
    expect(otherSent.status()).toBe(404);

    const owner = await readMine(request, GUARDIAN.uid);
    expect(owner.donations.find((item) => item.id === donation.id)).toMatchObject({ status: 'awaiting_transfer' });
  });

  test('a repeated confirm makes one donation, not two', async ({ request }) => {
    const key = idempotencyKey();
    const first = await createDonation(request, GUARDIAN.uid, { idempotencyKey: key });
    const second = await request.post('/api/donations', {
      headers: apiHeaders(GUARDIAN.uid),
      data: { causeId: 'keep-medhora-free', amountCents: 1000, idempotencyKey: key },
    });
    expect(second.status()).toBe(200);
    const reply = await second.json();
    expect(reply.donation.id).toBe(first.id);
    expect(reply.created).toBe(false);

    const mine = await readMine(request, GUARDIAN.uid);
    expect(mine.donations.filter((item) => item.id === first.id)).toHaveLength(1);
  });

  test('a transfer that does not match is not counted, and a refund is recorded', async ({ request }) => {
    const unmatched = await createDonation(request, OTHER_GUARDIAN.uid);
    await request.post(`/api/donations/${unmatched.id}/submitted`, {
      headers: apiHeaders(OTHER_GUARDIAN.uid),
      data: { transferReference: 'wrong amount' },
    });

    const noReason = await request.post(`/api/admin/donations/${unmatched.id}/reject`, {
      headers: apiHeaders(ADMIN.uid),
      data: {},
    });
    expect(noReason.status(), 'a rejection must say why').toBe(400);

    const rejected = await request.post(`/api/admin/donations/${unmatched.id}/reject`, {
      headers: apiHeaders(ADMIN.uid),
      data: { note: 'No transfer of that amount arrived' },
    });
    expect(rejected.status(), await rejected.text()).toBe(200);

    const afterReject = await readMine(request, OTHER_GUARDIAN.uid);
    expect(afterReject.donations.find((item) => item.id === unmatched.id)).toMatchObject({ status: 'failed' });
    expect(afterReject.totals.pendingCents).toBe(0);

    const paid = await createDonation(request, OTHER_GUARDIAN.uid);
    await request.post(`/api/admin/donations/${paid.id}/verify`, {
      headers: apiHeaders(ADMIN.uid),
      data: { note: 'Seen in the Medhora account' },
    });
    const afterPay = await readMine(request, OTHER_GUARDIAN.uid);
    expect(afterPay.totals.verifiedCents).toBe(1000);

    const refunded = await request.post(`/api/admin/donations/${paid.id}/refund`, {
      headers: apiHeaders(ADMIN.uid),
      data: { note: 'Refunded at the donor request' },
    });
    expect(refunded.status(), await refunded.text()).toBe(200);

    const afterRefund = await readMine(request, OTHER_GUARDIAN.uid);
    expect(afterRefund.donations.find((item) => item.id === paid.id)).toMatchObject({ status: 'refunded' });
    expect(afterRefund.totals.verifiedCents, 'a refunded donation no longer counts as received').toBe(0);

    const events = await request.get(`/api/admin/donations/${paid.id}`, { headers: apiHeaders(ADMIN.uid) });
    expect(events.status()).toBe(200);
    expect((await events.json()).events.map((event) => event.action)).toContain('refunded');
  });

  test('the administrator sees the live switch, the payee number and every record', async ({ page, request }) => {
    const donation = await createDonation(request, GUARDIAN.uid);

    await installSyntheticSignIn(page, ADMIN);
    await page.goto('/admin/donations');

    await expect(page.getByRole('heading', { name: 'Donations are open for transfers' })).toBeVisible();
    await expect(page.getByText(`${PAYNOW_NUMBER} (MEDHORA test payee)`)).toBeVisible();
    await expect(page.getByText('DONATIONS_LIVE=1')).toBeVisible();
    await expect(page.getByText(donation.reference)).toBeVisible();

    const records = await request.get('/api/admin/donations?status=awaiting_transfer&limit=100', {
      headers: apiHeaders(ADMIN.uid),
    });
    expect(records.status()).toBe(200);
    const body = await records.json();
    expect(body.payment).toMatchObject({ paymentsEnabled: true, paynowConfigured: true, paynowNumber: PAYNOW_NUMBER });
    expect(body.donations.every((item) => item.status === 'awaiting_transfer')).toBe(true);
    expect(body.donations.some((item) => item.id === donation.id)).toBe(true);

    const asGuardian = await request.get('/api/admin/donations', { headers: apiHeaders(GUARDIAN.uid) });
    expect(asGuardian.status(), 'a grown-up donor is not an administrator').toBe(403);
  });
});
