import { Router, type Request } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Prisma, type CategoryAttribute } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { idParam, newestFirst, parse, uniqueSlug } from '../lib/http';
import { latSchema, likePattern, lngSchema, point } from '../lib/geo';
import { compactSearch, hasKhmer, normalizeSearchQuery } from '../lib/search';
import { activePromotionWhere, effectivePrice } from '../lib/money';
import { prisma } from '../lib/prisma';
import { assertMerchant } from '../lib/access';
import { audit } from '../lib/audit';
import { logger } from '../lib/logger';
import { optionalAuth, requireAuth, requireModerator, type AuthUser } from '../middleware/auth';
import { writeLimit } from '../middleware/limits';
import { attributesFor } from './catalog';
import { ownMedia } from './media';
import { parseSize, pricePer100 } from '../lib/size';

export const productsRouter = Router();

/** Client-chosen id for guests; otherwise a daily hash, so no raw IP is stored. */
export function sessionKey(req: Request) {
  const header = req.headers['x-session-id'];
  if (typeof header === 'string' && /^[\w-]{8,64}$/.test(header)) return header;
  const day = new Date().toISOString().slice(0, 10);
  return createHash('sha256').update(`${day}|${req.ip}|${req.headers['user-agent']}`).digest('hex').slice(0, 32);
}

const isModerator = (u?: AuthUser) => u?.role === 'MODERATOR' || u?.role === 'ADMIN';

