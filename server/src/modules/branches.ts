import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { idParam, newestFirst, parse, phoneSchema, uniqueSlug } from '../lib/http';
import { isOpenAt, latSchema, likePattern, lngSchema, point } from '../lib/geo';
import { assertBranch, assertMerchant, canUseBranch, getMembership, publicBranchWhere } from '../lib/access';
import { isValidKhqr } from '../lib/khqr';
import { activePromotionWhere } from '../lib/money';
import { prisma } from '../lib/prisma';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { writeLimit } from '../middleware/limits';
import { ownMedia } from './media';

export const branchesRouter = Router();

const visibleSql = Prisma.sql`s.status = 'ACTIVE' AND s."deletedAt" IS NULL AND a.status = 'ACTIVE' AND a."deletedAt" IS NULL`;

const hoursInclude = () => ({
  hours: { orderBy: [{ dayOfWeek: 'asc' as const }, { openMinute: 'asc' as const }] },
  // Yesterday is needed for shifts that run past midnight.
  specialHours: { where: { date: { gte: new Date(Date.now() - 2 * 86_400_000) } }, orderBy: { date: 'asc' as const } },
});

branchesRouter.get('/branches/nearby', async (req, res) => {
  const f = parse(
    z.object({
      lat: latSchema,
      lng: lngSchema,
      radiusM: z.coerce.number().int().min(100).max(50_000).default(3000),
      q: z.string().trim().max(80).optional(),
      categoryId: z.uuid().optional(),
      delivery: z.stringbool().optional(),
      pickup: z.stringbool().optional(),
      openNow: z.stringbool().optional(),
      page: z.coerce.number().int().min(1).max(50).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(30),
    }),
    req.query,
  );
  const origin = point(f.lat, f.lng);
  const where = [visibleSql, Prisma.sql`ST_DWithin(s.location, ${origin}, ${f.radiusM}::float8)`];
  if (f.q) where.push(Prisma.sql`(s.name ILIKE ${likePattern(f.q)} OR s."nameKm" ILIKE ${likePattern(f.q)})`);
  if (f.delivery) where.push(Prisma.sql`s."deliveryEnabled"`);
  if (f.pickup) where.push(Prisma.sql`s."pickupEnabled"`);
  if (f.categoryId) {
    where.push(Prisma.sql`EXISTS (
      SELECT 1 FROM branch_listings l JOIN products p ON p.id = l."productId"
      JOIN categories c ON c.id = p."categoryId" JOIN categories root ON root.id = ${f.categoryId}::uuid
      WHERE l."branchId" = s.id AND l."isActive" AND p.status = 'ACTIVE' AND p."deletedAt" IS NULL
        AND (c.id = root.id OR starts_with(c.path, root.path || '/')))`);
  }
  // "Open now" is filtered in code, so take up to 500 of the nearest first.
  const offset = (f.page - 1) * f.limit;
  const hits = await prisma.$queryRaw<{ id: string; distanceM: number }[]>`
    SELECT s.id, ST_Distance(s.location, ${origin}) AS "distanceM"
    FROM shop_branches s JOIN merchant_accounts a ON a.id = s."merchantId"
    WHERE ${Prisma.join(where, ' AND ')}
    ORDER BY "distanceM", s.id
    LIMIT ${f.openNow ? 500 : f.limit + 1}::int OFFSET ${f.openNow ? 0 : offset}::int`;
  const rows = await prisma.shopBranch.findMany({ where: { id: { in: hits.map((h) => h.id) } }, include: hoursInclude() });
  const byId = new Map(rows.map((r) => [r.id, r]));
  let data = hits.flatMap((h) => {
    const row = byId.get(h.id);
    if (!row) return [];
    const { hours, specialHours, ...branch } = row;
    return [{ ...branch, distanceM: Math.round(h.distanceM), isOpenNow: isOpenAt(hours, specialHours) }];
  });
  if (f.openNow) data = data.filter((b) => b.isOpenNow).slice(offset, offset + f.limit + 1);
  res.json({ data: data.slice(0, f.limit), page: f.page, hasMore: data.length > f.limit });
});

