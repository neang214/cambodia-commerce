import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { badRequest, conflict, notFound } from '../lib/errors';
import { cursorArgs, idParam, newestFirst, pageResult, pageSchema, pageShape, parse } from '../lib/http';
import { point } from '../lib/geo';
import { activePromotionWhere, effectivePrice } from '../lib/money';
import { publicListingWhere } from '../lib/access';
import { prisma } from '../lib/prisma';
import { notify } from '../lib/notify';
import { logger } from '../lib/logger';
import { requireAuth } from '../middleware/auth';

export const alertsRouter = Router();

const priceInclude = () => ({
  exchangeRate: { select: { khrPerUsd: true } },
  promotionItems: { where: { promotion: activePromotionWhere() }, include: { promotion: true } },
});

function metres(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}

/**
 * Call after a price, stock or promotion change has been saved.
 * `restocked` means the listing just became available. Never throws.
 */
export async function evaluateListingAlerts(listingId: string, { restocked = false } = {}) {
  try {
    const listing = await prisma.branchListing.findFirst({
      where: { id: listingId, ...publicListingWhere },
      include: { ...priceInclude(), product: true, branch: true },
    });
    if (!listing || listing.stockStatus === 'OUT_OF_STOCK' || listing.stockStatus === 'PREORDER') return;
    const price = effectivePrice(
      listing,
      listing.promotionItems.map((i) => i.promotion),
    );
    const inStock = listing.stockStatus === 'IN_STOCK' || listing.stockStatus === 'LOW_STOCK';

    const alerts = await prisma.stockAlert.findMany({
      where: {
        status: 'ACTIVE',
        user: { status: 'ACTIVE' },
        OR: [{ listingId }, { listingId: null, productId: listing.productId }],
      },
      include: { savedLocation: true },
    });

    for (const a of alerts) {
      if (
        a.savedLocation &&
        a.maxDistanceM &&
        metres(a.savedLocation.latitude, a.savedLocation.longitude, listing.branch.latitude, listing.branch.longitude) > a.maxDistanceM
      )
        continue;

      const now = new Date();
      let claim: Prisma.StockAlertUpdateManyArgs | null = null;
      if (a.type === 'RESTOCK' && restocked && inStock) {
        claim = { where: { id: a.id, status: 'ACTIVE' }, data: { status: 'TRIGGERED', lastTriggeredAt: now } };
      } else if (a.type === 'TARGET_PRICE') {
        const met =
          a.targetCurrency === 'KHR'
            ? price.priceKhr <= (a.targetPriceKhr ?? 0)
            : !!a.targetPriceUsd && price.priceUsd.lte(a.targetPriceUsd);
        if (met) claim = { where: { id: a.id, status: 'ACTIVE' }, data: { status: 'TRIGGERED', lastTriggeredAt: now } };
      } else if (a.type === 'PRICE_DROP') {
        if (!a.baselineUsd) {
          await prisma.stockAlert.updateMany({ where: { id: a.id, baselineUsd: null }, data: { baselineUsd: price.priceUsd } });
        } else if (price.priceUsd.lt(a.baselineUsd)) {
          claim = {
            where: { id: a.id, status: 'ACTIVE', baselineUsd: a.baselineUsd },
            data: { baselineUsd: price.priceUsd, lastTriggeredAt: now },
          };
        }
      }
      // The conditional update makes sure two parallel checks send only one notice.
      if (!claim || !(await prisma.stockAlert.updateMany(claim)).count) continue;
      await notify([
        {
          userId: a.userId,
          type: a.type === 'RESTOCK' ? 'RESTOCK' : 'PRICE_DROP',
          title: a.type === 'RESTOCK' ? 'Back in stock' : 'Price alert',
          body: `${listing.product.nameEn} at ${listing.branch.name}: $${price.priceUsd.toFixed(2)} / ${price.priceKhr.toLocaleString('en-US')} KHR`,
          data: { listingId, productId: listing.productId, productSlug: listing.product.slug, branchId: listing.branchId, alertId: a.id },
          dedupeKey: `alert:${a.id}:${listingId}:${now.getTime()}`,
        },
      ]);
    }
  } catch (err) {
    logger.error({ err, listingId }, 'alert evaluation failed');
  }
}

async function bestPriceUsd(productId: string, listingId?: string, area?: { latitude: number; longitude: number; maxDistanceM: number }) {
  let ids: string[] | undefined;
  if (area && !listingId) {
    const origin = point(area.latitude, area.longitude);
    const hits = await prisma.$queryRaw<{ id: string }[]>`
      SELECT l.id FROM branch_listings l
      JOIN shop_branches s ON s.id = l."branchId"
      JOIN merchant_accounts a ON a.id = s."merchantId"
      JOIN products p ON p.id = l."productId"
      WHERE l."productId" = ${productId}::uuid AND l."isActive" AND l."stockStatus" <> 'OUT_OF_STOCK'
        AND p.status = 'ACTIVE' AND p."deletedAt" IS NULL
        AND s.status = 'ACTIVE' AND s."deletedAt" IS NULL
        AND a.status = 'ACTIVE' AND a."deletedAt" IS NULL
        AND ST_DWithin(s.location, ${origin}, ${area.maxDistanceM}::float8)
      ORDER BY l."priceUsd" ASC
      LIMIT 50`;
    ids = hits.map((h) => h.id);
    if (!ids.length) return null;
  }
  const rows = await prisma.branchListing.findMany({
    where: {
      ...publicListingWhere,
      productId,
      ...(listingId ? { id: listingId } : ids ? { id: { in: ids } } : {}),
      stockStatus: { not: 'OUT_OF_STOCK' },
    },
    include: { ...priceInclude(), branch: { select: { latitude: true, longitude: true } } },
    orderBy: { priceUsd: 'asc' },
    take: 50,
  });
  const inArea = area
    ? rows.filter((l) => metres(area.latitude, area.longitude, l.branch.latitude, l.branch.longitude) <= area.maxDistanceM)
    : rows;
  const prices = inArea.map(
    (l) =>
      effectivePrice(
        l,
        l.promotionItems.map((i) => i.promotion),
      ).priceUsd,
  );
  return prices.length ? Prisma.Decimal.min(...prices) : null;
}

