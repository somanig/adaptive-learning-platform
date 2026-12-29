import assert from 'node:assert/strict';
import test from 'node:test';
import { verificationCodeFromLink } from '../cloudflare/web/verificationLink';

test('verification links are parsed locally and restricted to the configured Firebase domain', () => {
  const domain='pilot.firebaseapp.com';
  const link='https://'+domain+'/__/auth/action?mode=verifyEmail&oobCode=abcDEF_123-456&apiKey=';
  assert.equal(verificationCodeFromLink(link,domain),'abcDEF_123-456');
  assert.equal(verificationCodeFromLink('https://safelinks.example/?url='+encodeURIComponent(link),domain),'abcDEF_123-456');
  assert.equal(verificationCodeFromLink(link.replace('verifyEmail','resetPassword'),domain),null);
  assert.equal(verificationCodeFromLink(link.replace(domain,'evil.example'),domain),null);
  assert.equal(verificationCodeFromLink(link.replace('https:','http:'),domain),null);
  assert.equal(verificationCodeFromLink('not a link',domain),null);
});
