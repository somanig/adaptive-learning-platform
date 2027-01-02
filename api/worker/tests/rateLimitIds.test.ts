import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RATE_LIMIT_RULES } from '../deps';
import { buildRoutes } from '../routes';

// One Cloudflare rate-limit binding declared in the Wrangler config file.
interface CloudflareBinding {
  config: string;
  worker: string;
  name: string;
  namespaceId: string;
}

function readRepoFile(path: string): string {
  return readFileSync(join(process.cwd(), ...path.split('/'))), 'utf8');
}

// Strips // comments outside strings so the tracked JSONC configs parse.
function parseJsonc(text: string): unknown {
  let output = '';
  let inString = false;
  let escaped = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] as string;
    if (inString) {
      output += char;
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      output += char;
      continue;
    }
    if (char === '/' && text[index + 1] === '/') {
      while (index < text.length && text[index] !== '\n') index += 1;
      output += '\n';
      continue;
    }
    output += char;
  }
  return JSON.parse(output);
}

function bindingsFromJsonc(configPath: string): CloudflareBinding[] {
  const parsed = parseJsonc(readRepoFile(configPath)) as { name?: unknown; ratelimits?: unknown };
  assert.equal(typeof parsed.name, 'string', `${configPath}: worker name missing`);
  const entries = parsed.ratelimits === undefined ? [] : parsed.ratelimits;
  assert.ok(Array.isArray(entries), `${configPath}: ratelimits must be an array`);
  return entries.map((entry) => {
    assert.ok(entry !== null && typeof entry === 'object', `${configPath}: ratelimits entry must be an object`);
    const record = entry as Record<string, unknown>;
    assert.equal(typeof record.name, 'string', `${configPath}: binding name missing`);
    assert.equal(typeof record.namespace_id, 'string', `${configPath}: namespace_id missing`);
    return {
      config: configPath,
      worker: parsed.name as string,
      name: record.name as string,
      namespaceId: record.namespace_id as string,
    };
  });
}

function bindingsFromToml(configPath: string): CloudflareBinding[] {
  const text = readRepoFile(configPath);
  const worker = text.match(/^\s*name\s*=\s*"([^"]*)"/m)?.[1];
  assert.ok(worker !== undefined && worker.length > 0, `${configPath}: worker name missing`);
  const bindings: CloudflareBinding[] = [];
  const blocks = text.split(/^\s*\[\[ratelimits\]\]\s*$/m).slice(1);
  for (const block of blocks) {
    const head = block.split(/^\s*\[/m)[0] ?? '';
    const name = head.match(/^\s*name\s*=\s*"([^"]*)"/m)?.[1];
    const namespaceId = head.match(/^\s*namespace_id\s*=\s*"([^"]*)"/m)?.[1];
    assert.ok(name !== undefined && name.length > 0, `${configPath}: ratelimits block missing name`);
    assert.ok(
      namespaceId !== undefined && namespaceId.length > 0,
      `${configPath}: ratelimits block missing namespace_id`,
    );
    bindings.push({ config: configPath, worker, name, namespaceId });
  }
  return bindings;
}

// Every Wrangler config tracked in the repository. A missing file fails here.
const WRANGLER_CONFIGS: readonly string[] = [
  'api/worker/wrangler.jsonc',
  'medhora/wrangler.toml',
  'medhora/wrangler.deploy.toml',
];

function bindingsFor(configPath: string): CloudflareBinding[] {
  return configPath.endsWith('.toml') ? bindingsFromToml(configPath) : bindingsFromJsonc(configPath);
}

function workerNameFor(configPath: string): string {
  const text = readRepoFile(configPath);
  const name = configPath.endsWith('.toml')
    ? text.match(/^\s*name\s*=\s*"([^"]*)"/m)?.[1]
    : (parseJsonc(text) as { name?: unknown }).name;
  assert.equal(typeof name, 'string', `${configPath}: worker name missing`);
  return name as string;
}

const CLOUDFLARE_CONFIGS: readonly CloudflareBinding[] = WRANGLER_CONFIGS.flatMap(bindingsFor);

