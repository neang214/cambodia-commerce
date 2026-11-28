import { describe, expect, it } from 'vitest';
import { resolveNotificationTarget } from '../lib/notifications';
import type { NotificationItem } from '../types/api';

const make = (partial: Partial<NotificationItem>): NotificationItem => ({
  id: 'n1',
  type: 'SYSTEM',
  title: 'Test',
  body: 'Body',
  readAt: null,
  createdAt: new Date().toISOString(),
  ...partial,
});

describe('resolveNotificationTarget', () => {
  it('routes buyer chat notifications directly to the room', () => {
    expect(
      resolveNotificationTarget(make({ type: 'CHAT_MESSAGE', data: { roomId: 'room-1', branchId: 'branch-1', recipientSide: 'BUYER' } })),
    ).toBe('/chat?roomId=room-1');
  });

  it('routes merchant chat notifications to the shop inbox and room', () => {
    expect(
      resolveNotificationTarget(
        make({ type: 'CHAT_MESSAGE', data: { roomId: 'room-1', branchId: 'branch-1', recipientSide: 'MERCHANT' } }),
      ),
    ).toBe('/chat?branchId=branch-1&roomId=room-1');
  });

  it('routes price-drop and restock alerts to the product page', () => {
    expect(resolveNotificationTarget(make({ type: 'PRICE_DROP', data: { productSlug: 'coca-cola', productId: 'p1' } }))).toBe(
      '/products/coca-cola',
    );
    expect(resolveNotificationTarget(make({ type: 'RESTOCK', data: { productId: 'p2' } }))).toBe('/products/p2');
  });

  it('routes review notifications to the shop branch', () => {
    expect(resolveNotificationTarget(make({ type: 'REVIEW_REPLY', data: { reviewId: 'r1', branchId: 'b1' } }))).toBe('/branches/b1');
  });

  it('routes verification and team invites to the merchant center', () => {
    expect(resolveNotificationTarget(make({ type: 'VERIFICATION_UPDATE', data: { requestId: 'req1' } }))).toBe('/merchant');
    expect(resolveNotificationTarget(make({ type: 'SYSTEM', data: { merchantId: 'm1', staffId: 's1' } }))).toBe('/merchant');
  });
});