function gtinValid(code: string) {
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

const jsonObject = z.record(z.string().max(60), z.json());

const searchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  categoryId: z.uuid().optional(),
  brandId: z.uuid().optional(),
  zoneId: z.uuid().optional(),
  lat: latSchema.optional(),
  lng: lngSchema.optional(),
  radiusM: z.coerce.number().int().min(100).max(50_000).default(5000),
  attrs: z.string().max(1000).optional(), // JSON, e.g. {"skinType":"oily"}
  available: z.stringbool().optional(),
  sort: z.enum(['relevance', 'price', 'newest']).default('relevance'),
  platform: z.enum(['IOS', 'ANDROID', 'WEB']).optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** Khmer name with all whitespace and zero-width characters removed, to match spaceless queries. */
const KM_NAME_COMPACT = Prisma.raw(
  String.raw`regexp_replace(COALESCE(p."nameKm", ''), E'[\\s\\u200B\\u200C\\u200D\\u2060\\uFEFF]', '', 'g')`,
);

productsRouter.get('/products/search', optionalAuth, async (req, res) => {
  const f = parse(searchSchema, req.query);
  // Khmer digits, zero-width characters and stray spaces must not change the result.
  const q = f.q ? normalizeSearchQuery(f.q) : undefined;
  if ((f.lat === undefined) !== (f.lng === undefined)) throw badRequest('Send both lat and lng');
  const geo = f.lat !== undefined ? point(f.lat, f.lng!) : null;

  const offer = [
    Prisma.sql`l."productId" = p.id AND l."isActive" AND l."stockStatus" <> 'OUT_OF_STOCK'
    AND s.status = 'ACTIVE' AND s."deletedAt" IS NULL AND a.status = 'ACTIVE' AND a."deletedAt" IS NULL`,
  ];
  if (geo) offer.push(Prisma.sql`ST_DWithin(s.location, ${geo}, ${f.radiusM}::float8)`);
  if (f.zoneId) offer.push(Prisma.sql`${f.zoneId}::uuid IN (s."provinceId", s."districtId", s."communeId")`);

  const where = [Prisma.sql`p.status = 'ACTIVE' AND p."deletedAt" IS NULL`];
  if (q) {
    const like = likePattern(q);
    const khmerMatch = hasKhmer(q) ? Prisma.sql` OR ${KM_NAME_COMPACT} ILIKE ${likePattern(compactSearch(q))}` : Prisma.empty;
    where.push(Prisma.sql`(p."nameEn" ILIKE ${like} OR p."nameKm" ILIKE ${like} OR p.barcode = ${q}
      OR ${q} <% p."nameEn" OR b.name::text ILIKE ${like}${khmerMatch})`);
  }
  if (f.categoryId) {
    where.push(Prisma.sql`p."categoryId" IN (
      SELECT c.id FROM categories c JOIN categories root ON root.id = ${f.categoryId}::uuid
      WHERE c.id = root.id OR starts_with(c.path, root.path || '/'))`);
  }
  if (f.brandId) where.push(Prisma.sql`p."brandId" = ${f.brandId}::uuid`);
  let attrs: Record<string, unknown> | undefined;
  if (f.attrs) {
    try {
      attrs = jsonObject.parse(JSON.parse(f.attrs));
    } catch {
      throw badRequest('attrs must be a JSON object');
    }
    where.push(Prisma.sql`p.attributes @> ${JSON.stringify(attrs)}::jsonb`);
  }
  if (geo || f.zoneId || f.available) where.push(Prisma.sql`o."shopCount" > 0`);

  const order =
    f.sort === 'price'
      ? Prisma.sql`o."minPriceUsd" ASC NULLS LAST, p.id`
      : f.sort === 'relevance' && q
        ? Prisma.sql`GREATEST(word_similarity(${q}, p."nameEn"), word_similarity(${q}, COALESCE(p."nameKm", ''))) DESC, o."shopCount" DESC, p.id`
        : Prisma.sql`p."createdAt" DESC, p.id`;

  const rows = await prisma.$queryRaw<({ total: number } & Record<string, unknown>)[]>`
    SELECT p.id, p.slug, p."nameEn", p."nameKm", p."sizeLabel", p."authenticityRisk"::text AS "authenticityRisk",
           b.name::text AS brand, img.url AS "imageUrl",
           o."minPriceUsd", o."minPriceKhr", o."shopCount", COUNT(*) OVER()::int AS total
    FROM products p
    LEFT JOIN brands b ON b.id = p."brandId"
    LEFT JOIN LATERAL (
      SELECT MIN(l."priceUsd") AS "minPriceUsd", MIN(l."priceKhr") AS "minPriceKhr", COUNT(*)::int AS "shopCount"
      FROM branch_listings l
      JOIN shop_branches s ON s.id = l."branchId"
      JOIN merchant_accounts a ON a.id = s."merchantId"
      WHERE ${Prisma.join(offer, ' AND ')}
    ) o ON true
    LEFT JOIN LATERAL (
      SELECT m.url FROM product_media pm JOIN media_assets m ON m.id = pm."mediaId"
      WHERE pm."productId" = p.id ORDER BY pm."isPrimary" DESC, pm."sortOrder" LIMIT 1
    ) img ON true
    WHERE ${Prisma.join(where, ' AND ')}
    ORDER BY ${order}
    LIMIT ${f.limit}::int OFFSET ${(f.page - 1) * f.limit}::int`;

  const total = rows[0]?.total ?? 0;
  let searchId: string | null = null;
  if (f.page === 1 && (q || f.categoryId)) {
    try {
      const log = await prisma.searchLog.create({
        data: {
          userId: req.user?.id,
          sessionId: sessionKey(req),
          queryText: f.q ?? '',
          normalizedQuery: (q ?? '').toLowerCase(),
          categoryId: f.categoryId,
          zoneId: f.zoneId,
          // About 100 m precision is enough for trends.
          latitude: f.lat === undefined ? undefined : Number(f.lat.toFixed(3)),
          longitude: f.lng === undefined ? undefined : Number(f.lng.toFixed(3)),
          radiusM: geo ? f.radiusM : undefined,
          filters: attrs ? { attrs: attrs as Prisma.InputJsonObject, brandId: f.brandId ?? null } : undefined,
          resultCount: total,
          platform: f.platform,
        },
      });
      searchId = log.id;
    } catch (err) {
      logger.warn({ err }, 'search log failed'); // e.g. an unknown category id
    }
  }
  res.json({ data: rows.map(({ total: _t, ...r }) => r), page: f.page, total, searchId });
});

const productInclude = {
  brand: true,
  category: { select: { id: true, nameEn: true, nameKm: true, path: true, requiresAuthenticityCheck: true } },
  media: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }], include: { media: { select: { url: true } } } },
};

