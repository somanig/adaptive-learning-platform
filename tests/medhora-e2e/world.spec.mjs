import { test, expect } from '@playwright/test';
import { apiHeaders, installSyntheticSignIn } from './medhoraAuth.mjs';

// The student world job: the four areas a learner uses outside practice.
//
// Every screen here is the product's own, driven against the real Worker and a
// throwaway SQLite database that is rebuilt and reseeded on every server start.
// Each test owns its learner, so the results do not depend on the order.
const LEARNER = { uid: 'e2e-student', displayName: 'Sample Learner' };
const QUIET = { uid: 'e2e-quiet', displayName: 'Sample Quiet' };
const CHILD = { uid: 'e2e-child', displayName: 'Sample Child' };
const SHOPPER = { uid: 'e2e-shopper', displayName: 'Sample Shopper' };
const JOIN_CODE = 'E2E123';

async function wallet(request, uid = LEARNER.uid) {
  const response = await request.get('/api/world/wallet', { headers: apiHeaders(uid) });
  expect(response.status()).toBe(200);
  return response.json();
}

// The four areas live inside the student shell, which is the practice route.
async function openArea(page, name) {
  await page.goto('/practice');
  await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Learning areas' })
    .getByRole('button', { name, exact: true }).click();
}

function walletStrip(page) {
  return page.locator('.w-wallet-strip');
}

test.describe('chill corner', () => {
  test('a calm activity pays once and cannot be repeated the same day', async ({ page, request }) => {
    const before = await wallet(request);
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await openArea(page, 'Chill corner');

    await expect(page.getByRole('heading', { name: 'Chill corner' })).toBeVisible();
    await expect(walletStrip(page)).toContainText(`${before.balance} points`);

    const calm = page.locator('.w-calm-card').filter({ hasText: 'Three slow breaths' });
    await calm.getByRole('button', { name: 'Do it now · +5 pts' }).click();

    await expect(calm.getByRole('button', { name: 'Done today ✓' })).toBeDisabled();
    const earned = await wallet(request);
    expect(earned.balance).toBe(before.balance + 5);
    await expect(walletStrip(page)).toContainText(`${earned.balance} points`);

    // A refresh must not pay again: the day's completion is on the server.
    await page.reload();
    await openArea(page, 'Chill corner');
    await expect(page.locator('.w-calm-card').filter({ hasText: 'Three slow breaths' })
      .getByRole('button', { name: 'Done today ✓' })).toBeDisabled();
    const afterReload = await wallet(request);
    expect(afterReload.balance).toBe(earned.balance);

    const calmEntries = (await wallet(request)).history.filter((entry) => entry.description === 'Three slow breaths');
    expect(calmEntries).toHaveLength(1);
  });

  test('a game charges the wallet, then pays only after the board is finished', async ({ page, request }) => {
    const before = await wallet(request);
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await openArea(page, 'Chill corner');

    const game = page.locator('.w-game-card').filter({ hasText: 'Calm Star Catcher' });
    await game.getByRole('button', { name: 'Play · 30 pts' }).click();

    const charged = await wallet(request);
    expect(charged.balance).toBe(before.balance - 30);
    await expect(game.getByRole('group', { name: 'Calm star catcher' })).toBeVisible();

    // The finish button stays out of reach until enough stars are caught.
    await expect(game.getByRole('button', { name: 'Finish and rest' })).toBeDisabled();
    for (let star = 1; star <= 5; star += 1) {
      await game.getByRole('button', { name: `Catch star ${star}`, exact: true }).click();
    }
    await game.getByRole('button', { name: 'Finish and rest' }).click();

    await expect(game.getByRole('group', { name: 'Calm star catcher' })).toHaveCount(0);
    const paid = await wallet(request);
    expect(paid.balance).toBe(before.balance - 20);
    expect(paid.lifetimeSpent).toBe(before.lifetimeSpent + 30);
  });
});

