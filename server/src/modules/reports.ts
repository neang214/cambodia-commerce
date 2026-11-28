import { Router } from 'express';
import { z } from 'zod';
import type { Prisma, ReportTargetType } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound, tooMany } from '../lib/errors';
import { cursorArgs, idParam, newestFirst, pageResult, pageShape, parse } from '../lib/http';
import { branchUserIds, publicBranchWhere, publicListingWhere } from '../lib/access';
import { prisma } from '../lib/prisma';
import { notify } from '../lib/notify';
import { audit } from '../lib/audit';
import { disconnectUser } from '../lib/realtime';
import { requireAuth, requireModerator, type AuthUser } from '../middleware/auth';
import { writeLimit } from '../middleware/limits';
import { ownMedia } from './media';

export const reportsRouter = Router();

const targetField = {
  USER: 'reportedUserId',
  BRANCH: 'branchId',
  PRODUCT: 'productId',
  LISTING: 'listingId',
  REVIEW: 'reviewId',
  MESSAGE: 'messageId',
} as const;

/** Returns evidence to keep, and only for things the reporter is able to see. */
async function snapshot(user: AuthUser, type: ReportTargetType, id: string): Promise<unknown> {
  switch (type) {
    case 'USER':
      return prisma.user.findFirst({ where: { id, status: { not: 'DELETED' } }, select: { displayName: true, role: true } });
    case 'BRANCH':
      return prisma.shopBranch.findFirst({ where: { id, ...publicBranchWhere }, select: { name: true, addressLine: true } });
    case 'PRODUCT':
      return prisma.product.findFirst({ where: { id, status: 'ACTIVE' }, select: { nameEn: true, barcode: true } });
    case 'LISTING':
      return prisma.branchListing.findFirst({
        where: { id, ...publicListingWhere },
        select: {
          priceUsd: true,
          priceKhr: true,
          batchCode: true,
          product: { select: { nameEn: true } },
          branch: { select: { name: true } },
        },
      });
    case 'REVIEW':
      return prisma.review.findFirst({
        where: { id, status: 'PUBLISHED' },
        select: { rating: true, title: true, body: true, authorId: true },
      });
    case 'MESSAGE': {
      const message = await prisma.message.findUnique({ where: { id }, include: { room: true } });
      if (!message) return null;
      const participant = message.room.buyerId === user.id || (await branchUserIds(message.room.branchId, 'REPLY_CHAT')).includes(user.id);
      if (!participant) return null;
      return { body: message.body, senderId: message.senderId, roomId: message.roomId, sentAt: message.createdAt };
    }
  }
}

reportsRouter.post('/reports', requireAuth, writeLimit, async (req, res) => {
  const body = parse(
    z.object({
      targetType: z.enum(['USER', 'BRANCH', 'PRODUCT', 'LISTING', 'REVIEW', 'MESSAGE']),
      targetId: z.uuid(),
      reason: z.enum([
        'FAKE_LISTING',
        'COUNTERFEIT',
        'WRONG_PRICE',
        'EXPIRED_PRODUCT',
        'SPAM',
        'HARASSMENT',
        'SCAM',
        'INAPPROPRIATE_CONTENT',
        'OTHER',
      ]),
      details: z.string().max(2000).optional(),
      evidenceMediaIds: z.array(z.uuid()).max(5).default([]),
    }),
    req.body,
  );
  const userId = req.user!.id;
  if (body.targetType === 'USER' && body.targetId === userId) throw badRequest('You cannot report yourself');
  if (
    (await prisma.moderationReport.count({ where: { reporterId: userId, createdAt: { gt: new Date(Date.now() - 86_400_000) } } })) >= 20
  ) {
    throw tooMany('Daily report limit reached');
  }
  const target = await snapshot(req.user!, body.targetType, body.targetId);
  if (!target) throw notFound('Reported item');
  const field = targetField[body.targetType];
  if (
    await prisma.moderationReport.findFirst({
      where: { reporterId: userId, [field]: body.targetId, status: { in: ['OPEN', 'IN_REVIEW'] } },
    })
  ) {
    throw conflict('You already reported this');
  }
  const evidence = await ownMedia(userId, body.evidenceMediaIds, 'PUBLIC');
  const report = await prisma.moderationReport.create({
    data: {
      reporterId: userId,
      targetType: body.targetType,
      [field]: body.targetId,
      reason: body.reason,
      details: body.details,
      evidenceUrls: evidence.map((m) => m.url),
      targetSnapshot: JSON.parse(JSON.stringify(target)) as Prisma.InputJsonValue,
      priority: ['COUNTERFEIT', 'SCAM'].includes(body.reason) ? 'HIGH' : 'NORMAL',
    },
  });
  res.status(201).json({ id: report.id, status: report.status });
});