async function findProduct(where: Prisma.ProductWhereUniqueInput, user?: AuthUser) {
  let product = await prisma.product.findUnique({ where, include: productInclude });
  // Follow merged duplicates to the surviving product.
  for (let i = 0; product?.mergedIntoId && i < 5; i++) {
    product = await prisma.product.findUnique({ where: { id: product.mergedIntoId }, include: productInclude });
  }
  const visible =
    product && !product.deletedAt && (product.status === 'ACTIVE' || isModerator(user) || (!!user && product.createdById === user.id));
  if (!visible) throw notFound('Product');
  return product!;
}

productsRouter.get('/products/barcode/:code', optionalAuth, async (req, res) => {
  const code = parse(z.string().regex(/^\d{8,14}$/), req.params.code);
  res.json(await findProduct({ barcode: code }, req.user));
});

productsRouter.get('/products/:idOrSlug', optionalAuth, async (req, res) => {
  const key = String(req.params.idOrSlug);
  const where = z.uuid().safeParse(key).success ? { id: key } : { slug: key };
  const product = await findProduct(where, req.user);
  const definitions = await attributesFor(product.categoryId);
  res.json({ ...product, attributeDefinitions: definitions });
});

/** Price comparison across branches, including active discounts. */
productsRouter.get('/products/:id/prices', async (req, res) => {
  const key = String(req.params.id);
  let productId = key;
  if (!z.uuid().safeParse(key).success) {
    const found = await prisma.product.findUnique({ where: { slug: key }, select: { id: true } });
    if (!found) return res.json({ data: [] });
    productId = found.id;
  }
  const f = parse(
    z.object({
      lat: latSchema.optional(),
      lng: lngSchema.optional(),
      radiusM: z.coerce.number().int().min(100).max(50_000).optional(),
      zoneId: z.uuid().optional(),
      available: z.stringbool().default(false),
      sort: z.enum(['price', 'distance', 'freshness']).default('price'),
    }),
    req.query,
  );
  if ((f.lat === undefined) !== (f.lng === undefined)) throw badRequest('Send both lat and lng');
  if (f.lat === undefined && (f.sort === 'distance' || f.radiusM)) throw badRequest('Distance needs lat and lng');
  const geo = f.lat !== undefined ? point(f.lat, f.lng!) : null;

  const where = [
    Prisma.sql`l."productId" = ${productId}::uuid AND l."isActive" AND p.status = 'ACTIVE' AND p."deletedAt" IS NULL
    AND s.status = 'ACTIVE' AND s."deletedAt" IS NULL AND a.status = 'ACTIVE' AND a."deletedAt" IS NULL`,
  ];
  if (geo && f.radiusM) where.push(Prisma.sql`ST_DWithin(s.location, ${geo}, ${f.radiusM}::float8)`);
  if (f.zoneId) where.push(Prisma.sql`${f.zoneId}::uuid IN (s."provinceId", s."districtId", s."communeId")`);
  if (f.available) where.push(Prisma.sql`l."stockStatus" <> 'OUT_OF_STOCK'`);
  const distance = geo ? Prisma.sql`ST_Distance(s.location, ${geo})` : Prisma.sql`NULL::float8`;
  // The 200 candidates are the nearest, freshest or cheapest, matching the sort.
  const order =
    f.sort === 'distance'
      ? Prisma.sql`"distanceM"`
      : f.sort === 'freshness'
        ? Prisma.sql`l."priceUpdatedAt" DESC`
        : Prisma.sql`l."priceUsd"`;

  const hits = await prisma.$queryRaw<{ id: string; distanceM: number | null }[]>`
    SELECT l.id, ${distance} AS "distanceM"
    FROM branch_listings l
    JOIN products p ON p.id = l."productId"
    JOIN shop_branches s ON s.id = l."branchId"
    JOIN merchant_accounts a ON a.id = s."merchantId"
    WHERE ${Prisma.join(where, ' AND ')}
    ORDER BY ${order}
    LIMIT 200`;

  const listings = await prisma.branchListing.findMany({
    where: { id: { in: hits.map((h) => h.id) } },
    include: {
      exchangeRate: { select: { khrPerUsd: true } },
      promotionItems: { where: { promotion: activePromotionWhere() }, include: { promotion: true } },
      branch: {
        select: {
          id: true,
          name: true,
          nameKm: true,
          slug: true,
          latitude: true,
          longitude: true,
          addressLine: true,
          ratingAvg: true,
          ratingCount: true,
          verificationTier: true,
          deliveryEnabled: true,
          pickupEnabled: true,
          deliveryFeeUsd: true,
          deliveryFeeKhr: true,
          merchant: { select: { businessName: true, logoUrl: true } },
        },
      },
    },
  });
  const byId = new Map(listings.map((l) => [l.id, l]));
  const data = hits.flatMap((hit) => {
    const l = byId.get(hit.id);
    if (!l) return [];
    const best = effectivePrice(
      l,
      l.promotionItems.map((i) => i.promotion),
    );
    return [
      {
        listingId: l.id,
        branch: l.branch,
        distanceM: hit.distanceM === null ? null : Math.round(hit.distanceM),
        originalCurrency: l.originalCurrency,
        priceUsd: l.priceUsd,
        priceKhr: l.priceKhr,
        finalPriceUsd: best.priceUsd,
        finalPriceKhr: best.priceKhr,
        promotionId: best.promotionId,
        bundles: l.promotionItems
          .filter((i) => i.promotion.type === 'BUNDLE')
          .map((i) => ({ promotionId: i.promotionId, title: i.promotion.title, quantity: i.quantity, freeQuantity: i.freeQuantity })),
        stockStatus: l.stockStatus,
        priceUpdatedAt: l.priceUpdatedAt,
        verifiedVotes: l.verifiedVotes,
        disputedVotes: l.disputedVotes,
      },
    ];
  });
  if (f.sort === 'price') data.sort((a, b) => a.finalPriceUsd.cmp(b.finalPriceUsd));
  res.json({ data });
});

