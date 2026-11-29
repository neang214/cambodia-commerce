import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCorsOrigin } from '../../src/config/env';

test('parseCorsOrigin supports exact origins and trims trailing slashes', () => {
  assert.equal(parseCorsOrigin('https://shop.example.com/'), 'https://shop.example.com');
  assert.equal(parseCorsOrigin('  http://localhost:5173/// '), 'http://localhost:5173');
});

test('parseCorsOrigin turns subdomain wildcards into anchored regexes', () => {
  const re = parseCorsOrigin('https://*.vercel.app');
  assert.ok(re instanceof RegExp);
  assert.equal(re.test('https://cambodia-commerce.vercel.app'), true);
  assert.equal(re.test('https://evil.com'), false);
  assert.equal(re.test('https://a.vercel.app/path'), false);
});

test('parseCorsOrigin rejects bare wildcard * and empty values', () => {
  assert.equal(parseCorsOrigin('*'), null);
  assert.equal(parseCorsOrigin('   '), null);
});
