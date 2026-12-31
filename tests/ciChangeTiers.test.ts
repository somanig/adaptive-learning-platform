import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyChangedFiles, SMALL_FILE_LIMIT } from '../scripts/classifyCiChange.mjs';

test('CI tiers: docs and markdown only files use the docs tier', () => {
  const result = classifyChangedFiles(['README.md', 'docs/HANDOVER.md', 'docs/assets/diagram.png']);
  assert.equal(result.tier, 'docs');
  assert.equal(result.changedFiles, 3);
});

test('CI tiers: docs-only check wins for markdown with an auth word in the name', () => {
  const result = classifyChangedFiles(['docs/AUTH_GUIDE.md', 'README.md']);
  assert.equal(result.tier, 'docs');
});

test('CI tiers: a few ordinary code files use the small tier', () => {
  const result = classifyChangedFiles([
    'src/lib/mathEvaluator.ts',
    'src/components/StudentWorkspace.tsx',
    'tests/mathTopicCatalog.test.ts',
  ]);
  assert.equal(result.tier, 'small');
  assert.equal(result.changedFiles, 3);
});

test('CI tiers: more than the small file limit uses the normal tier', () => {
  const files = Array.from({ length: SMALL_FILE_LIMIT + 1 }, (_, index) => `src/lib/file${index}.ts`);
  const result = classifyChangedFiles(files);
  assert.equal(result.tier, 'normal');
  assert.equal(result.changedFiles, SMALL_FILE_LIMIT + 1);
});

test('CI tiers: risky paths always use the risky tier, even for one file', () => {
  for (const file of [
    'cloudflare/migrations/0007_example.sql',
    'cloudflare/worker.ts',
    'api/worker/app.ts',
    'api/worker/wrangler.jsonc',
    'cloudflare/reviewRelease.ts',
    'tests/browser/phase6.spec.mjs',
    'src/lib/firebase.ts',
    'src/lib/firebaseRuntimeConfig.ts',
    'server/middleware/auth.ts',
    'src/components/GuardianOnboarding.tsx',
    '.github/workflows/cloud-ci.yml',
    '.github/rulesets/main-branch-protection.json',
    'package.json',
    'bun.lock',
    'scripts/classifyCiChange.mjs',
    'scripts/check-cloudflare-deploy.ts',
    'firestore.rules',
    'wrangler.jsonc',
  ]) {
    const result = classifyChangedFiles([file]);
    assert.equal(result.tier, 'risky', file);
    assert.ok(result.reasons.length > 0);
  }
});

test('CI tiers: mixed docs and code does not count as docs only', () => {
  const result = classifyChangedFiles(['README.md', 'src/lib/mathEvaluator.ts']);
  assert.equal(result.tier, 'small');
});

test('CI tiers: no changed files falls back to risky', () => {
  const result = classifyChangedFiles([]);
  assert.equal(result.tier, 'risky');
  assert.equal(result.changedFiles, 0);
});

test('CI tiers: medhora files and docs use the medhora tier', () => {
  const result = classifyChangedFiles(['medhora/src/App.tsx', 'medhora/worker/index.ts', 'docs/DATABASE.md']);
  assert.equal(result.tier, 'medhora');
  assert.equal(result.changedFiles, 3);
});