/**
 * Similar or identical products that are sold by OTHER shops, so a shopper can compare alternatives
 * (cheaper or dearer). A product is a candidate when it is in the same category or has a very similar
 * name. Each row carries one shop: the cheapest among shops that do NOT sell the viewed product, or,
 * when every shop that stocks the similar product also stocks the viewed one, the cheapest of those.
 * Prices are the shops' listed prices before promotions.
 */
productsRouter.get('/products/:idOrSlug/similar', async (req, res) => {
  const key = String(req.params.idOrSlug);
  const me = await prisma.product.findFirst({
    where: { ...(z.uuid().safeParse(key).success ? { id: key } : { slug: key }), deletedAt: null, status: 'ACTIVE' },
    select: { id: true, sizeLabel: true },
  });
  if (!me) throw notFound('Product');
  const f = parse(
    z.object({ lat: latSchema.optional(), lng: lngSchema.optional(), limit: z.coerce.number().int().min(1).max(20).default(8) }),
    req.query,
  );
  if ((f.lat === undefined) !== (f.lng === undefined)) throw badRequest('Send both lat and lng');
  const distance = f.lat !== undefined ? Prisma.sql`ST_Distance(s.location, ${point(f.lat, f.lng!)})` : Prisma.sql`NULL::float8`;

  const rows = await prisma.$queryRaw<
    {
      id: string;
      slug: string;
      nameEn: string;
      nameKm: string | null;
      sizeLabel: string | null;
      brand: string | null;
      imageUrl: string | null;
      listingId: string;
      priceUsd: Prisma.Decimal;
      priceKhr: number;
      stockStatus: string;
      branchId: string;
      branchName: string;
      branchNameKm: string | null;
      branchSlug: string;
      addressLine: string | null;
      distanceM: number | null;
      shopCount: number;
      nameSim: number;
      sameBrand: boolean;
      sameSize: boolean;
      score: number;
    }[]
  >`
    WITH me AS (
      SELECT id, "categoryId", "brandId", "nameEn", "sizeLabel" FROM products WHERE id = ${me.id}::uuid
    )
    SELECT p2.id, p2.slug, p2."nameEn", p2."nameKm", p2."sizeLabel", b.name::text AS brand, img.url AS "imageUrl",
           o."listingId", o."priceUsd", o."priceKhr", o."stockStatus", o."branchId", o."branchName", o."branchNameKm",
           o."branchSlug", o."addressLine", o."distanceM", o."shopCount",
           GREATEST(word_similarity(me."nameEn", p2."nameEn"), similarity(me."nameEn", p2."nameEn"))::float8 AS "nameSim",
           (p2."brandId" IS NOT NULL AND p2."brandId" = me."brandId") AS "sameBrand",
           (p2."sizeLabel" IS NOT NULL AND lower(p2."sizeLabel") = lower(me."sizeLabel")) AS "sameSize",
           ((CASE WHEN p2."brandId" IS NOT NULL AND p2."brandId" = me."brandId" THEN 0.3 ELSE 0 END)
            + (CASE WHEN p2."categoryId" = me."categoryId" THEN 0.2 ELSE 0 END)
            + (CASE WHEN p2."sizeLabel" IS NOT NULL AND lower(p2."sizeLabel") = lower(me."sizeLabel") THEN 0.1 ELSE 0 END)
            + 0.5 * GREATEST(word_similarity(me."nameEn", p2."nameEn"), similarity(me."nameEn", p2."nameEn")))::float8 AS score
    FROM me
    CROSS JOIN products p2
    LEFT JOIN brands b ON b.id = p2."brandId"
    JOIN LATERAL (
      SELECT l.id AS "listingId", l."priceUsd", l."priceKhr", l."stockStatus"::text AS "stockStatus",
             s.id AS "branchId", s.name AS "branchName", s."nameKm" AS "branchNameKm", s.slug AS "branchSlug",
             s."addressLine", ${distance} AS "distanceM", COUNT(*) OVER()::int AS "shopCount"
      FROM branch_listings l
      JOIN shop_branches s ON s.id = l."branchId"
      JOIN merchant_accounts a ON a.id = s."merchantId"
      WHERE l."productId" = p2.id AND l."isActive" AND l."stockStatus" <> 'OUT_OF_STOCK'
        AND s.status = 'ACTIVE' AND s."deletedAt" IS NULL AND a.status = 'ACTIVE' AND a."deletedAt" IS NULL
      ORDER BY EXISTS (
          SELECT 1 FROM branch_listings m WHERE m."productId" = me.id AND m."branchId" = s.id AND m."isActive"
        ) ASC,
        l."priceUsd" ASC
      LIMIT 1
    ) o ON true
    LEFT JOIN LATERAL (
      SELECT m.url FROM product_media pm JOIN media_assets m ON m.id = pm."mediaId"
      WHERE pm."productId" = p2.id ORDER BY pm."isPrimary" DESC, pm."sortOrder" LIMIT 1
    ) img ON true
    WHERE p2.id <> me.id AND p2.status = 'ACTIVE' AND p2."deletedAt" IS NULL AND p2."mergedIntoId" IS NULL
      AND (p2."categoryId" = me."categoryId" OR me."nameEn" <% p2."nameEn")
    ORDER BY score DESC, o."priceUsd" ASC, p2.id
    LIMIT ${f.limit}::int`;

  const mine = await prisma.branchListing.aggregate({
    where: { productId: me.id, isActive: true },
    _min: { priceUsd: true, priceKhr: true },
  });
  const mySize = parseSize(me.sizeLabel);
  const myUnit = mine._min.priceUsd ? pricePer100(Number(mine._min.priceUsd), mySize) : null;

  res.json({
    base: {
      sizeLabel: me.sizeLabel,
      minPriceUsd: mine._min.priceUsd,
      minPriceKhr: mine._min.priceKhr,
      unitPriceUsd: myUnit ? myUnit.amount.toFixed(4) : null,
      per: myUnit?.per ?? null,
    },
    data: rows.map((r) => {
      const theirSize = parseSize(r.sizeLabel);
      const unit = mySize && theirSize && mySize.kind === theirSize.kind ? pricePer100(Number(r.priceUsd), theirSize) : null;
      return {
        product: { id: r.id, slug: r.slug, nameEn: r.nameEn, nameKm: r.nameKm, sizeLabel: r.sizeLabel, brand: r.brand, imageUrl: r.imageUrl },
        match: r.nameSim >= 0.8 && (r.sameSize || r.sameBrand) ? 'SAME' : 'SIMILAR',
        offer: {
          listingId: r.listingId,
          priceUsd: r.priceUsd,
          priceKhr: r.priceKhr,
          stockStatus: r.stockStatus,
          distanceM: r.distanceM === null ? null : Math.round(r.distanceM),
          branch: { id: r.branchId, name: r.branchName, nameKm: r.branchNameKm, slug: r.branchSlug, addressLine: r.addressLine },
        },
        shopCount: r.shopCount,
        unitPriceUsd: unit ? unit.amount.toFixed(4) : null,
        per: unit?.per ?? null,
      };
    }),
  });
});

