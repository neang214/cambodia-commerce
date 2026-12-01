import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { forbidden } from '../lib/errors';
import { idParam, parse, phnomPenhDay } from '../lib/http';
import { getMembership } from '../lib/access';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

export const analyticsRouter = Router();

/** Rebuilds daily stats for the last `days` Phnom Penh calendar days. Safe to re-run. */
export async function rollupDailyStats(days = 2) {
  const first = phnomPenhDay(new Date(Date.now() - (days - 1) * 86_400_000));
  const since = new Date(`${first}T00:00:00+07:00`);
  await prisma.$executeRaw`
    WITH v AS (
      SELECT "listingId", ("createdAt" AT TIME ZONE 'Asia/Phnom_Penh')::date AS date,
             COUNT(*)::int AS views, COUNT(DISTINCT COALESCE("userId"::text, "sessionId"))::int AS viewers
      FROM listing_views WHERE "createdAt" >= ${since}::timestamptz GROUP BY 1, 2
    ), c AS (
      SELECT "listingId", ("createdAt" AT TIME ZONE 'Asia/Phnom_Penh')::date AS date, COUNT(*)::int AS shares
      FROM messages WHERE "createdAt" >= ${since}::timestamptz AND "listingId" IS NOT NULL GROUP BY 1, 2
    )
    INSERT INTO listing_daily_stats ("listingId", date, views, "uniqueViewers", "chatShares")
    SELECT COALESCE(v."listingId", c."listingId"), COALESCE(v.date, c.date),
           COALESCE(v.views, 0), COALESCE(v.viewers, 0), COALESCE(c.shares, 0)
    FROM v FULL OUTER JOIN c ON c."listingId" = v."listingId" AND c.date = v.date
    ON CONFLICT ("listingId", date) DO UPDATE SET
      views = EXCLUDED.views, "uniqueViewers" = EXCLUDED."uniqueViewers", "chatShares" = EXCLUDED."chatShares"`;
}

const daysSchema = z.coerce.number().int().min(1).max(90).default(7);

analyticsRouter.get('/trending/products', async (req, res) => {
  const q = parse(z.object({ days: daysSchema, zoneId: z.uuid().optional(), categoryId: z.uuid().optional() }), req.query);
  const since = phnomPenhDay(new Date(Date.now() - (q.days - 1) * 86_400_000));
  const where = [
    Prisma.sql`d.date >= ${since}::text::date AND l."isActive" AND p.status = 'ACTIVE' AND p."deletedAt" IS NULL
    AND s.status = 'ACTIVE' AND s."deletedAt" IS NULL AND a.status = 'ACTIVE' AND a."deletedAt" IS NULL`,
  ];
  if (q.zoneId) where.push(Prisma.sql`${q.zoneId}::uuid IN (s."provinceId", s."districtId", s."communeId")`);
  if (q.categoryId) {
    where.push(Prisma.sql`p."categoryId" IN (SELECT c.id FROM categories c JOIN categories root ON root.id = ${q.categoryId}::uuid
      WHERE c.id = root.id OR starts_with(c.path, root.path || '/'))`);
  }
  const data = await prisma.$queryRaw`
    SELECT p.id, p.slug, p."nameEn", p."nameKm",
           img.url AS "imageUrl",
           MIN(l."priceUsd") AS "minPriceUsd",
           MIN(l."priceKhr")::int AS "minPriceKhr",
           COUNT(DISTINCT l."branchId")::int AS "shopCount",
           SUM(d."uniqueViewers")::int AS viewers,
           SUM(d."chatShares")::int AS "chatShares"
    FROM listing_daily_stats d
    JOIN branch_listings l ON l.id = d."listingId"
    JOIN products p ON p.id = l."productId"
    JOIN shop_branches s ON s.id = l."branchId"
    JOIN merchant_accounts a ON a.id = s."merchantId"
    LEFT JOIN LATERAL (
      SELECT m.url FROM product_media pm JOIN media_assets m ON m.id = pm."mediaId"
      WHERE pm."productId" = p.id ORDER BY pm."isPrimary" DESC, pm."sortOrder" ASC LIMIT 1
    ) img ON true
    WHERE ${Prisma.join(where, ' AND ')}
    GROUP BY p.id, img.url
    ORDER BY SUM(d."uniqueViewers") + 3 * SUM(d."chatShares") DESC, p.id
    LIMIT 20`;
  res.json({ data });
});

