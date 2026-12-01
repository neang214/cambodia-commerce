import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  FileText,
  Flag,
  ImagePlus,
  MessageCircle,
  Pencil,
  Receipt,
  Reply,
  Search,
  Send,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiError, uploadMedia } from '../lib/api';
import { filterChatRooms, getRoomDisplayTitle, isMerchantRoom, type ChatFilter } from '../lib/chat';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { formatPrimaryPrice } from '../lib/format';
import { localizedName, t, tf } from '../lib/i18n';
import { ReportModal } from '../components/ReportModal';
import type { BranchListingItem, ChatMessage, ChatRoom } from '../types/api';

const QUICK_REACTIONS = ['👍', '❤️', '🙏', '🔥'];

function ChatAttachment({ mediaId, mimeType, kind }: { mediaId: string; mimeType?: string; kind: string }) {
  const { locale } = useAuth();
  const signed = useQuery({
    queryKey: ['media', 'signed', mediaId],
    queryFn: () => api<{ url: string }>(`/media/${mediaId}/url`),
    staleTime: 4 * 60_000,
  });
  if (!signed.data?.url) return <div className="h-32 w-44 rounded-lg bg-[var(--bg-raised)]" />;
  const isPdf = mimeType === 'application/pdf';
  if (isPdf) {
    return (
      <a
        href={signed.data.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
      >
        <FileText className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
        {kind === 'RECEIPT' ? t(locale, 'chat_openReceiptPdf') : t(locale, 'chat_openDocument')}
      </a>
    );
  }
  return (
    <a href={signed.data.url} target="_blank" rel="noreferrer" className="block">
      {kind === 'RECEIPT' && (
        <span className="mb-1 inline-flex items-center gap-1 rounded bg-black/25 px-1.5 py-0.5 text-[11px] font-medium">
          <Receipt className="h-3 w-3" strokeWidth={1.5} />
          {t(locale, 'chat_receipt')}
        </span>
      )}
      <img
        src={signed.data.url}
        alt={kind === 'RECEIPT' ? t(locale, 'chat_receipt') : t(locale, 'chat_attachment')}
        className="max-h-56 rounded-lg object-cover"
      />
    </a>
  );
}

export function ChatPage() {
  const { user, loading, locale, currency } = useAuth();
  const [params, setParams] = useSearchParams();
  const activeRoomId = params.get('roomId') ?? '';
  const selectedBranchId = params.get('branchId') ?? '';
  const [draft, setDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState<ChatFilter>('all');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'USER' | 'BRANCH' | 'MESSAGE'; id: string; name: string } | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();

  const rooms = useQuery({
    queryKey: ['chat', 'rooms', 'unified'],
    queryFn: () =>
      api<{ data: ChatRoom[] }>('/chat/rooms', {
        query: { limit: 100, scope: 'all' },
      }),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  const activeRoom = rooms.data?.data.find((r) => r.id === activeRoomId);

  const branchListings = useQuery({
    queryKey: ['branches', activeRoom?.branchId, 'listings', 'chat-picker'],
    queryFn: () => api<{ data: BranchListingItem[] }>(`/branches/${activeRoom!.branchId}/listings`, { auth: false, query: { limit: 20 } }),
    enabled: showProductPicker && Boolean(activeRoom?.branchId),
    staleTime: 60_000,
  });

  const messages = useQuery({
    queryKey: ['chat', 'messages', activeRoomId],
    queryFn: () => api<{ data: ChatMessage[] }>(`/chat/rooms/${activeRoomId}/messages`, { query: { limit: 60 } }),
    enabled: Boolean(user && activeRoomId),
  });

  useEffect(() => {
    if (!user || !activeRoomId) return;
    const socket = getSocket();
    if (!socket) return;

    const onNew = (msg: ChatMessage) => {
      if (msg.roomId === activeRoomId) {
        queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      }
      queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    };

    const onRoom = () => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    };

    socket.on('message:new', onNew);
    socket.on('message:updated', onNew);
    socket.on('room:updated', onRoom);
    return () => {
      socket.off('message:new', onNew);
      socket.off('message:updated', onNew);
      socket.off('room:updated', onRoom);
    };
  }, [user, activeRoomId, queryClient]);

  useEffect(() => {
    if (user && activeRoomId) {
      void api(`/chat/rooms/${activeRoomId}/read`, { method: 'POST', body: {} })
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
        })
        .catch(() => {});
    }
  }, [user, activeRoomId, queryClient]);

  const orderedMessages = [...(messages.data?.data ?? [])].reverse();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [orderedMessages.length, activeRoomId]);

  const toggleReaction = useMutation({
    mutationFn: ({ messageId, emoji, active }: { messageId: string; emoji: string; active: boolean }) =>
      api(`/chat/messages/${messageId}/reactions`, {
        method: active ? 'DELETE' : 'PUT',
        body: { emoji },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
    },
  });

  const editMessage = useMutation({
    mutationFn: ({ messageId, body }: { messageId: string; body: string }) =>
      api(`/chat/messages/${messageId}`, { method: 'PATCH', body: { body } }),
    onSuccess: () => {
      setEditingMsgId(null);
      setEditDraft('');
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
    },
    onError: (err) => setSendError(err instanceof ApiError ? err.message : t(locale, 'chat_editFail')),
  });

  const deleteMessage = useMutation({
    mutationFn: (messageId: string) => api(`/chat/messages/${messageId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    },
    onError: (err) => setSendError(err instanceof ApiError ? err.message : t(locale, 'chat_deleteFail')),
  });

  const updateRoomFlags = useMutation({
    mutationFn: (body: { muted?: boolean; blocked?: boolean }) => api(`/chat/rooms/${activeRoomId}`, { method: 'PATCH', body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    },
    onError: (err) => setSendError(err instanceof ApiError ? err.message : t(locale, 'chat_updateFail')),
  });

  if (loading) {
    return <div className="h-64 rounded-xl bg-[var(--bg-raised)]" />;
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
        <MessageCircle className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
        <p className="mt-3 text-sm text-[var(--text-muted)]">{t(locale, 'chat_signInPrompt')}</p>
        <Link
          to="/auth"
          className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#1A73E8] px-5 text-sm font-medium text-white hover:bg-[#1558D6]"
        >
          {t(locale, 'signIn')}
        </Link>
      </div>
    );
  }

  const dispatchMessage = async (payload: {
    type: 'TEXT' | 'IMAGE' | 'RECEIPT' | 'LISTING_CARD';
    body?: string;
    mediaIds?: string[];
    listingId?: string;
    replyToId?: string;
  }) => {
    if (!activeRoomId || sending) return;
    setSending(true);
    setSendError('');
    const clientMessageId = crypto.randomUUID();
    const wire = { roomId: activeRoomId, clientMessageId, ...payload };
    try {
      const socket = getSocket();
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit('message:send', wire, (reply: { ok: boolean; error?: { message: string } }) => {
            if (reply?.ok) resolve();
            else reject(new Error(reply?.error?.message ?? t(locale, 'chat_sendFail')));
          });
        });
      } else {
        await api(`/chat/rooms/${activeRoomId}/messages`, {
          method: 'POST',
          body: { clientMessageId, ...payload },
        });
      }
      setReplyTo(null);
      setShowProductPicker(false);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeRoomId] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'rooms'] });
    } catch (err) {
      setSendError(err instanceof ApiError || err instanceof Error ? err.message : t(locale, 'chat_sendFail'));
    } finally {
      setSending(false);
    }
  };

  const sendText = async (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    await dispatchMessage({
      type: 'TEXT',
      body,
      ...(replyTo ? { replyToId: replyTo.id } : {}),
    });
    setDraft('');
  };

  const onPickAttachment = (kind: 'IMAGE' | 'RECEIPT') => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeRoomId || sending) return;
    setSending(true);
    setSendError('');
    try {
      const media = await uploadMedia(file, 'PRIVATE');
      setSending(false);
      await dispatchMessage({
        type: kind,
        mediaIds: [media.id],
        ...(replyTo ? { replyToId: replyTo.id } : {}),
      });
    } catch (err) {
      setSendError(err instanceof ApiError || err instanceof Error ? err.message : t(locale, 'chat_uploadFail'));
      setSending(false);
    }
  };

  const allRooms = rooms.data?.data ?? [];
  const hasMerchantChats = allRooms.some((r) => isMerchantRoom(r, user.id));
  const shopUnreadCount = allRooms.reduce((sum, r) => (isMerchantRoom(r, user.id) ? sum + r.merchantUnreadCount : sum), 0);
  const totalUnreadCount = allRooms.reduce((sum, r) => sum + (isMerchantRoom(r, user.id) ? r.merchantUnreadCount : r.buyerUnreadCount), 0);

  const visibleRooms = filterChatRooms(allRooms, {
    userId: user.id,
    locale,
    filter: roomFilter,
    query: searchQuery,
    branchId: selectedBranchId || undefined,
  });

  const selectRoom = (roomId: string) => {
    setSendError('');
    setReplyTo(null);
    setShowProductPicker(false);
    setParams({ roomId });
  };

  const clearBranchFilter = () => {
    if (!selectedBranchId) return;
    setParams(activeRoomId ? { roomId: activeRoomId } : {});
  };

  const activeIsMerchant = activeRoom ? isMerchantRoom(activeRoom, user.id) : false;
  const activeBranchTitle = activeRoom?.branch ? localizedName(locale, activeRoom.branch.name, activeRoom.branch.nameKm) : '';
  const isMuted = activeRoom ? Boolean(activeIsMerchant ? activeRoom.merchantMuted : activeRoom.buyerMuted) : false;
  const isBlockedByMe = activeRoom ? (activeIsMerchant ? activeRoom.merchantBlocked : activeRoom.buyerBlocked) : false;
  const isRoomBlocked = Boolean(activeRoom?.buyerBlocked || activeRoom?.merchantBlocked);

  return (
    <div className="space-y-4">
      <div className="grid h-[calc(100dvh-9.5rem)] min-h-[420px] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] md:h-[calc(100dvh-6.75rem)] md:grid-cols-[300px_1fr] xl:grid-cols-[340px_1fr]">
        <aside className={`flex min-h-0 flex-col border-[var(--border-hairline)] md:border-r ${activeRoomId ? 'hidden md:flex' : 'flex'}`}>
          <div className="shrink-0 space-y-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 pt-3.5 pb-3">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">{t(locale, 'chat_conversations')}</h1>
              {totalUnreadCount > 0 && (
                <span className="tabular rounded-full bg-[#1A73E8] px-2 py-0.5 text-[11px] font-medium text-white">{totalUnreadCount}</span>
              )}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                aria-label={t(locale, 'chat_searchAria')}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  clearBranchFilter();
                }}
                placeholder={hasMerchantChats ? t(locale, 'chat_searchPlaceholderMerchant') : t(locale, 'chat_searchPlaceholderBuyer')}
                className="h-9 w-full rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] pr-8 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t(locale, 'chat_clearSearch')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>

            {hasMerchantChats && (
              <div className="flex items-center gap-1.5" role="tablist" aria-label={t(locale, 'chat_filterAria')}>
                {(
                  [
                    { key: 'all', label: t(locale, 'chat_filterAll') },
                    { key: 'buying', label: t(locale, 'chat_filterBuying') },
                    { key: 'shop', label: t(locale, 'chat_filterCustomers'), badge: shopUnreadCount },
                  ] as const
                ).map((tab) => {
                  const active = roomFilter === tab.key && !selectedBranchId;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setRoomFilter(tab.key);
                        clearBranchFilter();
                      }}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {'badge' in tab && tab.badge ? (
                        <span className="tabular rounded-full bg-[#1A73E8] px-1.5 py-0.2 text-[10px] font-semibold text-white">
                          {tab.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {rooms.isError ? (
              <div className="p-4 text-xs text-rose-600 dark:text-rose-400">{t(locale, 'chat_loadError')}</div>
            ) : rooms.isLoading ? (
              <div className="space-y-2 p-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-[var(--bg-raised)]" />
                ))}
              </div>
            ) : !visibleRooms.length ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                {searchQuery.trim()
                  ? t(locale, 'chat_noMatches')
                  : allRooms.length > 0
                    ? t(locale, 'chat_noneInFilter')
                    : t(locale, 'chat_empty')}
              </div>
            ) : (
              visibleRooms.map((room) => {
                const merchantSide = isMerchantRoom(room, user.id);
                const unread = merchantSide ? room.merchantUnreadCount : room.buyerUnreadCount;
                const title = getRoomDisplayTitle(room, user.id, locale);
                const photo = merchantSide ? room.buyer?.avatarUrl : room.branch?.merchant?.logoUrl;
                const branchLabel = merchantSide && room.branch ? localizedName(locale, room.branch.name, room.branch.nameKm) : null;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => selectRoom(room.id)}
                    className={`flex w-full min-w-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 text-left transition-colors hover:bg-[var(--bg-raised)]/50 ${
                      room.id === activeRoomId ? 'bg-[var(--accent-soft)]' : ''
                    }`}
                  >
                    {photo ? (
                      <img
                        src={photo}
                        alt={title}
                        className="h-10 w-10 shrink-0 rounded-full border border-[var(--border-hairline)] object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-raised)] text-xs font-semibold text-[var(--text-secondary)]">
                        {title.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">{title}</span>
                        {branchLabel && (
                          <span className="shrink-0 truncate rounded-full bg-[var(--bg-raised)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] max-w-[110px]">
                            {branchLabel}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-[var(--text-muted)]">
                        {room.lastMessagePreview ?? t(locale, 'chat_noMessages')}
                      </div>
                    </div>
                    {unread > 0 && (
                      <span className="tabular shrink-0 rounded-full bg-[#1A73E8] px-2 py-0.5 text-xs font-medium text-white">
                        {unread}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className={`relative flex min-h-0 flex-col ${activeRoomId ? 'flex' : 'hidden md:flex'}`}>
          {!activeRoomId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-[var(--text-muted)]">{t(locale, 'chat_select')}</div>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
                <button
                  type="button"
                  onClick={() => setParams({})}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                  {t(locale, 'chat_back')}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {activeRoom ? getRoomDisplayTitle(activeRoom, user.id, locale) : t(locale, 'chat')}
                  </div>
                  {activeIsMerchant && activeBranchTitle && (
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {tf(locale, 'chat_customerIn', { shop: activeBranchTitle })}
                    </div>
                  )}
                </div>
                {activeRoom && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={updateRoomFlags.isPending}
                      onClick={() => updateRoomFlags.mutate({ muted: !isMuted })}
                      title={isMuted ? t(locale, 'chat_unmute') : t(locale, 'chat_mute')}
                      aria-label={isMuted ? t(locale, 'chat_unmute') : t(locale, 'chat_mute')}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                        isMuted
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {isMuted ? (
                        <BellOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <Bell className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={updateRoomFlags.isPending}
                      onClick={() => updateRoomFlags.mutate({ blocked: !isBlockedByMe })}
                      title={isBlockedByMe ? t(locale, 'chat_unblock') : t(locale, 'chat_block')}
                      aria-label={isBlockedByMe ? t(locale, 'chat_unblock') : t(locale, 'chat_block')}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                        isBlockedByMe
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500'
                      }`}
                    >
                      <Ban className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget(
                          activeIsMerchant && activeRoom.buyer
                            ? { type: 'USER', id: activeRoom.buyer.id, name: activeRoom.buyer.displayName }
                            : { type: 'BRANCH', id: activeRoom.branchId, name: activeBranchTitle || t(locale, 'chat_shop') },
                        )
                      }
                      title={t(locale, 'chat_report')}
                      aria-label={t(locale, 'chat_report')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Flag className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                )}
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {orderedMessages.map((m) => {
                  const mine = activeIsMerchant ? m.senderSide === 'MERCHANT' : m.senderId === user.id;
                  const reactionCounts = Object.entries(
                    m.reactions.reduce<Record<string, { count: number; mine: boolean }>>((acc, r) => {
                      const entry = acc[r.emoji] ?? { count: 0, mine: false };
                      entry.count += 1;
                      if (r.userId === user.id) entry.mine = true;
                      acc[r.emoji] = entry;
                      return acc;
                    }, {}),
                  );

                  return (
                    <div key={m.id} className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] break-words rounded-2xl px-3.5 py-2 text-sm ${
                          mine
                            ? 'bg-[#1A73E8] text-white'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
                        }`}
                      >
                        {m.replyTo && (
                          <div
                            className={`mb-1.5 rounded border-l-2 px-2 py-1 text-xs ${
                              mine
                                ? 'border-blue-200 bg-black/15 text-blue-50'
                                : 'border-[var(--accent)] bg-[var(--bg-card)] text-[var(--text-muted)]'
                            }`}
                          >
                            {m.replyTo.deletedAt ? t(locale, 'chat_deletedMessage') : (m.replyTo.body ?? `[${m.replyTo.type}]`)}
                          </div>
                        )}

                        {m.deletedAt ? (
                          <span className="opacity-70">{t(locale, 'chat_messageDeleted')}</span>
                        ) : editingMsgId === m.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              className="h-8 rounded border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => editDraft.trim() && editMessage.mutate({ messageId: m.id, body: editDraft.trim() })}
                              className="rounded bg-white/20 p-1 hover:bg-white/30"
                              aria-label={t(locale, 'chat_saveEdit')}
                            >
                              <Check className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded bg-white/20 p-1 hover:bg-white/30"
                              aria-label={t(locale, 'chat_cancelEdit')}
                            >
                              <X className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {m.listingSnapshot && (
                              <Link
                                to={`/products/${m.listingSnapshot.productId}`}
                                className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2 text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
                              >
                                {m.listingSnapshot.imageUrl && (
                                  <img
                                    src={m.listingSnapshot.imageUrl}
                                    alt={m.listingSnapshot.nameEn}
                                    className="h-11 w-11 shrink-0 rounded object-cover"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-medium">
                                    {localizedName(locale, m.listingSnapshot.nameEn, m.listingSnapshot.nameKm)}
                                  </div>
                                  <div className="truncate text-xs text-[var(--text-muted)]">{m.listingSnapshot.branchName}</div>
                                  <div className="tabular text-xs font-medium text-[var(--accent-ink)]">
                                    {formatPrimaryPrice(m.listingSnapshot.priceUsd, m.listingSnapshot.priceKhr, currency).primary}
                                  </div>
                                </div>
                              </Link>
                            )}
                            {m.attachments?.map((att) => (
                              <ChatAttachment key={att.mediaId} mediaId={att.mediaId} mimeType={att.media?.mimeType} kind={att.kind} />
                            ))}
                            {m.body && <div>{m.body}</div>}
                            {!m.body && !m.attachments?.length && !m.listingSnapshot && <span>[{m.type}]</span>}
                            {(m.editedAt || (mine && m.readAt)) && (
                              <div className="flex items-center justify-end gap-1.5 text-[11px] opacity-75">
                                {m.editedAt && <span>{t(locale, 'chat_edited')}</span>}
                                {mine && m.readAt && (
                                  <span className="inline-flex items-center gap-0.5" title={t(locale, 'chat_read')}>
                                    <CheckCheck className="h-3 w-3" strokeWidth={1.75} />
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {!m.deletedAt && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {reactionCounts.map(([emoji, info]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => toggleReaction.mutate({ messageId: m.id, emoji, active: info.mine })}
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs ${
                                info.mine
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <span>{emoji}</span>
                              {info.count > 1 && <span className="tabular font-medium">{info.count}</span>}
                            </button>
                          ))}

                          <div className="flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
                            {QUICK_REACTIONS.map((emoji) => {
                              const already = m.reactions.some((r) => r.userId === user.id && r.emoji === emoji);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => toggleReaction.mutate({ messageId: m.id, emoji, active: already })}
                                  className="rounded px-1 text-xs hover:bg-[var(--bg-raised)]"
                                  title={tf(locale, 'chat_react', { emoji })}
                                >
                                  {emoji}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => setReplyTo(m)}
                              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                              title={t(locale, 'chat_reply')}
                            >
                              <Reply className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                            {mine && m.type === 'TEXT' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsgId(m.id);
                                  setEditDraft(m.body ?? '');
                                }}
                                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                                title={t(locale, 'chat_editMessage')}
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            )}
                            {mine && (
                              <button
                                type="button"
                                onClick={() => deleteMessage.mutate(m.id)}
                                className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                                title={t(locale, 'chat_deleteMessage')}
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            )}
                            {!mine && (
                              <button
                                type="button"
                                onClick={() => setReportTarget({ type: 'MESSAGE', id: m.id, name: t(locale, 'chat_thisMessage') })}
                                className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                                title={t(locale, 'chat_reportMessage')}
                              >
                                <Flag className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {showProductPicker && activeRoom && (
                <div className="max-h-52 shrink-0 overflow-y-auto border-t border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                    <span>{t(locale, 'chat_shareProduct')}</span>
                    <button
                      type="button"
                      onClick={() => setShowProductPicker(false)}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                  {branchListings.isLoading ? (
                    <div className="text-xs text-[var(--text-muted)]">{t(locale, 'chat_loadingCatalog')}</div>
                  ) : !branchListings.data?.data.length ? (
                    <div className="text-xs text-[var(--text-muted)]">{t(locale, 'chat_noListings')}</div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {branchListings.data.data.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={sending}
                          onClick={() => void dispatchMessage({ type: 'LISTING_CARD', listingId: item.id })}
                          className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2 text-left hover:border-[var(--accent)]"
                        >
                          {item.product.media[0]?.media.url ? (
                            <img src={item.product.media[0].media.url} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
                          ) : (
                            <Tag className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                              {localizedName(locale, item.product.nameEn, item.product.nameKm)}
                            </div>
                            <div className="tabular text-xs font-medium text-[var(--accent-ink)]">
                              {formatPrimaryPrice(item.finalPriceUsd, item.finalPriceKhr, currency).primary}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {replyTo && (
                <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-3 py-2 text-xs text-[var(--text-secondary)]">
                  <span className="truncate">
                    {t(locale, 'chat_replyingTo')}{' '}
                    <span className="font-medium text-[var(--text-primary)]">{replyTo.body ?? `[${replyTo.type}]`}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              {sendError && (
                <div className="flex shrink-0 items-center gap-2 border-t border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span className="min-w-0 flex-1 truncate">{sendError}</span>
                </div>
              )}

              {isRoomBlocked ? (
                <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-4 py-3 text-xs text-[var(--text-muted)]">
                  <span>{isBlockedByMe ? t(locale, 'chat_blockedByMe') : t(locale, 'chat_blockedOther')}</span>
                  {isBlockedByMe && (
                    <button
                      type="button"
                      onClick={() => updateRoomFlags.mutate({ blocked: false })}
                      className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                    >
                      {t(locale, 'chat_unblockBtn')}
                    </button>
                  )}
                </div>
              ) : (
                <form
                  onSubmit={sendText}
                  className="flex shrink-0 items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] p-3"
                >
                  <label
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]"
                    title={t(locale, 'chat_sendPhoto')}
                  >
                    <ImagePlus className="h-4 w-4" strokeWidth={1.5} />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={sending}
                      onChange={onPickAttachment('IMAGE')}
                      className="hidden"
                    />
                  </label>
                  <label
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]"
                    title={t(locale, 'chat_sendReceipt')}
                  >
                    <Receipt className="h-4 w-4" strokeWidth={1.5} />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      disabled={sending}
                      onChange={onPickAttachment('RECEIPT')}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowProductPicker((v) => !v)}
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                      showProductPicker
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]'
                    }`}
                    title={t(locale, 'chat_shareListing')}
                  >
                    <Tag className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t(locale, 'chat_writeMessage')}
                    className="h-9 min-w-0 flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#1A73E8] px-4 text-sm font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" strokeWidth={1.5} />
                    {t(locale, 'chat_send')}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          targetName={reportTarget.name}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}