function checkAttributes(values: Record<string, unknown>, definitions: CategoryAttribute[]) {
  const errors: string[] = [];
  for (const key of Object.keys(values)) {
    if (!definitions.some((d) => d.key === key)) errors.push(`Unknown attribute: ${key}`);
  }
  for (const d of definitions) {
    const v = values[d.key];
    if (v === undefined || v === null) {
      if (d.isRequired) errors.push(`${d.key} is required`);
      continue;
    }
    const options = (d.options as string[] | null) ?? [];
    const ok = {
      TEXT: () => typeof v === 'string',
      NUMBER: () => typeof v === 'number',
      BOOLEAN: () => typeof v === 'boolean',
      DATE: () => typeof v === 'string' && z.iso.date().safeParse(v).success,
      SELECT: () => typeof v === 'string' && options.includes(v),
      MULTI_SELECT: () => Array.isArray(v) && v.every((x) => typeof x === 'string' && options.includes(x)),
    }[d.dataType]();
    if (!ok) errors.push(`${d.key} has an invalid value`);
  }
  if (errors.length) throw badRequest('Invalid attributes', errors);
}

const productShape = {
  categoryId: z.uuid(),
  brandId: z.uuid().nullable().optional(),
  nameEn: z.string().trim().min(1).max(255),
  nameKm: z.string().trim().max(255).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  sizeLabel: z.string().max(60).nullable().optional(),
  specs: jsonObject.optional(),
  attributes: jsonObject.optional(),
};

