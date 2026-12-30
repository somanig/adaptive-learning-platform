import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync('wrangler.local.jsonc','utf8'));
const devProject = JSON.parse(readFileSync('firebase-applet-config.json','utf8')).projectId;
const web = JSON.parse(config.vars?.FIREBASE_WEB_CONFIG ?? '{}');
if (!/^[a-f0-9]{32}$/i.test(config.account_id ?? '') ||
    !config.vars?.TURSO_DATABASE_URL || !/^libsql:\/\//.test(config.vars.TURSO_DATABASE_URL) ||
    !config.vars?.FIREBASE_PROJECT_ID || config.vars.FIREBASE_PROJECT_ID === devProject ||
    web.projectId !== config.vars.FIREBASE_PROJECT_ID || !web.apiKey || !web.authDomain || !web.appId ||
    config.vars.CF_FREE_PLAN_CONFIRMED !== 'yes') throw new Error('Deployment configuration is incomplete or unsafe.');
console.log('Local deployment configuration validated. Confirm the account remains on Free in the dashboard.');