/** Lightweight pins for the visible map area. */
branchesRouter.get('/branches/map', async (req, res) => {
  const b = parse(z.object({ minLat: latSchema, minLng: lngSchema, maxLat: latSchema, maxLng: lngSchema }), req.query);
  if (b.minLat >= b.maxLat || b.minLng >= b.maxLng) throw badRequest('Invalid map bounds');
  if (b.maxLat - b.minLat > 5 || b.maxLng - b.minLng > 5) throw badRequest('Zoom in to see shops');
  const data = await prisma.$queryRaw`
    SELECT s.id, s.name, s."nameKm", s.slug, s.latitude, s.longitude, s."ratingAvg", s."ratingCount",
           s."verificationTier"::text AS "verificationTier"
    FROM shop_branches s JOIN merchant_accounts a ON a.id = s."merchantId"
    WHERE ${visibleSql}
      AND s.location && ST_MakeEnvelope(${b.minLng}::float8, ${b.minLat}::float8, ${b.maxLng}::float8, ${b.maxLat}::float8, 4326)::geography
      AND s.latitude BETWEEN ${b.minLat}::float8 AND ${b.maxLat}::float8
      AND s.longitude BETWEEN ${b.minLng}::float8 AND ${b.maxLng}::float8
    ORDER BY s."ratingCount" DESC, s.id
    LIMIT 500`;
  res.json({ data });
});

branchesRouter.get('/branches/:idOrSlug', optionalAuth, async (req, res) => {
  const key = String(req.params.idOrSlug);
  const match = z.uuid().safeParse(key).success ? { id: key } : { slug: key };
  const include = {
    ...hoursInclude(),
    media: { orderBy: [{ isCover: 'desc' as const }, { sortOrder: 'asc' as const }], include: { media: { select: { url: true } } } },
    merchant: { select: { id: true, businessName: true, businessNameKm: true, logoUrl: true, verificationTier: true } },
    province: true,
    district: true,
    commune: true,
  };
  let branch = await prisma.shopBranch.findFirst({ where: { ...match, ...publicBranchWhere }, include });
  if (!branch && req.user) {
    // Team members can preview drafts and closed branches.
    const own = await prisma.shopBranch.findFirst({ where: { ...match, deletedAt: null }, include });
    const m = own && (await getMembership(req.user.id, own.merchantId));
    if (own && m && canUseBranch(m, own.id)) branch = own;
  }
  if (!branch) throw notFound('Branch');
  res.json({
    ...branch,
    isOpenNow: isOpenAt(branch.hours, branch.specialHours),
    telegramUrl: branch.telegramHandle ? `https://t.me/${branch.telegramHandle}` : null,
  });
});

branchesRouter.get('/branches/:id/promotions', async (req, res) => {
  const branchId = idParam(req);
  const items = { where: { listing: { branchId, isActive: true } } };
  const data = await prisma.promotion.findMany({
    where: {
      ...activePromotionWhere(),
      merchant: { status: 'ACTIVE' },
      items: { some: { listing: { branchId, isActive: true, branch: publicBranchWhere } } },
    },
    include: { items: { ...items, include: { listing: { select: { id: true, productId: true, priceUsd: true, priceKhr: true } } } } },
  });
  res.json({ data });
});

const branchShape = {
  name: z.string().trim().min(1).max(180),
  nameKm: z.string().trim().max(180).nullable().optional(),
  description: z.string().max(3000).nullable().optional(),
  phone: phoneSchema.nullable().optional(),
  telegramHandle: z
    .string()
    .transform((s) => s.replace(/^@/, ''))
    .pipe(z.string().regex(/^[A-Za-z][A-Za-z0-9_]{4,31}$/))
    .nullable()
    .optional(),
  khqrPayload: z
    .string()
    .trim()
    .refine(isValidKhqr, 'Not a valid KHQR code. Copy the full QR text from your banking app.')
    .nullable()
    .optional(),
  provinceId: z.uuid(),
  districtId: z.uuid(),
  communeId: z.uuid().nullable().optional(),
  addressLine: z.string().trim().min(1).max(400),
  addressLineKm: z.string().max(400).nullable().optional(),
  landmarkNotes: z.string().max(500).nullable().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  deliveryEnabled: z.boolean().optional(),
  pickupEnabled: z.boolean().optional(),
  deliveryRadiusM: z.number().int().min(0).max(100_000).nullable().optional(),
  deliveryFeeUsd: z.number().min(0).max(1000).multipleOf(0.01).nullable().optional(),
  deliveryFeeKhr: z.number().int().min(0).max(4_000_000).nullable().optional(),
};

branchesRouter.get('/merchants/:id/branches', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  const m = await assertMerchant(req.user!.id, merchantId);
  const scope = m.isOwner || m.allBranches ? {} : { id: { in: m.branchIds } };
  res.json({ data: await prisma.shopBranch.findMany({ where: { merchantId, deletedAt: null, ...scope }, orderBy: newestFirst }) });
});

