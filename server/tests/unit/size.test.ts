import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSize, pricePer100 } from '../../src/lib/size';

test('parseSize understands common volume and weight labels', () => {
  assert.deepEqual(parseSize('330 ml'), { kind: 'volume', base: 330 });
  assert.deepEqual(parseSize('1.5L'), { kind: 'volume', base: 1500 });
  assert.deepEqual(parseSize('1,5 l'), { kind: 'volume', base: 1500 });
  assert.deepEqual(parseSize('50 g'), { kind: 'weight', base: 50 });
  assert.deepEqual(parseSize('2 kg'), { kind: 'weight', base: 2000 });
  assert.deepEqual(parseSize('6 x 330 ml'), { kind: 'volume', base: 1980 });
});

test('parseSize returns null for labels it cannot compare', () => {
  assert.equal(parseSize(null), null);
  assert.equal(parseSize(''), null);
  assert.equal(parseSize('Large'), null);
  assert.equal(parseSize('12 pcs'), null);
  assert.equal(parseSize('0 ml'), null);
});

test('pricePer100 gives a fair price for different pack sizes', () => {
  const small = pricePer100(0.5, parseSize('500 ml'));
  const large = pricePer100(0.9, parseSize('1 L'));
  assert.equal(small?.per, '100 ml');
  assert.ok(small && large && large.amount < small.amount);
  assert.equal(pricePer100(1, null), null);
});
