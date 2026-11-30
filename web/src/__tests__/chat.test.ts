import { describe, expect, it } from 'vitest';
import { filterChatRooms, getRoomDisplayTitle, isMerchantRoom } from '../lib/chat';
import type { ChatRoom } from '../types/api';

const makeRoom = (partial: Partial<ChatRoom>): ChatRoom => ({
  id: 'room-1',
  buyerId: 'user-1',
  branchId: 'branch-1',
  lastMessagePreview: 'Hello',
  lastMessageAt: new Date().toISOString(),
  buyerUnreadCount: 0,
  merchantUnreadCount: 0,
  buyerBlocked: false,
  merchantBlocked: false,
  buyer: { id: 'user-1', displayName: 'Sokha', avatarUrl: null },
  branch: { id: 'branch-1', name: 'Bayon Market', nameKm: 'ផ្សារបាយ័ន', slug: 'bayon', merchant: { logoUrl: null } },
  ...partial,
});

describe('chat inbox helpers', () => {
  it('identifies buyer vs merchant side using viewerSide or buyerId fallback', () => {
    const buying = makeRoom({ buyerId: 'me', viewerSide: 'BUYER' });
    const shop = makeRoom({ id: 'room-2', buyerId: 'cust-1', viewerSide: 'MERCHANT' });
    const fallbackShop = makeRoom({ id: 'room-3', buyerId: 'cust-2' });

    expect(isMerchantRoom(buying, 'me')).toBe(false);
    expect(isMerchantRoom(shop, 'me')).toBe(true);
    expect(isMerchantRoom(fallbackShop, 'me')).toBe(true);
  });

  it('picks buyer name for merchant chats and localized branch name for buying chats', () => {
    const buying = makeRoom({ buyerId: 'me', viewerSide: 'BUYER' });
    const shop = makeRoom({
      id: 'room-2',
      buyerId: 'cust-1',
      viewerSide: 'MERCHANT',
      buyer: { id: 'cust-1', displayName: 'Dara Phan', avatarUrl: null },
    });

    expect(getRoomDisplayTitle(buying, 'me', 'EN')).toBe('Bayon Market');
    expect(getRoomDisplayTitle(buying, 'me', 'KM')).toBe('ផ្សារបាយ័ន');
    expect(getRoomDisplayTitle(shop, 'me', 'EN')).toBe('Dara Phan');
  });

  it('filters rooms by tab, branchId, and search query across users, shops, and previews', () => {
    const rooms = [
      makeRoom({
        id: 'r-buy',
        buyerId: 'me',
        viewerSide: 'BUYER',
        branchId: 'b-other',
        lastMessagePreview: 'Is Oatside in stock?',
        branch: { id: 'b-other', name: 'Central Electronics', nameKm: null, slug: 'central', merchant: { logoUrl: null } },
      }),
      makeRoom({
        id: 'r-shop-1',
        buyerId: 'c1',
        viewerSide: 'MERCHANT',
        branchId: 'b-my-1',
        lastMessagePreview: 'Can you deliver today?',
        buyer: { id: 'c1', displayName: 'Narith Kem', avatarUrl: null },
        branch: { id: 'b-my-1', name: 'Toul Kork Roastery', nameKm: null, slug: 'tk', merchant: { logoUrl: null } },
      }),
      makeRoom({
        id: 'r-shop-2',
        buyerId: 'c2',
        viewerSide: 'MERCHANT',
        branchId: 'b-my-2',
        lastMessagePreview: 'Thank you!',
        buyer: { id: 'c2', displayName: 'Sreyneath', avatarUrl: null },
        branch: { id: 'b-my-2', name: 'Boeung Keng Kang Mart', nameKm: null, slug: 'bkk', merchant: { logoUrl: null } },
      }),
    ];

    expect(filterChatRooms(rooms, { userId: 'me', locale: 'EN', filter: 'buying', query: '' }).map((r) => r.id)).toEqual(['r-buy']);
    expect(filterChatRooms(rooms, { userId: 'me', locale: 'EN', filter: 'shop', query: '' }).map((r) => r.id)).toEqual([
      'r-shop-1',
      'r-shop-2',
    ]);
    expect(filterChatRooms(rooms, { userId: 'me', locale: 'EN', filter: 'all', query: 'narith' }).map((r) => r.id)).toEqual(['r-shop-1']);
    expect(filterChatRooms(rooms, { userId: 'me', locale: 'EN', filter: 'all', query: 'oatside' }).map((r) => r.id)).toEqual(['r-buy']);
    expect(filterChatRooms(rooms, { userId: 'me', locale: 'EN', filter: 'all', query: 'mart' }).map((r) => r.id)).toEqual(['r-shop-2']);
    expect(filterChatRooms(rooms, { userId: 'me', locale: 'EN', filter: 'all', query: '', branchId: 'b-my-1' }).map((r) => r.id)).toEqual([
      'r-shop-1',
    ]);
  });
});
