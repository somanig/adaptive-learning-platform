import { decodeJwt, decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import { evaluateDeterministicAnswer } from '../src/lib/mathEvaluator';
import type { EvaluatorSpec } from '../src/types/domain';

export interface D1Result<T = Record<string, unknown>> { results: T[]; meta: { changes: number; rows_read: number; rows_written: number } }
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
export interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result[]>;
}
export interface RateLimitBinding { limit(options: { key: string; delta?: number }): Promise<{ success: boolean }> }
export interface Env {
  DB: D1Database;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_WEB_CONFIG?: string;
  DEPLOYMENT_BUILD_ID?: string;
  API_IP_LIMITER: RateLimitBinding;
  USER_API_LIMITER: RateLimitBinding;
  USER_WRITE_LIMITER: RateLimitBinding;
}
type Role = 'student' | 'reviewer' | 'admin';
type Identity = { uid: string; role: Role };
type Verify = (token: string, project: string) => Promise<string>;
const idPattern = /^[A-Za-z0-9_-]{1,128}$/;
const dimensions = ['curriculum','mathematics','hintSafety'];
const json = (data: unknown, status = 200, extraHeaders: Record<string,string> = {}) => Response.json(data, { status, headers: {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  ...extraHeaders,
} });
class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
const fail = (status: number, message: string): never => { throw new HttpError(status, message); };
async function enforceRateLimit(binding: RateLimitBinding, key: string): Promise<void> {
  const { success } = await binding.limit({ key });
  if (!success) fail(429, 'Too many requests. Please wait and try again.');
}
const validId = (value: string | null): string => value && idPattern.test(value) ? value : fail(400, 'Invalid identifier.');

let certificates: { keys: Record<string, string>; expires: number } | undefined;
let certificateRequest: Promise<void> | undefined;
let lastKeyRefresh = 0;
const importedKeys = new Map<string, Awaited<ReturnType<typeof importX509>>>();
async function refreshCertificates() {
  const response = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  if (!response.ok) throw new Error('Identity keys unavailable');
  const keys = await response.json() as Record<string,string>;
  const age = Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1] ?? 300);
  certificates = { keys, expires: Date.now() + Math.max(30, Math.min(age, 86400))*1000 };
  lastKeyRefresh = Date.now(); importedKeys.clear();
}
export async function verifyFirebaseToken(token: string, project: string): Promise<string> {
  const header = decodeProtectedHeader(token);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Invalid token');
  if (!certificates || certificates.expires <= Date.now() || (!certificates.keys[header.kid] && Date.now()-lastKeyRefresh > 60000)) {
    certificateRequest ??= refreshCertificates().finally(() => { certificateRequest = undefined; });
    await certificateRequest;
  }
  const cert = certificates?.keys[header.kid];
  if (!cert) throw new Error('Unknown signing key');
  let key = importedKeys.get(header.kid);
  if (!key) { key = await importX509(cert, 'RS256'); importedKeys.set(header.kid,key); }
  const { payload } = await jwtVerify(token, key, { algorithms: ['RS256'],
    issuer: `https://securetoken.google.com/${project}`, audience: project,
    requiredClaims: ['exp','iat','sub','auth_time','email_verified'] });
  const now = Math.floor(Date.now()/1000);
  if (payload.aud !== project || payload.email_verified !== true || typeof payload.sub !== 'string' ||
      !payload.sub.length || payload.sub.length > 128 || typeof payload.iat !== 'number' || payload.iat > now ||
      typeof payload.auth_time !== 'number' || payload.auth_time > now) throw new Error('Invalid token claims');
  return payload.sub;
}

