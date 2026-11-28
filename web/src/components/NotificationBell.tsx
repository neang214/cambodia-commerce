import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, MessageCircle, ShieldCheck, Star, Store, Tag, TrendingDown, X } from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { resolveNotificationTarget } from '../lib/notifications';
import { useAuth } from '../context/AuthContext';
import type { NotificationItem } from '../types/api';

function timeAgo(iso: string): string {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

function NotificationIcon({ type }: { type: string }) {
  switch (type) {
    case 'CHAT_MESSAGE':
      return <MessageCircle className="h-4 w-4 text-teal-700" />;
    case 'PRICE_DROP':
      return <TrendingDown className="h-4 w-4 text-emerald-700" />;
    case 'RESTOCK':
      return <Tag className="h-4 w-4 text-sky-700" />;
    case 'REVIEW_REPLY':
      return <Star className="h-4 w-4 text-amber-600" />;
    case 'VERIFICATION_UPDATE':
      return <ShieldCheck className="h-4 w-4 text-teal-700" />;
    default:
      return <Store className="h-4 w-4 text-zinc-600" />;
  }
}

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const notifications = useQuery({
    queryKey: ['me', 'notifications', 'popover'],
    queryFn: () => api<{ data: NotificationItem[]; unreadCount: number }>('/me/notifications', { query: { limit: 25 } }),
    enabled: Boolean(user),
    refetchInterval: 45_000,
  });

  // Live updates over Socket.IO when new notifications arrive.
  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    if (!socket) return;
    const onNew = () => {
      void queryClient.invalidateQueries({ queryKey: ['me', 'notifications'] });
    };
    socket.on('notification:new', onNew);
    return () => {
      socket.off('notification:new', onNew);
    };
  }, [user, queryClient]);

  // Close popover on outside click or Escape key.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const markRead = useMutation({
    mutationFn: (ids?: string[]) => api('/me/notifications/read', { method: 'POST', body: ids ? { ids } : {} }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['me', 'notifications'] });
    },
  });

  if (!user) return null;

  const list = notifications.data?.data ?? [];
  const unread = notifications.data?.unreadCount ?? 0;
  const visible = filter === 'unread' ? list.filter((n) => !n.readAt) : list;

  const onSelectNotification = (n: NotificationItem) => {
    if (!n.readAt) markRead.mutate([n.id]);
    setOpen(false);
    navigate(resolveNotificationTarget(n));
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
          open ? 'border-teal-600 bg-teal-50 text-teal-700' : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
        }`}
      >
        <Bell className="h-3.5 w-3.5" />
        {unread > 0 && (
          <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-14 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-900">Notifications</h2>
              {unread > 0 && (
                <span className="tabular rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">{unread} new</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markRead.mutate(undefined)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                aria-label="Close notifications"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex gap-1 border-b border-zinc-100 bg-zinc-50/70 px-4 py-1.5 text-xs font-medium">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-2.5 py-1 capitalize transition-colors ${
                  filter === tab ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {notifications.isLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-lg bg-zinc-100" />
                ))}
              </div>
            ) : !visible.length ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                {filter === 'unread' ? 'No unread notifications.' : "You're all caught up."}
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {visible.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => onSelectNotification(n)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-50 ${
                        !n.readAt ? 'bg-teal-50/40' : ''
                      }`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
                        <NotificationIcon type={n.type} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`truncate text-xs ${!n.readAt ? 'font-semibold text-zinc-900' : 'font-medium text-zinc-700'}`}>
                            {n.title}
                          </span>
                          <span className="tabular shrink-0 text-[10px] text-zinc-400">{timeAgo(n.createdAt)}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{n.body}</p>
                      </div>
                      {!n.readAt && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-teal-600" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
