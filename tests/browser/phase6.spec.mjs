import { test, expect } from '@playwright/test';

const PILOT_URL = 'http://127.0.0.1:4180';
const SYNTHETIC_EMAIL = 'synthetic.student@example.test';
const SYNTHETIC_PASSWORD = 'synthetic-password-123';

function base64Url(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function syntheticToken(userId = 'synthetic-student') {
  const now = Math.floor(Date.now() / 1000);
  return [
    base64Url({ alg: 'RS256', typ: 'JWT', kid: 'synthetic' }),
    base64Url({
      sub: userId,
      user_id: userId,
      email: SYNTHETIC_EMAIL,
      email_verified: true,
      iat: now,
      auth_time: now,
      exp: now + 3600,
      aud: 'synthetic-project',
      iss: 'https://securetoken.google.com/synthetic-project',
      firebase: { sign_in_provider: 'password', identities: { email: [SYNTHETIC_EMAIL] } },
    }),
    'synthetic',
  ].join('.');
}

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
};

async function installSyntheticFirebase(page, userId = 'synthetic-student') {
  const token = syntheticToken(userId);
  const user = { localId: userId, email: SYNTHETIC_EMAIL, emailVerified: true, displayName: 'Synthetic Student' };
  const signIn = {
    kind: 'identitytoolkit#VerifyPasswordResponse',
    ...user,
    idToken: token,
    registered: true,
    refreshToken: 'synthetic-refresh-token',
    expiresIn: '3600',
  };
  await page.route('https://identitytoolkit.googleapis.com/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders, body: '' });
      return;
    }
    const url = request.url();
    const body = url.includes('accounts:lookup') ? { users: [user] } : signIn;
    await route.fulfill({ status: 200, headers: { ...corsHeaders, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  });
  await page.route('https://securetoken.googleapis.com/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders, body: '' });
      return;
    }
    await route.fulfill({
      status: 200,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ access_token: token, id_token: token, refresh_token: 'synthetic-refresh-token', expires_in: '3600', token_type: 'Bearer', user_id: 'synthetic-student', project_id: 'synthetic-project' }),
    });
  });
}

async function preparePilot(page, userId = 'synthetic-student') {
  await installSyntheticFirebase(page, userId);
  await page.goto(PILOT_URL + '/');
}