/** Only queries typed by at least 3 different visitors, to protect privacy. */
analyticsRouter.get('/trending/searches', async (req, res) => {
  const q = parse(z.object({ days: daysSchema, zoneId: z.uuid().optional() }), req.query);
  const since = new Date(Date.now() - q.days * 86_400_000);
  const zone = q.zoneId ? Prisma.sql`AND "zoneId" = ${q.zoneId}::uuid` : Prisma.empty;
  const data = await prisma.$queryRaw`
    SELECT "normalizedQuery" AS query, COUNT(DISTINCT COALESCE("userId"::text, "sessionId"))::int AS visitors
    FROM search_logs
    WHERE "createdAt" >= ${since}::timestamptz AND length("normalizedQuery") >= 2 AND "resultCount" > 0 ${zone}
    GROUP BY 1 HAVING COUNT(DISTINCT COALESCE("userId"::text, "sessionId")) >= 3
    ORDER BY visitors DESC, query LIMIT 20`;
  res.json({ data });
});

analyticsRouter.get('/merchants/:id/insights', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  const q = parse(z.object({ days: daysSchema, branchId: z.uuid().optional() }), req.query);
  const m = await getMembership(req.user!.id, merchantId);
  if (!m?.permissions.includes('VIEW_ANALYTICS')) throw forbidden();
  const allowed = m.isOwner || m.allBranches ? null : m.branchIds;
  if (q.branchId && allowed && !allowed.includes(q.branchId)) throw forbidden('No access to this branch');
  const branches = q.branchId ? [q.branchId] : allowed;
  const since = phnomPenhDay(new Date(Date.now() - (q.days - 1) * 86_400_000));
  const sinceTs = new Date(`${since}T00:00:00+07:00`);
  const scope = [Prisma.sql`l."merchantId" = ${merchantId}::uuid`];
  if (branches) {
    scope.push(
      branches.length ? Prisma.sql`l."branchId" IN (${Prisma.join(branches.map((b) => Prisma.sql`${b}::uuid`))})` : Prisma.sql`false`,
    );
  }
  const mine = Prisma.join(scope, ' AND ');

  const [daily, top, pricing, missed] = await Promise.all([
    prisma.$queryRaw`
      SELECT to_char(d.date, 'YYYY-MM-DD') AS date, SUM(d.views)::int AS views,
             SUM(d."uniqueViewers")::int AS viewers, SUM(d."chatShares")::int AS "chatShares"
      FROM listing_daily_stats d JOIN branch_listings l ON l.id = d."listingId"
      WHERE ${mine} AND d.date >= ${since}::text::date GROUP BY d.date ORDER BY d.date`,
    prisma.$queryRaw`
      SELECT l.id AS "listingId", p."nameEn", p."nameKm", s.name AS "branchName", SUM(d.views)::int AS views, SUM(d."chatShares")::int AS "chatShares"
      FROM listing_daily_stats d JOIN branch_listings l ON l.id = d."listingId"
      JOIN products p ON p.id = l."productId" JOIN shop_branches s ON s.id = l."branchId"
      WHERE ${mine} AND d.date >= ${since}::text::date
      GROUP BY l.id, p.id, s.id ORDER BY views DESC, l.id LIMIT 20`,
    // Listings priced above the cheapest public offer elsewhere.
    prisma.$queryRaw`
      SELECT l.id AS "listingId", p."nameEn", p."nameKm", l."priceUsd", o.low AS "marketLowUsd"
      FROM branch_listings l JOIN products p ON p.id = l."productId"
      JOIN LATERAL (
        SELECT MIN(x."priceUsd") AS low FROM branch_listings x
        JOIN shop_branches s ON s.id = x."branchId" JOIN merchant_accounts a ON a.id = x."merchantId"
        WHERE x."productId" = l."productId" AND x."merchantId" <> l."merchantId" AND x."isActive"
          AND x."stockStatus" <> 'OUT_OF_STOCK' AND s.status = 'ACTIVE' AND s."deletedAt" IS NULL AND a.status = 'ACTIVE' AND a."deletedAt" IS NULL
      ) o ON o.low < l."priceUsd"
      WHERE ${mine} AND l."isActive" ORDER BY (l."priceUsd" - o.low) / l."priceUsd" DESC, l.id LIMIT 20`,
    // Searches that found nothing in the districts where this business operates.
    prisma.$queryRaw`
      SELECT g."normalizedQuery" AS query, COUNT(DISTINCT COALESCE(g."userId"::text, g."sessionId"))::int AS visitors
      FROM search_logs g
      WHERE g."createdAt" >= ${sinceTs}::timestamptz AND g."resultCount" = 0 AND length(g."normalizedQuery") >= 2
        AND g."zoneId" IN (SELECT unnest(ARRAY[s."provinceId", s."districtId"]) FROM shop_branches s
                           WHERE s."merchantId" = ${merchantId}::uuid)
      GROUP BY 1 HAVING COUNT(DISTINCT COALESCE(g."userId"::text, g."sessionId")) >= 3
      ORDER BY visitors DESC LIMIT 20`,
  ]);
  res.json({ since, daily, topListings: top, aboveMarket: pricing, unmetSearches: missed });
});
