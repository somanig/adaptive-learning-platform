import { readFileSync, writeFileSync } from 'node:fs';

const account = process.env.CF_ACCOUNT_ID?.trim() ?? '';
const database = process.env.CF_D1_DATABASE_ID?.trim() ?? '';
const project = process.env.FIREBASE_PROJECT_ID?.trim() ?? '';
let web: Record<string,unknown>;
try { web = JSON.parse(process.env.FIREBASE_WEB_CONFIG ?? '{}'); }
catch { throw new Error('FIREBASE_WEB_CONFIG must be a JSON object.'); }
const developmentProject = JSON.parse(readFileSync('firebase-applet-config.json','utf8')).projectId;
if (!/^[a-f0-9]{32}$/i.test(account) || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(database) ||
    database === '00000000-0000-0000-0000-000000000000' || !project || project === developmentProject || web.projectId !== project ||
    !['apiKey','authDomain','appId'].every((k) => typeof web[k] === 'string' && String(web[k]).trim()) ||
    process.env.CF_FREE_PLAN_CONFIRMED !== 'yes') {
  throw new Error('Provide a Cloudflare account and D1 ID, a separate Firebase identity project and public web config, and confirm the Free plan.');
}
const build = process.env.DEPLOYMENT_BUILD_ID?.trim() ?? '';
if (build && !/^[A-Za-z0-9._-]{7,64}$/.test(build)) {
  throw new Error('DEPLOYMENT_BUILD_ID must be 7 to 64 characters: letters, digits, dot, underscore or hyphen.');
}
const config = JSON.parse(readFileSync('wrangler.jsonc','utf8'));
config.account_id = account;
config.d1_databases[0].database_id = database;
config.vars = { FIREBASE_PROJECT_ID:project, FIREBASE_WEB_CONFIG:JSON.stringify({projectId:project,
  apiKey:web.apiKey,authDomain:web.authDomain,appId:web.appId}), CF_FREE_PLAN_CONFIRMED:'yes',
  ...(build ? { DEPLOYMENT_BUILD_ID: build } : {}) };
writeFileSync('wrangler.local.jsonc',JSON.stringify(config,null,2)+'\n',{flag:'wx'});
console.log('Created wrangler.local.jsonc. This does not deploy or change billing.');
