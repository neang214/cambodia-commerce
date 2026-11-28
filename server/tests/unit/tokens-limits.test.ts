import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { hashOtp, newOtp, newRefreshToken, signAccess, signMedia, verifyAccess, verifyMedia } from '../../src/lib/tokens';
import { throttle, throttleLocal } from '../../src/middleware/limits';

test('access tokens round-trip and carry the session id', () => {
  const token = signAccess('user-1', 'session-1');
  assert.deepEqual(verifyAccess(token), { userId: 'user-1', sessionId: 'session-1' });
});

test('access tokens reject tampering, other audiences and other algorithms', () => {
  const token = signAccess('user-1', 'session-1');
  assert.throws(() => verifyAccess(token.slice(0, -2) + 'xx'), { status: 401 });
  assert.throws(() => verifyAccess(signMedia('m1')), { status: 401 }); // media token is not an access token
  const none = jwt.sign({ sid: 's' }, '', { algorithm: 'none', subject: 'u', audience: 'access' });
  assert.throws(() => verifyAccess(none), { status: 401 });
});

test('media links are bound to one media id', () => {
  const token = signMedia('m1');
  assert.doesNotThrow(() => verifyMedia(token, 'm1'));
  assert.throws(() => verifyMedia(token, 'm2'), { status: 401 });
});

test('OTPs are six digits and hashed per destination and purpose', () => {
  for (let i = 0; i < 50; i++) assert.match(newOtp(), /^\d{6}$/);
  const a = hashOtp('+85512345678', 'SIGN_IN', '123456');
  assert.equal(a, hashOtp('+85512345678', 'SIGN_IN', '123456'));
  assert.notEqual(a, hashOtp('+85512345678', 'SIGN_UP', '123456'));
  assert.notEqual(a, hashOtp('+85599999999', 'SIGN_IN', '123456'));
});

test('refresh tokens are long and unique', () => {
  const a = newRefreshToken();
  assert.ok(a.length >= 40);
  assert.notEqual(a, newRefreshToken());
});

test('throttleLocal allows up to the limit inside the window, then resets', () => {
  const key = `unit:${Math.random()}`;
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) throttleLocal(key, 3, 1000, t0 + i);
  assert.throws(() => throttleLocal(key, 3, 1000, t0 + 10), { status: 429 });
  assert.doesNotThrow(() => throttleLocal(key, 3, 1000, t0 + 1001));
});

test('throttle falls back to memory without Redis', async () => {
  const key = `unit:${Math.random()}`;
  await throttle(key, 1, 60_000);
  await assert.rejects(throttle(key, 1, 60_000), { status: 429 });
});
