import type { Client } from '@libsql/client/web';
import { listRecentPicks } from './practicePicks';
import { verifyActiveLink } from './guardian';

// A parent reads why the engine set a piece of work, behind the same active link
// and analytics consent as the rest of the child's learning summary.

const PICK_LIMIT = 5;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function handleChildPicks(
  db: Client,
  guardianUid: string,
  learnerId: string,
): Promise<Response> {
  if (!(await verifyActiveLink(db, guardianUid, learnerId))) {
    return jsonResponse({ error: 'No active guardian link for this child.' }, 403);
  }

  const analyticsConsent = await db.execute({
    sql: `SELECT 1 FROM consents
          WHERE learner_id = ? AND guardian_user_id = ?
            AND withdrawn_at IS NULL AND scope IN ('analytics', 'all')
          LIMIT 1`,
    args: [learnerId, guardianUid],
  });
  if (!analyticsConsent.rows.length) {
    return jsonResponse({
      error: 'Learning insights require active analytics consent from the guardian.',
      code: 'ANALYTICS_CONSENT_REQUIRED',
    }, 403);
  }

  const picks = await listRecentPicks(db, learnerId, PICK_LIMIT);
  return jsonResponse({ picks });
}
