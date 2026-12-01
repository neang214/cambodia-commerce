import { localizedName, t } from './i18n';
import type { ChatRoom, Locale } from '../types/api';

export type ChatFilter = 'all' | 'buying' | 'shop';

/** Determines whether the current user is acting as the merchant side of a room. */
export function isMerchantRoom(room: ChatRoom, userId: string): boolean {
  return room.viewerSide ? room.viewerSide === 'MERCHANT' : room.buyerId !== userId;
}

/** Primary display title for a conversation from the viewer's perspective. */
export function getRoomDisplayTitle(room: ChatRoom, userId: string, locale: Locale): string {
  if (isMerchantRoom(room, userId)) {
    return room.buyer?.displayName ?? t(locale, 'chat_customer');
  }
  return room.branch ? localizedName(locale, room.branch.name, room.branch.nameKm) : t(locale, 'chat_shop');
}

/** Filters unified conversations by view tab, optional branch deep-link, and search text. */
export function filterChatRooms(
  rooms: ChatRoom[],
  opts: { userId: string; locale: Locale; filter: ChatFilter; query: string; branchId?: string },
): ChatRoom[] {
  const q = opts.query.trim().toLowerCase();
  return rooms.filter((room) => {
    if (opts.branchId && room.branchId !== opts.branchId) return false;
    const merchantSide = isMerchantRoom(room, opts.userId);
    if (opts.filter === 'buying' && merchantSide) return false;
    if (opts.filter === 'shop' && !merchantSide) return false;
    if (!q) return true;

    const haystacks = [
      room.buyer?.displayName,
      room.branch?.name,
      room.branch?.nameKm,
      room.lastMessagePreview,
      getRoomDisplayTitle(room, opts.userId, opts.locale),
    ];
    return haystacks.some((value) => Boolean(value && value.toLowerCase().includes(q)));
  });
}