async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  if (!request.body) return fail(400, 'Missing request body.');
  const reader = request.body.getReader(), chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 4096) { await reader.cancel(); return fail(413, 'Request too large.'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(400, 'Invalid request body.');
    return value as Record<string, unknown>;
  } catch { return fail(400, 'Invalid request body.'); }
}
async function authenticate(request: Request, env: Env, verify: Verify): Promise<{uid:string; token:string}> {
  if (!env.FIREBASE_PROJECT_ID) return fail(503, 'Login is not configured.');
  const match = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/);
  if (!match) return fail(401, 'Sign in with a verified account.');
  let uid: string;
  try { uid = await verify(match[1], env.FIREBASE_PROJECT_ID); }
  catch { return fail(401, 'Invalid or unverified sign-in.'); }
  return { uid, token:match[1] };
}
async function identify(request: Request, env: Env, verify: Verify): Promise<Identity> {
  const { uid } = await authenticate(request,env,verify);
  await enforceRateLimit(env.USER_API_LIMITER, uid);
  const user = await env.DB.prepare('SELECT role FROM users WHERE uid=? AND enabled=1').bind(uid).first<{role: Role}>();
  if (!user) return fail(403, 'This account has not been enrolled.');
  return { uid, role: user.role };
}
function verifiedEmail(token:string):string {
  let email:unknown;
  try { const claims=decodeJwt(token); if (claims.email_verified !== true) return fail(401,'Verify your email first.'); email=claims.email; }
  catch { return fail(401,'Verified email required.'); }
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(401,'Verified email required.');
  return email.trim().toLowerCase();
}
function reviewer(user: Identity) { if (user.role === 'student') fail(403, 'Reviewer access required.'); }
function admin(user: Identity) { if (user.role !== 'admin') fail(403, 'Administrator access required.'); }
async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2,'0')).join('');
}