test.describe('stories', () => {
  test('a chapter reads to the end, pays once and leaves a treat for the pet', async ({ page, request }) => {
    const before = await wallet(request);
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await openArea(page, 'Stories');

    await expect(page.getByRole('heading', { name: 'Stories' })).toBeVisible();
    const chapter = page.locator('.w-story-card').filter({ hasText: 'Mangoes at sunrise' });
    await expect(chapter).toContainText('4 short parts · +15 points when finished');
    await chapter.getByRole('button', { name: 'Read chapter' }).click();

    const dialog = page.getByRole('dialog', { name: 'Mangoes at sunrise' });
    await expect(dialog).toContainText('Part 1 of 4');
    await expect(dialog).toContainText('The sky was still pink');
    for (const part of [2, 3, 4]) {
      await dialog.getByRole('button', { name: 'Next part' }).click();
      await expect(dialog).toContainText(`Part ${part} of 4`);
    }
    await dialog.getByRole('button', { name: 'Finish chapter' }).click();
    await expect(dialog).toContainText('Chapter finished. 15 points and a story treat for your pet.');
    await expect(dialog).toContainText('A story treat is waiting in your pet bag.');
    await expect(dialog.getByRole('button', { name: 'Finish chapter' })).toHaveCount(0);

    const finished = await wallet(request);
    expect(finished.balance).toBe(before.balance + 15);
    await dialog.getByLabel('Close chapter').click();
    await expect(chapter).toContainText('Finished · reward already added');

    // Reading it again is free and pays nothing.
    await chapter.getByRole('button', { name: 'Read again' }).click();
    await expect(page.getByRole('button', { name: 'Finish chapter' })).toHaveCount(0);
    await page.getByLabel('Close chapter').click();
    expect((await wallet(request)).balance).toBe(finished.balance);

    // A later chapter is unlocked with the wallet, not for free.
    await page.getByRole('button', { name: 'Visit the pet shop' }).click();
    await expect(page.getByRole('heading', { name: 'Pet shop' })).toBeVisible();
    await expect(page.locator('.w-shop-list')).toContainText('Story treat');
  });
});

test.describe('pet shop', () => {
  test('a learner adopts, cares, buys a wearable and wears it', async ({ page, request }) => {
    const before = await wallet(request, SHOPPER.uid);
    expect(before.balance).toBe(120);
    await installSyntheticSignIn(page, SHOPPER);
    await page.goto('/practice');
    await openArea(page, 'Pet shop');

    await expect(page.getByRole('heading', { name: 'Pet shop' })).toBeVisible();
    await page.getByRole('button', { name: 'Adopt for free' }).click();
    await expect(page.getByRole('heading', { name: 'Lumie the fox' })).toBeVisible();

    // The first care action of the day pays, the wallet records no charge for it.
    await page.getByRole('button', { name: /Play together/ }).click();
    const cared = await wallet(request, SHOPPER.uid);
    expect(cared.balance).toBe(125);

    // The wearable is bought with the wallet: 120 in, 120 spent, 5 kept.
    const scarf = page.locator('.w-shop-list li').filter({ hasText: 'Violet scarf' });
    await scarf.getByRole('button', { name: '120 pts' }).click();
    const bought = await wallet(request, SHOPPER.uid);
    expect(bought.balance).toBe(5);
    expect(bought.lifetimeSpent).toBe(120);
    await expect(walletStrip(page)).toContainText('5 points');

    await scarf.getByRole('button', { name: 'Wear it' }).click();
    await expect(scarf).toContainText('Equipped ✓');
    await expect(scarf.getByRole('button', { name: '120 pts' })).toHaveCount(0);

    const purchases = (await wallet(request, SHOPPER.uid)).history
      .filter((entry) => entry.source === 'pets' && entry.direction === 'spend');
    expect(purchases).toHaveLength(1);
    expect(purchases[0].description).toBe('Bought Violet scarf');
    expect(purchases[0].amount).toBe(120);
  });

  test('an empty wallet cannot buy anything, and the server says so', async ({ page, request }) => {
    const before = await wallet(request, QUIET.uid);
    expect(before.balance).toBe(0);

    const refused = await request.post('/api/world/pets/shop/purchase', {
      headers: apiHeaders(QUIET.uid),
      data: { itemId: 'berry-snack', requestId: 'e2e-quiet-purchase' },
    });
    expect(refused.status()).toBe(402);
    const body = await refused.json();
    expect(body.code).toBe('INSUFFICIENT_POINTS');
    expect(body.balance).toBe(0);

    await installSyntheticSignIn(page, QUIET);
    await page.goto('/practice');
    await openArea(page, 'Pet shop');

    // The screens do not offer what the wallet cannot pay for.
    await expect(page.getByRole('button', { name: 'Need 250 more pts' })).toBeDisabled();
    await page.getByRole('button', { name: 'Adopt for free' }).click();
    await expect(page.getByRole('heading', { name: 'Lumie the fox' })).toBeVisible();
    await expect(page.locator('.w-shop-list').getByRole('button', { name: 'Need 40' })).toBeDisabled();

    const after = await wallet(request, QUIET.uid);
    expect(after.balance).toBe(0);
    expect(after.lifetimeSpent).toBe(0);
  });
});

