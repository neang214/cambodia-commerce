import { Router } from 'express';
import { z } from 'zod';
import type { AuthenticityBadge } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound, tooMany } from '../lib/errors';
import { cursorArgs, idParam, newestFirst, pageResult, pageShape, parse } from '../lib/http';
import { latSchema, lngSchema } from '../lib/geo';
import { assertBranch, assertMerchant, branchUserIds, getMembership, publicBranchWhere, publicListingWhere } from '../lib/access';
import { prisma } from '../lib/prisma';
import { notify } from '../lib/notify';
import { audit } from '../lib/audit';
import { requireAuth, requireModerator } from '../middleware/auth';
import { writeLimit } from '../middleware/limits';
import { ownMedia, ownPublicImage } from './media';

export const trustRouter = Router();

// ───────────── Crowdsourced price votes ─────────────
trustRouter.post('/listings/:id/votes', requireAuth, writeLimit, async (req, res) => {
  const listingId = idParam(req);
  const body = parse(
    z.object({
      type: z.enum(['VERIFIED', 'OUTDATED', 'WRONG_ITEM']),
      mediaId: z.uuid().optional(), // photo proof
      seenPriceUsd: z.number().positive().max(1_000_000).optional(),
      seenPriceKhr: z.number().int().positive().max(2_000_000_000).optional(),
      note: z.string().max(500).optional(),
      latitude: latSchema.optional(),
      longitude: lngSchema.optional(),
    }),
    req.body,
  );
  const userId = req.user!.id;
  const listing = await prisma.branchListing.findFirst({ where: { id: listingId, ...publicListingWhere } });
  if (!listing) throw notFound('Listing');
  if (await getMembership(userId, listing.merchantId)) throw forbidden('You cannot vote on your own shop');
  if ((await prisma.priceVote.count({ where: { userId, createdAt: { gt: new Date(Date.now() - 86_400_000) } } })) >= 50) {
    throw tooMany('Daily vote limit reached');
  }
  const { mediaId, ...data } = body;
  const imageUrl = mediaId ? (await ownPublicImage(userId, mediaId)).url : undefined;
  const vote = await prisma.$transaction(async (tx) => {
    const row = await tx.priceVote.create({ data: { ...data, imageUrl, listingId, userId, priceVersionAt: listing.priceUpdatedAt } });
    // Only count the vote if the price has not changed in the meantime.
    await tx.branchListing.updateMany({
      where: { id: listingId, priceUpdatedAt: listing.priceUpdatedAt },
      data:
        body.type === 'VERIFIED' ? { verifiedVotes: { increment: 1 }, lastVerifiedAt: new Date() } : { disputedVotes: { increment: 1 } },
    });
    return row;
  });
  res.status(201).json(vote);
});

trustRouter.get('/moderation/price-votes', requireModerator, async (req, res) => {
  const q = parse(z.object({ ...pageShape, status: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']).default('PENDING') }), req.query);
  const rows = await prisma.priceVote.findMany({
    where: { status: q.status, type: { not: 'VERIFIED' } },
    include: {
      listing: { include: { product: true, branch: { select: { id: true, name: true } } } },
      user: { select: { id: true, displayName: true } },
    },
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  res.json(pageResult(rows, q.limit));
});

trustRouter.post('/moderation/price-votes/:id', requireModerator, async (req, res) => {
  const id = idParam(req);
  const { decision } = parse(z.object({ decision: z.enum(['ACCEPTED', 'REJECTED']) }), req.body);
  const vote = await prisma.priceVote.findUnique({ where: { id } });
  if (!vote) throw notFound('Vote');
  if (vote.userId === req.user!.id) throw forbidden('You cannot review your own vote');
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.priceVote.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: decision, moderatedById: req.user!.id, moderatedAt: new Date() },
    });
    if (!count) throw conflict('This vote was already reviewed');
    if (decision === 'REJECTED') {
      const field = vote.type === 'VERIFIED' ? 'verifiedVotes' : 'disputedVotes';
      await tx.branchListing.updateMany({
        where: { id: vote.listingId, priceUpdatedAt: vote.priceVersionAt, [field]: { gt: 0 } },
        data: { [field]: { decrement: 1 } },
      });
    }
  });
  res.status(204).end();
});