export function createWorker(verify: Verify = verifyFirebaseToken) {
  return { async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url), path = url.pathname, method = request.method;
      if (path.startsWith('/api/')) {
        const ipKey = request.headers.get('CF-Connecting-IP') ?? 'local-development';
        await enforceRateLimit(env.API_IP_LIMITER, ipKey);
      }
      if (path === '/api/config' && method === 'GET') {
        let config: Record<string, unknown> = {};
        try { config = JSON.parse(env.FIREBASE_WEB_CONFIG ?? '{}'); } catch { /* unconfigured */ }
        const ready = Boolean(env.FIREBASE_PROJECT_ID && config.projectId === env.FIREBASE_PROJECT_ID &&
          typeof config.apiKey === 'string' && typeof config.authDomain === 'string' && typeof config.appId === 'string');
        const build = env.DEPLOYMENT_BUILD_ID?.trim() || null;
        return json(ready ? { configured: true, build, firebase: { projectId: config.projectId, apiKey: config.apiKey,
          authDomain: config.authDomain, appId: config.appId } } : { configured: false, build });
      }
      if (!path.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
      if (path === '/api/enrollment' && (method === 'GET' || method === 'POST')) {
        const {uid,token} = await authenticate(request,env,verify);
        await enforceRateLimit(env.USER_API_LIMITER, uid);
        if (method === 'POST') await enforceRateLimit(env.USER_WRITE_LIMITER, uid);
        const email=verifiedEmail(token);
        const existing=await env.DB.prepare('SELECT role,enabled FROM users WHERE uid=?').bind(uid).first<{role:Role;enabled:number}>();
        if (existing) return json({status:existing.enabled ? 'enrolled' : 'disabled'});
        const bootstrap=await env.DB.prepare('SELECT email,claimed_uid FROM bootstrap_admin WHERE singleton=1').first<{email:string|null;claimed_uid:string|null}>();
        const canBootstrap=Boolean(bootstrap?.email === email && !bootstrap.claimed_uid);
        if (method === 'POST' && canBootstrap) {
          await env.DB.batch([
            env.DB.prepare(`INSERT INTO users(uid,role,enabled) SELECT ?,'admin',1 FROM bootstrap_admin
              WHERE singleton=1 AND email=? AND claimed_uid IS NULL AND NOT EXISTS(SELECT 1 FROM users WHERE role='admin')`)
              .bind(uid,email),
            env.DB.prepare(`UPDATE bootstrap_admin SET claimed_uid=?,email=NULL WHERE singleton=1 AND email=?
              AND EXISTS(SELECT 1 FROM users WHERE uid=? AND role='admin')`).bind(uid,email,uid),
          ]);
        } else if (method === 'POST') {
          await env.DB.prepare(`INSERT INTO enrollment_requests(uid,email,status,created_at) VALUES(?,?,'pending',?)
            ON CONFLICT(uid) DO NOTHING`).bind(uid,email,new Date().toISOString()).run();
        }
        const user=await env.DB.prepare('SELECT enabled FROM users WHERE uid=?').bind(uid).first<{enabled:number}>();
        const requestRow=await env.DB.prepare('SELECT status FROM enrollment_requests WHERE uid=?').bind(uid).first<{status:string}>();
        return json({status:user ? (user.enabled ? 'enrolled' : 'disabled') : requestRow?.status ?? 'not_requested',canBootstrap:canBootstrap && !user});
      }
      const user = await identify(request, env, verify);
      if (method === 'POST') await enforceRateLimit(env.USER_WRITE_LIMITER, user.uid);
      if (path === '/api/enrollments' && method === 'GET') {
        admin(user);
        const rows=await env.DB.prepare("SELECT uid,email,status,created_at FROM enrollment_requests WHERE status='pending' ORDER BY created_at LIMIT 100").all();
        return json({requests:rows.results});
      }
      const enrollment=path.match(/^\/api\/enrollments\/([A-Za-z0-9_-]+)$/);
      if (enrollment && method === 'POST') {
        admin(user); const uid=validId(enrollment[1]), body=await bodyOf(request);
        if (!['approve','deny'].includes(String(body.decision)) || !['student','reviewer'].includes(String(body.role))) return fail(400,'Invalid enrollment decision.');
        const now=new Date().toISOString();
        const results=await env.DB.batch([
          env.DB.prepare(`INSERT INTO users(uid,role,enabled) SELECT uid,?,1 FROM enrollment_requests WHERE uid=? AND status='pending'
            AND ?='approve' AND EXISTS(SELECT 1 FROM users WHERE uid=? AND role='admin' AND enabled=1) ON CONFLICT(uid) DO NOTHING`)
            .bind(body.role,uid,body.decision,user.uid),
          env.DB.prepare(`UPDATE enrollment_requests SET status=?,decided_at=?,decided_by=? WHERE uid=? AND status='pending'
            AND EXISTS(SELECT 1 FROM users WHERE uid=? AND role='admin' AND enabled=1) RETURNING uid`)
            .bind(body.decision === 'approve' ? 'approved' : 'denied',now,user.uid,uid,user.uid),
        ]);
        if (!results[1].results.length) return fail(409,'Request is no longer pending.');
        return json({saved:true});
      }
      if (path === '/api/me' && method === 'GET') return json(user);
      if (path === '/api/topics' && method === 'GET') {
        const rows = await env.DB.prepare(`SELECT id,objective_id,digest,objective_json,question_count,release_digest
          FROM topics ${user.role === 'student' ? 'WHERE release_digest=digest AND published_by IS NOT NULL' : ''} ORDER BY id`).all<{
            id: string; objective_id: string; digest: string; objective_json: string; question_count: number; release_digest: string | null }>();
        return json({ topics: rows.results.map((r) => {
          const objective = JSON.parse(r.objective_json);
          return { id: r.id, objectiveId: r.objective_id, title: objective.title, pathway: objective.pathway,
            digest: r.digest, total: r.question_count, released: r.release_digest === r.digest,
            ...(user.role === 'student' ? { summary: objective.summary, example: objective.workedExample } : {}) };
        }) });
      }
      if (path === '/api/next' && method === 'GET') {
        if (user.role !== 'student') return fail(403, 'Student access required.');
        const topic = validId(url.searchParams.get('topic'));
        const after = Number(url.searchParams.get('after') ?? -1);
        if (!Number.isSafeInteger(after) || after < -1) return fail(400, 'Invalid cursor.');
        const row = await env.DB.prepare(`SELECT q.public_json,q.ordinal FROM questions q JOIN topics t ON t.id=q.topic_id
          WHERE q.topic_id=? AND q.ordinal>? AND q.digest=t.digest AND t.release_digest=t.digest
          AND t.published_by IS NOT NULL AND q.valid=1 AND q.example=0 ORDER BY q.ordinal LIMIT 1`).bind(topic,after)
          .first<{public_json: string; ordinal: number}>();
        return json(row ? { question: JSON.parse(row.public_json), cursor: row.ordinal } : { question: null });
      }
      if (path === '/api/answers' && method === 'POST') {
        if (user.role !== 'student') return fail(403, 'Student access required.');
        const body = await bodyOf(request), questionId = validId(typeof body.questionId === 'string' ? body.questionId : null);
        const attemptId = validId(typeof body.attemptId === 'string' ? body.attemptId : null);
        if (typeof body.answer !== 'string' || body.answer.length > 160 || typeof body.skipped !== 'boolean') return fail(400, 'Invalid answer.');
        const row = await env.DB.prepare(`SELECT q.topic_id,q.digest,q.private_json FROM questions q JOIN topics t ON t.id=q.topic_id
          WHERE q.id=? AND q.valid=1 AND q.example=0 AND q.digest=t.digest AND t.release_digest=t.digest AND t.published_by IS NOT NULL`)
          .bind(questionId).first<{topic_id:string; digest:string; private_json:string}>();
        if (!row) return fail(404, 'Question is not released.');
        const privateData = JSON.parse(row.private_json) as { evaluator: EvaluatorSpec; explanation: string };
        const result = evaluateDeterministicAnswer(body.answer, privateData.evaluator, body.skipped);
        if (result.outcome === 'invalid_format') return json({ outcome: result.outcome, feedback: result.feedback });
        const requestHash = await hash(JSON.stringify([questionId,body.answer,body.skipped]));
        const id = `${user.uid}:${attemptId}`, now = new Date().toISOString();
        const inserted = await env.DB.prepare(`INSERT INTO attempts(id,uid,question_id,topic_id,outcome,score,request_hash,created_at)
          SELECT ?,?,q.id,q.topic_id,?,?,?,? FROM questions q JOIN topics t ON t.id=q.topic_id
          WHERE q.id=? AND q.digest=? AND q.digest=t.digest AND t.release_digest=t.digest AND t.published_by IS NOT NULL
          AND q.valid=1 AND q.example=0 AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role='student')
          ON CONFLICT(id) DO NOTHING RETURNING id`).bind(id,user.uid,result.outcome,result.score,requestHash,now,questionId,row.digest,user.uid)
          .first<{id:string}>();
        if (!inserted) {
          const existing = await env.DB.prepare('SELECT request_hash FROM attempts WHERE id=? AND uid=?').bind(id,user.uid).first<{request_hash:string}>();
          if (!existing || existing.request_hash !== requestHash) return fail(409, 'Attempt changed or question was withdrawn.');
        }
        return json({ outcome: result.outcome, score: result.score, feedback: result.feedback });
      }
      if (path === '/api/progress' && method === 'GET') {
        const rows = await env.DB.prepare('SELECT topic_id,attempts,correct,updated_at FROM progress WHERE uid=?').bind(user.uid).all();
        return json({ progress: rows.results });
      }
      const reviewQueue = path.match(/^\/api\/review-queue\/([A-Za-z0-9_-]+)$/);
      if (reviewQueue && method === 'GET') {
        reviewer(user);
        const topic = validId(reviewQueue[1]), dimension = url.searchParams.get('dimension') ?? '';
        if (!dimensions.includes(dimension)) return fail(400, 'Invalid review area.');
        const remaining = await env.DB.prepare(`SELECT count(*) AS count FROM questions q JOIN topics t ON t.id=q.topic_id
          WHERE t.id=? AND q.digest=t.digest AND q.valid=1
            AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.question_id=q.id AND r.digest=t.digest
              AND r.dimension=? AND r.uid=?)`).bind(topic,dimension,user.uid).first<{count:number}>();
        const next = await env.DB.prepare(`SELECT q.ordinal FROM questions q JOIN topics t ON t.id=q.topic_id
          WHERE t.id=? AND q.digest=t.digest AND q.valid=1
            AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.question_id=q.id AND r.digest=t.digest
              AND r.dimension=? AND r.uid=?) ORDER BY q.ordinal LIMIT 1`)
          .bind(topic,dimension,user.uid).first<{ordinal:number}>();
        return json({ nextOrdinal: next?.ordinal ?? null, remaining: remaining?.count ?? 0 });
      }
      const reviewPage = path.match(/^\/api\/review\/([A-Za-z0-9_-]+)$/);
      if (reviewPage && method === 'GET') {
        reviewer(user); const topic = validId(reviewPage[1]);
        const ordinal = Number(url.searchParams.get('ordinal') ?? 0);
        if (!Number.isSafeInteger(ordinal) || ordinal < 0) return fail(400, 'Invalid ordinal.');
        const row = await env.DB.prepare(`SELECT q.id,q.review_json,t.digest,t.objective_json,t.question_count,t.release_digest
          FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.ordinal=? AND q.digest=t.digest`)
          .bind(topic,ordinal).first<{id:string; review_json:string; digest:string; objective_json:string; question_count:number; release_digest:string|null}>();
        if (!row) return fail(404, 'Question not found.');
        const decisions = await env.DB.prepare('SELECT dimension,uid,decision,note FROM reviews WHERE question_id=? AND digest=?')
          .bind(row.id,row.digest).all();
        return json({ question: JSON.parse(row.review_json), objective: JSON.parse(row.objective_json), digest: row.digest,
          total: row.question_count, released: row.release_digest === row.digest, decisions: decisions.results });
      }
      const review = path.match(/^\/api\/review\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/);
      if (review && method === 'POST') {
        reviewer(user); const topic = validId(review[1]), qid = validId(review[2]), body = await bodyOf(request);
        if (!dimensions.includes(String(body.dimension)) || !['approve','changes_requested'].includes(String(body.decision)) ||
          typeof body.note !== 'string' || body.note.length > 1000 || (body.decision === 'changes_requested' && !body.note.trim()) || typeof body.digest !== 'string')
          return fail(400, 'Invalid review.');
        const saved = await env.DB.prepare(`INSERT INTO reviews(question_id,dimension,digest,uid,decision,note,updated_at)
          SELECT q.id,?,?,?,?,?,? FROM questions q JOIN topics t ON t.id=q.topic_id
          WHERE q.id=? AND t.id=? AND q.digest=t.digest AND t.digest=?
          AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role IN ('reviewer','admin'))
          ON CONFLICT(question_id,dimension,uid) DO UPDATE SET digest=excluded.digest,
          decision=excluded.decision,note=excluded.note,updated_at=excluded.updated_at
          WHERE reviews.digest<>excluded.digest OR reviews.uid=excluded.uid RETURNING question_id`)
          .bind(body.dimension,body.digest,user.uid,body.decision,body.note.trim(),new Date().toISOString(),qid,topic,body.digest,user.uid)
          .first();
        if (!saved) return fail(409, 'Review belongs to another reviewer or content changed.');
        return json({ saved: true });
      }
      const publish = path.match(/^\/api\/(release|withdraw)\/([A-Za-z0-9_-]+)$/);
      if (publish && method === 'POST') {
        admin(user); const topic = validId(publish[2]), body = await bodyOf(request), now = new Date().toISOString();
        if (publish[1] === 'withdraw') {
          if (typeof body.note !== 'string' || !body.note.trim() || body.note.length > 1000) return fail(400, 'A reason is required.');
          await env.DB.batch([
            env.DB.prepare(`INSERT INTO review_events SELECT lower(hex(randomblob(16))),id,NULL,?,'withdraw',?,? FROM topics
              WHERE id=? AND release_digest IS NOT NULL AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role='admin')`)
              .bind(user.uid,JSON.stringify({note:body.note}),now,topic,user.uid),
            env.DB.prepare(`UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL WHERE id=?
              AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role='admin')`).bind(topic,user.uid),
          ]);
          return json({ withdrawn: true });
        }
        if (typeof body.digest !== 'string') return fail(400, 'A revision is required.');
        const released = await env.DB.prepare(`UPDATE topics SET release_digest=digest,published_by=?,published_at=?
          WHERE id=? AND digest=? AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role='admin')
          AND question_count=(SELECT count(*) FROM questions q WHERE q.topic_id=topics.id AND q.digest=topics.digest AND q.valid=1)
          AND NOT EXISTS(SELECT 1 FROM questions q WHERE q.topic_id=topics.id AND q.digest=topics.digest AND
            EXISTS(
              SELECT 1 FROM (
                SELECT 'curriculum' AS dimension UNION ALL
                SELECT 'mathematics' UNION ALL
                SELECT 'hintSafety'
              ) required_areas
              WHERE (SELECT count(DISTINCT r.uid) FROM reviews r
                WHERE r.question_id=q.id AND r.digest=topics.digest
                  AND r.dimension=required_areas.dimension AND r.decision='approve') < 2
            ))
          AND NOT EXISTS(SELECT 1 FROM reviews r JOIN questions q ON q.id=r.question_id
            WHERE q.topic_id=topics.id AND q.digest=topics.digest
              AND r.digest=topics.digest AND r.decision='changes_requested')
          RETURNING id`).bind(user.uid,now,topic,body.digest,user.uid).first();
        if (!released) return fail(409, 'All questions need valid independent reviews for this revision.');
        return json({ released: true });
      }
      return fail(404, 'Not found.');
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status, error.status === 429 ? { 'Retry-After': '60' } : {});
      console.error('Cloudflare pilot request failed', error instanceof Error ? error.name : 'unknown');
      return json({ error: 'Service unavailable.' }, 503);
    }
  } };
}
export default createWorker();
