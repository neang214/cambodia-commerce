import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { isMerchantRoom } from '../lib/chat';
import { useAuth } from '../context/AuthContext';
import type { ChatRoom } from '../types/api';

/** Counts unread buyer and merchant chat messages across the signed-in user's unified inbox. */
export function useUnreadChat() {
  const { user } = useAuth();
  const rooms = useQuery({
    queryKey: ['chat', 'rooms', 'unified'],
    queryFn: () =>
      api<{ data: ChatRoom[] }>('/chat/rooms', {
        query: { limit: 100, scope: 'all' },
      }),
    enabled: Boolean(user),
    refetchInterval: 30_000,
    staleTime: 20_000,
  });

  if (!user || !rooms.data?.data) return 0;
  return rooms.data.data.reduce((sum, r) => sum + (isMerchantRoom(r, user.id) ? r.merchantUnreadCount : r.buyerUnreadCount), 0);
}
