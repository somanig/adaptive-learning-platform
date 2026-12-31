import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError, errorResponse, toErrorResponse } from '../errors';
import { optionalPositiveInt, optionalString, requireBoolean, requireEnum, requireNonEmptyString } from '../validation';

test('maps each error code to its status', () => {
  assert.equal(toErrorResponse(new AppError('bad_request', 'bad')).status, 400);
  assert.equal(toErrorResponse(new AppError('unauthorized', 'no')).status, 401);
  assert.equal(toErrorResponse(new AppError('forbidden', 'no')).status, 403);
  assert.equal(toErrorResponse(new AppError('not_found', 'no')).status, 404);
  assert.equal(toErrorResponse(new AppError('rate_limited', 'slow')).status, 429);
});

test('hides unknown errors behind a plain message', () => {
  const result = toErrorResponse(new Error('database password is xyz'));
  assert.equal(result.status, 500);
  assert.equal(result.body.error, 'internal');
  assert.ok(!result.body.message.includes('password'));
});

test('errorResponse returns json', async () => {
  const response = errorResponse(new AppError('not_found', 'No such session.'));
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('Content-Type'), 'application/json');
  assert.deepEqual(await response.json(), { error: 'not_found', message: 'No such session.' });
});

test('validation accepts good values', () => {
  assert.equal(requireNonEmptyString('  hi  ', 'name'), 'hi');
  assert.equal(optionalString('  ', 'note'), null);
  assert.equal(requireEnum('practice', ['practice', 'check'], 'kind'), 'practice');
  assert.equal(requireBoolean(false, 'on'), false);
  assert.equal(optionalPositiveInt('15', 'limit', 10, 50), 15);
  assert.equal(optionalPositiveInt(undefined, 'limit', 10, 50), 10);
  assert.equal(optionalPositiveInt(99, 'limit', 10, 50), 50);
});

test('validation refuses bad values', () => {
  assert.throws(() => requireNonEmptyString('', 'name'), AppError);
  assert.throws(() => requireEnum('exam', ['practice', 'check'], 'kind'), AppError);
  assert.throws(() => requireBoolean('true', 'on'), AppError);
  assert.throws(() => optionalPositiveInt(0, 'limit', 10, 50), AppError);
});
