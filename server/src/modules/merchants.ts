import { Router } from 'express';
import { z } from 'zod';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { emailSchema, idParam, newestFirst, parse, phoneSchema, uniqueSlug } from '../lib/http';
import { ALL_PERMISSIONS, assertMerchant, type Membership } from '../lib/access';
import { prisma } from '../lib/prisma';
import { notify } from '../lib/notify';
import { audit } from '../lib/audit';
import { requireAuth } from '../middleware/auth';
import { writeLimit } from '../middleware/limits';
import { env } from '../config/env';
import { destinationOf } from './auth';
import { ownPublicImage } from './media';

export const merchantsRouter = Router();

const merchantShape = {
  businessName: z.string().trim().min(2).max(180),
  businessNameKm: z.string().trim().max(180).nullable().optional(),
  description: z.string().max(3000).nullable().optional(),
  contactPhone: phoneSchema.nullable().optional(),
  contactEmail: emailSchema.nullable().optional(),
  registrationNumber: z.string().max(60).nullable().optional(),
  taxId: z.string().max(60).nullable().optional(),
  logoMediaId: z.uuid().optional(),
};

merchantsRouter.post('/merchants', requireAuth, writeLimit, async (req, res) => {
  const { logoMediaId, ...body } = parse(z.object(merchantShape), req.body);
  const userId = req.user!.id;
  if ((await prisma.merchantAccount.count({ where: { ownerId: userId, deletedAt: null } })) >= 5) {
    throw conflict('You can own up to 5 businesses');
  }
  const logoUrl = logoMediaId ? (await ownPublicImage(userId, logoMediaId)).url : undefined;
  const merchant = await prisma.$transaction(async (tx) => {
    const row = await tx.merchantAccount.create({ data: { ...body, logoUrl, ownerId: userId, slug: uniqueSlug(body.businessName) } });
    await tx.merchantStaff.create({
      data: {
        merchantId: row.id,
        userId,
        role: 'OWNER',
        status: 'ACTIVE',
        allBranches: true,
        permissions: ALL_PERMISSIONS,
        joinedAt: new Date(),
      },
    });
    await tx.user.updateMany({ where: { id: userId, role: 'BUYER' }, data: { role: 'MERCHANT' } });
    return row;
  });
  res.status(201).json(merchant);
});

merchantsRouter.get('/merchants/mine', requireAuth, async (req, res) => {
  const data = await prisma.merchantAccount.findMany({
    where: {
      deletedAt: null,
      OR: [{ ownerId: req.user!.id }, { staff: { some: { userId: req.user!.id, status: 'ACTIVE' } } }],
    },
    orderBy: newestFirst,
  });
  res.json({ data });
});

merchantsRouter.get('/merchants/:id', requireAuth, async (req, res) => {
  const id = idParam(req);
  const membership = await assertMerchant(req.user!.id, id);
  const merchant = await prisma.merchantAccount.findUniqueOrThrow({ where: { id } });
  const { taxId, registrationNumber, ...rest } = merchant;
  res.json({ ...rest, ...(membership.isOwner ? { taxId, registrationNumber } : {}), membership });
});

merchantsRouter.patch('/merchants/:id', requireAuth, async (req, res) => {
  const id = idParam(req);
  const m = await assertMerchant(req.user!.id, id, 'MANAGE_BRANCH');
  if (!m.isOwner) throw forbidden('Only the owner can edit the business');
  const { logoMediaId, ...body } = parse(z.object(merchantShape).partial(), req.body);
  const logoUrl = logoMediaId ? (await ownPublicImage(req.user!.id, logoMediaId)).url : undefined;
  res.json(await prisma.merchantAccount.update({ where: { id }, data: { ...body, logoUrl } }));
});

