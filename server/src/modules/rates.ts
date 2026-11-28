import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { parse } from '../lib/http';
import { currentRate } from '../lib/money';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/audit';
import { requireAdmin } from '../middleware/auth';

export const ratesRouter = Router();

ratesRouter.get('/exchange-rates/current', async (_req, res) => {
  res.json(await currentRate());
});

ratesRouter.get('/exchange-rates', async (req, res) => {
  const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(365).default(30) }), req.query);
  const data = await prisma.exchangeRate.findMany({
    where: { source: env.FX_SOURCE, effectiveFrom: { lte: new Date() } },
    orderBy: { effectiveFrom: 'desc' },
    take: limit,
  });
  res.json({ data });
});

/**
 * Re-derives the second currency of listings still using an older rate. The
 * merchant's own price never changes. Rounding matches lib/money.ts.
 */
export async function syncDerivedPrices(batch = 1000) {
  const rate = await currentRate();
  let total = 0;
  for (;;) {
    const changed = await prisma.$executeRaw`
      UPDATE branch_listings l SET
        "priceKhr" = CASE WHEN l."originalCurrency" = 'USD'
          THEN GREATEST(100, ROUND(l."priceUsd" * r."khrPerUsd" / 100) * 100)::int ELSE l."priceKhr" END,
        "priceUsd" = CASE WHEN l."originalCurrency" = 'KHR'
          THEN GREATEST(0.01, ROUND(l."priceKhr" / r."khrPerUsd", 2)) ELSE l."priceUsd" END,
        "exchangeRateId" = r.id, "priceSource" = 'FX_SYNC', "priceUpdatedById" = NULL, "updatedAt" = now()
      FROM exchange_rates r
      WHERE r.id = ${rate.id}::uuid AND l.id IN (
        SELECT id FROM branch_listings WHERE "exchangeRateId" <> ${rate.id}::uuid LIMIT ${batch}::int FOR UPDATE SKIP LOCKED)`;
    total += changed;
    if (changed < batch) return total;
  }
}

ratesRouter.post('/admin/exchange-rates', requireAdmin, async (req, res) => {
  const body = parse(
    z.object({
      khrPerUsd: z.number().min(3000).max(6000).multipleOf(0.01), // guards against typing mistakes
      effectiveFrom: z.iso.datetime({ offset: true }).optional(),
    }),
    req.body,
  );
  const rate = await prisma.exchangeRate.create({
    data: {
      khrPerUsd: body.khrPerUsd,
      source: env.FX_SOURCE,
      effectiveFrom: body.effectiveFrom ? new Date(body.effectiveFrom) : new Date(),
      createdById: req.user!.id,
    },
  });
  await audit(req, 'rate.create', 'ExchangeRate', rate.id, { after: { khrPerUsd: body.khrPerUsd } });
  const updatedListings = rate.effectiveFrom <= new Date() ? await syncDerivedPrices() : 0;
  res.status(201).json({ ...rate, updatedListings });
});
