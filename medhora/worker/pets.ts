import {
  CARE_ACTIONS, findPet, findPetItem, PET_CARE_REWARD, PET_ITEMS, PET_MOOD_DECAY_PER_HOUR, PETS,
  type CareActionId, type PetItemKind,
} from '../shared/world';
import {
  awardPoints, ensureWallet, jsonResponse, readWallet, singaporeDayKey, spendPoints, type WorldDb,
} from './points';

const MAX_CARE_ACTIONS_PER_DAY = 8;
const requestIdPattern = /^[A-Za-z0-9_-]{8,64}$/;

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function clampHappiness(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function hoursSince(iso: string | null, now: Date): number {
  if (!iso) return 0;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(iso)
    ? `${iso.replace(' ', 'T')}Z`
    : iso;
  const at = Date.parse(normalized);
  if (Number.isNaN(at)) return 0;
  return Math.max(0, (now.getTime() - at) / 3600000);
}

export function moodLabel(happiness: number): string {
  if (happiness >= 85) return 'Very happy';
  if (happiness >= 60) return 'Happy';
  if (happiness >= 35) return 'A little quiet';
  return 'Needs some care';
}

type OwnedPetRow = {
  pet_id: string;
  pet_name: string;
  happiness: number;
  last_cared_at: string | null;
  adopted_at: string;
  is_active: number;
};

async function ownedPets(db: WorldDb, uid: string): Promise<OwnedPetRow[]> {
  const result = await db.execute({
    sql: `SELECT pet_id, pet_name, happiness, last_cared_at, adopted_at, is_active
          FROM pet_ownership WHERE uid = ? ORDER BY adopted_at`,
    args: [uid],
  });
  return result.rows.map((row) => ({
    pet_id: String(row.pet_id),
    pet_name: String(row.pet_name),
    happiness: int(row.happiness),
    last_cared_at: row.last_cared_at === null ? null : String(row.last_cared_at),
    adopted_at: String(row.adopted_at),
    is_active: int(row.is_active),
  }));
}

export async function readPets(db: WorldDb, uid: string, now: Date = new Date()) {
  const day = singaporeDayKey(now);
  const [owned, inventory, careLog, careToday, wallet] = await Promise.all([
    ownedPets(db, uid),
    db.execute({ sql: 'SELECT item_id, quantity, equipped FROM pet_inventory WHERE uid = ? AND quantity > 0', args: [uid] }),
    db.execute({
      sql: `SELECT id, pet_id, action, item_id, happiness_after, created_at FROM pet_care_log
            WHERE uid = ? ORDER BY created_at DESC, id DESC LIMIT 10`,
      args: [uid],
    }),
    db.execute({
      sql: `SELECT COUNT(*) AS total FROM pet_care_log WHERE uid = ? AND date(created_at, '+8 hours') = ?`,
      args: [uid, day],
    }),
    ensureWallet(db, uid),
  ]);
  const inventoryItems = inventory.rows.map((row) => ({
    itemId: String(row.item_id),
    quantity: int(row.quantity),
    equipped: int(row.equipped) === 1,
  }));
  const pets = owned.map((pet) => {
    const decayed = pet.happiness - hoursSince(pet.last_cared_at ?? pet.adopted_at, now) * PET_MOOD_DECAY_PER_HOUR;
    const happiness = clampHappiness(decayed);
    return {
      petId: pet.pet_id,
      name: pet.pet_name,
      happiness,
      mood: moodLabel(happiness),
      lastCaredAt: pet.last_cared_at,
      adoptedAt: pet.adopted_at,
      active: pet.is_active === 1,
    };
  });
  const activePet = pets.find((pet) => pet.active) ?? pets[0] ?? null;
  return {
    catalog: PETS,
    items: PET_ITEMS,
    careActions: CARE_ACTIONS,
    pets,
    activePet,
    inventory: inventoryItems,
    careToday: int(careToday.rows[0]?.total),
    careLimit: MAX_CARE_ACTIONS_PER_DAY,
    recentCare: careLog.rows.map((row) => ({
      id: String(row.id),
      petId: String(row.pet_id),
      action: String(row.action),
      itemId: row.item_id === null ? null : String(row.item_id),
      happinessAfter: int(row.happiness_after),
      createdAt: String(row.created_at),
    })),
    wallet,
  };
}

export async function adoptPet(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const definition = findPet(String(body.petId ?? ''));
  if (!definition) return jsonResponse({ error: 'Choose a pet from the pet shop.' }, 400);
  const existing = await db.execute({
    sql: 'SELECT pet_id FROM pet_ownership WHERE uid = ? AND pet_id = ?',
    args: [uid, definition.id],
  });
  if (existing.rows.length) {
    return jsonResponse({ petId: definition.id, adopted: true, charged: 0, balance: (await readWallet(db, uid)).balance, duplicate: true });
  }
  if (definition.price > 0) {
    const spend = await spendPoints(db, uid, 'pets', `adopt:${definition.id}`, definition.price, `Adopted ${definition.name}`);
    if (!spend.ok) {
      if (spend.reason === 'duplicate') {
        return jsonResponse({ petId: definition.id, adopted: true, charged: 0, balance: spend.balance, duplicate: true });
      }
      return jsonResponse({
        error: `${definition.name} costs ${definition.price} points and your balance is ${spend.balance}.`,
        code: 'INSUFFICIENT_POINTS', balance: spend.balance, cost: definition.price,
      }, 402);
    }
  }
  const anyPet = await db.execute({ sql: 'SELECT 1 FROM pet_ownership WHERE uid = ? LIMIT 1', args: [uid] });
  const firstPet = anyPet.rows.length === 0;
  await db.execute({
    sql: `INSERT INTO pet_ownership (uid, pet_id, pet_name, happiness, is_active) VALUES (?, ?, ?, 70, ?)`,
    args: [uid, definition.id, definition.name, firstPet ? 1 : 0],
  });
  return jsonResponse({
    petId: definition.id, adopted: true, charged: definition.price,
    balance: (await readWallet(db, uid)).balance, duplicate: false,
  });
}

export async function setActivePet(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const petId = String(body.petId ?? '');
  const owned = await db.execute({ sql: 'SELECT 1 FROM pet_ownership WHERE uid = ? AND pet_id = ?', args: [uid, petId] });
  if (!owned.rows.length) return jsonResponse({ error: 'You can only choose a pet you own.' }, 404);
  await db.batch([
    { sql: 'UPDATE pet_ownership SET is_active = 0 WHERE uid = ?', args: [uid] },
    { sql: 'UPDATE pet_ownership SET is_active = 1 WHERE uid = ? AND pet_id = ?', args: [uid, petId] },
  ], 'write');
  return jsonResponse({ petId, active: true });
}

export async function purchaseItem(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const item = findPetItem(String(body.itemId ?? ''));
  if (!item) return jsonResponse({ error: 'Choose an item from the pet shop.' }, 400);
  if (item.price <= 0) return jsonResponse({ error: 'That item cannot be bought. It is earned from stories.' }, 400);
  const requestId = typeof body.requestId === 'string' && requestIdPattern.test(body.requestId)
    ? body.requestId
    : crypto.randomUUID();

  const owned = await db.execute({
    sql: 'SELECT quantity FROM pet_inventory WHERE uid = ? AND item_id = ?',
    args: [uid, item.id],
  });
  if (item.kind !== 'snack' && int(owned.rows[0]?.quantity) > 0) {
    return jsonResponse({ error: `You already own the ${item.name.toLowerCase()}.`, code: 'ALREADY_OWNED' }, 409);
  }

  const spend = await spendPoints(db, uid, 'pets', `purchase:${requestId}`, item.price, `Bought ${item.name}`);
  if (!spend.ok) {
    if (spend.reason === 'duplicate') {
      return jsonResponse({ itemId: item.id, balance: spend.balance, duplicate: true });
    }
    return jsonResponse({
      error: `${item.name} costs ${item.price} points and your balance is ${spend.balance}.`,
      code: 'INSUFFICIENT_POINTS', balance: spend.balance, cost: item.price,
    }, 402);
  }
  await db.execute({
    sql: `INSERT INTO pet_inventory (uid, item_id, quantity) VALUES (?, ?, 1)
          ON CONFLICT(uid, item_id) DO UPDATE SET quantity = pet_inventory.quantity + 1, updated_at = datetime('now')`,
    args: [uid, item.id],
  });
  return jsonResponse({ itemId: item.id, balance: spend.balance, charged: item.price, duplicate: false });
}

function snackInBag(inventory: { itemId: string; quantity: number }[], wanted: PetItemKind): { itemId: string; happiness: number } | null {
  for (const entry of inventory) {
    const item = findPetItem(entry.itemId);
    if (item && item.kind === wanted && entry.quantity > 0) {
      return { itemId: item.id, happiness: item.happiness };
    }
  }
  return null;
}

export async function careForPet(
  db: WorldDb, uid: string, body: Record<string, unknown>, now: Date = new Date(),
) {
  const petId = String(body.petId ?? '');
  const action = CARE_ACTIONS.find((entry) => entry.id === String(body.action ?? ''));
  if (!action) return jsonResponse({ error: 'Choose a care action.' }, 400);
  const pets = await ownedPets(db, uid);
  const pet = pets.find((entry) => entry.pet_id === petId);
  if (!pet) return jsonResponse({ error: 'Adopt this pet before caring for it.' }, 404);

  const day = singaporeDayKey(now);
  const count = await db.execute({
    sql: `SELECT COUNT(*) AS total FROM pet_care_log WHERE uid = ? AND date(created_at, '+8 hours') = ?`,
    args: [uid, day],
  });
  if (int(count.rows[0]?.total) >= MAX_CARE_ACTIONS_PER_DAY) {
    return jsonResponse({
      error: 'You have cared for your pet a lot today. Come back tomorrow for more.',
      code: 'CARE_LIMIT', limit: MAX_CARE_ACTIONS_PER_DAY,
    }, 429);
  }

  const inventoryRows = await db.execute({
    sql: 'SELECT item_id, quantity FROM pet_inventory WHERE uid = ? AND quantity > 0',
    args: [uid],
  });
  const inventory = inventoryRows.rows.map((row) => ({ itemId: String(row.item_id), quantity: int(row.quantity) }));
  let usedItem: string | null = null;
  let gain = action.happiness;
  if (action.needsItem) {
    const snack = snackInBag(inventory, action.needsItem);
    if (!snack) {
      return jsonResponse({ error: 'You need a snack in your bag for that. Visit the pet shop.', code: 'NO_SNACK' }, 409);
    }
    usedItem = snack.itemId;
    gain = snack.happiness;
  }

  const decayed = pet.happiness - hoursSince(pet.last_cared_at ?? pet.adopted_at, now) * PET_MOOD_DECAY_PER_HOUR;
  const happiness = clampHappiness(decayed + gain);
  await db.batch([
    {
      sql: `UPDATE pet_ownership SET happiness = ?, last_cared_at = datetime('now') WHERE uid = ? AND pet_id = ?`,
      args: [happiness, uid, petId],
    },
    {
      sql: `INSERT INTO pet_care_log (id, uid, pet_id, action, item_id, happiness_after) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [crypto.randomUUID(), uid, petId, action.id, usedItem, happiness],
    },
    ...(usedItem
      ? [{ sql: 'UPDATE pet_inventory SET quantity = quantity - 1, updated_at = datetime(\'now\') WHERE uid = ? AND item_id = ? AND quantity > 0', args: [uid, usedItem] }]
      : []),
  ], 'write');

  const award = await awardPoints(db, uid, 'pets', `care:${day}`, PET_CARE_REWARD, 'Cared for your pet');
  return jsonResponse({
    petId,
    action: action.id as CareActionId,
    happiness,
    mood: moodLabel(happiness),
    usedItem,
    awarded: award.amount,
    balance: award.balance,
    message: award.awarded
      ? `${pet.pet_name} is happier. ${award.amount} points for caring today.`
      : `${pet.pet_name} is happier.`,
  });
}

export async function equipItem(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const item = findPetItem(String(body.itemId ?? ''));
  if (!item) return jsonResponse({ error: 'Choose an item you own.' }, 400);
  if (item.kind !== 'cosmetic') return jsonResponse({ error: 'Only wearables can be equipped.' }, 400);
  const owned = await db.execute({
    sql: 'SELECT quantity FROM pet_inventory WHERE uid = ? AND item_id = ?',
    args: [uid, item.id],
  });
  if (int(owned.rows[0]?.quantity) < 1) return jsonResponse({ error: 'Buy this item before wearing it.' }, 403);
  await db.batch([
    { sql: 'UPDATE pet_inventory SET equipped = 0 WHERE uid = ?', args: [uid] },
    { sql: 'UPDATE pet_inventory SET equipped = 1, updated_at = datetime(\'now\') WHERE uid = ? AND item_id = ?', args: [uid, item.id] },
  ], 'write');
  return jsonResponse({ itemId: item.id, equipped: true });
}
