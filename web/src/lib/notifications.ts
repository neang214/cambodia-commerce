import type { NotificationItem } from '../types/api';

export function resolveNotificationTarget(n: NotificationItem): string {
  const d = (n.data ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof d[k] === 'string' && d[k] ? (d[k] as string) : null);

  if (n.type === 'CHAT_MESSAGE' || str('roomId')) {
    const roomId = str('roomId');
    const branchId = str('branchId');
    const isMerchantSide = str('recipientSide') === 'MERCHANT';
    const qs = new URLSearchParams();
    if (isMerchantSide && branchId) qs.set('branchId', branchId);
    if (roomId) qs.set('roomId', roomId);
    const query = qs.toString();
    return query ? `/chat?${query}` : '/chat';
  }

  if (n.type === 'PRICE_DROP' || n.type === 'RESTOCK' || str('productSlug') || str('productId')) {
    const target = str('productSlug') ?? str('productId');
    return target ? `/products/${target}` : '/';
  }

  if (n.type === 'REVIEW_REPLY' || str('reviewId')) {
    const branchId = str('branchId');
    return branchId ? `/branches/${branchId}` : '/nearby';
  }

  if (n.type === 'VERIFICATION_UPDATE' || str('merchantId') || str('staffId')) {
    return '/merchant';
  }

  return '/account';
}
