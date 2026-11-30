import { Router } from 'express';
import { z } from 'zod';
import { forbidden, notFound } from '../lib/errors';
import { cursorArgs, idParam, newestFirst, pageResult, pageShape, parse } from '../lib/http';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/audit';
import { disconnectUser } from '../lib/realtime';
import { requireAdmin, requireModerator } from '../middleware/auth';
import { publicUser } from './auth';

export const adminRouter = Router();

adminRouter.get('/moderation/overview', requireModerator, async (req, res) => {
  const [pendingProducts, pendingMerchants, pendingVerifications, openReports, pendingPriceVotes] = await Promise.all([
    prisma.product.count({ where: { status: 'PENDING_REVIEW', deletedAt: null } }),
    prisma.merchantAccount.count({ where: { status: 'PENDING', deletedAt: null } }),
    prisma.verificationRequest.count({ where: { status: { in: ['PENDING', 'IN_REVIEW'] } } }),
    prisma.moderationReport.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
    prisma.priceVote.count({ where: { status: 'PENDING', type: { not: 'VERIFIED' } } }),
  ]);

  if (req.user!.role !== 'ADMIN') {
    res.json({ pendingProducts, pendingMerchants, pendingVerifications, openReports, pendingPriceVotes });
    return;
  }

  const [totalUsers, activeMerchants, activeBranches, activeListings] = await Promise.all([
    prisma.user.count({ where: { status: { not: 'DELETED' } } }),
    prisma.merchantAccount.count({ where: { status: 'ACTIVE', deletedAt: null } }),
    prisma.shopBranch.count({ where: { status: 'ACTIVE', deletedAt: null } }),
    prisma.branchListing.count({ where: { isActive: true } }),
  ]);

  res.json({
    pendingProducts,
    pendingMerchants,
    pendingVerifications,
    openReports,
    pendingPriceVotes,
    totalUsers,
    activeMerchants,
    activeBranches,
    activeListings,
  });
});

adminRouter.get('/admin/users', requireAdmin, async (req, res) => {
  const q = parse(
    z.object({
      ...pageShape,
      q: z.string().max(80).optional(),
      role: z.enum(['BUYER', 'MERCHANT', 'MODERATOR', 'ADMIN']).optional(),
      status: z.enum(['ACTIVE', 'SUSPENDED', 'BANNED', 'DELETED']).optional(),
    }),
    req.query,
  );
  const rows = await prisma.user.findMany({
    where: {
      role: q.role,
      status: q.status,
      ...(q.q
        ? { OR: [{ displayName: { contains: q.q, mode: 'insensitive' } }, { phone: { contains: q.q } }, { email: { contains: q.q } }] }
        : {}),
    },
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  const page = pageResult(rows, q.limit);
  res.json({ ...page, data: page.data.map((u) => ({ ...publicUser(u), status: u.status })) });
});

adminRouter.patch('/admin/users/:id', requireAdmin, async (req, res) => {
  const id = idParam(req);
  if (id === req.user!.id) throw forbidden('You cannot change your own account here');
  const body = parse(
    z.object({
      role: z.enum(['BUYER', 'MERCHANT', 'MODERATOR', 'ADMIN']).optional(),
      status: z.enum(['ACTIVE', 'SUSPENDED', 'BANNED']).optional(),
    }),
    req.body,
  );
  const { count } = await prisma.user.updateMany({ where: { id, status: { not: 'DELETED' } }, data: body });
  if (!count) throw notFound('User');
  if (body.status && body.status !== 'ACTIVE') {
    await prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    disconnectUser(id);
  }
  await audit(req, 'user.update', 'User', id, { after: body });
  res.status(204).end();
});

adminRouter.get('/moderation/merchants', requireModerator, async (req, res) => {
  const q = parse(z.object({ ...pageShape, status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED']).default('PENDING') }), req.query);
  const rows = await prisma.merchantAccount.findMany({ where: { status: q.status }, orderBy: newestFirst, ...cursorArgs(q) });
  res.json(pageResult(rows, q.limit));
});

adminRouter.patch('/moderation/merchants/:id', requireModerator, async (req, res) => {
  const id = idParam(req);
  const body = parse(
    z.object({
      status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED']).optional(),
      verificationTier: z.enum(['UNVERIFIED', 'PHONE_VERIFIED', 'DOCUMENT_VERIFIED', 'SITE_VERIFIED']).optional(),
    }),
    req.body,
  );
  const { count } = await prisma.merchantAccount.updateMany({ where: { id, deletedAt: null }, data: body });
  if (!count) throw notFound('Merchant');
  await audit(req, 'merchant.update', 'MerchantAccount', id, { after: body });
  res.status(204).end();
});

adminRouter.patch('/moderation/branches/:id', requireModerator, async (req, res) => {
  const id = idParam(req);
  const body = parse(
    z.object({
      status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
      verificationTier: z.enum(['UNVERIFIED', 'PHONE_VERIFIED', 'DOCUMENT_VERIFIED', 'SITE_VERIFIED']).optional(),
    }),
    req.body,
  );
  const { count } = await prisma.shopBranch.updateMany({ where: { id, deletedAt: null }, data: body });
  if (!count) throw notFound('Branch');
  await audit(req, 'branch.update', 'ShopBranch', id, { after: body });
  res.status(204).end();
});

adminRouter.get('/admin/audit-logs', requireAdmin, async (req, res) => {
  const q = parse(z.object({ ...pageShape, entityType: z.string().max(60).optional(), entityId: z.uuid().optional() }), req.query);
  const rows = await prisma.auditLog.findMany({
    where: { entityType: q.entityType, entityId: q.entityId },
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  res.json(pageResult(rows, q.limit));
});
