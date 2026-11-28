import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma, type Promotion } from '@prisma/client';
import { effectivePrice, toDualPrice } from '../../src/lib/money';

const rate = new Prisma.Decimal(4100);
const promo = (p: Partial<Promotion>) => ({ id: 'p', percentOff: null, amountOffUsd: null, amountOffKhr: null, ...p }) as Promotion;

test('toDualPrice converts USD to KHR rounded to the nearest 100 riel', () => {
  const { priceUsd, priceKhr } = toDualPrice('USD', 1.25, rate);
  assert.equal(priceUsd.toString(), '1.25');
  assert.equal(priceKhr, 5100); // 5125 -> 5100
});

test('toDualPrice converts KHR to USD rounded to cents', () => {
  const { priceUsd, priceKhr } = toDualPrice('KHR', 10_000, rate);
  assert.equal(priceKhr, 10_000);
  assert.equal(priceUsd.toString(), '2.44');
});

test('toDualPrice never returns less than 100 riel or 1 cent', () => {
  assert.equal(toDualPrice('USD', 0.001, rate).priceKhr, 100);
  assert.equal(toDualPrice('KHR', 1, rate).priceUsd.toString(), '0.01');
});

test('toDualPrice rejects non-positive and out-of-range prices', () => {
  assert.throws(() => toDualPrice('USD', 0, rate), { code: 'BAD_PRICE' });
  assert.throws(() => toDualPrice('USD', -5, rate), { code: 'BAD_PRICE' });
  assert.throws(() => toDualPrice('USD', 1_000_000, rate), { code: 'BAD_PRICE' });
});

const listing = { originalCurrency: 'USD' as const, priceUsd: new Prisma.Decimal(10), priceKhr: 41_000, exchangeRate: { khrPerUsd: rate } };

test('effectivePrice picks the best discount', () => {
  const best = effectivePrice(listing, [
    promo({ id: 'a', type: 'PERCENTAGE', percentOff: new Prisma.Decimal(10) }),
    promo({ id: 'b', type: 'FIXED_USD', amountOffUsd: new Prisma.Decimal(2) }),
  ]);
  assert.equal(best.promotionId, 'b');
  assert.equal(best.priceUsd.toString(), '8');
});

test('effectivePrice ignores discounts that would make the price free', () => {
  const best = effectivePrice(listing, [promo({ type: 'FIXED_USD', amountOffUsd: new Prisma.Decimal(50) })]);
  assert.equal(best.promotionId, null);
  assert.equal(best.priceUsd.toString(), '10');
});

test('effectivePrice applies riel discounts to USD listings via the rate', () => {
  const best = effectivePrice(listing, [promo({ type: 'FIXED_KHR', amountOffKhr: 4100 })]);
  assert.equal(best.priceUsd.toString(), '9');
});