merchantsRouter.post('/merchants/:id/close', requireAuth, async (req, res) => {
  const id = idParam(req);
  const m = await assertMerchant(req.user!.id, id);
  if (!m.isOwner) throw forbidden('Only the owner can close the business');
  const now = new Date();
  await prisma.$transaction([
    prisma.branchListing.updateMany({ where: { merchantId: id }, data: { isActive: false } }),
    prisma.shopBranch.updateMany({ where: { merchantId: id }, data: { status: 'CLOSED', deletedAt: now } }),
    prisma.promotion.updateMany({ where: { merchantId: id, status: { not: 'ENDED' } }, data: { status: 'CANCELLED' } }),
    prisma.merchantStaff.updateMany({ where: { merchantId: id }, data: { status: 'REVOKED', revokedAt: now } }),
    prisma.merchantAccount.update({ where: { id }, data: { status: 'CLOSED', deletedAt: now } }),
  ]);
  await audit(req, 'merchant.close', 'MerchantAccount', id);
  res.status(204).end();
});

// Staff
const permissionSchema = z.enum(ALL_PERMISSIONS as [string, ...string[]]) as z.ZodType<(typeof ALL_PERMISSIONS)[number]>;
const accessShape = {
  role: z.enum(['MANAGER', 'STAFF']),
  permissions: z.array(permissionSchema).max(ALL_PERMISSIONS.length),
  allBranches: z.boolean(),
  branchIds: z.array(z.uuid()).max(100),
};

type Access = { permissions: string[]; allBranches: boolean; branchIds: string[] };

/** Nobody can hand out (or take control of) more access than they hold themselves. */
function assertWithin(actor: Membership, target: Access) {
  if (actor.isOwner) return;
  if (target.permissions.some((p) => !actor.permissions.includes(p as never))) {
    throw forbidden('You cannot manage permissions you do not have');
  }
  if (!actor.allBranches && (target.allBranches || target.branchIds.some((b) => !actor.branchIds.includes(b)))) {
    throw forbidden('You cannot manage access to branches outside your own');
  }
}

async function assertOwnBranches(merchantId: string, branchIds: string[]) {
  const unique = [...new Set(branchIds)];
  const count = await prisma.shopBranch.count({ where: { id: { in: unique }, merchantId, deletedAt: null } });
  if (count !== unique.length) throw badRequest('Unknown branch');
  return unique;
}

merchantsRouter.get('/merchants/:id/staff', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  await assertMerchant(req.user!.id, merchantId, 'MANAGE_STAFF');
  const data = await prisma.merchantStaff.findMany({
    where: { merchantId },
    include: {
      user: { select: { id: true, displayName: true, phone: true, email: true, avatarUrl: true } },
      branchAccess: { select: { branchId: true } },
    },
    orderBy: newestFirst,
  });
  res.json({ data });
});

merchantsRouter.post('/merchants/:id/staff', requireAuth, writeLimit, async (req, res) => {
  const merchantId = idParam(req);
  const actor = await assertMerchant(req.user!.id, merchantId, 'MANAGE_STAFF');
  const body = parse(z.object({ ...accessShape, phone: phoneSchema.optional(), email: emailSchema.optional() }), req.body);
  assertWithin(actor, body);
  const branchIds = body.allBranches ? [] : await assertOwnBranches(merchantId, body.branchIds);
  const { field, value } = destinationOf(body);
  const user = await prisma.user.findFirst({
    where: {
      [field]: value,
      status: 'ACTIVE',
      ...(env.REQUIRE_OTP ? { [`${field}VerifiedAt`]: { not: null } } : {}),
    },
  });
  if (!user) {
    throw notFound(
      env.REQUIRE_OTP ? 'Verified user (they need to register and verify this contact first)' : 'Active user with this phone or email',
    );
  }
  const merchant = await prisma.merchantAccount.findUniqueOrThrow({ where: { id: merchantId } });
  const existing = await prisma.merchantStaff.findUnique({ where: { merchantId_userId: { merchantId, userId: user.id } } });
  if (user.id === merchant.ownerId || (existing && existing.status !== 'REVOKED')) throw conflict('This person is already on the team');

  const data = {
    role: body.role,
    permissions: body.permissions,
    allBranches: body.allBranches,
    status: 'INVITED' as const,
    invitedById: req.user!.id,
    revokedAt: null,
    joinedAt: null,
  };
  const staff = await prisma.$transaction(async (tx) => {
    const row = await tx.merchantStaff.upsert({
      where: { merchantId_userId: { merchantId, userId: user.id } },
      create: { ...data, merchantId, userId: user.id },
      update: data,
    });
    await tx.merchantStaffBranch.deleteMany({ where: { staffId: row.id } });
    await tx.merchantStaffBranch.createMany({ data: branchIds.map((branchId) => ({ staffId: row.id, branchId, merchantId })) });
    return row;
  });
  await notify([
    {
      userId: user.id,
      type: 'SYSTEM',
      title: 'Team invitation',
      body: `${merchant.businessName} invited you to join their team`,
      data: { staffId: staff.id, merchantId },
    },
  ]);
  res.status(201).json(staff);
});

