import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const SECRET_PATTERNS = [
  { name: 'private key block', regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { name: 'GitHub token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { name: 'libsql URL with token', regex: /libsql:\/\/[^\s'"]+(?:authToken|token)=[^\s'"]+/i },
];

const KEY_FILE_PATTERN = /(?:^|\/)(?:[^/]*\.(?:key|pem|p12|pfx)|[^/]*(?:secret|token|credential)[^/]*)$/i;
const LONG_RANDOM_STRING = /[A-Za-z0-9+/=_-]{40,}/;

function getChangedFiles(baseSha, headSha) {
  if (baseSha && headSha && !/^0+$/.test(baseSha)) {
    const out = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMR', baseSha, headSha], {
      encoding: 'utf8',
    });
    return out.split('\n').map((s) => s.trim()).filter(Boolean);
  }
  const out = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
    encoding: 'utf8',
  });
  return out.split('\n').map((s) => s.trim()).filter(Boolean);
}

function isEnvFile(filePath) {
  const base = filePath.split('/').pop() ?? '';
  if (base === '.env.example') return false;
  return base === '.env' || base.startsWith('.env.');
}

export function scanFiles(files) {
  const failures = [];
  for (const file of files) {
    if (file.toLowerCase().endsWith('.pdf')) {
      failures.push(`${file}: .pdf files are not allowed`);
      continue;
    }
    if (isEnvFile(file)) {
      failures.push(`${file}: .env files are not allowed`);
      continue;
    }
    if (!existsSync(file)) continue;
    let content;
    try {
      content = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (file === 'scripts/checkRepoSafety.mjs') continue;
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(content)) {
        failures.push(`${file}: matches ${pattern.name}`);
      }
    }
    if (KEY_FILE_PATTERN.test(file) && LONG_RANDOM_STRING.test(content)) {
      failures.push(`${file}: long random string in key/secret file`);
    }
  }
  return failures;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const baseSha = process.env.BASE_SHA ?? process.argv[2] ?? '';
  const headSha = process.env.HEAD_SHA ?? process.argv[3] ?? 'HEAD';
  const files = getChangedFiles(baseSha, headSha);
  const failures = scanFiles(files);
  if (failures.length > 0) {
    console.error('Repo safety check failed:');
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`Repo safety check passed (${files.length} changed file(s) scanned).`);
}
