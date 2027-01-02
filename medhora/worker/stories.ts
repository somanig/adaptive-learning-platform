import { findStoryChapter, STORY_CHAPTERS } from '../shared/world';
import { awardPoints, ensureWallet, jsonResponse, readWallet, spendPoints, type WorldDb } from './points';

const STORY_KEEPER_BONUS = 20;

type ProgressRow = {
  story_id: string;
  unlocked_at: string | null;
  furthest_paragraph: number;
  completed_at: string | null;
};

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

async function progressFor(db: WorldDb, uid: string): Promise<Map<string, ProgressRow>> {
  const result = await db.execute({
    sql: `SELECT story_id, unlocked_at, furthest_paragraph, completed_at FROM story_progress WHERE uid = ?`,
    args: [uid],
  });
  const map = new Map<string, ProgressRow>();
  for (const row of result.rows) {
    map.set(String(row.story_id), {
      story_id: String(row.story_id),
      unlocked_at: row.unlocked_at === null ? null : String(row.unlocked_at),
      furthest_paragraph: int(row.furthest_paragraph),
      completed_at: row.completed_at === null ? null : String(row.completed_at),
    });
  }
  return map;
}

export async function readStories(db: WorldDb, uid: string) {
  const [progress, wallet] = await Promise.all([progressFor(db, uid), ensureWallet(db, uid)]);
  const chapters = STORY_CHAPTERS.map((chapter) => {
    const saved = progress.get(chapter.id);
    const unlocked = chapter.cost === 0 || Boolean(saved?.unlocked_at);
    const furthest = saved?.furthest_paragraph ?? 0;
    return {
      ...chapter,
      unlocked,
      furthestParagraph: Math.min(furthest, Math.max(chapter.paragraphs.length - 1, 0)),
      completed: Boolean(saved?.completed_at),
      completedAt: saved?.completed_at ?? null,
    };
  });
  return {
    chapters,
    wallet,
    completedCount: chapters.filter((chapter) => chapter.completed).length,
    totalChapters: chapters.length,
  };
}

export async function unlockChapter(db: WorldDb, uid: string, storyId: string) {
  const chapter = findStoryChapter(storyId);
  if (!chapter) return jsonResponse({ error: 'Story chapter not found.' }, 404);
  const saved = (await progressFor(db, uid)).get(chapter.id);
  if (saved?.unlocked_at || chapter.cost === 0) {
    await db.execute({
      sql: `INSERT INTO story_progress (uid, story_id, unlocked_at) VALUES (?, ?, datetime('now'))
            ON CONFLICT(uid, story_id) DO UPDATE SET unlocked_at = COALESCE(story_progress.unlocked_at, datetime('now'))`,
      args: [uid, chapter.id],
    });
    return jsonResponse({ chapterId: chapter.id, unlocked: true, charged: 0, balance: (await readWallet(db, uid)).balance });
  }
  const spend = await spendPoints(db, uid, 'stories', `unlock:${chapter.id}`, chapter.cost, `Unlocked ${chapter.title}`);
  if (!spend.ok) {
    if (spend.reason === 'duplicate') {
      await db.execute({
        sql: `INSERT INTO story_progress (uid, story_id, unlocked_at) VALUES (?, ?, datetime('now'))
              ON CONFLICT(uid, story_id) DO UPDATE SET unlocked_at = COALESCE(story_progress.unlocked_at, datetime('now'))`,
        args: [uid, chapter.id],
      });
      return jsonResponse({ chapterId: chapter.id, unlocked: true, charged: 0, balance: spend.balance, duplicate: true });
    }
    return jsonResponse({
      error: `This chapter costs ${chapter.cost} points and your balance is ${spend.balance}.`,
      code: 'INSUFFICIENT_POINTS',
      balance: spend.balance,
      cost: chapter.cost,
    }, 402);
  }
  await db.execute({
    sql: `INSERT INTO story_progress (uid, story_id, unlocked_at) VALUES (?, ?, datetime('now'))
          ON CONFLICT(uid, story_id) DO UPDATE SET unlocked_at = COALESCE(story_progress.unlocked_at, datetime('now'))`,
    args: [uid, chapter.id],
  });
  return jsonResponse({ chapterId: chapter.id, unlocked: true, charged: chapter.cost, balance: spend.balance });
}

