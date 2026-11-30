import { describe, expect, it } from 'vitest';
import { defaultHomeForUser, isModOrAdmin, isSellerUser, resolvePostAuthPath } from '../lib/roles';

describe('role navigation helpers', () => {
  it('identifies moderator and admin accounts', () => {
    expect(isModOrAdmin({ role: 'ADMIN' })).toBe(true);
    expect(isModOrAdmin({ role: 'MODERATOR' })).toBe(true);
    expect(isModOrAdmin({ role: 'MERCHANT' })).toBe(false);
    expect(isModOrAdmin({ role: 'BUYER' })).toBe(false);
    expect(isModOrAdmin(null)).toBe(false);
  });

  it('identifies sellers by role or active membership', () => {
    expect(isSellerUser({ role: 'MERCHANT', memberships: [] })).toBe(true);
    expect(
      isSellerUser({
        role: 'BUYER',
        memberships: [
          {
            id: 'm1',
            merchantId: 'shop-1',
            role: 'STAFF',
            status: 'ACTIVE',
            permissions: [],
            allBranches: true,
            merchant: { id: 'shop-1', businessName: 'Shop', status: 'ACTIVE' },
            branchAccess: [],
          },
        ],
      }),
    ).toBe(true);
    expect(
      isSellerUser({
        role: 'BUYER',
        memberships: [
          {
            id: 'm2',
            merchantId: 'shop-2',
            role: 'STAFF',
            status: 'INVITED',
            permissions: [],
            allBranches: true,
            merchant: { id: 'shop-2', businessName: 'Shop 2', status: 'ACTIVE' },
            branchAccess: [],
          },
        ],
      }),
    ).toBe(false);
  });

  it('routes signed-in users by role or validated internal redirect', () => {
    expect(defaultHomeForUser({ role: 'ADMIN' })).toBe('/admin');
    expect(defaultHomeForUser({ role: 'MODERATOR' })).toBe('/admin');
    expect(defaultHomeForUser({ role: 'MERCHANT' })).toBe('/merchant');
    expect(defaultHomeForUser({ role: 'BUYER' })).toBe('/');

    expect(resolvePostAuthPath('/nearby?radiusM=5000', { role: 'BUYER' })).toBe('/nearby?radiusM=5000');
    expect(resolvePostAuthPath('//evil.example', { role: 'BUYER' })).toBe('/');
    expect(resolvePostAuthPath('/auth', { role: 'ADMIN' })).toBe('/admin');
  });
});