async function fillEmailSignIn(page) {
  await page.getByText('Use email and password').click();
  await page.getByLabel('Email').fill(SYNTHETIC_EMAIL);
  await page.getByLabel('Password').fill(SYNTHETIC_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Signed in as student')).toBeVisible();
}

async function signIn(page) {
  await preparePilot(page);
  await fillEmailSignIn(page);
}

async function assertAccessibleScreen(page, name) {
  const issues = await page.evaluate(() => {
    const problems = [];
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
    };
    const accessibleName = (element) => {
      const ariaLabel = element.getAttribute('aria-label')?.trim();
      if (ariaLabel) return ariaLabel;
      const labelledBy = element.getAttribute('aria-labelledby');
      if (labelledBy) {
        const text = labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
        if (text) return text;
      }
      if (element.labels && element.labels.length) {
        const text = [...element.labels].map((label) => label.textContent ?? '').join(' ').trim();
        if (text) return text;
      }
      return (element.textContent ?? '').trim() || element.getAttribute('title')?.trim() || '';
    };

    let previousLevel = 0;
    for (const heading of [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible)) {
      const level = Number(heading.tagName.slice(1));
      if (previousLevel === 0 && level !== 1) problems.push(`heading starts at h${level}`);
      if (previousLevel > 0 && level > previousLevel + 1) problems.push(`heading skips from h${previousLevel} to h${level}`);
      previousLevel = level;
    }

    const controls = [...document.querySelectorAll('a[href],button,input:not([type="hidden"]),select,textarea,summary')].filter(visible);
    for (const control of controls) {
      if (!accessibleName(control)) problems.push(`${control.tagName.toLowerCase()} has no accessible name`);
    }

    const parseColor = (value) => {
      const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!match) return null;
      return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: match[4] === undefined ? 1 : Number(match[4]) };
    };
    const luminance = ({ r, g, b }) => {
      const channel = (value) => {
        const scaled = value / 255;
        return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const backgroundOf = (element) => {
      let node = element;
      while (node) {
        const color = parseColor(getComputedStyle(node).backgroundColor);
        if (color && color.a > 0.5) return color;
        node = node.parentElement;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    const contrast = (first, second) => {
      const one = luminance(first), two = luminance(second);
      return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
    };
    const textElements = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,label,button,summary,li')].filter(visible);
    for (const element of textElements) {
      if (element.disabled || element.getAttribute('aria-disabled') === 'true') continue;
      const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent ?? '').join('').trim();
      if (!text) continue;
      const style = getComputedStyle(element);
      const foreground = parseColor(style.color);
      if (!foreground) continue;
      const background = backgroundOf(element);
      const ratio = contrast(foreground, background);
      const size = parseFloat(style.fontSize);
      const weight = Number(style.fontWeight) || 400;
      const largeText = size >= 24 || (size >= 18.66 && weight >= 700);
      const minimum = largeText ? 3 : 4.5;
      if (ratio < minimum - 0.01) problems.push(`low contrast ${ratio.toFixed(2)} on ${element.tagName.toLowerCase()} "${text.slice(0, 30)}"`);
    }
    return problems;
  });
  expect(issues, `${name} accessibility issues`).toEqual([]);
}

async function assertVisibleKeyboardFocus(page, name) {
  const states = [];
  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press('Tab');
    states.push(await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return { focused: false };
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        focused: true,
        tag: element.tagName.toLowerCase(),
        visible: rect.width > 0 && rect.height > 0,
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
        boxShadow: style.boxShadow,
      };
    }));
  }
  const focused = states.filter((state) => state.focused);
  expect(focused.length, `${name} should expose keyboard focus targets`).toBeGreaterThan(0);
  for (const state of focused) {
    expect(state.visible, `${name} focused ${state.tag} should be visible`).toBe(true);
    const hasIndicator = (state.outlineStyle !== 'none' && state.outlineWidth > 0) || (state.boxShadow && state.boxShadow !== 'none');
    expect(hasIndicator, `${name} focused ${state.tag} should show a focus indicator`).toBe(true);
  }
}

test.describe('Cloudflare pilot learner screens', () => {
  test('synthetic learner signs in, opens a topic, answers a question and sees feedback', async ({ page }) => {
    await signIn(page);

    const topicSelect = page.getByLabel('Topic');
    await expect(topicSelect).toHaveValue('synthetic-topic');
    await topicSelect.selectOption('synthetic-topic');
    await expect(topicSelect.locator('option:checked')).toContainText('Synthetic fractions');
    await expect(page.getByText('A synthetic topic for browser testing.')).toBeVisible();

    await page.getByRole('button', { name: 'Start questions', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Question', exact: true })).toBeVisible();
    await expect(page.getByText('What is the synthetic answer?', { exact: true })).toBeVisible();

    await page.getByLabel('Your answer').fill('42');
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.getByRole('status')).toContainText(/correct/i);
  });

  test('main learner screens pass automated accessibility checks', async ({ page }) => {
    await preparePilot(page, 'synthetic-accessibility-student');
    await assertAccessibleScreen(page, 'sign-in screen');

    await page.getByText('Use email and password').click();
    await assertAccessibleScreen(page, 'email sign-in screen');
    await assertVisibleKeyboardFocus(page, 'email sign-in screen');

    await page.getByLabel('Email').fill(SYNTHETIC_EMAIL);
    await page.getByLabel('Password').fill(SYNTHETIC_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByText('Signed in as student')).toBeVisible();
    await assertAccessibleScreen(page, 'topic screen');

    await page.getByRole('button', { name: 'Start questions', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Question', exact: true })).toBeVisible();
    await assertAccessibleScreen(page, 'question screen');
    await assertVisibleKeyboardFocus(page, 'question screen');

    await page.getByLabel('Your answer').fill('42');
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.getByRole('status')).toContainText(/correct/i);
    await assertAccessibleScreen(page, 'feedback screen');
  });
});