export async function saveReadingPosition(db: WorldDb, uid: string, storyId: string, body: Record<string, unknown>) {
  const chapter = findStoryChapter(storyId);
  if (!chapter) return jsonResponse({ error: 'Story chapter not found.' }, 404);
  const saved = (await progressFor(db, uid)).get(chapter.id);
  const unlocked = chapter.cost === 0 || Boolean(saved?.unlocked_at);
  if (!unlocked) return jsonResponse({ error: 'Unlock this chapter before reading it.' }, 403);
  const position = int(body.position);
  if (position < 0) return jsonResponse({ error: 'Reading position must be zero or more.' }, 400);
  const furthest = Math.min(position, chapter.paragraphs.length - 1);
  await db.execute({
    sql: `INSERT INTO story_progress (uid, story_id, unlocked_at, furthest_paragraph)
          VALUES (?, ?, datetime('now'), ?)
          ON CONFLICT(uid, story_id) DO UPDATE SET
            furthest_paragraph = MAX(story_progress.furthest_paragraph, excluded.furthest_paragraph),
            updated_at = datetime('now')`,
    args: [uid, chapter.id, furthest],
  });
  return jsonResponse({ storyId: chapter.id, furthestParagraph: Math.max(furthest, saved?.furthest_paragraph ?? 0) });
}

async function grantTreat(db: WorldDb, uid: string, itemId: string) {
  await db.execute({
    sql: `INSERT INTO pet_inventory (uid, item_id, quantity) VALUES (?, ?, 1)
          ON CONFLICT(uid, item_id) DO UPDATE SET quantity = pet_inventory.quantity + 1, updated_at = datetime('now')`,
    args: [uid, itemId],
  });
}

export async function completeChapter(db: WorldDb, uid: string, storyId: string) {
  const chapter = findStoryChapter(storyId);
  if (!chapter) return jsonResponse({ error: 'Story chapter not found.' }, 404);
  const saved = (await progressFor(db, uid)).get(chapter.id);
  const unlocked = chapter.cost === 0 || Boolean(saved?.unlocked_at);
  if (!unlocked) return jsonResponse({ error: 'Unlock this chapter before finishing it.' }, 403);
  if (saved?.completed_at) {
    // Re-running the award is safe: the ledger key makes it a no-op when the
    // chapter was already paid, and repairs a reward that failed to save.
    const repaired = await awardPoints(db, uid, 'stories', `reward:${chapter.id}`, chapter.reward, `Finished ${chapter.title}`);
    if (repaired.amount > 0) await grantTreat(db, uid, chapter.treatItemId);
    return jsonResponse({
      storyId: chapter.id, awarded: repaired.amount, keeperBonus: 0, treatItemId: chapter.treatItemId,
      balance: repaired.balance, duplicate: true,
      message: repaired.amount > 0
        ? `Chapter finished. ${repaired.amount} points and a story treat for your pet.`
        : 'You already finished this chapter, so no extra points were added.',
    });
  }
  const lastParagraph = Math.max(chapter.paragraphs.length - 1, 0);
  if ((saved?.furthest_paragraph ?? 0) < lastParagraph) {
    return jsonResponse({ error: 'Read to the last part of the chapter to finish it.', code: 'NOT_FINISHED' }, 409);
  }

  const award = await awardPoints(db, uid, 'stories', `reward:${chapter.id}`, chapter.reward, `Finished ${chapter.title}`);
  await db.execute({
    sql: `UPDATE story_progress SET completed_at = datetime('now'), updated_at = datetime('now')
          WHERE uid = ? AND story_id = ? AND completed_at IS NULL`,
    args: [uid, chapter.id],
  });
  if (award.amount > 0) await grantTreat(db, uid, chapter.treatItemId);

  const progress = await progressFor(db, uid);
  const completedCount = STORY_CHAPTERS.filter((item) => Boolean(progress.get(item.id)?.completed_at)).length;
  let keeperBonus = 0;
  if (completedCount === STORY_CHAPTERS.length) {
    const bonus = await awardPoints(db, uid, 'stories', 'reward:story-keeper', STORY_KEEPER_BONUS, 'Story keeper badge');
    keeperBonus = bonus.amount;
  }
  const wallet = await readWallet(db, uid);
  return jsonResponse({
    storyId: chapter.id,
    awarded: award.amount,
    keeperBonus,
    treatItemId: chapter.treatItemId,
    balance: wallet.balance,
    duplicate: false,
    message: `Chapter finished. ${award.amount} points and a story treat for your pet.`,
  });
}