async function manageableStaff(userId: string, merchantId: string, staffId: string) {
  const actor = await assertMerchant(userId, merchantId, 'MANAGE_STAFF');
  const staff = await prisma.merchantStaff.findFirst({
    where: { id: staffId, merchantId },
    include: { branchAccess: true, merchant: true },
  });
  if (!staff) throw notFound('Staff member');
  if (staff.userId === staff.merchant.ownerId) throw forbidden('The owner cannot be changed');
  if (staff.userId === userId) throw forbidden('You cannot change your own access');
  const current = { permissions: staff.permissions, allBranches: staff.allBranches, branchIds: staff.branchAccess.map((b) => b.branchId) };
  assertWithin(actor, current);
  return { actor, staff, current };
}

merchantsRouter.patch('/merchants/:id/staff/:staffId', requireAuth, async (req, res) => {
  const merchantId = idParam(req);
  const { actor, staff, current } = await manageableStaff(req.user!.id, merchantId, idParam(req, 'staffId'));
  if (staff.status === 'REVOKED') throw conflict('This staff member was revoked');
  const body = parse(z.object(accessShape).partial(), req.body);
  const next = {
    permissions: body.permissions ?? current.permissions,
    allBranches: body.allBranches ?? current.allBranches,
    branchIds: body.branchIds ?? current.branchIds,
  };
  assertWithin(actor, next);
  const branchIds = next.allBranches ? [] : await assertOwnBranches(merchantId, next.branchIds);
  await prisma.$transaction([
    prisma.merchantStaff.update({
      where: { id: staff.id },
      data: { role: body.role, permissions: next.permissions as never, allBranches: next.allBranches },
    }),
    prisma.merchantStaffBranch.deleteMany({ where: { staffId: staff.id } }),
    prisma.merchantStaffBranch.createMany({ data: branchIds.map((branchId) => ({ staffId: staff.id, branchId, merchantId })) }),
  ]);
  await audit(req, 'staff.update', 'MerchantStaff', staff.id, { after: next });
  res.status(204).end();
});

merchantsRouter.delete('/merchants/:id/staff/:staffId', requireAuth, async (req, res) => {
  const { staff } = await manageableStaff(req.user!.id, idParam(req), idParam(req, 'staffId'));
  await prisma.merchantStaff.update({ where: { id: staff.id }, data: { status: 'REVOKED', revokedAt: new Date() } });
  await audit(req, 'staff.revoke', 'MerchantStaff', staff.id);
  res.status(204).end();
});

merchantsRouter.post('/staff-invites/:id/:answer', requireAuth, async (req, res) => {
  const answer = parse(z.enum(['accept', 'decline']), req.params.answer);
  const id = idParam(req);
  const accept = answer === 'accept';
  const { count } = await prisma.merchantStaff.updateMany({
    where: { id, userId: req.user!.id, status: 'INVITED' },
    data: accept ? { status: 'ACTIVE', joinedAt: new Date() } : { status: 'REVOKED', revokedAt: new Date() },
  });
  if (!count) throw notFound('Invitation');
  if (accept) await prisma.user.updateMany({ where: { id: req.user!.id, role: 'BUYER' }, data: { role: 'MERCHANT' } });
  res.status(204).end();
});
