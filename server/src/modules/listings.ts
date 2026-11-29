import { Router } from 'express';
import { z } from 'zod';
import type { BranchListing, StockStatus } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound, tooMany } from '../lib/errors';
import { cursorArgs, idParam, newestFirst, pageResult, pageShape, parse } from '../lib/http';
import { latSchema, lngSchema } from '../lib/geo';
import { activePromotionWhere, currentRate, effectivePrice, toDualPrice } from '../lib/money';
import { assertBranch, assertListing, publicBranchWhere, publicListingWhere } from '../lib/access';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { writeLimit } from '../middleware/limits';
import { evaluateListingAlerts } from './alerts';
import { sessionKey } from './products';

export const listingsRouter = Router();

const currency = z.enum(['USD', 'KHR']);
const price = z.number().positive().max(2_000_000_000);
const stockStatus = z.enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'PREORDER', 'UNKNOWN']);
const quantity = z.number().int().min(0).max(1_000_000);
const detailShape = {
  merchantSku: z.string().max(80).nullable().optional(),
  batchCode: z.string().max(60).nullable().optional(),
  expiryDate: z.iso
    .date()
    .transform((d) => new Date(d))
    .nullable()
    .optional(),
  batchNotes: z.string().max(500).nullable().optional(),
};
const available = (s: StockStatus) => s === 'IN_STOCK' || s === 'LOW_STOCK';

/** Deduplicates rapid repeat views per (listing, session) for 15 minutes to prevent write spam. */
const recentViews = new Map<string, number>();
const VIEW_DEDUPE_MS = 15 * 60_000;
function shouldLogView(listingId: string, viewerKey: string) {
  const now = Date.now();
  const k = `${listingId}:${viewerKey}`;
  const prev = recentViews.get(k);
  if (prev && now - prev < VIEW_DEDUPE_MS) return false;
  recentViews.set(k, now);
  if (recentViews.size > 20_000) {
    for (const [key, ts] of recentViews) if (now - ts >= VIEW_DEDUPE_MS) recentViews.delete(key);
  }
  return true;
}

/** Fields that are safe to show to anyone. */
const publicFields = (l: BranchListing) => ({
  id: l.id,
  branchId: l.branchId,
  productId: l.productId,
  originalCurrency: l.originalCurrency,
  priceUsd: l.priceUsd,
  priceKhr: l.priceKhr,
  priceUpdatedAt: l.priceUpdatedAt,
  stockStatus: l.stockStatus,
  stockUpdatedAt: l.stockUpdatedAt,
  expiryDate: l.expiryDate,
  batchNotes: l.batchNotes,
  verifiedVotes: l.verifiedVotes,
  disputedVotes: l.disputedVotes,
  lastVerifiedAt: l.lastVerifiedAt,
  isStale: Date.now() - l.priceUpdatedAt.getTime() > 30 * 86_400_000,
});

const listingInclude = () => ({
  exchangeRate: { select: { khrPerUsd: true } },
  promotionItems: { where: { promotion: activePromotionWhere() }, include: { promotion: true } },
  product: {
    select: {
      id: true,
      nameEn: true,
      nameKm: true,
      slug: true,
      sizeLabel: true,
      authenticityRisk: true,
      media: { orderBy: [{ isPrimary: 'desc' as const }], take: 1, select: { media: { select: { url: true } } } },
    },
  },
});