branchesRouter.post('/merchants/:id/branches', requireAuth, writeLimit, async (req, res) => {
  const merchantId = idParam(req);
  const m = await assertMerchant(req.user!.id, merchantId, 'MANAGE_BRANCH');
  if (!m.isOwner && !m.allBranches) throw forbidden('Only staff with access to all branches can add one');
  const body = parse(z.object(branchShape), req.body);
  const branch = await prisma.shopBranch.create({ data: { ...body, merchantId, slug: uniqueSlug(body.name) } });
  res.status(201).json(branch);
});

branchesRouter.patch('/branches/:id', requireAuth, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'MANAGE_BRANCH');
  const body = parse(
    z
      .object(branchShape)
      .partial()
      .extend({ status: z.enum(['DRAFT', 'ACTIVE', 'TEMPORARILY_CLOSED', 'CLOSED']).optional() }),
    req.body,
  );
  if (body.status && branch.status === 'SUSPENDED') throw forbidden('A moderator suspended this branch');
  // Moving a verified shop means its location has to be checked again.
  const moved =
    (body.latitude !== undefined && body.latitude !== branch.latitude) ||
    (body.longitude !== undefined && body.longitude !== branch.longitude);
  const verificationTier = moved && branch.verificationTier === 'SITE_VERIFIED' ? ('DOCUMENT_VERIFIED' as const) : undefined;
  res.json(await prisma.shopBranch.update({ where: { id: branch.id }, data: { ...body, verificationTier } }));
});

branchesRouter.delete('/branches/:id', requireAuth, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'MANAGE_BRANCH');
  if (branch.status === 'SUSPENDED') throw forbidden('A moderator suspended this branch');
  await prisma.$transaction([
    prisma.branchListing.updateMany({ where: { branchId: branch.id }, data: { isActive: false } }),
    prisma.shopBranch.update({ where: { id: branch.id }, data: { status: 'CLOSED', deletedAt: new Date() } }),
  ]);
  res.status(204).end();
});

const minute = z.number().int().min(0).max(1440);
branchesRouter.put('/branches/:id/hours', requireAuth, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'MANAGE_BRANCH');
  const { hours } = parse(
    z.object({
      hours: z.array(z.object({ dayOfWeek: z.number().int().min(1).max(7), openMinute: minute.max(1439), closeMinute: minute })).max(28),
    }),
    req.body,
  );
  await prisma.$transaction([
    prisma.branchHours.deleteMany({ where: { branchId: branch.id } }),
    prisma.branchHours.createMany({ data: hours.map((h) => ({ ...h, branchId: branch.id })) }),
  ]);
  res.status(204).end();
});

branchesRouter.put('/branches/:id/special-hours', requireAuth, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'MANAGE_BRANCH');
  const body = parse(
    z.object({
      date: z.iso.date(),
      isClosed: z.boolean(),
      openMinute: minute.max(1439).nullable().optional(),
      closeMinute: minute.nullable().optional(),
      note: z.string().max(160).nullable().optional(),
    }),
    req.body,
  );
  if (!body.isClosed && (body.openMinute == null || body.closeMinute == null)) throw badRequest('Send opening and closing times');
  const date = new Date(body.date);
  const data = { ...body, date };
  await prisma.branchSpecialHours.upsert({
    where: { branchId_date: { branchId: branch.id, date } },
    create: { ...data, branchId: branch.id },
    update: data,
  });
  res.status(204).end();
});

branchesRouter.delete('/branches/:id/special-hours/:date', requireAuth, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'MANAGE_BRANCH');
  const date = new Date(parse(z.iso.date(), req.params.date));
  await prisma.branchSpecialHours.deleteMany({ where: { branchId: branch.id, date } });
  res.status(204).end();
});

branchesRouter.put('/branches/:id/media', requireAuth, async (req, res) => {
  const { branch } = await assertBranch(req.user!.id, idParam(req), 'MANAGE_BRANCH');
  const { mediaIds } = parse(z.object({ mediaIds: z.array(z.uuid()).max(10) }), req.body);
  const ids = [...new Set(mediaIds)];
  const existing = await prisma.branchMedia.findMany({ where: { branchId: branch.id } });
  await ownMedia(
    req.user!.id,
    ids.filter((id) => !existing.some((e) => e.mediaId === id)),
    'PUBLIC',
  );
  await prisma.$transaction([
    prisma.branchMedia.deleteMany({ where: { branchId: branch.id } }),
    prisma.branchMedia.createMany({ data: ids.map((mediaId, i) => ({ branchId: branch.id, mediaId, sortOrder: i, isCover: i === 0 })) }),
  ]);
  res.status(204).end();
});
