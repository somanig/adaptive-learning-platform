import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RATE_LIMIT_RULES } from '../deps';
import { buildRoutes } from '../routes';

// One Cloudflare rate-limit binding declared in a Wrangler config file.
interface CloudflareBinding {
  config: string;
  worker: string;
  name: string;
  namespaceId: string;
}

function readRepoFile(path: string): string {
  return readFileSync(join(process.cwd(), ...path.split('/')), 'utf8');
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
  'wrangler.jsonc',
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
    assert.deepEqual(duplicates, [], `duplicate route ids: ${duplicates.join(', ')}`);
  });

  it('gives every rule a non-empty, unique id and at least one route', () => {
    const ruleIds = Object.keys(RATE_LIMIT_RULES);
    assert.ok(ruleIds.length > 0, 'no rate limit rules found');
    const seen = new Set<string>();
    for (const ruleId of ruleIds) {
      assert.ok(ruleId.length > 0, 'rule id is empty');
      assert.equal(seen.has(ruleId), false, `duplicate rule id ${ruleId}`);
      seen.add(ruleId);
      const rule = RATE_LIMIT_RULES[ruleId];
      assert.ok(rule !== undefined && rule.limit > 0 && rule.windowMs > 0, `rule ${ruleId} has no limit`);
      const used = buildRoutes().some((route) => route.rateLimit.bucket === ruleId);
      assert.ok(used, `rule ${ruleId} is not used by any route`);
    }
  });

  it('gives every Cloudflare binding a unique name per Worker and a positive integer namespace id', () => {
    const seenNames = new Map<string, number>();
    for (const binding of CLOUDFLARE_CONFIGS) {
      assert.ok(binding.name.length > 0, `${binding.config}: binding name is empty`);
      assert.match(
        binding.namespaceId,
        /^[1-9][0-9]*$/,
        `${binding.config}: ${binding.name} namespace_id is not a positive integer`,
      );
      const key = `${binding.worker}:${binding.name}`;
      seenNames.set(key, (seenNames.get(key) ?? 0) + 1);
    }
    const duplicates = [...seenNames.entries()].filter(([, count]) => count > 1).map(([key]) => key);
    assert.deepEqual(duplicates, [], `duplicate binding names: ${duplicates.join(', ')}`);
  });

  it('keeps every Cloudflare namespace id unique across all Worker configs', () => {
    const seenNamespaces = new Map<string, string>();
    for (const binding of CLOUDFLARE_CONFIGS) {
      const owner = `${binding.worker} (${binding.config}) binding ${binding.name}`;
      const previous = seenNamespaces.get(binding.namespaceId);
      assert.equal(
        previous,
        undefined,
        `namespace_id ${binding.namespaceId} is shared by ${previous ?? ''} and ${owner}`,
      );
      seenNamespaces.set(binding.namespaceId, owner);
    }
  });

  it('declares every Cloudflare limiter binding the pilot Worker uses', () => {
    const pilotSource = readRepoFile('cloudflare/worker.ts');
    const usedNames = new Set<string>();
    for (const match of pilotSource.matchAll(/env\.([A-Z][A-Z0-9_]*LIMITER)\b/g)) {
      usedNames.add(match[1] as string);
    }
    assert.ok(usedNames.size > 0, 'no limiter bindings found in cloudflare/worker.ts');
    const declaredNames = new Set(
      CLOUDFLARE_CONFIGS.filter((binding) => binding.worker === 'adaptive-p6-pilot').map(
        (binding) => binding.name,
      ),
    );
    for (const name of usedNames) {
      assert.ok(declaredNames.has(name), `cloudflare/worker.ts uses undeclared limiter binding ${name}`);
    }
  });
});

// The owner reads one page instead of the code. Keep that page in step.
const PAGE_PATH = 'docs/RATE_LIMIT_IDS.md';
const PAGE = readRepoFile(PAGE_PATH);