listingsRouter.get('/branches/:id/listings', async (req, res) => {
  const branchId = idParam(req);
  const q = parse(z.object({ ...pageShape, q: z.string().max(80).optional(), categoryId: z.uuid().optional() }), req.query);
  const category = q.categoryId ? await prisma.category.findUnique({ where: { id: q.categoryId } }) : null;
  if (q.categoryId && !category) throw notFound('Category');
  const rows = await prisma.branchListing.findMany({
    where: {
      branchId,
      isActive: true,
      branch: publicBranchWhere,
      product: {
        status: 'ACTIVE',
        deletedAt: null,
        ...(q.q ? { OR: [{ nameEn: { contains: q.q, mode: 'insensitive' as const } }, { nameKm: { contains: q.q } }] } : {}),
        ...(category ? { category: { OR: [{ id: category.id }, { path: { startsWith: `${category.path}/` } }] } } : {}),
      },
    },
    include: listingInclude(),
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  const page = pageResult(rows, q.limit);
  res.json({
    ...page,
    data: page.data.map((l) => {
      const best = effectivePrice(
        l,
        l.promotionItems.map((i) => i.promotion),
      );
      return {
        ...publicFields(l),
        product: l.product,
        finalPriceUsd: best.priceUsd,
        finalPriceKhr: best.priceKhr,
        promotionId: best.promotionId,
      };
    }),
  });
});

/** Merchant view, including switched-off listings and private fields. */
listingsRouter.get('/branches/:id/listings/manage', requireAuth, async (req, res) => {
  const { branch, membership } = await assertBranch(req.user!.id, idParam(req));
  if (!membership.permissions.some((p) => ['MANAGE_LISTINGS', 'UPDATE_PRICES', 'UPDATE_STOCK'].includes(p))) throw forbidden();
  const q = parse(z.object(pageShape), req.query);
  const rows = await prisma.branchListing.findMany({
    where: { branchId: branch.id },
    include: {
      product: {
        include: {
          media: { orderBy: [{ isPrimary: 'desc' }], take: 1, select: { media: { select: { url: true } } } },
        },
      },
    },
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  res.json(pageResult(rows, q.limit));
});

listingsRouter.get('/listings/:id', optionalAuth, async (req, res) => {
  const id = idParam(req);
  const q = parse(
    z.object({
      source: z.enum(['SEARCH', 'MAP', 'CATEGORY', 'BRANCH_PAGE', 'CHAT', 'SHARE', 'DIRECT']).default('DIRECT'),
      searchId: z.uuid().optional(),
      lat: latSchema.optional(),
      lng: lngSchema.optional(),
    }),
    req.query,
  );
  const l = await prisma.branchListing.findFirst({
    where: { id, ...publicListingWhere },
    include: {
      ...listingInclude(),
      branch: {
        select: {
          id: true,
          name: true,
          nameKm: true,
          slug: true,
          latitude: true,
          longitude: true,
          addressLine: true,
          phone: true,
          telegramHandle: true,
          ratingAvg: true,
          ratingCount: true,
          verificationTier: true,
        },
      },
      verifications: {
        where: { type: 'PRODUCT_AUTHENTICITY', status: 'APPROVED', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!l) throw notFound('Listing');
  const best = effectivePrice(
    l,
    l.promotionItems.map((i) => i.promotion),
  );
  const viewer = req.user?.id ?? sessionKey(req);
  if (shouldLogView(id, viewer)) {
    try {
      const search = q.searchId ? await prisma.searchLog.findUnique({ where: { id: q.searchId }, select: { id: true } }) : null;
      await prisma.listingView.create({
        data: {
          listingId: id,
          userId: req.user?.id,
          sessionId: sessionKey(req),
          searchLogId: search?.id,
          source: q.source,
          latitude: q.lat === undefined ? undefined : Number(q.lat.toFixed(3)),
          longitude: q.lng === undefined ? undefined : Number(q.lng.toFixed(3)),
        },
      });
    } catch (err) {
      logger.warn({ err }, 'view log failed');
    }
  }
  res.json({
    ...publicFields(l),
    product: l.product,
    branch: l.branch,
    finalPriceUsd: best.priceUsd,
    finalPriceKhr: best.priceKhr,
    promotions: l.promotionItems.map((i) => ({ ...i.promotion, quantity: i.quantity, freeQuantity: i.freeQuantity })),
    authenticityVerified: l.verifications.length > 0,
  });
});

listingsRouter.get('/listings/:id/price-history', async (req, res) => {
  const listingId = idParam(req);
  const { days } = parse(z.object({ days: z.coerce.number().int().min(1).max(730).default(90) }), req.query);
  if (!(await prisma.branchListing.findFirst({ where: { id: listingId, ...publicListingWhere }, select: { id: true } }))) {
    throw notFound('Listing');
  }
  const since = new Date(Date.now() - days * 86_400_000);
  const fields = { originalCurrency: true, priceUsd: true, priceKhr: true, source: true, recordedAt: true };
  const [before, data] = await Promise.all([
    // The price in force when the period began.
    prisma.priceSnapshot.findFirst({ where: { listingId, recordedAt: { lt: since } }, orderBy: { recordedAt: 'desc' }, select: fields }),
    prisma.priceSnapshot.findMany({
      where: { listingId, recordedAt: { gte: since } },
      orderBy: { recordedAt: 'desc' },
      take: 1000,
      select: fields,
    }),
  ]);
  data.reverse();
  res.json({ data: before ? [before, ...data] : data });
});

listingsRouter.post('/branches/:id/listings', requireAuth, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'MANAGE_LISTINGS');
  const body = parse(
    z.object({
      productId: z.uuid(),
      currency,
      price,
      stockStatus: stockStatus.default('IN_STOCK'),
      stockQuantity: quantity.optional(),
      ...detailShape,
    }),
    req.body,
  );
  const product = await prisma.product.findFirst({
    where: { id: body.productId, deletedAt: null, status: { in: ['ACTIVE', 'PENDING_REVIEW'] } },
  });
  if (!product) throw notFound('Product');
  if (await prisma.branchListing.findUnique({ where: { branchId_productId: { branchId: branch.id, productId: product.id } } })) {
    throw conflict('This branch already lists the product. Update or reactivate that listing');
  }
  const rate = await currentRate();
  const { currency: originalCurrency, price: amount, ...rest } = body;
  const listing = await prisma.branchListing.create({
    data: {
      ...rest,
      stockStatus: body.stockQuantity === 0 ? 'OUT_OF_STOCK' : body.stockStatus,
      branchId: branch.id,
      merchantId: branch.merchantId,
      exchangeRateId: rate.id,
      originalCurrency,
      ...toDualPrice(originalCurrency, amount, rate.khrPerUsd),
      priceUpdatedById: req.user!.id,
    },
  });
  await evaluateListingAlerts(listing.id, { restocked: available(listing.stockStatus) });
  res.status(201).json(listing);
});

listingsRouter.patch('/listings/:id/price', requireAuth, async (req, res) => {
  const listing = await assertListing(req.user!.id, idParam(req), 'UPDATE_PRICES');
  const body = parse(z.object({ currency, price }), req.body);
  const rate = await currentRate();
  const next = toDualPrice(body.currency, body.price, rate.khrPerUsd);
  const unchanged =
    body.currency === listing.originalCurrency &&
    (body.currency === 'USD' ? next.priceUsd.eq(listing.priceUsd) : next.priceKhr === listing.priceKhr);
  if (unchanged) throw conflict('The price is the same. Use confirm-price instead');
  const row = await prisma.branchListing.update({
    where: { id: listing.id },
    data: {
      originalCurrency: body.currency,
      ...next,
      exchangeRateId: rate.id,
      priceSource: 'MERCHANT',
      priceUpdatedById: req.user!.id,
      priceUpdatedAt: new Date(),
    },
  });
  await evaluateListingAlerts(row.id);
  res.json(row);
});

/** "This price is still correct": refreshes the date, at most twice a day. */
listingsRouter.post('/listings/:id/confirm-price', requireAuth, async (req, res) => {
  const listing = await assertListing(req.user!.id, idParam(req), 'UPDATE_PRICES');
  const { count } = await prisma.branchListing.updateMany({
    where: { id: listing.id, priceUpdatedAt: { lt: new Date(Date.now() - 12 * 3600_000) } },
    data: { priceUpdatedAt: new Date(), priceUpdatedById: req.user!.id, verifiedVotes: 0, disputedVotes: 0, lastVerifiedAt: null },
  });
  if (!count) throw tooMany('This price was updated less than 12 hours ago');
  res.json(await prisma.branchListing.findUnique({ where: { id: listing.id } }));
});

listingsRouter.post('/branches/:id/listings/bulk-prices', requireAuth, writeLimit, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'UPDATE_PRICES');
  const { items } = parse(
    z.object({
      items: z
        .array(z.object({ listingId: z.uuid(), currency, price }))
        .min(1)
        .max(200),
    }),
    req.body,
  );
  const ids = new Set(items.map((i) => i.listingId));
  if (ids.size !== items.length) throw badRequest('A listing appears twice');
  if ((await prisma.branchListing.count({ where: { id: { in: [...ids] }, branchId: branch.id } })) !== ids.size) {
    throw badRequest('All listings must belong to this branch');
  }
  const rate = await currentRate();
  await prisma.$transaction(
    items.map((i) =>
      prisma.branchListing.update({
        where: { id: i.listingId },
        data: {
          originalCurrency: i.currency,
          ...toDualPrice(i.currency, i.price, rate.khrPerUsd),
          exchangeRateId: rate.id,
          priceSource: 'BULK_IMPORT',
          priceUpdatedById: req.user!.id,
          priceUpdatedAt: new Date(),
        },
      }),
    ),
  );
  // Evaluate alerts in parallel chunks of 10 so large bulk imports don't stall sequentially.
  for (let i = 0; i < items.length; i += 10) {
    await Promise.allSettled(items.slice(i, i + 10).map((item) => evaluateListingAlerts(item.listingId)));
  }
  res.json({ updated: items.length });
});

listingsRouter.patch('/listings/:id/stock', requireAuth, async (req, res) => {
  const listing = await assertListing(req.user!.id, idParam(req), 'UPDATE_STOCK');
  const body = parse(z.object({ stockStatus, stockQuantity: quantity.nullable().optional() }), req.body);
  const next = body.stockQuantity === 0 ? 'OUT_OF_STOCK' : body.stockStatus;
  const row = await prisma.branchListing.update({
    where: { id: listing.id },
    data: { stockStatus: next, stockQuantity: body.stockQuantity, stockUpdatedAt: new Date() },
  });
  const restocked = available(next) && ['OUT_OF_STOCK', 'PREORDER'].includes(listing.stockStatus);
  await evaluateListingAlerts(row.id, { restocked });
  res.json(row);
});

/** True while a moderator has switched the listing off. */
export async function isListingHeld(listingId: string) {
  const last = await prisma.auditLog.findFirst({
    where: { entityType: 'BranchListing', entityId: listingId, action: { in: ['listing.deactivate', 'listing.restore'] } },
    orderBy: newestFirst,
  });
  return last?.action === 'listing.deactivate';
}

listingsRouter.patch('/listings/:id', requireAuth, async (req, res) => {
  const listing = await assertListing(req.user!.id, idParam(req), 'MANAGE_LISTINGS');
  const body = parse(z.object({ ...detailShape, isActive: z.boolean().optional() }), req.body);
  if (body.isActive && (await isListingHeld(listing.id))) throw forbidden('A moderator switched this listing off');
  res.json(await prisma.branchListing.update({ where: { id: listing.id }, data: body }));
});