reportsRouter.get('/moderation/reports', requireModerator, async (req, res) => {
  const q = parse(
    z.object({ ...pageShape, status: z.enum(['OPEN', 'IN_REVIEW', 'ACTION_TAKEN', 'DISMISSED']).default('OPEN') }),
    req.query,
  );
  const rows = await prisma.moderationReport.findMany({
    where: { status: q.status },
    include: { reporter: { select: { id: true, displayName: true } } },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
    ...cursorArgs(q),
  });
  res.json(pageResult(rows, q.limit));
});

reportsRouter.post('/moderation/reports/:id/claim', requireModerator, async (req, res) => {
  const { count } = await prisma.moderationReport.updateMany({
    where: { id: idParam(req), status: 'OPEN' },
    data: { status: 'IN_REVIEW', assigneeId: req.user!.id },
  });
  if (!count) throw conflict('This report is not open');
  res.status(204).end();
});

const actions = {
  NONE: null,
  SUSPEND_USER: 'USER',
  SUSPEND_BRANCH: 'BRANCH',
  REJECT_PRODUCT: 'PRODUCT',
  DEACTIVATE_LISTING: 'LISTING',
  HIDE_REVIEW: 'REVIEW',
  DELETE_MESSAGE: 'MESSAGE',
} as const;

reportsRouter.post('/moderation/reports/:id/resolve', requireModerator, async (req, res) => {
  const id = idParam(req);
  const body = parse(
    z.object({
      action: z.enum(Object.keys(actions) as [keyof typeof actions, ...(keyof typeof actions)[]]),
      dismiss: z.boolean().default(false),
      note: z.string().max(2000).optional(),
    }),
    req.body,
  );
  const report = await prisma.moderationReport.findUnique({ where: { id } });
  if (!report) throw notFound('Report');
  if (body.dismiss && body.action !== 'NONE') throw badRequest('A dismissed report cannot have an action');
  const targetId = report[targetField[report.targetType]];
  if (body.action !== 'NONE') {
    if (actions[body.action] !== report.targetType) throw badRequest('That action does not fit this report');
    if (!targetId) throw conflict('The reported item no longer exists');
  }
  if (body.action === 'SUSPEND_USER') {
    if (req.user!.role !== 'ADMIN') throw forbidden('Only an admin can suspend users');
    if (targetId === req.user!.id) throw forbidden('You cannot suspend yourself');
  }

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.moderationReport.updateMany({
      where: { id, status: { in: ['OPEN', 'IN_REVIEW'] } },
      data: {
        status: body.dismiss ? 'DISMISSED' : 'ACTION_TAKEN',
        assigneeId: req.user!.id,
        resolutionNote: body.note,
        resolvedAt: new Date(),
      },
    });
    if (!count) throw conflict('This report is already resolved');
    if (!targetId) return;
    const where = { id: targetId };
    switch (body.action) {
      case 'SUSPEND_USER':
        await tx.user.update({ where, data: { status: 'SUSPENDED' } });
        await tx.session.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } });
        await audit(req, 'user.suspend', 'User', targetId, {}, tx);
        break;
      case 'SUSPEND_BRANCH':
        await tx.shopBranch.update({ where, data: { status: 'SUSPENDED' } });
        await audit(req, 'branch.suspend', 'ShopBranch', targetId, {}, tx);
        break;
      case 'REJECT_PRODUCT':
        await tx.product.update({ where, data: { status: 'REJECTED' } });
        await audit(req, 'product.reject', 'Product', targetId, {}, tx);
        break;
      case 'DEACTIVATE_LISTING':
        await tx.branchListing.update({ where, data: { isActive: false } });
        await audit(req, 'listing.deactivate', 'BranchListing', targetId, {}, tx);
        break;
      case 'HIDE_REVIEW':
        await tx.review.update({ where, data: { status: 'HIDDEN' } });
        await audit(req, 'review.hide', 'Review', targetId, {}, tx);
        break;
      case 'DELETE_MESSAGE': {
        const message = await tx.message.update({ where, data: { deletedAt: new Date() } });
        const latest = await tx.message.findFirst({ where: { roomId: message.roomId }, orderBy: newestFirst });
        if (latest?.id === message.id) {
          await tx.chatRoom.update({ where: { id: message.roomId }, data: { lastMessagePreview: 'Message deleted' } });
        }
        await audit(req, 'message.delete', 'Message', targetId, {}, tx);
        break;
      }
    }
  });
  if (body.action === 'SUSPEND_USER' && targetId) disconnectUser(targetId);
  if (report.reporterId) {
    await notify([
      {
        userId: report.reporterId,
        type: 'MODERATION_UPDATE',
        title: 'Your report was reviewed',
        body: body.dismiss ? 'No action was needed' : 'Thank you. Action was taken',
        data: { reportId: id },
        dedupeKey: `report:${id}`,
      },
    ]);
  }
  res.status(204).end();
});

reportsRouter.post('/moderation/listings/:id/restore', requireModerator, async (req, res) => {
  const id = idParam(req);
  await prisma.branchListing.update({ where: { id }, data: { isActive: true } });
  await audit(req, 'listing.restore', 'BranchListing', id);
  res.status(204).end();
});