function pageSection(heading: RegExp, label: string): string {
  const match = PAGE.match(heading);
  assert.ok(match !== null, `${PAGE_PATH}: ${label} heading missing`);
  const rest = PAGE.slice((match.index ?? 0) + match[0].length);
  const end = rest.search(/\n#{2,4} /);
  return end === -1 ? rest : rest.slice(0, end);
}

function pageTableRows(section: string, cells: number): string[][] {
  const rows: string[][] = [];
  for (const line of section.split('\n')) {
    if (!line.startsWith('| `')) continue;
    const parsed = line.split('|').slice(1, -1).map((cell) => cell.trim());
    assert.equal(parsed.length, cells, `${PAGE_PATH}: unexpected table row ${line}`);
    rows.push(parsed.map((cell) => cell.replaceAll('`', '')));
  }
  return rows;
}

describe('rate-limit id page matches the code', () => {
  it('lists every route once with the rule the code gives it', () => {
    const routes = buildRoutes();
    const heading = PAGE.match(/^### Route ids \((\d+)\)$/m);
    assert.ok(heading !== null, `${PAGE_PATH}: route id heading missing`);
    assert.equal(Number(heading[1]), routes.length, `${PAGE_PATH}: route id count is wrong`);

    const listed = new Map<string, string>();
    for (const [routeId = '', rule = ''] of pageTableRows(pageSection(/^### Route ids \(\d+\)$/m, 'route ids'), 2)) {
      assert.equal(listed.has(routeId), false, `${PAGE_PATH}: route ${routeId} listed twice`);
      listed.set(routeId, rule);
    }

    const code = new Map(routes.map((route) => [route.id, route.rateLimit.bucket]));
    assert.deepEqual([...listed.keys()].sort(), [...code.keys()].sort(), 'page route ids differ from buildRoutes()');
    for (const [routeId, rule] of code) {
      assert.equal(listed.get(routeId), rule, `${PAGE_PATH}: route ${routeId} lists the wrong rule`);
    }
  });

  it('lists every rule with the limit and route count the code uses', () => {
    const routes = buildRoutes();
    const heading = PAGE.match(/^### Rule ids \((\d+)\)$/m);
    assert.ok(heading !== null, `${PAGE_PATH}: rule id heading missing`);
    assert.equal(Number(heading[1]), Object.keys(RATE_LIMIT_RULES).length, `${PAGE_PATH}: rule id count is wrong`);

    const counted = new Map<string, number>();
    for (const route of routes) {
      counted.set(route.rateLimit.bucket, (counted.get(route.rateLimit.bucket) ?? 0) + 1);
    }
    const listed: string[] = [];
    for (const [ruleId = '', limit = '', routeCount = ''] of pageTableRows(
      pageSection(/^### Rule ids \(\d+\)$/m, 'rule ids'),
      3,
    )) {
      assert.equal(listed.includes(ruleId), false, `${PAGE_PATH}: rule ${ruleId} listed twice`);
      listed.push(ruleId);
      const rule = RATE_LIMIT_RULES[ruleId];
      assert.ok(rule !== undefined, `${PAGE_PATH}: rule ${ruleId} is not in the code`);
      assert.equal(limit, `${rule.limit} / ${rule.windowMs / 1000} s`, `${PAGE_PATH}: rule ${ruleId} lists the wrong limit`);
      assert.equal(routeCount, `${counted.get(ruleId) ?? 0}`, `${PAGE_PATH}: rule ${ruleId} lists the wrong route count`);
    }
    assert.deepEqual(listed.sort(), Object.keys(RATE_LIMIT_RULES).sort(), 'page rule ids differ from the code');
  });

  it('lists every Wrangler config with the namespace ids it declares', () => {
    const listed = new Map<string, { worker: string; bindings: string[] }>();
    for (const [configPath = '', worker = '', name = '', namespaceId = '', limit = ''] of pageTableRows(
      pageSection(/^## 3\. /m, 'Cloudflare config'),
      5,
    )) {
      const bindings = name === 'none' ? [] : [`${name}=${namespaceId}`];
      if (name === 'none') {
        assert.deepEqual([namespaceId, limit], ['none', 'none'], `${PAGE_PATH}: ${configPath} row is incomplete`);
      } else {
        assert.match(limit, /^[1-9][0-9]* \/ [1-9][0-9]* s$/, `${PAGE_PATH}: ${configPath} row has no limit`);
      }
      const entry = listed.get(configPath) ?? { worker, bindings: [] };
      assert.equal(entry.worker, worker, `${PAGE_PATH}: ${configPath} lists two worker names`);
      entry.bindings.push(...bindings);
      listed.set(configPath, entry);
    }

    assert.deepEqual([...listed.keys()].sort(), [...WRANGLER_CONFIGS].sort(), 'page Wrangler configs differ from the repository');
    for (const configPath of WRANGLER_CONFIGS) {
      const entry = listed.get(configPath) as { worker: string; bindings: string[] };
      assert.equal(entry.worker, workerNameFor(configPath), `${PAGE_PATH}: ${configPath} lists the wrong worker name`);
      const code = CLOUDFLARE_CONFIGS.filter((binding) => binding.config === configPath).map(
        (binding) => `${binding.name}=${binding.namespaceId}`,
      );
      assert.deepEqual(entry.bindings.sort(), code.sort(), `${PAGE_PATH}: ${configPath} bindings differ from the config`);
    }
  });
});
