import type { Client } from '@libsql/client/web';
import { isStudent } from './access';
import { hasActiveConsent } from './guardian';
import { jsonResponse, listLedger, ensureWallet, type WorldDb } from './points';
import { completeCalmActivity, completeChillGame, readChill, startChillGame } from './chill';
import { completeChapter, readStories, saveReadingPosition, unlockChapter } from './stories';
import {
  adoptPet, careForPet, equipItem, purchaseItem, readPets, setActivePet,
} from './pets';
import {
  completeStudySession, createCircle, joinCircle, leaveCircle, listOwnedCircles,
  readStudyCircle, sendCheer, startStudySession,
} from './studyCircle';
import { readStreakBoard } from './streakBoard';

export type WorldContext = {
  canCreateCircle: boolean;
};

export type WorldRouteDb = WorldDb & Pick<Client, 'execute' | 'batch'>;

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

export async function walletPayload(db: WorldRouteDb, uid: string) {
  const wallet = await ensureWallet(db, uid);
  const history = await listLedger(db, uid, 25);
  return { ...wallet, history };
}

async function streakBoardResponse(db: WorldRouteDb, uid: string): Promise<Response> {
  try {
    return jsonResponse(await readStreakBoard(db, uid));
  } catch {
    return jsonResponse({ error: 'The streak board is not switched on yet.' }, 503);
  }
}

/**
 * One entry point for the four student areas. Identity, student persona and
 * guardian consent are checked here, so no area can skip them, and every points
 * change goes through the single wallet in points.ts.
 */
export async function handleWorldRoute(
  db: WorldRouteDb,
  uid: string,
  url: URL,
  request: Request,
  context: WorldContext,
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/world/')) return null;
  const path = url.pathname.slice('/api/world/'.length).replace(/\/+$/, '');
  const method = request.method;

  if (path === 'wallet' && method === 'GET') return jsonResponse(await walletPayload(db, uid));

  const isCircleAdminRoute = path === 'study-circle/create' || path === 'study-circle/owned';
  if (isCircleAdminRoute) {
    if (!context.canCreateCircle) return jsonResponse({ error: 'A teacher or administrator account is required.' }, 403);
    if (path === 'study-circle/owned' && method === 'GET') return listOwnedCircles(db, uid);
    if (path === 'study-circle/create' && method === 'POST') {
      const body = await readJsonObject(request);
      if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
      return createCircle(db, uid, body);
    }
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  if (!(await isStudent(db, uid))) {
    return jsonResponse({ error: 'A student profile is required for this space.' }, 403);
  }

  const readOnly = method === 'GET';
  if (!readOnly && !(await hasActiveConsent(db as unknown as Client, uid))) {
    return jsonResponse({
      error: 'A guardian needs to give consent before points can be earned or spent.',
      code: 'CONSENT_REQUIRED',
    }, 403);
  }

  const body = readOnly ? null : await readJsonObject(request);
  if (!readOnly && !body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  const payload = body ?? {};

  if (path === 'leaderboard' && readOnly) return streakBoardResponse(db, uid);

  if (path === 'chill' && readOnly) return jsonResponse(await readChill(db, uid));
  if (path === 'chill/sessions' && method === 'POST') return startChillGame(db, uid, payload);
  const chillComplete = path.match(/^chill\/sessions\/([A-Za-z0-9_-]{1,64})\/complete$/);
  if (chillComplete && method === 'POST') return completeChillGame(db, uid, chillComplete[1]!, payload);
  const calmComplete = path.match(/^chill\/calm\/([A-Za-z0-9_-]{1,64})\/complete$/);
  if (calmComplete && method === 'POST') return completeCalmActivity(db, uid, calmComplete[1]!);

  if (path === 'stories' && readOnly) return jsonResponse(await readStories(db, uid));
  const storyUnlock = path.match(/^stories\/([A-Za-z0-9_-]{1,64})\/unlock$/);
  if (storyUnlock && method === 'POST') return unlockChapter(db, uid, storyUnlock[1]!);
  const storyProgress = path.match(/^stories\/([A-Za-z0-9_-]{1,64})\/progress$/);
  if (storyProgress && method === 'POST') return saveReadingPosition(db, uid, storyProgress[1]!, payload);
  const storyComplete = path.match(/^stories\/([A-Za-z0-9_-]{1,64})\/complete$/);
  if (storyComplete && method === 'POST') return completeChapter(db, uid, storyComplete[1]!);

  if (path === 'pets' && readOnly) return jsonResponse(await readPets(db, uid));
  if (path === 'pets/adopt' && method === 'POST') return adoptPet(db, uid, payload);
  if (path === 'pets/active' && method === 'POST') return setActivePet(db, uid, payload);
  if (path === 'pets/shop/purchase' && method === 'POST') return purchaseItem(db, uid, payload);
  if (path === 'pets/care' && method === 'POST') return careForPet(db, uid, payload);
  if (path === 'pets/equip' && method === 'POST') return equipItem(db, uid, payload);

  if (path === 'study-circle' && readOnly) return jsonResponse(await readStudyCircle(db, uid));
  if (path === 'study-circle/join' && method === 'POST') return joinCircle(db, uid, payload);
  if (path === 'study-circle/leave' && method === 'POST') return leaveCircle(db, uid);
  if (path === 'study-circle/sessions' && method === 'POST') return startStudySession(db, uid, payload);
  const studyComplete = path.match(/^study-circle\/sessions\/([A-Za-z0-9_-]{1,64})\/complete$/);
  if (studyComplete && method === 'POST') return completeStudySession(db, uid, studyComplete[1]!);
  if (path === 'study-circle/cheer' && method === 'POST') return sendCheer(db, uid, payload);

  return jsonResponse({ error: 'Not found.' }, 404);
}
