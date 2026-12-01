import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc16, isValidKhqr } from '../../src/lib/khqr';

/** Builds a structurally valid EMV payload with a correct CRC (test data only, not a real account). */
function build(records: [string, string][]): string {
  const body = records.map(([t, v]) => `${t}${String(v.length).padStart(2, '0')}${v}`).join('') + '6304';
  return body + crc16(body).toString(16).toUpperCase().padStart(4, '0');
}
const base: [string, string][] = [
  ['00', '01'],
  ['01', '11'],
  ['29', '0014test@testbank'],
  ['52', '5999'],
  ['53', '116'],
  ['58', 'KH'],
  ['59', 'Test Shop'],
  ['60', 'Phnom Penh'],
];

test('crc16 matches the CCITT-FALSE check value', () => {
  assert.equal(crc16('123456789'), 0x29b1);
});

test('isValidKhqr accepts a well formed payload', () => {
  assert.equal(isValidKhqr(build(base)), true);
});

test('isValidKhqr rejects a payload changed after the CRC was made', () => {
  const good = build(base);
  assert.equal(isValidKhqr(good.replace('Test Shop', 'Test Shoq')), false);
});

test('isValidKhqr rejects wrong lengths, missing CRC and plain text', () => {
  const good = build(base);
  assert.equal(isValidKhqr(good.slice(0, -1)), false);
  assert.equal(isValidKhqr(good.replace('0002', '0003')), false);
  assert.equal(isValidKhqr('https://example.com/pay-me-here-please-now'), false);
  assert.equal(isValidKhqr(''), false);
});