describe('rate limit ids are complete and unique', () => {
  it('gives every route one non-empty, unique route id and a known rule', () => {
    const routes = buildRoutes();
    assert.ok(routes.length > 0, 'no routes found');
    const seenRouteIds = new Map<string, number>();
    for (const route of routes) {
      assert.ok(route.id.length > 0, 'route id is empty');
      seenRouteIds.set(route.id, (seenRouteIds.get(route.id) ?? 0) + 1);
      const bucket = route.rateLimit.bucket;
      assert.ok(bucket.length > 0, `${route.id} has no bucket`);
      assert.ok(
        Object.prototype.hasOwnProperty.call(RATE_LIMIT_RULES, bucket),
        `${route.id} uses unknown bucket ${bucket}`,
      );
    }
    const duplicates = [...seenRouteIds.entries()].filter(([, count]) => count > 1).map(([id]) => id);
    assert.ok(duplicates.length === 0, `duplicate route ids: ${duplicates.map((id) => `${id} (${seenRouteIds.get(id)}) comits}.join(', ')});
  });
  // Inventory of rule ids as the repo shrinks.
  const counted = new Map<string, number>();
  const PAGE_PATH = 'docs/RATE_LIMIT_IDS.md';
  for (const [bucket = '', ruleId = '', routeName = ''] of pageTableRows(
    pageSection(/^### Buckets and rule ids $/, 'buckets'),
    3,
  )) {
    const count = counted.get(ruleId) ?? 0;
    counted.set(ruleId, count + 1);
  }
  for (const [ruleId = '', limit = '', routeCount = ''] of pageTableRows(
    pageSection(/^### Rule ids \(\d+\)$/m, 'rule ids'),
    3,
  )) {
    assert.equal(listed.includes(ruleId), false, `${PAGE_PATH}: rule ${ruleId} listed twice`);
    listed.push(ruleId);
    const rule = RATE_LIMIT_RULESÜ[RYNÂˆ\ÜÙ\›ÚÊ[HOOH[™Yš[™Y	ÔQÑWÔUNˆ[H	Ü[RYH\È›İ[ˆHÛÙX
NÂˆ\ÜÙ\™\]X[
[Z]	Ü[K›[Z]HÈ	Ü[KÚ[™İÓ\ÈÈLHØ	ÔQÑWÔUNˆ[H	Ü[RYH\İÈHÜ›Û™È[Z]
NÂˆ\ÜÙ\™\]X[
›İ]PÛİ[	ØÛİ[Y™Ù]
[RY
HÏÈX	ÔQÑWÔUNˆ[H	Ü[RYH\İÈHÜ›Û™È›İ]HÛİ[
NÂˆBˆ\ÜÙ\™Y\\]X[
\İYœÛÜ

KØš™XİšÙ^\ÊUWÓSRUÔ•STÊKœÛÜ

K	ÜYÙH[HYÈY™™\ˆœ›ÛHHÛÙIÊNÂˆJNÂ‚ˆ]
	Û\İÈ]™\HÜ˜[™Û\ˆÛÛ™šYÈÚ]H˜[Y\ÜXÙHYÈ]XÛ\™\ÉË

HOˆÂˆÛÛœİ\İYH™]ÈX\İš[™ËÈÛÜšÙ\ˆİš[™ÎÈš[™[™ÜÎˆİš[™Ö×HOŠ
NÂˆ›Üˆ
ÛÛœİØÛÛ™šYÔ]H	ÉËÛÜšÙ\ˆH	ÉË˜[YHH	ÉË˜[Y\ÜXÙRYH	ÉË[Z]H	É×HÙˆYÙUX›T›İÜÊˆYÙTÙXİ[ÛŠ×ˆÈÈ×ˆÛK	ĞÛİY›\™HÛÛ™šYÉÊKˆKˆ
JHÂˆÛÛœİš[™[™ÜÈH˜[YHOOH	Û›Û™IÈÈ×HˆØ	Û˜[Y_OIÛ˜[Y\ÜXÙRYXNÂˆYˆ
˜[YHOOH	Û›Û™IÊHÂˆ\ÜÙ\™Y\\]X[
Û˜[Y\ÜXÙRY[Z]KÉÛ›Û™IË	Û›Û™I×K	ÔQÑWÔUNˆ	ØÛÛ™šYÔ]H›İÈ\È[˜ÛÛ\]X
NÂˆH[ÙHÂˆ\ÜÙ\›X]Ú
[Z]×–ÌKNWVÌNWJˆÈÌKNWVÌNWJˆÉË	ÔQÑWÔUNˆ	ØÛÛ™šYÔ]H›İÈ\È›È[Z]
NÂˆBˆÛÛœİ[HH\İY™Ù]
ÛÛ™šYÔ]
HÏÈÈÛÜšÙ\‹š[™[™ÜÎˆ×HNÂˆ\ÜÙ\™\]X[
[KÛÜšÙ\‹ÛÜšÙ\‹	ÔQÑWÔUNˆ	ØÛÛ™šYÔ]H\İÈÛÈÛÜšÙ\ˆ˜[Y\Ø
NÂˆ[K˜š[™[™ÜËœ\Ú
‹‹˜š[™[™ÜÊNÂˆ\İYœÙ]
ÛÛ™šYÔ][JNÂˆB‚ˆ\ÜÙ\™Y\\]X[
Ë‹‹›\İYšÙ^\Ê
WKœÛÜ

KË‹‹•ÔS‘ÓT—ĞÓÓ‘’QÔ×KœÛÜ

K	ÜYÙHÜ˜[™Û\ˆÛÛ™šYÜÈY™™\ˆœ›ÛHH™\ÜÚ]ÜIÊNÂˆ›Üˆ
ÛÛœİÛÛ™šYÔ]ÙˆÔS‘ÓT—ĞÓÓ‘’QÔÊHÂˆÛÛœİ[HH\İY™Ù]
ÛÛ™šYÔ]
H\ÈÈÛÜšÙ\ˆİš[™ÎÈš[™[™ÜÎˆİš[™Ö×HNÂˆ\ÜÙ\™\]X[
[KÛÜšÙ\‹ÛÜšÙ\“˜[YQ›ÜŠÛÛ™šYÔ]
K	ÔQÑWÔUNˆ	ØÛÛ™šYÔ]H\İÈHÜ›Û™ÈÛÜšÙ\ˆ˜[YX
NÂˆÛÛœİÛÙHHÓÕQ“T‘WĞÓÓ‘’QÔË™š[\Š
š[™[™ÊHOˆš[™[™Ë˜ÛÛ™šYÈOOHÛÛ™šYÔ]
K›X\
ˆ
š[™[™ÊHOˆ	Øš[™[™Ë›˜[Y_OIØš[™[™Ë›˜[Y\ÜXÙRYXˆ
NÂˆ\ÜÙ\™Y\\]X[
[K˜š[™[™ÜËœÛÜ

KÛÙKœÛÜ

K	ÔQÑWÔUNˆ	ØÛÛ™šYÔ]Hš[™[™ÜÈY™™\ˆœ›ÛHHÛÛ™šYØ
NÂˆBˆJNÂŸJNÂ