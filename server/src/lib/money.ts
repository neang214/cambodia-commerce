import { Prisma, type Currency, type Promotion } from '@prisma/client';
import { env } from '../config/env';
import { AppError } from './errors';
import { prisma, type Db } from './prisma';

const D = Prisma.Decimal;
type Dec = Prisma.Decimal;
const MAX_USD = new D('99999999.99');
const MAX_KHR = 2_000_000_000;

export async function currentRate(db: Db = prisma) {
  const rate = await db.exchangeRate.findFirst({
    where: { source: env.FX_SOURCE, effectiveFrom: { lte: new Date() } },
    orderBy: { effectiveFrom: 'desc' },
  });
  if (!rate) throw new AppError(503, 'NO_EXCHANGE_RATE', 'Exchange rate is not configured');
  return rate;
}

/** Riel is rounded to the nearest 100, the smallest note in everyday use. */
const roundKhr = (v: Dec) => Math.max(100, v.div(100).toDecimalPlaces(0, D.ROUND_HALF_UP).mul(100).toNumber());
const roundUsd = (v: Dec) => D.max(v.toDecimalPlaces(2, D.ROUND_HALF_UP), new D('0.01'));

export function toDualPrice(currency: Currency, amount: number | string | Dec, khrPerUsd: Dec) {
  const value = new D(amount);
  if (value.lte(0)) throw new AppError(400, 'BAD_PRICE', 'Price must be positive');
  const priceUsd = currency === 'USD' ? roundUsd(value) : roundUsd(value.div(khrPerUsd));
  const priceKhr =
    currency === 'KHR' ? value.toDecimalPlaces(0).toNumber() : roundKhr(value.mul(khrPerUsd));
  if (priceUsd.gt(MAX_USD) || priceKhr > MAX_KHR || priceKhr < 1) {
    throw new AppError(400, 'BAD_PRICE', 'Price is out of range');
  }
  return { priceUsd, priceKhr };
}

type Priced = {
  originalCurrency: Currency;
  priceUsd: Dec;
  priceKhr: number;
  exchangeRate: { khrPerUsd: Dec };
};

/** Best unit price after active percentage or fixed discounts. Bundles are reported separately. */
export function effectivePrice(listing: Priced, promotions: Promotion[]) {
  let best = { priceUsd: listing.priceUsd, priceKhr: listing.priceKhr, promotionId: null as string | null };
  const rate = listing.exchangeRate.khrPerUsd;
  const inUsd = listing.originalCurrency === 'USD';
  const original = inUsd ? listing.priceUsd : new D(listing.priceKhr);

  for (const p of promotions) {
    let next: Dec | null = null;
    if (p.type === 'PERCENTAGE' && p.percentOff) next = original.mul(new D(100).sub(p.percentOff)).div(100);
    if (p.type === 'FIXED_USD' && p.amountOffUsd) {
      next = original.sub(inUsd ? p.amountOffUsd : p.amountOffUsd.mul(rate));
    }
    if (p.type === 'FIXED_KHR' && p.amountOffKhr) {
      next = original.sub(inUsd ? new D(p.amountOffKhr).div(rate) : p.amountOffKhr);
    }
    if (!next || next.lte(0)) continue; // never show a free or negative price
    const dual = toDualPrice(listing.originalCurrency, next, rate);
    const better = inUsd ? dual.priceUsd.lt(best.priceUsd) : dual.priceKhr < best.priceKhr;
    if (better) best = { ...dual, promotionId: p.id };
  }
  return best;
}

export const activePromotionWhere = (now = new Date()) => ({
  status: { in: ['ACTIVE' as const, 'SCHEDULED' as const] },
  startsAt: { lte: now },
  endsAt: { gt: now },
});
