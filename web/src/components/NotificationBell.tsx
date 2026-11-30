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
      return <MessageCircle className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />;
    case 'PRICE_DROP':
      return <TrendingDown className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />;
    case 'RESTOCK':
      return <Tag className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />;
    case 'REVIEW_REPLY':
      return <Star className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />;
    case 'VERIFICATION_UPDATE':
      return <ShieldCheck className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />;
    default:
      return <Store className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />;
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
        className={`relative inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
          open
            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
            : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Bell className="h-4 w-4" strokeWidth={1.5} />
        {unread > 0 && (
          <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1A73E8] px-1 text-[11px] font-medium text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-14 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:shadow-none sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-medium text-[var(--text-primary)]">Notifications</h2>
              {unread > 0 && (
                <span className="tabular rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-ink)]">
                  {unread} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markRead.mutate(undefined)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]"
                >
                  <CheckCheck className="h-4 w-4" strokeWidth={1.5} />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                aria-label="Close notifications"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="flex gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 px-4 py-1.5 text-xs font-medium">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-2.5 py-1 capitalize transition-colors ${
                  filter === tab
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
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
                  <div key={i} className="h-14 rounded-lg bg-[var(--bg-raised)]" />
                ))}
              </div>
            ) : !visible.length ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                {filter === 'unread' ? 'No unread notifications' : "You're all caught up"}
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {visible.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => onSelectNotification(n)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-raised)]/60 ${
                        !n.readAt ? 'bg-[var(--accent-soft)]' : ''
                      }`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-raised)]">
                        <NotificationIcon type={n.type} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`truncate text-xs ${
                              !n.readAt ? 'font-medium text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {n.title}
                          </span>
                          <span className="tabular shrink-0 text-xs text-[var(--text-muted)]">{timeAgo(n.createdAt)}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-muted)]">{n.body}</p>
                      </div>
                      {!n.readAt && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />}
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
