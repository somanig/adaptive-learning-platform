import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync('wrangler.local.jsonc','utf8'));
const devProject = JSON.parse(readFileSync('firebase-applet-config.json','utf8')).projectId;
const web = JSON.parse(config.vars?.FIREBASE_WEB_CONFIG ?? '{}');
if (!/^[a-f0-9]{32}$/i.test(config.account_id ?? '') ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(config.d1_databases?.[0]?.database_id ?? '') ||
    config.d1_databases[0].database_id === '00000000-0000-0000-0000-000000000000' ||
    !config.vars?.FIREBASE_PROJECT_ID || config.vars.FIREBASE_PROJECT_ID === devProject ||
    web.projectId !== config.vars.FIREBASE_PROJECT_ID || !web.apiKey || !web.authDomain || !web.appId ||
    config.vars.CF_FREE_PLAN_CONFIRMED !== 'yes') throw new Error('Deployment configuration is incomplete or unsafe.');
console.log('Local deployment configuration validated. Confirm the account remains on Free in the dashboard.');
