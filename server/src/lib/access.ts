import type { Prisma, StaffPermission } from '@prisma/client';
import { forbidden, notFound } from './errors';
import { prisma } from './prisma';

export const ALL_PERMISSIONS: StaffPermission[] = [
  'MANAGE_BRANCH',
  'MANAGE_STAFF',
  'MANAGE_LISTINGS',
  'UPDATE_PRICES',
  'UPDATE_STOCK',
  'MANAGE_PROMOTIONS',
  'REPLY_CHAT',
  'REPLY_REVIEWS',
  'VIEW_ANALYTICS',
];

export const publicBranchWhere = {
  status: 'ACTIVE',
  deletedAt: null,
  merchant: { status: 'ACTIVE', deletedAt: null },
} satisfies Prisma.ShopBranchWhereInput;

export const publicListingWhere = {
  isActive: true,
  branch: publicBranchWhere,
  product: { status: 'ACTIVE', deletedAt: null },
} satisfies Prisma.BranchListingWhereInput;

export type Membership = {
  merchantId: string;
  isOwner: boolean;
  permissions: StaffPermission[];
  allBranches: boolean;
  branchIds: string[];
  staffId: string | null;
};

export async function getMembership(userId: string, merchantId: string): Promise<Membership | null> {
  const merchant = await prisma.merchantAccount.findFirst({
    where: { id: merchantId, deletedAt: null },
    select: {
      ownerId: true,
      staff: { where: { userId, status: 'ACTIVE' }, include: { branchAccess: true } },
    },
  });
  if (!merchant) return null;
  const staff = merchant.staff[0];
  if (merchant.ownerId === userId) {
    return { merchantId, isOwner: true, permissions: ALL_PERMISSIONS, allBranches: true, branchIds: [], staffId: staff?.id ?? null };
  }
  if (!staff) return null;
  return {
    merchantId,
    isOwner: false,
    permissions: staff.permissions,
    allBranches: staff.allBranches,
    branchIds: staff.branchAccess.map((b) => b.branchId),
    staffId: staff.id,
  };
}

export const canUseBranch = (m: Membership, branchId: string) => m.isOwner || m.allBranches || m.branchIds.includes(branchId);

/** Throws unless the user holds `permission` in this merchant (and branch, if given). */
export async function assertMerchant(userId: string, merchantId: string, permission?: StaffPermission, branchId?: string) {
  const merchant = await prisma.merchantAccount.findFirst({
    where: { id: merchantId, deletedAt: null },
    select: { status: true },
  });
  if (!merchant) throw notFound('Merchant');
  const m = await getMembership(userId, merchantId);
  if (!m) throw forbidden();
  if (permission && !m.permissions.includes(permission)) throw forbidden(`Missing permission: ${permission}`);
  if (branchId && !canUseBranch(m, branchId)) throw forbidden('No access to this branch');
  if (permission && merchant.status === 'SUSPENDED') throw forbidden('This business is suspended');
  return m;
}

export async function assertBranch(userId: string, branchId: string, permission?: StaffPermission) {
  const branch = await prisma.shopBranch.findFirst({ where: { id: branchId, deletedAt: null } });
  if (!branch) throw notFound('Branch');
  const membership = await assertMerchant(userId, branch.merchantId, permission, branchId);
  return { branch, membership };
}

export async function assertListing(userId: string, listingId: string, permission: StaffPermission) {
  const listing = await prisma.branchListing.findUnique({ where: { id: listingId } });
  if (!listing) throw notFound('Listing');
  await assertBranch(userId, listing.branchId, permission);
  return listing;
}

/** Users who currently hold a permission for a branch (owner included). */
export async function branchUserIds(branchId: string, permission: StaffPermission): Promise<string[]> {
  const branch = await prisma.shopBranch.findUnique({
    where: { id: branchId },
    select: { merchantId: true, merchant: { select: { ownerId: true } } },
  });
  if (!branch) return [];
  const staff = await prisma.merchantStaff.findMany({
    where: {
      merchantId: branch.merchantId,
      status: 'ACTIVE',
      permissions: { has: permission },
      user: { status: 'ACTIVE' },
      OR: [{ allBranches: true }, { branchAccess: { some: { branchId } } }],
    },
    select: { userId: true },
  });
  return [...new Set([branch.merchant.ownerId, ...staff.map((s) => s.userId)])];
}

/** Branches where `userId` currently holds `permission` (owner or active staff). */
export async function userBranchIds(userId: string, permission: StaffPermission): Promise<string[]> {
  const [owned, staffRows] = await Promise.all([
    prisma.shopBranch.findMany({
      where: { deletedAt: null, merchant: { ownerId: userId, deletedAt: null } },
      select: { id: true },
    }),
    prisma.merchantStaff.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        permissions: { has: permission },
        merchant: { deletedAt: null },
      },
      select: {
        allBranches: true,
        branchAccess: { select: { branchId: true } },
        merchant: { select: { branches: { where: { deletedAt: null }, select: { id: true } } } },
      },
    }),
  ]);

  const ids = new Set(owned.map((b) => b.id));
  for (const s of staffRows) {
    const merchantBranchIds = s.merchant.branches.map((b) => b.id);
    if (s.allBranches) {
      for (const id of merchantBranchIds) ids.add(id);
    } else {
      const activeSet = new Set(merchantBranchIds);
      for (const a of s.branchAccess) {
        if (activeSet.has(a.branchId)) ids.add(a.branchId);
      }
    }
  }
  return [...ids];
}
