import { Router } from 'express';
import { z } from 'zod';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { idParam, newestFirst, parse } from '../lib/http';
import { assertMerchant, canUseBranch, type Membership } from '../lib/access';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { evaluateListingAlerts } from './alerts';

export const promotionsRouter = Router();

const money = z.number().positive().max(1_000_000).multipleOf(0.01);
const riel = z.number().int().positive().max(2_000_000_000);
const promotionSchema = z
  .object({
    title: z.string().trim().min(1).max(180),
    titleKm: z.string().max(180).nullable().optional(),
    description: z.string().max(2000).nullable().optional(),
    bannerUrl: z
      .url()
      .refine((u) => u.startsWith('https://'), 'bannerUrl must start with https://')
      .nullable()
      .optional(),
    type: z.enum(['PERCENTAGE', 'FIXED_USD', 'FIXED_KHR', 'BUNDLE']),
    percentOff: z.number().positive().max(100).multipleOf(0.01).optional(),
    amountOffUsd: money.optional(),
    amountOffKhr: riel.optional(),
    bundlePriceUsd: money.optional(),
    bundlePriceKhr: riel.optional(),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    items: z
      .array(
        z.object({
          listingId: z.uuid(),
          quantity: z.number().int().min(1).max(100).default(1),
          freeQuantity: z.number().int().min(0).max(100).default(0),
        }),
      )
      .min(1)
      .max(200),
  })
  .superRefine((p, ctx) => {
    const required = { PERCENTAGE: 'percentOff', FIXED_USD: 'amountOffUsd', FIXED_KHR: 'amountOffKhr' } as const;
    if (p.type !== 'BUNDLE' && p[required[p.type]] === undefined) {
      ctx.addIssue({ code: 'custom', path: [required[p.type]], message: 'Required for this type' });
    }
    if (new Date(p.endsAt) <= new Date(p.startsAt)) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Must be after startsAt' });
  });

/** Only the value that belongs to the promotion type is stored. */
function toData({ items: _items, ...p }: z.infer<typeof promotionSchema>) {
  const only = <T>(types: string[], v: T | undefined) => (types.includes(p.type) ? (v ?? null) : null);
  return {
    ...p,
    percentOff: only(['PERCENTAGE'], p.percentOff),
    amountOffUsd: only(['FIXED_USD'], p.amountOffUsd),
    amountOffKhr: only(['FIXED_KHR'], p.amountOffKhr),
    bundlePriceUsd: only(['BUNDLE'], p.bundlePriceUsd),
    bundlePriceKhr: only(['BUNDLE'], p.bundlePriceKhr),
    startsAt: new Date(p.startsAt),
    endsAt: new Date(p.endsAt),
  };
}

async function checkListings(m: Membership, listingIds: string[]) {
  const unique = [...new Set(listingIds)];
  if (unique.length !== listingIds.length) throw badRequest('A listing appears twice');
  const rows = await prisma.branchListing.findMany({ where: { id: { in: unique }, merchantId: m.merchantId }, select: { branchId: true } });
  if (rows.length !== unique.length) throw badRequest('Unknown listing');
  if (rows.some((r) => !canUseBranch(m, r.branchId))) throw forbidden('Some listings belong to a branch you cannot manage');
}

async function load(userId: string, id: string) {
  const promo = await prisma.promotion.findUnique({ where: { id }, include: { items: true } });
  if (!promo) throw notFound('Promotion');
  const m = await assertMerchant(userId, promo.merchantId, 'MANAGE_PROMOTIONS');
  if (promo.items.length)
    await checkListings(
      m,
      promo.items.map((i) => i.listingId),
    );
  return { promo, m };
}

promotionsRouter.get('/merchants/:id/promotions', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  await assertMerchant(req.user!.id, merchantId, 'MANAGE_PROMOTIONS');
  res.json({ data: await prisma.promotion.findMany({ where: { merchantId }, include: { items: true }, orderBy: newestFirst, take: 100 }) });
});

promotionsRouter.post('/merchants/:id/promotions', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  const m = await assertMerchant(req.user!.id, merchantId, 'MANAGE_PROMOTIONS');
  const body = parse(promotionSchema, req.body);
  await checkListings(
    m,
    body.items.map((i) => i.listingId),
  );
  const promo = await prisma.$transaction(async (tx) => {
    const row = await tx.promotion.create({ data: { ...toData(body), merchantId } });
    await tx.promotionItem.createMany({ data: body.items.map((i) => ({ ...i, promotionId: row.id, merchantId })) });
    return row;
  });
  res.status(201).json(promo);
});

/** Replaces a draft or paused promotion. */
promotionsRouter.put('/promotions/:id', requireAuth, async (req, res) => {
  const { promo, m } = await load(req.user!.id, idParam(req));
  if (!['DRAFT', 'PAUSED'].includes(promo.status)) throw conflict('Pause the promotion before editing it');
  const body = parse(promotionSchema, req.body);
  await checkListings(
    m,
    body.items.map((i) => i.listingId),
  );
  await prisma.$transaction([
    prisma.promotion.update({ where: { id: promo.id }, data: toData(body) }),
    prisma.promotionItem.deleteMany({ where: { promotionId: promo.id } }),
    prisma.promotionItem.createMany({ data: body.items.map((i) => ({ ...i, promotionId: promo.id, merchantId: promo.merchantId })) }),
  ]);
  res.status(204).end();
});

const transitions = {
  publish: ['DRAFT', 'PAUSED'],
  pause: ['SCHEDULED', 'ACTIVE'],
  cancel: ['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED'],
} as const;

promotionsRouter.post('/promotions/:id/:action', requireAuth, async (req, res) => {
  const action = parse(z.enum(['publish', 'pause', 'cancel']), req.params.action);
  const { promo } = await load(req.user!.id, idParam(req));
  if (!(transitions[action] as readonly string[]).includes(promo.status)) {
    throw conflict(`Cannot ${action} a ${promo.status.toLowerCase()} promotion`);
  }
  if (action === 'publish') {
    if (promo.endsAt <= new Date()) throw conflict('The end date has passed');
    if (!promo.items.length) throw conflict('Add at least one listing');
  }
  const status = action === 'pause' ? 'PAUSED' : action === 'cancel' ? 'CANCELLED' : promo.startsAt <= new Date() ? 'ACTIVE' : 'SCHEDULED';
  const row = await prisma.promotion.update({ where: { id: promo.id }, data: { status } });
  if (status === 'ACTIVE') for (const i of promo.items) await evaluateListingAlerts(i.listingId);
  res.json(row);
});