productsRouter.post('/products', requireAuth, writeLimit, async (req, res) => {
  const body = parse(
    z.object({
      ...productShape,
      barcode: z
        .string()
        .regex(/^\d{8,14}$/)
        .optional(),
      barcodeType: z.enum(['EAN_8', 'EAN_13', 'UPC_A', 'UPC_E', 'GTIN_14']).optional(),
    }),
    req.body,
  );
  const moderator = isModerator(req.user);
  if (!moderator) {
    const member = await prisma.merchantStaff.count({
      where: { userId: req.user!.id, status: 'ACTIVE', permissions: { has: 'MANAGE_LISTINGS' } },
    });
    if (!member) throw forbidden('Only merchants can add products');
  }
  let barcodeType = body.barcodeType;
  if (body.barcode) {
    if (barcodeType !== 'UPC_E' && !gtinValid(body.barcode)) throw badRequest('Barcode check digit is wrong');
    barcodeType ??= ({ 8: 'EAN_8', 12: 'UPC_A', 13: 'EAN_13', 14: 'GTIN_14' } as const)[body.barcode.length as 8];
    if (await prisma.product.findUnique({ where: { barcode: body.barcode } })) {
      throw conflict('A product with this barcode already exists');
    }
  }
  const definitions = await attributesFor(body.categoryId);
  checkAttributes(body.attributes ?? {}, definitions);
  const category = await prisma.category.findUniqueOrThrow({ where: { id: body.categoryId } });
  const product = await prisma.product.create({
    data: {
      ...body,
      specs: body.specs as Prisma.InputJsonObject | undefined,
      attributes: body.attributes as Prisma.InputJsonObject | undefined,
      barcodeType: body.barcode ? barcodeType : null,
      slug: uniqueSlug(body.nameEn),
      createdById: req.user!.id,
      status: moderator ? 'ACTIVE' : 'PENDING_REVIEW',
      authenticityRisk: category.requiresAuthenticityCheck ? 'MEDIUM' : 'NONE',
    },
  });
  res.status(201).json(product);
});