test.describe('the areas hand things to each other', () => {
  test('the treat a story earned can be fed to the pet', async ({ page, request }) => {
    const before = await wallet(request);
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await openArea(page, 'Pet shop');

    // The treat is in the bag from the chapter finished above, and it is free.
    await expect(page.locator('.w-shop-list')).toContainText('Story treat');
    await expect(page.locator('.w-shop-list')).toContainText('1 from stories');

    await page.getByRole('button', { name: 'Adopt for free' }).click();
    await expect(page.getByRole('heading', { name: 'Lumie the fox' })).toBeVisible();
    await page.getByRole('button', { name: /Give a snack/ }).click();

    // Feeding uses the treat and pays the first care reward of the day.
    await expect(page.locator('.w-care-log')).toContainText('Give a snack');
    const fed = await wallet(request);
    expect(fed.balance).toBe(before.balance + 5);
    expect(fed.lifetimeSpent).toBe(before.lifetimeSpent);
  });

  test('without guardian consent a learner can see the wallet but cannot earn or spend', async ({ request }) => {
    // e2e-child is waiting for a guardian: no consent row exists yet.
    const before = await wallet(request, CHILD.uid);
    const read = await request.get('/api/world/wallet', { headers: apiHeaders(CHILD.uid) });
    expect(read.status()).toBe(200);

    const earn = await request.post('/api/world/chill/calm/slow-breaths/complete', {
      headers: apiHeaders(CHILD.uid),
      data: {},
    });
    expect(earn.status()).toBe(403);
    expect((await earn.json()).code).toBe('CONSENT_REQUIRED');

    const spend = await request.post('/api/world/pets/adopt', {
      headers: apiHeaders(CHILD.uid),
      data: { petId: 'lumie' },
    });
    expect(spend.status()).toBe(403);
    expect((await spend.json()).code).toBe('CONSENT_REQUIRED');

    const after = await wallet(request, CHILD.uid);
    expect(after.balance).toBe(before.balance);
  });
});

test.describe('study circle', () => {
  test('a focus block pays once, and the circle join and cheer are saved', async ({ page, request }) => {
    const before = await wallet(request);
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await openArea(page, 'Study circle');

    await expect(page.getByRole('heading', { name: 'Study circle' })).toBeVisible();

    // The seeded block started long enough ago that the server accepts it now.
    await page.getByRole('button', { name: 'Resume Fractions block' }).click();
    await expect(page.getByRole('heading', { name: 'You are studying' })).toBeVisible();
    await page.getByRole('button', { name: 'Finish focus block' }).click();

    await expect(page.getByRole('heading', { name: 'Start a focus block' })).toBeVisible();
    const earned = await wallet(request);
    expect(earned.balance).toBe(before.balance + 10);

    const again = await request.post('/api/world/study-circle/sessions/e2e-open-study/complete', {
      headers: apiHeaders(LEARNER.uid),
      data: {},
    });
    expect(again.status()).toBe(200);
    expect((await again.json()).awarded).toBe(0);

    // Joining is by the teacher's code, and the circle is remembered.
    await page.getByLabel('Join code from your teacher').fill(JOIN_CODE);
    await page.getByRole('button', { name: 'Join study circle' }).click();
    await expect(page.getByRole('heading', { name: 'Sample class circle' })).toBeVisible();
    await page.reload();
    await openArea(page, 'Study circle');
    await expect(page.getByRole('heading', { name: 'Sample class circle' })).toBeVisible();

    // Cheers are ready-made and one a day, so there is no way to send free text.
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await page.getByRole('button', { name: 'Keep going!' }).click();
    await expect(page.getByText('You sent a cheer today. Send another tomorrow.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keep going!' })).toBeDisabled();

    await page.getByRole('button', { name: 'Leave this circle' }).click();
    await expect(page.getByLabel('Join code from your teacher')).toBeVisible();
  });
});

test.describe('one wallet', () => {
  test('the points pill, the wallet panel and every area show the same balance', async ({ page, request }) => {
    await installSyntheticSignIn(page, LEARNER);
    await page.goto('/practice');
    await expect(page.getByRole('heading', { name: /Ready for a little progress/ })).toBeVisible();

    const total = await wallet(request);
    const pointsPill = page.locator('.mh-pill.mh-gold').filter({ hasText: /\d+ pts/ });
    await expect(pointsPill).toContainText(`${total.balance} pts`);

    for (const area of ['Chill corner', 'Stories', 'Pet shop', 'Study circle']) {
      await openArea(page, area);
      await expect(walletStrip(page)).toContainText(`${total.balance} points`);
    }

    await pointsPill.click();
    const panel = page.getByRole('dialog', { name: 'Points wallet' });
    await expect(panel).toContainText(`${total.balance} points available`);
    // Every area that earned or spent wrote to the one ledger, under its own
    // source name: this learner used three of them, the shopper used the shop.
    const sources = new Set(total.history.map((entry) => entry.source));
    for (const source of ['chill', 'stories', 'study']) {
      expect(sources.has(source)).toBe(true);
    }
    const shopperSources = new Set((await wallet(request, SHOPPER.uid)).history.map((entry) => entry.source));
    expect(shopperSources.has('pets')).toBe(true);
  });
});
