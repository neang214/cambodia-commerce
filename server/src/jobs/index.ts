import { activePromotionWhere } from '../lib/money';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { sendPush } from '../lib/providers';
import { evaluateListingAlerts } from '../modules/alerts';
import { rollupDailyStats } from '../modules/analytics';
import { syncDerivedPrices } from '../modules/rates';

export async function updatePromotions() {
  const now = new Date();
  await prisma.promotion.updateMany({
    where: { status: { in: ['SCHEDULED', 'ACTIVE', 'PAUSED'] }, endsAt: { lte: now } },
    data: { status: 'ENDED' },
  });
  const starting = await prisma.promotion.findMany({
    where: { ...activePromotionWhere(now), status: 'SCHEDULED' },
    include: { items: true },
    take: 100,
  });
  for (const promo of starting) {
    const { count } = await prisma.promotion.updateMany({ where: { id: promo.id, status: 'SCHEDULED' }, data: { status: 'ACTIVE' } });
    if (count) for (const item of promo.items) await evaluateListingAlerts(item.listingId);
  }
}

/** Rows are claimed before sending, so a push is never sent twice (it may be lost on a crash). */
export async function dispatchPushes() {
  const pending = await prisma.notification.findMany({
    where: { sentAt: null, createdAt: { gt: new Date(Date.now() - 86_400_000) } },
    orderBy: { createdAt: 'asc' },
    take: 100,
  });
  for (const n of pending) {
    const claimed = await prisma.notification.updateMany({ where: { id: n.id, sentAt: null }, data: { sentAt: new Date() } });
    if (!claimed.count) continue;
    const tokens = await prisma.deviceToken.findMany({
      where: { userId: n.userId, revokedAt: null },
      select: { token: true, platform: true, provider: true },
    });
    if (!tokens.length) continue;
    try {
      await sendPush({ tokens, title: n.title, body: n.body, data: n.data });
    } catch (err) {
      logger.error({ err, notificationId: n.id }, 'push failed');
      await prisma.notification.update({ where: { id: n.id }, data: { sentAt: null } });
    }
  }
}

export async function cleanup() {
  const old = new Date(Date.now() - 7 * 86_400_000);
  await prisma.otpChallenge.deleteMany({ where: { expiresAt: { lt: old } } });
  await prisma.session.deleteMany({ where: { expiresAt: { lt: old } } });
}

/** Runs inside the API process. With several servers, move these to one worker. */
export function startJobs() {
  const every = (ms: number, name: string, job: () => Promise<unknown>) => {
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      try {
        await job();
      } catch (err) {
        logger.error({ err, job: name }, 'job failed');
      } finally {
        running = false;
      }
    };
    void run();
    return setInterval(run, ms);
  };
  const timers = [
    every(15_000, 'push', dispatchPushes),
    every(60_000, 'promotions', updatePromotions),
    every(60_000, 'fx', () => syncDerivedPrices().catch((e) => { if (e.code !== 'NO_EXCHANGE_RATE') throw e; })),
    every(5 * 60_000, 'stats', () => rollupDailyStats()),
    every(3600_000, 'cleanup', cleanup),
  ];
  return () => timers.forEach(clearInterval);
}