/** Creators may edit while the product is waiting for review; moderators at any time. */
async function editable(user: AuthUser, id: string) {
  const product = await prisma.product.findFirst({ where: { id, deletedAt: null } });
  if (!product) throw notFound('Product');
  if (!isModerator(user) && !(product.createdById === user.id && product.status === 'PENDING_REVIEW')) throw forbidden();
  return product;
}

productsRouter.patch('/products/:id', requireAuth, async (req, res) => {
  const product = await editable(req.user!, idParam(req));
  const body = parse(z.object(productShape).partial(), req.body);
  if (body.categoryId || body.attributes) {
    checkAttributes(
      (body.attributes ?? product.attributes) as Record<string, unknown>,
      await attributesFor(body.categoryId ?? product.categoryId),
    );
  }
  const row = await prisma.product.update({
    where: { id: product.id },
    data: {
      ...body,
      specs: body.specs as Prisma.InputJsonObject | undefined,
      attributes: body.attributes as Prisma.InputJsonObject | undefined,
    },
  });
  res.json(row);
});

productsRouter.put('/products/:id/media', requireAuth, async (req, res) => {
  const product = await editable(req.user!, idParam(req));
  const { mediaIds } = parse(z.object({ mediaIds: z.array(z.uuid()).max(10) }), req.body);
  const ids = [...new Set(mediaIds)];
  const existing = await prisma.productMedia.findMany({ where: { productId: product.id }, select: { mediaId: true } });
  const fresh = ids.filter((id) => !existing.some((e) => e.mediaId === id));
  await ownMedia(req.user!.id, fresh, 'PUBLIC');
  await prisma.$transaction([
    prisma.productMedia.deleteMany({ where: { productId: product.id } }),
    prisma.productMedia.createMany({
      data: ids.map((mediaId, i) => ({ productId: product.id, mediaId, sortOrder: i, isPrimary: i === 0 })),
    }),
  ]);
  res.status(204).end();
});

// Merchant submitted products (track pending / active / rejected catalog additions)
productsRouter.get('/merchants/:id/products', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  await assertMerchant(req.user!.id, merchantId, 'MANAGE_LISTINGS');
  const [merchant, staff] = await Promise.all([
    prisma.merchantAccount.findUnique({ where: { id: merchantId }, select: { ownerId: true } }),
    prisma.merchantStaff.findMany({ where: { merchantId, status: 'ACTIVE' }, select: { userId: true } }),
  ]);
  const creatorIds = [...new Set([...(merchant ? [merchant.ownerId] : []), ...staff.map((s) => s.userId)])];
  const data = await prisma.product.findMany({
    where: { deletedAt: null, createdById: { in: creatorIds } },
    include: productInclude,
    orderBy: newestFirst,
    take: 100,
  });
  res.json({ data });
});