// ───────────── Reviews ─────────────
const reviewShape = {
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(160).nullable().optional(),
  body: z.string().trim().max(4000).nullable().optional(),
};
const mediaShape = {
  mediaIds: z.array(z.uuid()).max(6).default([]), // public photos
  receiptMediaIds: z.array(z.uuid()).max(2).default([]), // private
};

const publicReview = {
  id: true,
  branchId: true,
  productId: true,
  rating: true,
  title: true,
  body: true,
  authenticityBadge: true,
  merchantReply: true,
  merchantRepliedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, displayName: true, avatarUrl: true } },
  media: { where: { isReceipt: false }, orderBy: { sortOrder: 'asc' as const }, select: { media: { select: { url: true } } } },
};

trustRouter.get('/merchants/:id/reviews', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  const m = await assertMerchant(req.user!.id, merchantId, 'REPLY_REVIEWS');
  const q = parse(
    z.object({
      ...pageShape,
      filter: z.enum(['all', 'unreplied']).default('all'),
      branchId: z.uuid().optional(),
    }),
    req.query,
  );
  if (q.branchId && !m.isOwner && !m.allBranches && !m.branchIds.includes(q.branchId)) {
    throw forbidden('No access to this branch');
  }
  const branchWhere = q.branchId
    ? { branchId: q.branchId }
    : m.isOwner || m.allBranches
      ? { branch: { merchantId, deletedAt: null } }
      : { branchId: { in: m.branchIds } };

  const rows = await prisma.review.findMany({
    where: {
      status: 'PUBLISHED',
      ...branchWhere,
      ...(q.filter === 'unreplied' ? { merchantReply: null } : {}),
    },
    select: {
      ...publicReview,
      branch: { select: { id: true, name: true, nameKm: true, slug: true } },
    },
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  res.json(pageResult(rows, q.limit));
});

trustRouter.get('/branches/:id/reviews', async (req, res) => {
  const branchId = idParam(req);
  const q = parse(z.object({ ...pageShape, productId: z.uuid().optional() }), req.query);
  const rows = await prisma.review.findMany({
    where: { branchId, productId: q.productId, status: 'PUBLISHED', branch: publicBranchWhere },
    select: publicReview,
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  res.json(pageResult(rows, q.limit));
});

async function reviewMedia(userId: string, body: { mediaIds: string[]; receiptMediaIds: string[] }) {
  const photos = await ownMedia(userId, body.mediaIds, 'PUBLIC');
  const receipts = await ownMedia(userId, body.receiptMediaIds, 'PRIVATE', false);
  return {
    badge: (photos.length ? 'PHOTO_PROOF' : 'NONE') as AuthenticityBadge,
    rows: [
      ...photos.map((m, i) => ({ mediaId: m.id, isReceipt: false, sortOrder: i })),
      ...receipts.map((m, i) => ({ mediaId: m.id, isReceipt: true, sortOrder: i })),
    ],
  };
}

trustRouter.post('/branches/:id/reviews', requireAuth, writeLimit, async (req, res) => {
  const branchId = idParam(req);
  const body = parse(z.object({ ...reviewShape, ...mediaShape, productId: z.uuid().optional() }), req.body);
  const userId = req.user!.id;
  const branch = await prisma.shopBranch.findFirst({ where: { id: branchId, ...publicBranchWhere } });
  if (!branch) throw notFound('Branch');
  if (await getMembership(userId, branch.merchantId)) throw forbidden('You cannot review your own shop');
  if (body.productId && !(await prisma.branchListing.findFirst({ where: { branchId, productId: body.productId } }))) {
    throw badRequest('This branch does not sell that product');
  }
  if (await prisma.review.findFirst({ where: { authorId: userId, branchId, productId: body.productId ?? null } })) {
    throw conflict('You already reviewed this. Edit your review instead');
  }
  const media = await reviewMedia(userId, body);
  const { mediaIds: _m, receiptMediaIds: _r, ...data } = body;
  const review = await prisma.$transaction(async (tx) => {
    const row = await tx.review.create({ data: { ...data, branchId, authorId: userId, authenticityBadge: media.badge } });
    await tx.reviewMedia.createMany({ data: media.rows.map((m) => ({ ...m, reviewId: row.id })) });
    return row;
  });
  await notify(
    (await branchUserIds(branchId, 'REPLY_REVIEWS')).map((id) => ({
      userId: id,
      type: 'SYSTEM' as const,
      title: 'New review',
      body: `${branch.name} received a ${body.rating}-star review`,
      data: { reviewId: review.id, branchId },
      dedupeKey: `review:${review.id}:${id}`,
    })),
  );
  res.status(201).json(review);
});

async function ownEditableReview(userId: string, id: string) {
  const review = await prisma.review.findFirst({ where: { id, authorId: userId } });
  if (!review) throw notFound('Review');
  if (review.status === 'HIDDEN' || review.status === 'REMOVED') throw forbidden('A moderator removed this review');
  return review;
}

/** Editing drops any moderator badge, because the content it checked has changed. */
trustRouter.put('/reviews/:id', requireAuth, async (req, res) => {
  const review = await ownEditableReview(req.user!.id, idParam(req));
  const body = parse(z.object({ ...reviewShape, ...mediaShape }), req.body);
  const existing = await prisma.reviewMedia.findMany({ where: { reviewId: review.id }, include: { media: true } });
  const media = await reviewMedia(req.user!.id, body);
  const { mediaIds: _m, receiptMediaIds: _r, ...data } = body;
  await prisma.$transaction([
    prisma.review.update({ where: { id: review.id }, data: { ...data, authenticityBadge: media.badge } }),
    prisma.reviewMedia.deleteMany({ where: { reviewId: review.id, mediaId: { in: existing.map((e) => e.mediaId) } } }),
    prisma.reviewMedia.createMany({ data: media.rows.map((m) => ({ ...m, reviewId: review.id })) }),
  ]);
  res.status(204).end();
});

trustRouter.delete('/reviews/:id', requireAuth, async (req, res) => {
  const review = await ownEditableReview(req.user!.id, idParam(req));
  await prisma.review.delete({ where: { id: review.id } });
  res.status(204).end();
});

trustRouter.put('/reviews/:id/reply', requireAuth, async (req, res) => {
  const id = idParam(req);
  const { reply } = parse(z.object({ reply: z.string().trim().min(1).max(2000).nullable() }), req.body);
  const review = await prisma.review.findFirst({ where: { id, status: 'PUBLISHED' } });
  if (!review) throw notFound('Review');
  await assertBranch(req.user!.id, review.branchId, 'REPLY_REVIEWS');
  await prisma.review.update({
    where: { id },
    data: { merchantReply: reply, merchantReplyById: reply ? req.user!.id : null, merchantRepliedAt: reply ? new Date() : null },
  });
  if (reply) {
    await notify([
      {
        userId: review.authorId,
        type: 'REVIEW_REPLY',
        title: 'The shop replied to your review',
        body: reply.slice(0, 150),
        data: { reviewId: id, branchId: review.branchId },
        dedupeKey: `reply:${id}`,
      },
    ]);
  }
  res.status(204).end();
});

/** Moderator view with receipts, plus badge and visibility changes. */
trustRouter.get('/moderation/reviews/:id', requireModerator, async (req, res) => {
  const review = await prisma.review.findUnique({ where: { id: idParam(req) }, include: { media: { include: { media: true } } } });
  if (!review) throw notFound('Review');
  res.json(review);
});

trustRouter.patch('/moderation/reviews/:id', requireModerator, async (req, res) => {
  const id = idParam(req);
  const body = parse(
    z.object({
      status: z.enum(['PUBLISHED', 'HIDDEN', 'REMOVED']).optional(),
      authenticityBadge: z.enum(['NONE', 'PHOTO_PROOF', 'RECEIPT_VERIFIED', 'AUTHENTICITY_VERIFIED']).optional(),
    }),
    req.body,
  );
  await prisma.review.update({ where: { id }, data: body });
  await audit(req, 'review.moderate', 'Review', id, { after: body });
  res.status(204).end();
});

// ───────────── Verification requests ─────────────
const documents = z
  .array(
    z.object({
      mediaId: z.uuid(),
      type: z.enum([
        'NATIONAL_ID',
        'PASSPORT',
        'BUSINESS_REGISTRATION',
        'TAX_CERTIFICATE',
        'STORE_PHOTO',
        'SUPPLIER_INVOICE',
        'IMPORT_CERTIFICATE',
        'DISTRIBUTOR_LETTER',
        'PRODUCT_PHOTO',
        'OTHER',
      ]),
    }),
  )
  .min(1)
  .max(10);

trustRouter.post('/verifications', requireAuth, writeLimit, async (req, res) => {
  const body = parse(
    z.object({
      type: z.enum(['MERCHANT_IDENTITY', 'BUSINESS_LICENSE', 'BRANCH_LOCATION', 'PRODUCT_AUTHENTICITY', 'BRAND_AUTHORIZATION']),
      merchantId: z.uuid(),
      branchId: z.uuid().optional(),
      productId: z.uuid().optional(),
      listingId: z.uuid().optional(),
      submitterNote: z.string().max(1000).optional(),
      documents,
    }),
    req.body,
  );
  const userId = req.user!.id;
  const membership = await getMembership(userId, body.merchantId);
  if (!membership?.permissions.includes('MANAGE_BRANCH')) throw forbidden();
  if (body.type === 'BRANCH_LOCATION' && !body.branchId) throw badRequest('branchId is required');
  if (body.type === 'PRODUCT_AUTHENTICITY' && !body.listingId) throw badRequest('listingId is required');
  if (body.branchId) {
    const { branch } = await assertBranch(userId, body.branchId, 'MANAGE_BRANCH');
    if (branch.merchantId !== body.merchantId) throw badRequest('Branch belongs to another business');
  }
  let productId = body.productId;
  if (body.listingId) {
    const listing = await prisma.branchListing.findFirst({ where: { id: body.listingId, merchantId: body.merchantId } });
    if (!listing) throw notFound('Listing');
    await assertBranch(userId, listing.branchId, 'MANAGE_BRANCH');
    productId = listing.productId;
  }
  const open = await prisma.verificationRequest.findFirst({
    where: {
      merchantId: body.merchantId,
      type: body.type,
      status: { in: ['PENDING', 'IN_REVIEW', 'NEEDS_MORE_INFO'] },
      branchId: body.branchId ?? null,
      listingId: body.listingId ?? null,
    },
  });
  if (open) throw conflict('A similar request is already open');
  await ownMedia(
    userId,
    body.documents.map((d) => d.mediaId),
    'PRIVATE',
    false,
  );
  const { documents: docs, ...data } = body;
  const row = await prisma.$transaction(async (tx) => {
    const request = await tx.verificationRequest.create({ data: { ...data, productId, submittedById: userId } });
    await tx.verificationDocument.createMany({ data: docs.map((d) => ({ ...d, requestId: request.id })) });
    return request;
  });
  res.status(201).json(row);
});

trustRouter.get('/merchants/:id/verifications', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  const m = await getMembership(req.user!.id, merchantId);
  if (!m?.permissions.includes('MANAGE_BRANCH')) throw forbidden();
  res.json({
    data: await prisma.verificationRequest.findMany({ where: { merchantId }, include: { documents: true }, orderBy: newestFirst }),
  });
});

trustRouter.post('/verifications/:id/documents', requireAuth, async (req, res) => {
  const id = idParam(req);
  const body = parse(z.object({ documents }), req.body);
  const request = await prisma.verificationRequest.findUnique({ where: { id } });
  if (!request) throw notFound('Request');
  const m = await getMembership(req.user!.id, request.merchantId);
  if (!m?.permissions.includes('MANAGE_BRANCH')) throw forbidden();
  if (request.status !== 'NEEDS_MORE_INFO' && request.status !== 'PENDING') throw conflict('This request cannot be changed now');
  await ownMedia(
    req.user!.id,
    body.documents.map((d) => d.mediaId),
    'PRIVATE',
    false,
  );
  await prisma.$transaction([
    prisma.verificationDocument.createMany({ data: body.documents.map((d) => ({ ...d, requestId: id })), skipDuplicates: true }),
    prisma.verificationRequest.update({ where: { id }, data: { status: 'PENDING' } }),
  ]);
  res.status(204).end();
});

trustRouter.get('/moderation/verifications', requireModerator, async (req, res) => {
  const q = parse(
    z.object({
      ...pageShape,
      status: z.enum(['PENDING', 'IN_REVIEW', 'NEEDS_MORE_INFO', 'APPROVED', 'REJECTED', 'EXPIRED']).default('PENDING'),
    }),
    req.query,
  );
  const rows = await prisma.verificationRequest.findMany({
    where: { status: q.status },
    include: { merchant: true, branch: true, listing: { include: { product: true } }, documents: { include: { media: true } } },
    orderBy: newestFirst,
    ...cursorArgs(q),
  });
  res.json(pageResult(rows, q.limit));
});

trustRouter.post('/moderation/verifications/:id/decide', requireModerator, async (req, res) => {
  const id = idParam(req);
  const body = parse(
    z.object({
      status: z.enum(['IN_REVIEW', 'APPROVED', 'REJECTED', 'NEEDS_MORE_INFO']),
      reviewNote: z.string().max(1000).optional(),
      expiresAt: z.iso.datetime({ offset: true }).optional(),
    }),
    req.body,
  );
  const request = await prisma.verificationRequest.findUnique({ where: { id } });
  if (!request) throw notFound('Request');
  if (await getMembership(req.user!.id, request.merchantId)) throw forbidden('You cannot review your own business');

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.verificationRequest.updateMany({
      where: { id, status: { in: ['PENDING', 'IN_REVIEW'] } },
      data: { ...body, reviewerId: req.user!.id, reviewedAt: new Date() },
    });
    if (!count) throw conflict('This request was already decided');
    if (body.status === 'APPROVED') {
      // Tiers only go up here.
      if (request.type === 'MERCHANT_IDENTITY' || request.type === 'BUSINESS_LICENSE') {
        await tx.merchantAccount.updateMany({ where: { id: request.merchantId, status: 'PENDING' }, data: { status: 'ACTIVE' } });
        await tx.merchantAccount.updateMany({
          where: { id: request.merchantId, verificationTier: { in: ['UNVERIFIED', 'PHONE_VERIFIED'] } },
          data: { verificationTier: 'DOCUMENT_VERIFIED' },
        });
      }
      if (request.type === 'BRANCH_LOCATION' && request.branchId) {
        await tx.shopBranch.update({ where: { id: request.branchId }, data: { verificationTier: 'SITE_VERIFIED' } });
      }
    }
    await audit(req, `verification.${body.status.toLowerCase()}`, 'VerificationRequest', id, {}, tx);
  });
  await notify([
    {
      userId: request.submittedById,
      type: 'VERIFICATION_UPDATE',
      title: 'Verification update',
      body: `Your request is now: ${body.status.replace(/_/g, ' ').toLowerCase()}`,
      data: { requestId: id },
    },
  ]);
  res.status(204).end();
});
