import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactSearch, hasKhmer, normalizeSearchQuery } from '../../src/lib/search';

test('normalizeSearchQuery strips zero-width characters and collapses spaces', () => {
  assert.equal(normalizeSearchQuery('  ទឹក\u200Bដោះគោ   ស្រស់ '), 'ទឹកដោះគោ ស្រស់');
  assert.equal(normalizeSearchQuery('a\uFEFFb\u200Cc'), 'abc');
});

test('normalizeSearchQuery converts Khmer digits so barcodes and sizes match', () => {
  assert.equal(normalizeSearchQuery('៨៨៥០០១២៣'), '88500123');
  assert.equal(normalizeSearchQuery('កូកាកូឡា ៣៣០ml'), 'កូកាកូឡា 330ml');
});

test('hasKhmer detects Khmer letters only', () => {
  assert.equal(hasKhmer('coca cola'), false);
  assert.equal(hasKhmer('កូកាកូឡា'), true);
  assert.equal(hasKhmer('coca កូកា'), true);
});

test('compactSearch lets spaced and spaceless Khmer match', () => {
  assert.equal(compactSearch('ទឹក ដោះគោ'), compactSearch('ទឹកដោះគោ'));
});