// Moderation
productsRouter.get('/moderation/products', requireModerator, async (_req, res) => {
  const data = await prisma.product.findMany({
    where: { status: 'PENDING_REVIEW' },
    include: productInclude,
    orderBy: newestFirst,
    take: 100,
  });
  res.json({ data });
});

productsRouter.post('/moderation/products/:id/decide', requireModerator, async (req, res) => {
  const id = idParam(req);
  const body = parse(
    z.object({ decision: z.enum(['APPROVE', 'REJECT']), authenticityRisk: z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH']).optional() }),
    req.body,
  );
  const status = body.decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
  const changed = await prisma.product.updateMany({
    where: { id, status: { not: 'MERGED' } },
    data: { status, authenticityRisk: body.authenticityRisk },
  });
  if (!changed.count) throw notFound('Product');
  await audit(req, `product.${body.decision.toLowerCase()}`, 'Product', id);
  res.json(await prisma.product.findUnique({ where: { id } }));
});

/** Moves listings, alerts and reviews to the target, then marks the source as merged. */
productsRouter.post('/moderation/products/:id/merge', requireModerator, async (req, res) => {
  const sourceId = idParam(req);
  const { targetId } = parse(z.object({ targetId: z.uuid() }), req.body);
  if (sourceId === targetId) throw badRequest('Choose a different target');
  await prisma.$transaction(
    async (tx) => {
      const source = await tx.product.findFirst({ where: { id: sourceId, status: { not: 'MERGED' } } });
      const target = await tx.product.findFirst({ where: { id: targetId, status: 'ACTIVE', deletedAt: null } });
      if (!source || !target) throw notFound('Product');
      // A branch that already lists the target keeps that listing; the duplicate is switched off.
      await tx.$executeRaw`UPDATE branch_listings l SET "isActive" = false, "updatedAt" = now()
        WHERE l."productId" = ${sourceId}::uuid AND EXISTS (
          SELECT 1 FROM branch_listings t WHERE t."branchId" = l."branchId" AND t."productId" = ${targetId}::uuid)`;
      await tx.$executeRaw`UPDATE branch_listings l SET "productId" = ${targetId}::uuid, "updatedAt" = now()
        WHERE l."productId" = ${sourceId}::uuid AND NOT EXISTS (
          SELECT 1 FROM branch_listings t WHERE t."branchId" = l."branchId" AND t."productId" = ${targetId}::uuid)`;
      // Drop alerts that cannot move: duplicates, or ones tied to a switched-off listing.
      await tx.$executeRaw`DELETE FROM stock_alerts x WHERE x."productId" = ${sourceId}::uuid AND (
        (x."listingId" IS NULL AND EXISTS (SELECT 1 FROM stock_alerts y WHERE y."userId" = x."userId"
           AND y."productId" = ${targetId}::uuid AND y."listingId" IS NULL AND y.type = x.type))
        OR EXISTS (SELECT 1 FROM branch_listings l WHERE l.id = x."listingId" AND l."productId" = ${sourceId}::uuid))`;
      await tx.$executeRaw`UPDATE stock_alerts SET "productId" = ${targetId}::uuid, "updatedAt" = now()
        WHERE "productId" = ${sourceId}::uuid`;
      await tx.$executeRaw`UPDATE reviews r SET "productId" = ${targetId}::uuid
        WHERE r."productId" = ${sourceId}::uuid AND NOT EXISTS (SELECT 1 FROM reviews t
          WHERE t."authorId" = r."authorId" AND t."branchId" = r."branchId" AND t."productId" = ${targetId}::uuid)`;
      await tx.product.update({ where: { id: sourceId }, data: { status: 'MERGED', mergedIntoId: targetId } });
      await audit(req, 'product.merge', 'Product', sourceId, { after: { targetId } }, tx);
    },
    { timeout: 20_000 },
  );
  res.status(204).end();
});