alertsRouter.get('/me/alerts', requireAuth, async (req, res) => {
  const p = parse(pageSchema, req.query);
  const rows = await prisma.stockAlert.findMany({
    where: { userId: req.user!.id, status: { not: 'CANCELLED' } },
    include: {
      product: {
        select: {
          id: true,
          nameEn: true,
          nameKm: true,
          slug: true,
          media: { orderBy: [{ isPrimary: 'desc' }], take: 1, select: { media: { select: { url: true } } } },
        },
      },
    },
    orderBy: newestFirst,
    ...cursorArgs(p),
  });
  res.json(pageResult(rows, p.limit));
});

const amount = z.number().positive().max(2_000_000_000);

alertsRouter.post('/me/alerts', requireAuth, async (req, res) => {
  const body = parse(
    z.object({
      productId: z.uuid(),
      listingId: z.uuid().optional(),
      type: z.enum(['RESTOCK', 'TARGET_PRICE', 'PRICE_DROP']),
      targetCurrency: z.enum(['USD', 'KHR']).optional(),
      targetPrice: amount.optional(),
      savedLocationId: z.uuid().optional(),
      maxDistanceM: z.number().int().min(100).max(100_000).optional(),
    }),
    req.body,
  );
  const userId = req.user!.id;
  if (body.type === 'TARGET_PRICE' && (!body.targetCurrency || !body.targetPrice)) {
    throw badRequest('Send targetCurrency and targetPrice');
  }
  if (!!body.savedLocationId !== !!body.maxDistanceM) throw badRequest('Send savedLocationId together with maxDistanceM');
  const location = body.savedLocationId ? await prisma.savedLocation.findFirst({ where: { id: body.savedLocationId, userId } }) : null;
  if (body.savedLocationId && !location) {
    throw notFound('Location');
  }
  if (!(await prisma.product.findFirst({ where: { id: body.productId, status: 'ACTIVE', deletedAt: null } }))) {
    throw notFound('Product');
  }
  if (
    body.listingId &&
    !(await prisma.branchListing.findFirst({ where: { id: body.listingId, productId: body.productId, ...publicListingWhere } }))
  ) {
    throw notFound('Listing');
  }
  if ((await prisma.stockAlert.count({ where: { userId, status: 'ACTIVE' } })) >= 100) throw conflict('Alert limit reached');

  const isTarget = body.type === 'TARGET_PRICE';
  const area =
    location && body.maxDistanceM
      ? { latitude: location.latitude, longitude: location.longitude, maxDistanceM: body.maxDistanceM }
      : undefined;
  const data = {
    status: 'ACTIVE' as const,
    savedLocationId: body.savedLocationId ?? null,
    maxDistanceM: body.maxDistanceM ?? null,
    targetCurrency: isTarget ? body.targetCurrency : null,
    targetPriceUsd: isTarget && body.targetCurrency === 'USD' ? body.targetPrice : null,
    targetPriceKhr: isTarget && body.targetCurrency === 'KHR' ? Math.round(body.targetPrice!) : null,
    baselineUsd: body.type === 'PRICE_DROP' ? await bestPriceUsd(body.productId, body.listingId, area) : null,
  };
  const key = { userId, productId: body.productId, listingId: body.listingId ?? null, type: body.type };
  const existing = await prisma.stockAlert.findFirst({ where: key });
  const row = existing
    ? await prisma.stockAlert.update({ where: { id: existing.id }, data })
    : await prisma.stockAlert.create({ data: { ...key, ...data } });
  res.status(existing ? 200 : 201).json(row);
});

alertsRouter.patch('/me/alerts/:id', requireAuth, async (req, res) => {
  const id = idParam(req);
  const { status } = parse(z.object({ status: z.enum(['ACTIVE', 'PAUSED']) }), req.body);
  const { count } = await prisma.stockAlert.updateMany({
    where: { id, userId: req.user!.id, status: { not: 'CANCELLED' } },
    data: { status },
  });
  if (!count) throw notFound('Alert');
  res.status(204).end();
});

alertsRouter.delete('/me/alerts/:id', requireAuth, async (req, res) => {
  const { count } = await prisma.stockAlert.deleteMany({ where: { id: idParam(req), userId: req.user!.id } });
  if (!count) throw notFound('Alert');
  res.status(204).end();
});

// Notifications
alertsRouter.get('/me/notifications', requireAuth, async (req, res) => {
  const q = parse(z.object({ ...pageShape, unread: z.stringbool().optional() }), req.query);
  const userId = req.user!.id;
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where: { userId, ...(q.unread ? { readAt: null } : {}) }, orderBy: newestFirst, ...cursorArgs(q) }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  res.json({ ...pageResult(rows, q.limit), unreadCount });
});

alertsRouter.post('/me/notifications/read', requireAuth, async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.uuid()).max(100).optional() }), req.body);
  await prisma.notification.updateMany({
    where: { userId: req.user!.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() },
  });
  res.status(204).end();
});
